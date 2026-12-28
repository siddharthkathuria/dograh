import type { CallTotals } from '@/client/types.gen';
import { Card } from '@/components/ui/card';

import { CountUp } from './CountUp';
import { formatDuration, formatRate } from './format';

const whole = (value: number) => Math.round(value).toLocaleString();
const duration = (value: number) => formatDuration(Math.round(value));
const rate = (value: number) => formatRate(Math.round(value * 10) / 10);

export function StatTiles({ totals, previous, days }: { totals: CallTotals; previous: CallTotals; days: number }) {
  const tiles = [
    { label: 'Calls', value: totals.calls, before: previous.calls, format: whole },
    { label: 'Reached a person', value: totals.connect_rate, before: previous.connect_rate, format: rate },
    { label: 'Average conversation', value: totals.average_seconds, before: previous.average_seconds, format: duration },
    { label: 'Time on calls', value: totals.total_seconds, before: previous.total_seconds, format: duration },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {tiles.map((tile) => (
        <Card key={tile.label} className="gap-1 px-4 py-4 sm:px-5">
          <dt className="text-sm text-muted-foreground">{tile.label}</dt>
          <dd className="font-display text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
            {tile.value == null ? '–' : <CountUp value={tile.value} format={tile.format} />}
          </dd>
          <dd className="text-xs text-muted-foreground">
            {tile.before == null || previous.calls === 0
              ? `No calls in the ${days} days before`
              : `${tile.format(tile.before)} in the ${days} days before`}
          </dd>
        </Card>
      ))}
    </dl>
  );
}
