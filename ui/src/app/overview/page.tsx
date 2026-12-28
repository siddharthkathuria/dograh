'use client';

import { Phone } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { getOverviewApiV1OrganizationsReportsOverviewGet, getWorkflowOptionsApiV1OrganizationsReportsWorkflowsGet } from '@/client/sdk.gen';
import type { CallOverviewResponse, WorkflowOption } from '@/client/types.gen';
import { PageLayout } from '@/components/layout/PageLayout';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { detailFromError } from '@/lib/apiError';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

import { AgentTable } from './components/AgentTable';
import { BestHours } from './components/BestHours';
import { DailyCalls } from './components/DailyCalls';
import { formatDay } from './components/format';
import { Outcomes } from './components/Outcomes';
import { StatTiles } from './components/StatTiles';

const RANGES = [7, 30, 90];
const LOAD_ERROR = 'Your calls could not be loaded.';

function RangePicker({ days, onChange }: { days: number; onChange: (days: number) => void }) {
  return (
    <div role="group" aria-label="Period" className="relative grid h-9 grid-cols-3 rounded-lg bg-muted p-[3px]">
      <span aria-hidden className="absolute inset-y-[3px] left-[3px] w-[calc((100%-6px)/3)] rounded-md bg-background shadow-sm transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none dark:bg-input" style={{ transform: `translateX(${RANGES.indexOf(days) * 100}%)` }} />
      {RANGES.map((range) => (
        <button key={range} type="button" aria-pressed={range === days} onClick={() => onChange(range)} className={cn('relative cursor-pointer rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring', range !== days && 'text-muted-foreground hover:text-foreground')}>
          {range} days
        </button>
      ))}
    </div>
  );
}

export default function OverviewPage() {
  const { loading: authLoading, isAuthenticated } = useAuth();
  const [days, setDays] = useState(30);
  const [workflowId, setWorkflowId] = useState('all');
  const [workflows, setWorkflows] = useState<WorkflowOption[]>([]);
  const [loaded, setLoaded] = useState<{ days: number; data: CallOverviewResponse } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    // Without the list the page still works for all agents together.
    getWorkflowOptionsApiV1OrganizationsReportsWorkflowsGet().then(({ data }) => setWorkflows(data ?? [])).catch(() => {});
  }, [authLoading, isAuthenticated]);

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getOverviewApiV1OrganizationsReportsOverviewGet({
          signal: controller.signal,
          query: { days, workflow_id: workflowId === 'all' ? undefined : Number(workflowId), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
        });
        if (controller.signal.aborted) return;
        if (response.data) setLoaded({ days, data: response.data });
        else setError(detailFromError(response.error, LOAD_ERROR));
      } catch {
        if (!controller.signal.aborted) setError(LOAD_ERROR);
      }
      if (!controller.signal.aborted) setLoading(false);
    };
    load();
    return () => controller.abort();
  }, [authLoading, isAuthenticated, days, workflowId, attempt]);

  const data = loaded?.data;
  return (
    <PageLayout
      title="Overview"
      description={data ? `${formatDay(data.start_date)} to ${formatDay(data.end_date)}. Phone and web calls, without test chats.` : 'How your agents’ calls are going.'}
      actions={<>
        <RangePicker days={days} onChange={setDays} />
        {workflows.length > 1 && (
          <Select value={workflowId} onValueChange={setWorkflowId}>
            <SelectTrigger aria-label="Agent" className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All agents</SelectItem>
              {workflows.map((workflow) => <SelectItem key={workflow.id} value={String(workflow.id)}>{workflow.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </>}
    >
      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5">
          <p>{error}</p>
          <Button variant="outline" onClick={() => setAttempt((value) => value + 1)}>Try again</Button>
        </div>
      ) : !loaded || !data ? (
        <div role="status" aria-label="Loading calls" className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{RANGES.concat(0).map((key) => <Skeleton key={key} className="h-28 rounded-xl" />)}</div>
          <Skeleton className="h-96 rounded-xl" />
        </div>
      ) : data.totals.calls === 0 ? (
        <section className="rounded-2xl border border-dashed px-6 py-16 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-booth text-ink"><Phone className="size-5" aria-hidden /></span>
          <h2 className="mt-5 text-xl font-semibold">No calls in the last {loaded.days} days</h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">
            {workflows.length ? 'Open an agent and call it from your browser. The call shows up here when it ends.' : 'Describe what you want the phone answered for, and your first agent is ready to try.'}
          </p>
          <Button asChild className="mt-6"><Link href={workflows.length ? '/workflow' : '/workflow/create'}>{workflows.length ? 'Go to your agents' : 'Create an agent'}</Link></Button>
        </section>
      ) : (
        <div aria-busy={loading} className={cn('space-y-6 transition-opacity duration-200', loading && 'opacity-60')}>
          <StatTiles totals={data.totals} previous={data.previous_totals} days={loaded.days} />
          <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
            <DailyCalls daily={data.daily} />
            <Outcomes outcomes={data.outcomes} calls={data.totals.calls} />
          </div>
          <BestHours hours={data.hours} timezone={data.timezone} />
          <AgentTable agents={data.agents} agentCount={data.agent_count} />
        </div>
      )}
    </PageLayout>
  );
}
