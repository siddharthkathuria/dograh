"""One-step model setups that cost nothing, for trying an agent out.

"google" uses one Google AI Studio key: without billing on its Google project,
Google serves it on the free tier and there is nothing to charge. "local" uses
the open models that docker-compose.free.yaml runs beside the app.
"""

import asyncio
import os

import httpx
from fastapi import HTTPException

from api.constants import DEPLOYMENT_MODE
from api.db import db_client
from api.schemas.model_connections import ModelConfigurationSpec
from api.services.configuration.model_connections import (
    resolve_inline_model_configuration,
    validate_embedding_compatibility,
)
from api.services.configuration.registry import ServiceProviders

GOOGLE_API = "https://generativelanguage.googleapis.com/v1beta"
# Both are free of charge on the free tier: https://ai.google.dev/pricing
GOOGLE_TEXT_MODEL = "gemini-3.8-flash"
GOOGLE_VOICE_MODEL = "gemini-3.8-live"

LOCAL_LLM_URL = os.getenv("FREE_LLM_BASE_URL", "http://localhost:8881/v1")
LOCAL_SPEECH_URL = os.getenv("FREE_SPEECH_BASE_URL", "http://localhost:8880/v1")

GOOGLE_NAME = "Google free tier"
LOCAL_NAME = "Models on this computer"
LOCAL_LLM_NAME = "Chat model on this computer"
LOCAL_SPEECH_NAME = "Speech on this computer"


async def check_google_key(api_key: str) -> None:
    """Refuse a key Google rejects now, rather than in the first test call."""
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(
                f"{GOOGLE_API}/models/{GOOGLE_VOICE_MODEL}",
                headers={"x-goog-api-key": api_key},
            )
    except httpx.HTTPError:
        raise HTTPException(
            502, "Could not reach Google to check the key. Try again."
        ) from None
    if response.status_code in (400, 401, 403):
        raise HTTPException(
            422, "Google did not accept this key. Copy it again from Google AI Studio."
        )
    if response.status_code == 404:
        raise HTTPException(
            422, f"This Google key has no access to {GOOGLE_VOICE_MODEL}."
        )
    # A used-up free quota (429) still proves the key is real.
    if response.status_code >= 500:
        raise HTTPException(502, "Google could not check the key. Try again.")


async def local_models_ready() -> bool:
    """Whether both local servers answer and have finished loading."""
    if DEPLOYMENT_MODE != "oss":
        return False

    async def healthy(client: httpx.AsyncClient, base_url: str) -> bool:
        try:
            response = await client.get(f"{base_url.removesuffix('/v1')}/health")
        except httpx.HTTPError:
            return False
        return response.status_code == 200

    async with httpx.AsyncClient(timeout=2) as client:
        return all(
            await asyncio.gather(
                healthy(client, LOCAL_LLM_URL), healthy(client, LOCAL_SPEECH_URL)
            )
        )


async def _save_connection(
    organization_id: int, name: str, provider: str, credentials: dict, settings: dict
) -> str:
    """The connection this setup made earlier, brought up to date, or a new one."""
    for row in await db_client.list_provider_connections(organization_id):
        if row.name == name and row.provider == provider:
            await db_client.update_provider_connection(
                organization_id,
                row.uuid,
                changes={"credentials": credentials, "connection_settings": settings},
            )
            return row.uuid
    row = await db_client.create_provider_connection(
        organization_id,
        name=name,
        provider=provider,
        credentials=credentials,
        connection_settings=settings,
    )
    return row.uuid


async def _use_configuration(organization_id: int, name: str, services: dict) -> str:
    """Save the configuration under its name and make it the default."""
    spec = ModelConfigurationSpec(**services)
    resolved = await resolve_inline_model_configuration(organization_id, spec)
    await validate_embedding_compatibility(organization_id, resolved.effective)
    configuration = spec.model_dump(mode="json")
    existing = next(
        (
            row
            for row in await db_client.list_named_model_configurations(organization_id)
            if row.name == name
        ),
        None,
    )
    if existing:
        row = await db_client.update_named_model_configuration(
            organization_id, existing.uuid, changes={"configuration": configuration}
        )
    else:
        row = await db_client.create_named_model_configuration(
            organization_id, name=name, configuration=configuration
        )
    await db_client.set_default_named_model_configuration(
        organization_id, row.uuid, expected_revision=row.revision
    )
    return row.uuid


def _selection(connection_uuid: str, **settings) -> dict:
    return {"provider_connection_uuid": connection_uuid, "settings": settings}


async def set_up_google(organization_id: int, api_key: str) -> str:
    await check_google_key(api_key)
    google = await _save_connection(
        organization_id,
        GOOGLE_NAME,
        ServiceProviders.GOOGLE.value,
        {"api_key": api_key},
        {},
    )
    return await _use_configuration(
        organization_id,
        GOOGLE_NAME,
        {
            "mode": "realtime",
            "llm": _selection(google, model=GOOGLE_TEXT_MODEL),
            "realtime": _selection(google, model=GOOGLE_VOICE_MODEL),
        },
    )


async def set_up_local(organization_id: int) -> str:
    if not await local_models_ready():
        raise HTTPException(
            409, "The models on this computer are not running yet. Start them first."
        )
    speaches = ServiceProviders.SPEACHES.value
    llm = await _save_connection(
        organization_id, LOCAL_LLM_NAME, speaches, {}, {"base_url": LOCAL_LLM_URL}
    )
    speech = await _save_connection(
        organization_id, LOCAL_SPEECH_NAME, speaches, {}, {"base_url": LOCAL_SPEECH_URL}
    )
    return await _use_configuration(
        organization_id,
        LOCAL_NAME,
        {
            "mode": "pipeline",
            "llm": _selection(llm, model="qwen3-1.7b"),
            "stt": _selection(speech, model="whisper-base", language="en"),
            "tts": _selection(speech, model="kokoro", voice="af_heart"),
        },
    )
