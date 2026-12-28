from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from api.db.models import UserModel
from api.services.authz.context import require
from api.services.authz.permissions import Perm
from api.services.reports import DailyReportService
from api.services.reports.call_overview import get_call_overview

router = APIRouter(prefix="/organizations/reports")


class DailyReportResponse(BaseModel):
    date: str
    timezone: str
    workflow_id: Optional[int]
    metrics: Dict[str, int]
    disposition_distribution: List[Dict[str, Any]]
    call_duration_distribution: List[Dict[str, Any]]


class WorkflowOption(BaseModel):
    id: int
    name: str


class WorkflowRunDetail(BaseModel):
    phone_number: str
    disposition: str
    duration_seconds: float
    workflow_id: int
    run_id: int
    workflow_name: str
    created_at: str


class CallTotals(BaseModel):
    calls: int
    # Calls in which the agent and a person were on the line.
    connected: int
    # Percentage of the calls that have ended. None before any has.
    connect_rate: Optional[float]
    total_seconds: int
    average_seconds: Optional[int]


class CallDay(BaseModel):
    date: str
    calls: int
    connected: int


class CallHour(BaseModel):
    weekday: int
    hour: int
    calls: int
    connected: int


class CallOutcome(BaseModel):
    outcome: Literal[
        "talked",
        "voicemail",
        "no_answer",
        "busy",
        "failed",
        "not_connected",
        "in_progress",
    ]
    calls: int


class AgentCallTotals(CallTotals):
    workflow_id: int
    name: str


class CallOverviewResponse(BaseModel):
    timezone: str
    start_date: str
    end_date: str
    totals: CallTotals
    previous_totals: CallTotals
    daily: List[CallDay]
    outcomes: List[CallOutcome]
    hours: List[CallHour]
    agents: List[AgentCallTotals]
    agent_count: int


@router.get("/overview", response_model=CallOverviewResponse)
async def get_overview(
    days: int = Query(30, ge=1, le=90, description="Days to include, today included"),
    workflow_id: Optional[int] = Query(None, description="Only this agent's calls"),
    timezone: Optional[str] = Query(
        None, description="IANA timezone to use when the workspace has none"
    ),
    user: UserModel = Depends(require(Perm.CALLS_READ)),
) -> CallOverviewResponse:
    """Phone and web calls of the last days, beside the same number of days before."""
    if not user.selected_organization_id:
        raise HTTPException(status_code=400, detail="No organization selected")
    return CallOverviewResponse(
        **await get_call_overview(
            user.selected_organization_id,
            days=days,
            workflow_id=workflow_id,
            fallback_timezone=timezone,
        )
    )


@router.get("/daily", response_model=DailyReportResponse)
async def get_daily_report(
    date: str = Query(..., description="Date in YYYY-MM-DD format"),
    timezone: str = Query(..., description="IANA timezone (e.g., 'America/New_York')"),
    workflow_id: Optional[int] = Query(
        None, description="Optional workflow ID to filter by"
    ),
    user: UserModel = Depends(require(Perm.CALLS_READ)),
) -> DailyReportResponse:
    """
    Get daily report for the specified date and timezone.
    If workflow_id is provided, filters results to that specific workflow.
    If workflow_id is None, includes all workflows for the organization.
    """
    if not user.selected_organization_id:
        raise HTTPException(status_code=400, detail="No organization selected")

    # Validate date format
    try:
        datetime.strptime(date, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(
            status_code=400, detail="Invalid date format. Use YYYY-MM-DD"
        )

    report_service = DailyReportService()

    try:
        report = await report_service.get_daily_report(
            organization_id=user.selected_organization_id,
            date=date,
            timezone=timezone,
            workflow_id=workflow_id,
        )
        return DailyReportResponse(**report)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/workflows", response_model=List[WorkflowOption])
async def get_workflow_options(
    user: UserModel = Depends(require(Perm.WORKFLOWS_READ)),
) -> List[WorkflowOption]:
    """
    Get all workflows for the user's organization.
    Used to populate the workflow selector dropdown in the reports page.
    """
    if not user.selected_organization_id:
        raise HTTPException(status_code=400, detail="No organization selected")

    report_service = DailyReportService()

    workflows = await report_service.get_workflows_for_organization(
        organization_id=user.selected_organization_id
    )

    return [WorkflowOption(**w) for w in workflows]


@router.get("/daily/runs", response_model=List[WorkflowRunDetail])
async def get_daily_runs_detail(
    date: str = Query(..., description="Date in YYYY-MM-DD format"),
    timezone: str = Query(..., description="IANA timezone (e.g., 'America/New_York')"),
    workflow_id: Optional[int] = Query(
        None, description="Optional workflow ID to filter by"
    ),
    user: UserModel = Depends(require(Perm.CALLS_READ)),
) -> List[WorkflowRunDetail]:
    """
    Get detailed workflow runs for the specified date.
    Used for CSV export functionality.
    """
    if not user.selected_organization_id:
        raise HTTPException(status_code=400, detail="No organization selected")

    # Validate date format
    try:
        datetime.strptime(date, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(
            status_code=400, detail="Invalid date format. Use YYYY-MM-DD"
        )

    report_service = DailyReportService()

    try:
        runs = await report_service.get_daily_runs_detail(
            organization_id=user.selected_organization_id,
            date=date,
            timezone=timezone,
            workflow_id=workflow_id,
        )
        return [WorkflowRunDetail(**run) for run in runs]
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
