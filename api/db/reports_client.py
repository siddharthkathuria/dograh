from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import Date, Integer, String, and_, case, cast, func, or_, select

from api.db.base_client import BaseDBClient
from api.db.models import WorkflowModel, WorkflowRunModel
from api.db.workflow_run_client import FAILED_CALL_STATUSES, voice_run_modes
from api.enums import CallType


class ReportsClient(BaseDBClient):
    async def get_workflow_runs_for_daily_report(
        self,
        organization_id: int,
        start_utc: datetime,
        end_utc: datetime,
        workflow_id: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        """
        Optimized method for daily reports - fetches only required JSON fields.
        Uses PostgreSQL JSON operators to extract only needed fields from JSON columns.

        Args:
            organization_id: The organization ID to filter by
            start_utc: Start datetime in UTC
            end_utc: End datetime in UTC
            workflow_id: Optional workflow ID to filter by

        Returns:
            List of dictionaries with report-specific fields
        """
        async with self.async_session() as session:
            # Select only the specific JSON fields needed for daily reports
            # Using PostgreSQL's JSON operators to extract specific fields
            query = (
                select(
                    WorkflowRunModel.id,
                    WorkflowRunModel.workflow_id,
                    WorkflowRunModel.created_at,
                    func.coalesce(
                        WorkflowRunModel.gathered_context[
                            "mapped_call_disposition"
                        ].as_string(),
                        "UNKNOWN",
                    ).label("disposition"),
                    func.coalesce(
                        # Prefer the inbound caller over a collected callback
                        # number. Keep the legacy fallback order for other calls.
                        case(
                            (
                                WorkflowRunModel.call_type == CallType.INBOUND.value,
                                func.nullif(
                                    WorkflowRunModel.initial_context[
                                        "caller_number"
                                    ].as_string(),
                                    "",
                                ),
                            )
                        ),
                        func.replace(
                            func.replace(
                                func.cast(
                                    WorkflowRunModel.gathered_context[
                                        "customer_phone_number"
                                    ],
                                    String,
                                ),
                                '"',
                                "",
                            ),
                            "'",
                            "",
                        ),
                        func.replace(
                            func.replace(
                                func.cast(
                                    WorkflowRunModel.initial_context["phone_number"],
                                    String,
                                ),
                                '"',
                                "",
                            ),
                            "'",
                            "",
                        ),
                        "",
                    ).label("phone_number"),
                    WorkflowRunModel.usage_info["call_duration_seconds"]
                    .as_string()
                    .label("call_duration_seconds"),
                    WorkflowModel.name.label("workflow_name"),
                )
                .select_from(WorkflowRunModel)
                .join(WorkflowModel, WorkflowRunModel.workflow_id == WorkflowModel.id)
                .where(
                    and_(
                        WorkflowModel.organization_id == organization_id,
                        WorkflowRunModel.created_at >= start_utc,
                        WorkflowRunModel.created_at <= end_utc,
                    )
                )
            )

            if workflow_id is not None:
                query = query.where(WorkflowRunModel.workflow_id == workflow_id)

            result = await session.execute(query)
            rows = result.all()

            return [
                {
                    "id": row.id,
                    "workflow_id": row.workflow_id,
                    "workflow_name": row.workflow_name,
                    "created_at": row.created_at,
                    "gathered_context": {
                        "mapped_call_disposition": row.disposition,
                        "customer_phone_number": row.phone_number,  # Also provide it here for compatibility
                    },
                    "usage_info": {"call_duration_seconds": row.call_duration_seconds},
                    "initial_context": {"phone_number": row.phone_number},
                }
                for row in rows
            ]

    async def get_call_overview_groups(
        self,
        organization_id: int,
        start: datetime,
        end: datetime,
        timezone: str,
        workflow_id: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        """Voice calls in ``[start, end)`` counted by local day, hour, agent and outcome.

        Text chats are not calls and are left out.
        """
        seconds = func.coalesce(
            WorkflowRunModel.usage_info["call_duration_seconds"].as_float(), 0
        )
        status = WorkflowRunModel.gathered_context["call_status"].as_string()
        disposition = WorkflowRunModel.gathered_context["call_disposition"].as_string()

        def ended_as(*codes: str):
            return or_(status.in_(codes), disposition.in_(codes))

        outcome = case(
            (WorkflowRunModel.is_completed.isnot(True), "in_progress"),
            (ended_as("voicemail_detected"), "voicemail"),
            (ended_as(*FAILED_CALL_STATUSES), "failed"),
            (seconds > 0, "talked"),
            (ended_as("busy"), "busy"),
            (ended_as("no-answer", "no_answer"), "no_answer"),
            else_="not_connected",
        )
        local = func.timezone(timezone, WorkflowRunModel.created_at)
        # Grouped in an outer query: the timezone is a bound parameter, so
        # repeating these expressions in GROUP BY would not match the SELECT.
        calls = (
            select(
                cast(local, Date).label("day"),
                cast(func.extract("hour", local), Integer).label("hour"),
                WorkflowRunModel.workflow_id.label("workflow_id"),
                WorkflowModel.name.label("workflow_name"),
                outcome.label("outcome"),
                seconds.label("seconds"),
            )
            .join(WorkflowModel, WorkflowRunModel.workflow_id == WorkflowModel.id)
            .where(
                WorkflowModel.organization_id == organization_id,
                WorkflowRunModel.created_at >= start,
                WorkflowRunModel.created_at < end,
                WorkflowRunModel.mode.in_(voice_run_modes()),
            )
        )
        if workflow_id is not None:
            calls = calls.where(WorkflowRunModel.workflow_id == workflow_id)
        calls = calls.subquery()
        groups = (
            calls.c.day,
            calls.c.hour,
            calls.c.workflow_id,
            calls.c.workflow_name,
            calls.c.outcome,
        )
        query = select(
            *groups,
            func.count().label("calls"),
            func.sum(calls.c.seconds).label("seconds"),
        ).group_by(*groups)
        async with self.async_session() as session:
            return [
                {**row, "seconds": float(row["seconds"])}
                for row in (await session.execute(query)).mappings()
            ]

    async def get_workflows_for_organization(
        self, organization_id: int
    ) -> List[WorkflowModel]:
        """
        Get all workflows for an organization.

        Args:
            organization_id: The organization ID
        """
        async with self.async_session() as session:
            query = (
                select(WorkflowModel)
                .where(WorkflowModel.organization_id == organization_id)
                .order_by(WorkflowModel.name)
            )

            result = await session.execute(query)
            return result.scalars().all()
