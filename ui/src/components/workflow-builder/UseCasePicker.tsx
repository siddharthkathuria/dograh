import { Check } from 'lucide-react';

import { USE_CASES, type UseCase } from '@/constants/useCases';
import { cn } from '@/lib/utils';

/** Ready descriptions for a new agent. Picking one fills the box; nothing is sent. */
export function UseCasePicker({ selected, disabled, onPick }: { selected?: string; disabled: boolean; onPick: (useCase: UseCase) => void }) {
    return <section aria-labelledby="use-cases" className="mt-10">
        <h2 id="use-cases" className="text-base font-medium">Start from a job</h2>
        <p className="mt-1 text-sm text-muted-foreground">Pick one to fill in the description, then change it to fit your business.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {USE_CASES.map(useCase => {
                const active = useCase.id === selected;
                return <li key={useCase.id}>
                    <button type="button" aria-pressed={active} disabled={disabled} onClick={() => onPick(useCase)}
                        className={cn('flex h-full w-full cursor-pointer items-start justify-between gap-3 rounded-xl border bg-card p-4 text-left transition duration-200 hover:border-foreground/40 active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta disabled:opacity-60 motion-reduce:active:scale-100', active && 'border-cta hover:border-cta')}>
                        <span>
                            <span className="block text-sm font-medium">{useCase.title}</span>
                            <span className="mt-1 block text-sm leading-5 text-muted-foreground">{useCase.summary}</span>
                        </span>
                        <Check aria-hidden className={cn('size-4 shrink-0 text-cta transition duration-200', active ? 'scale-100 opacity-100' : 'scale-50 opacity-0')} />
                    </button>
                </li>;
            })}
        </ul>
    </section>;
}
