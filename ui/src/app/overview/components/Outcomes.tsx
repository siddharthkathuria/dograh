import type { CallOutcome } from '@/client/types.gen';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { OUTCOME_LABELS } from './format';

/** Every bar carries its own number, so it needs no tooltip or table. */
export function Outcomes({ outcomes, calls }: { outcomes: CallOutcome[]; calls: number }) {
  const most = Math.max(1, ...outcomes.map((item) => item.calls));
  return (
    <Card className="min-w-0">
      <CardHeader><CardTitle>How calls ended</CardTitle></CardHeader>
      <CardContent>
        <ul className="space-y-4">
          {outcomes.filter((item) => item.calls > 0).map((item) => (
            <li key={item.outcome}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span>{OUTCOME_LABELS[item.outcome]}</span>
                <span className="tabular-nums">
                  <span className="font-medium">{item.calls.toLocaleString()}</span>
                  <span className="ml-2 inline-block w-10 text-right text-muted-foreground">{Math.round((item.calls / calls) * 100)}%</span>
                </span>
              </div>
              <div className="mt-1.5 h-2">
                <div
                  className="h-full origin-left rounded-r-sm transition-[width] duration-500 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none"
                  style={{ width: `${(item.calls / most) * 100}%`, background: item.outcome === 'talked' ? 'var(--viz-main)' : 'var(--viz-context)' }}
                />
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
