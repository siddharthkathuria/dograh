'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import type { CallDay } from '@/client/types.gen';

import { ChartCard } from './ChartCard';
import { formatDay } from './format';

const SERIES = [
  { key: 'connected', label: 'Reached a person', color: 'var(--viz-main)' },
  { key: 'other', label: 'Did not', color: 'var(--viz-context)' },
] as const;

type Row = CallDay & { other: number };

function DayTooltip({ active, payload }: { active?: boolean; payload?: { payload: Row }[] }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <p className="font-medium">{formatDay(row.date, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
      {SERIES.map((series) => (
        <p key={series.key} className="mt-1 flex items-center gap-2">
          <span aria-hidden className="size-2 rounded-xs" style={{ background: series.color }} />
          <span className="text-muted-foreground">{series.label}</span>
          <span className="ml-auto pl-4 font-medium tabular-nums">{row[series.key].toLocaleString()}</span>
        </p>
      ))}
    </div>
  );
}

export function DailyCalls({ daily }: { daily: CallDay[] }) {
  const data: Row[] = daily.map((day) => ({ ...day, other: day.calls - day.connected }));
  return (
    <ChartCard
      title="Calls per day"
      columns={['Day', 'Calls', 'Reached a person']}
      rows={daily.map((day) => [formatDay(day.date), day.calls, day.connected])}
    >
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        {SERIES.map((series) => (
          <li key={series.key} className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-xs" style={{ background: series.color }} />{series.label}
          </li>
        ))}
      </ul>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="date" tickFormatter={(date) => formatDay(date)} minTickGap={28} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
          <YAxis allowDecimals={false} width={36} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
          <Tooltip content={<DayTooltip />} cursor={{ fill: 'var(--muted)', opacity: 0.6 }} />
          <Bar dataKey="connected" stackId="calls" fill="var(--viz-main)" stroke="var(--card)" strokeWidth={1} maxBarSize={28} isAnimationActive={false} />
          <Bar dataKey="other" stackId="calls" fill="var(--viz-context)" stroke="var(--card)" strokeWidth={1} maxBarSize={28} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
