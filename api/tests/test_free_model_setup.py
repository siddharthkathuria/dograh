"""The free test setups: idempotent, keyed safely, and never half applied."""

import httpx
import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from api.db import db_client
from api.schemas.model_connections import FreeSetupRequest
from api.services.configuration import free_setup
from api.services.configuration.model_connections import (
    get_default_model_configuration,
    resolve_model_configuration,
)

KEY = "free-tier-test-key-0000000000"


@pytest.fixture
async def organization_id(db_session, async_session):
    from api.db.models import OrganizationModel

    organization = OrganizationModel(provider_id="free-setup-org")
    async_session.add(organization)
    await async_session.commit()
    return organization.id


def answer(monkeypatch, handler):
    client = httpx.AsyncClient
    monkeypatch.setattr(
        free_setup.httpx,
        "AsyncClient",
        lambda **kwargs: client(transport=httpx.MockTransport(handler), **kwargs),
    )


async def test_google_key_runs_calls_and_the_builder(organization_id, monkeypatch):
    seen = []

    def google(request):
        seen.append(request)
        return httpx.Response(200, json={})

    answer(monkeypatch, google)
    await free_setup.set_up_google(organization_id, KEY)

    # The key travels in a header, never in a URL that proxies would log.
    assert seen[0].headers["x-goog-api-key"] == KEY
    assert KEY not in str(seen[0].url)
    effective = (await resolve_model_configuration(organization_id)).effective
    assert effective.is_realtime
    assert effective.realtime.model == "gemini-3.8-live"
    assert effective.llm.model == "gemini-3.8-flash"
    assert effective.llm.get_all_api_keys() == [KEY]


async def test_a_new_key_replaces_the_old_one(organization_id, monkeypatch):
    answer(monkeypatch, lambda request: httpx.Response(200, json={}))
    first = await free_setup.set_up_google(organization_id, KEY)
    second = await free_setup.set_up_google(organization_id, KEY + "-new")

    assert first == second
    (connection,) = await db_client.list_provider_connections(organization_id)
    assert connection.credentials == {"api_key": KEY + "-new"}


@pytest.mark.parametrize(
    "google_status, status",
    [(400, 422), (403, 422), (404, 422), (503, 502)],
)
async def test_a_refused_key_saves_nothing(
    organization_id, monkeypatch, google_status, status
):
    answer(monkeypatch, lambda request: httpx.Response(google_status, text=KEY))
    with pytest.raises(HTTPException) as error:
        await free_setup.set_up_google(organization_id, KEY)
    assert error.value.status_code == status
    assert KEY not in error.value.detail
    assert await db_client.list_provider_connections(organization_id) == []


async def test_local_models_become_the_default(organization_id, monkeypatch):
    answer(monkeypatch, lambda request: httpx.Response(200))
    first = await free_setup.set_up_local(organization_id)
    assert await free_setup.set_up_local(organization_id) == first

    assert (await get_default_model_configuration(organization_id)).uuid == first
    assert len(await db_client.list_provider_connections(organization_id)) == 2
    effective = (await resolve_model_configuration(organization_id)).effective
    assert not effective.is_realtime
    assert effective.llm.base_url == free_setup.LOCAL_LLM_URL
    assert effective.stt.base_url == free_setup.LOCAL_SPEECH_URL
    assert effective.tts.base_url == free_setup.LOCAL_SPEECH_URL


async def test_local_models_that_are_still_loading_are_refused(
    organization_id, monkeypatch
):
    answer(
        monkeypatch,
        lambda request: httpx.Response(503 if request.url.port == 8881 else 200),
    )
    with pytest.raises(HTTPException) as error:
        await free_setup.set_up_local(organization_id)
    assert error.value.status_code == 409
    assert await db_client.list_provider_connections(organization_id) == []


async def test_hosted_installations_never_probe_local_addresses(monkeypatch):
    monkeypatch.setattr(free_setup, "DEPLOYMENT_MODE", "saas")
    answer(monkeypatch, lambda request: pytest.fail("probed a local address"))
    assert await free_setup.local_models_ready() is False


def test_invalid_requests_do_not_echo_the_key():
    with pytest.raises(ValidationError) as error:
        FreeSetupRequest(setup={"kind": "google", "api_key": "two words " + KEY})
    assert KEY not in str(error.value)
