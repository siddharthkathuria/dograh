import type { CallHour } from '@/client/types.gen';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

import { ChartCard } from './ChartCard';
import { formatHour, plural, WEEKDAYS } from './format';

// One hue, light to dark, by share of calls that reached a person.
const STEPS = [18, 38, 58, 78, 100];
const shade = (rate: number) => `color-mix(in oklab, var(--viz-main) ${STEPS[Math.min(4, Math.floor(rate * 5))]}%, var(--card))`;

/** Weekday by hour. A plain square is an hour with no calls, not a poor hour. */
export function BestHours({ hours, timezone }: { hours: CallHour[]; timezone: string }) {
  const called = hours.filter((cell) => cell.calls > 0);
  const byKey = new Map(called.map((cell) => [`${cell.weekday}-${cell.hour}`, cell]));
  const first = Math.min(9, ...called.map((cell) => cell.hour));
  const last = Math.max(18, ...called.map((cell) => cell.hour));
  const range = Array.from({ length: last - first + 1 }, (_, index) => first + index);
  return (
    <ChartCard
      title="When people pick up"
      description={`Share of calls that reached a person, by hour (${timezone.replaceAll('_', ' ')}).`}
      columns={['Hour', 'Calls', 'Reached a person', 'Rate']}
      rows={called.map((cell) => [`${WEEKDAYS[cell.weekday]} ${formatHour(cell.hour)}`, cell.calls, cell.connected, `${Math.round((cell.connected / cell.calls) * 100)}%`])}
    >
      <div className="overflow-x-auto pb-1">
        <div className="grid gap-0.5" style={{ gridTemplateColumns: `2.5rem repeat(${range.length}, minmax(1.25rem, 1fr))` }}>
          <span />
          {range.map((hour) => (
            <span key={hour} className="overflow-visible whitespace-nowrap text-xs text-muted-foreground">{(hour - first) % 3 === 0 ? formatHour(hour) : ''}</span>
          ))}
          {WEEKDAYS.map((day, weekday) => [
            <span key={day} className="self-center text-xs text-muted-foreground">{day}</span>,
            ...range.map((hour) => {
              const cell = byKey.get(`${weekday}-${hour}`);
              if (!cell) return <span key={`${day}-${hour}`} aria-hidden className="h-7 rounded-xs bg-muted/50" />;
              const text = `${day} ${formatHour(hour)}: ${cell.connected} of ${plural(cell.calls, 'call')} reached a person`;
              return (
                <Tooltip key={`${day}-${hour}`}>
                  <TooltipTrigger asChild>
                    <button type="button" aria-label={text} className="h-7 rounded-xs outline-offset-1 hover:outline-2 hover:outline-foreground focus-visible:outline-2 focus-visible:outline-foreground" style={{ background: shade(cell.connected / cell.calls) }} />
                  </TooltipTrigger>
                  <TooltipContent>{text}</TooltipContent>
                </Tooltip>
              );
            }),
          ])}
        </div>
      </div>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
        0%
        <span aria-hidden className="flex gap-0.5">{STEPS.map((_, index) => <span key={index} className="h-2.5 w-6 rounded-xs" style={{ background: shade(index / 5) }} />)}</span>
        100%
        <span aria-hidden className="ml-3 h-2.5 w-6 rounded-xs bg-muted/50" /> No calls
      </p>
    </ChartCard>
  );
}
