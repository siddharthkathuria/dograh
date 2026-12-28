from datetime import UTC, date, datetime

import pytest

from api.db.models import OrganizationModel, WorkflowModel, WorkflowRunModel
from api.services.reports.call_overview import get_call_overview


@pytest.fixture
async def workspace(db_session, async_session):
    organization = OrganizationModel(provider_id="call-overview-test")
    other = OrganizationModel(provider_id="call-overview-other")
    async_session.add_all([organization, other])
    await async_session.flush()
    clinic, shop, foreign = (
        WorkflowModel(organization_id=organization.id, name="Clinic"),
        WorkflowModel(organization_id=organization.id, name="Shop"),
        WorkflowModel(organization_id=other.id, name="Foreign"),
    )
    async_session.add_all([clinic, shop, foreign])
    await async_session.flush()

    def add(workflow, when, seconds=None, mode="twilio", completed=True, **context):
        async_session.add(
            WorkflowRunModel(
                name="run",
                mode=mode,
                workflow_id=workflow.id,
                created_at=when,
                is_completed=completed,
                usage_info={"call_duration_seconds": seconds},
                gathered_context=context,
            )
        )

    # 20:00 UTC is 01:30 the next day in India.
    add(clinic, datetime(2026, 1, 9, 20, tzinfo=UTC), 60)
    add(clinic, datetime(2026, 1, 10, 5, tzinfo=UTC), "30.4")
    add(clinic, datetime(2026, 1, 10, 5, tzinfo=UTC), call_status="no-answer")
    add(clinic, datetime(2026, 1, 10, 6, tzinfo=UTC), call_status="busy")
    add(shop, datetime(2026, 1, 9, 6, tzinfo=UTC), 9, "smallwebrtc")
    add(
        shop,
        datetime(2026, 1, 9, 6, tzinfo=UTC),
        12,
        call_disposition="voicemail_detected",
    )
    add(shop, datetime(2026, 1, 9, 6, tzinfo=UTC), 3, call_status="failed")
    add(shop, datetime(2026, 1, 9, 6, tzinfo=UTC), completed=False)
    # Left out: a text chat, another workspace, and a day outside both periods.
    add(clinic, datetime(2026, 1, 10, 5, tzinfo=UTC), 500, "textchat")
    add(foreign, datetime(2026, 1, 10, 5, tzinfo=UTC), 500)
    add(clinic, datetime(2026, 1, 1, 5, tzinfo=UTC), 500)
    # The two days before.
    add(clinic, datetime(2026, 1, 7, 6, tzinfo=UTC), 40)
    await async_session.flush()
    return organization, clinic, shop


async def _overview(organization, **options):
    return await get_call_overview(
        organization.id,
        days=2,
        fallback_timezone="Asia/Kolkata",
        today=date(2026, 1, 10),
        **options,
    )


async def test_counts_calls_in_local_days_beside_the_days_before(workspace):
    organization, clinic, shop = workspace
    overview = await _overview(organization)

    assert overview["timezone"] == "Asia/Kolkata"
    assert overview["daily"] == [
        {"date": "2026-01-09", "calls": 4, "connected": 1},
        {"date": "2026-01-10", "calls": 4, "connected": 2},
    ]
    assert overview["totals"] == {
        "calls": 8,
        "connected": 3,
        # The call in progress does not count against the rate: 3 of 7.
        "connect_rate": 42.9,
        "total_seconds": 114,
        "average_seconds": 33,
    }
    assert overview["previous_totals"]["calls"] == 1
    assert {o["outcome"]: o["calls"] for o in overview["outcomes"]} == {
        "talked": 3,
        "no_answer": 1,
        "busy": 1,
        "voicemail": 1,
        "failed": 1,
        "in_progress": 1,
    }
    # Saturday 01:00 to 02:00 holds the call made at 20:00 UTC on Friday.
    assert {"weekday": 5, "hour": 1, "calls": 1, "connected": 1} in overview["hours"]
    assert [(a["workflow_id"], a["calls"]) for a in overview["agents"]] == [
        (clinic.id, 4),
        (shop.id, 4),
    ]


async def test_one_agent_and_no_calls(workspace):
    organization, _, shop = workspace
    overview = await _overview(organization, workflow_id=shop.id)
    assert overview["totals"]["calls"] == 4
    assert overview["agent_count"] == 1

    empty = await _overview(organization, workflow_id=-1)
    assert empty["totals"]["connect_rate"] is None
    assert empty["totals"]["average_seconds"] is None
    assert [day["calls"] for day in empty["daily"]] == [0, 0]
