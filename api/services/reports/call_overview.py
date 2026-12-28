"""Calls over a period: totals, outcomes, busiest hours and results per agent."""

from collections import Counter, defaultdict
from datetime import UTC, date, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from api.db import db_client
from api.services.organization_preferences import get_organization_preferences

MAX_AGENTS = 8


def _zone(*names: str | None) -> ZoneInfo:
    """The first usable IANA timezone, or UTC."""
    for name in names:
        if not name:
            continue
        try:
            return ZoneInfo(name)
        except (KeyError, ValueError, OSError):
            continue
    return ZoneInfo("UTC")


def _totals(rows: list[dict[str, Any]]) -> dict[str, Any]:
    calls = sum(row["calls"] for row in rows)
    # A call still in progress has neither connected nor failed to.
    ended = calls - sum(r["calls"] for r in rows if r["outcome"] == "in_progress")
    talked = [row for row in rows if row["outcome"] == "talked"]
    connected = sum(row["calls"] for row in talked)
    seconds = sum(row["seconds"] for row in rows)
    return {
        "calls": calls,
        "connected": connected,
        "connect_rate": round(connected / ended * 100, 1) if ended else None,
        "total_seconds": round(seconds),
        "average_seconds": (
            round(sum(row["seconds"] for row in talked) / connected)
            if connected
            else None
        ),
    }


async def get_call_overview(
    organization_id: int,
    *,
    days: int,
    workflow_id: int | None = None,
    fallback_timezone: str | None = None,
    today: date | None = None,
) -> dict[str, Any]:
    """The last ``days`` calendar days, today included, beside the days before.

    Days and hours are the workspace's own timezone, or ``fallback_timezone``
    (the browser's) when it has none.
    """
    preferences = await get_organization_preferences(organization_id)
    zone = _zone(preferences.timezone, fallback_timezone)
    last_day = today or datetime.now(zone).date()
    first_day = last_day - timedelta(days=days - 1)
    previous_first_day = first_day - timedelta(days=days)

    def midnight(day: date) -> datetime:
        return datetime.combine(day, time.min, tzinfo=zone).astimezone(UTC)

    rows = await db_client.get_call_overview_groups(
        organization_id=organization_id,
        start=midnight(previous_first_day),
        end=midnight(last_day + timedelta(days=1)),
        timezone=zone.key,
        workflow_id=workflow_id,
    )
    current = [row for row in rows if row["day"] >= first_day]
    previous = [row for row in rows if row["day"] < first_day]

    by_day: dict[date, list[dict]] = defaultdict(list)
    by_agent: dict[tuple[int, str], list[dict]] = defaultdict(list)
    by_hour: dict[tuple[int, int], list[dict]] = defaultdict(list)
    outcomes: Counter[str] = Counter()
    for row in current:
        by_day[row["day"]].append(row)
        by_agent[(row["workflow_id"], row["workflow_name"])].append(row)
        by_hour[(row["day"].weekday(), row["hour"])].append(row)
        outcomes[row["outcome"]] += row["calls"]

    def summary(group: list[dict]) -> dict[str, int]:
        totals = _totals(group)
        return {"calls": totals["calls"], "connected": totals["connected"]}

    all_days = [first_day + timedelta(days=offset) for offset in range(days)]
    agents = [
        {"workflow_id": agent_id, "name": name, **_totals(group)}
        for (agent_id, name), group in by_agent.items()
    ]
    return {
        "timezone": zone.key,
        "start_date": first_day.isoformat(),
        "end_date": last_day.isoformat(),
        "totals": _totals(current),
        "previous_totals": _totals(previous),
        "daily": [
            {"date": day.isoformat(), **summary(by_day.get(day, []))}
            for day in all_days
        ],
        "outcomes": [
            {"outcome": outcome, "calls": calls}
            for outcome, calls in outcomes.most_common()
        ],
        # Monday is 0. Hours without calls are left out.
        "hours": [
            {"weekday": weekday, "hour": hour, **summary(group)}
            for (weekday, hour), group in sorted(by_hour.items())
        ],
        "agents": sorted(agents, key=lambda a: (-a["calls"], a["name"]))[:MAX_AGENTS],
        "agent_count": len(agents),
    }
