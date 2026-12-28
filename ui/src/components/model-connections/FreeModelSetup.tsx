'use client';

import { ExternalLink, Laptop } from 'lucide-react';
import { type FormEvent, useEffect, useId, useState } from 'react';

import { applyFreeModelSetup, getFreeModelSetup } from '@/client/sdk.gen';
import type { FreeSetupRequest, FreeSetupStatus } from '@/client/types.gen';
import { PageSection } from '@/components/layout/PageLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { detailFromError } from '@/lib/apiError';

type Kind = FreeSetupRequest['setup']['kind'];

type FreeModelSetupProps = {
    onReady: () => Promise<void> | void;
    // True while a setup is being saved.
    onPendingChange?: (pending: boolean) => void;
    disabled?: boolean;
};

/**
 * Set up every model an agent needs at no cost: one Google AI Studio key on
 * its free tier, or open models running on this computer.
 */
export function FreeModelSetup({ onReady, onPendingChange, disabled = false }: FreeModelSetupProps) {
    const id = useId();
    const [apiKey, setApiKey] = useState('');
    const [saving, setSaving] = useState<Kind | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [local, setLocal] = useState<FreeSetupStatus | null>(null);

    useEffect(() => {
        let current = true;
        // Without an answer the local choice stays hidden; the key still works.
        void getFreeModelSetup().then(response => { if (current && response.data) setLocal(response.data); }).catch(() => undefined);
        return () => { current = false; };
    }, []);

    const save = async (setup: FreeSetupRequest['setup']) => {
        setSaving(setup.kind); setError(null); onPendingChange?.(true);
        try {
            const response = await applyFreeModelSetup({ body: { setup } });
            if (response.error) throw new Error(detailFromError(response.error, 'Could not save this setup'));
            setApiKey('');
            await onReady();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Could not save this setup');
        } finally {
            setSaving(null); onPendingChange?.(false);
        }
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        void save({ kind: 'google', api_key: apiKey.trim() });
    };

    const busy = disabled || saving !== null;
    return <div className="space-y-4">
        <form onSubmit={submit} className="space-y-2">
            <Label htmlFor={`${id}-key`}>Google AI Studio key</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
                <Input id={`${id}-key`} type="password" autoComplete="off" spellCheck={false} required minLength={20} className="h-11 sm:flex-1"
                    value={apiKey} aria-describedby={`${id}-help`} aria-invalid={error ? true : undefined}
                    onChange={event => { setApiKey(event.target.value); setError(null); }} />
                <Button type="submit" className="h-11" disabled={busy || !apiKey.trim()}>{saving === 'google' ? 'Checking key…' : 'Use this key'}</Button>
            </div>
            <div id={`${id}-help`} className="space-y-1 text-sm text-muted-foreground">
                <p><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">Create a key in Google AI Studio<ExternalLink className="h-3 w-3" /></a> and
                    check that its project says Free tier. While billing is off, Google cannot charge you. Calls stop when the daily free limit is reached.</p>
                <p>Google may use free-tier conversations to improve its products, so don&apos;t use real customer details.</p>
            </div>
        </form>

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        {local?.local_supported && <div className="flex flex-col justify-between gap-3 border-t pt-4 sm:flex-row sm:items-center">
            <p className="flex gap-2 text-sm text-muted-foreground">
                <Laptop className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{local.local_ready
                    ? 'Or use the small open models running on this computer. No key, nothing leaves it. English only, with simpler answers.'
                    : 'Or run small open models on this computer, with no key. Start the app with ./scripts/start_free.sh --local-models, then wait for them to download.'}</span>
            </p>
            {local.local_ready && <Button type="button" variant="outline" className="h-11 shrink-0" disabled={busy} onClick={() => void save({ kind: 'local' })}>
                {saving === 'local' ? 'Setting up…' : 'Use local models'}
            </Button>}
        </div>}
    </div>;
}

/** The Models page section, shown while the workspace has nothing to run on. */
export function FreeModelSetupSection({ onReady }: { onReady: FreeModelSetupProps['onReady'] }) {
    return <PageSection title="Free for testing" description="Try agents in the browser at no cost. One step sets up the voice, the conversation and the agent builder.">
        <FreeModelSetup onReady={onReady} />
    </PageSection>;
}
