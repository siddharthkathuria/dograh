'use client';

import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { DograhAccountConnectFlow } from '@/components/model-connections/DograhAccountConnect';
import { FreeModelSetup } from '@/components/model-connections/FreeModelSetup';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export type ModelSetupChoice = 'free' | 'dograh' | 'own_keys' | 'skipped';

type ModelSetupModalProps = {
    open: boolean;
    // The installation has a Dograh key that Dograh no longer accepts.
    reconnect: boolean;
    // Called once models are ready, before the person moves on.
    onConnected: () => Promise<void> | void;
    onDone: (choice: ModelSetupChoice) => void;
    onCancel: () => void;
};

/**
 * Shown on a builder submission or call attempt: choose where agents get their
 * LLM, voice and transcription models. Every choice also runs the agent builder.
 */
export function ModelSetupModal({ open, reconnect, onConnected, onDone, onCancel }: ModelSetupModalProps) {
    const router = useRouter();
    const [connected, setConnected] = useState<'free' | 'dograh' | null>(null);
    // While a request is being saved or waits for approval, only its own controls end it.
    const [pending, setPending] = useState(false);

    const finish = (choice: ModelSetupChoice, path?: string) => {
        onDone(choice);
        if (path) router.push(path);
    };

    return <Dialog open={open} onOpenChange={next => { if (!next && !pending) onCancel(); }}>
        {/* Clicking outside must not throw away a connection in progress. */}
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]" onInteractOutside={event => event.preventDefault()}>
            <DialogHeader>
                <DialogTitle>Set up AI models</DialogTitle>
                <DialogDescription>
                    Your agents need large language models to hold a conversation.
                    Choose where this installation gets them. You can change it later on the Models page.
                </DialogDescription>
            </DialogHeader>

            {connected ? <div role="status" className="space-y-4 rounded-lg border p-5">
                <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                    <div>
                        <p className="font-medium">{connected === 'free' ? 'Free models are ready' : 'Dograh models connected'}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{connected === 'free' ? 'Test calls and the agent builder now run on them.' : 'Dograh models and the agent builder are ready to use.'}</p>
                    </div>
                </div>
                <Button onClick={() => finish(connected)}>Continue<ArrowRight className="h-4 w-4" /></Button>
            </div> : <div className="space-y-4">
                <section aria-labelledby="model-setup-free" className="space-y-3 rounded-lg border border-primary/40 p-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 id="model-setup-free" className="font-medium">Free for testing</h3>
                            <Badge variant="secondary">Start here</Badge>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">Talk to your agent in the browser at no cost.</p>
                    </div>
                    <FreeModelSetup disabled={pending} onPendingChange={setPending}
                        onReady={async () => { await onConnected(); setConnected('free'); }} />
                </section>

                <section aria-labelledby="model-setup-own-keys" className="space-y-3 rounded-lg border p-4">
                    <div>
                        <h3 id="model-setup-own-keys" className="font-medium">Your own provider keys</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Use API keys from the LLM, voice and transcription providers you already have.
                            Your LLM also runs the agent builder.
                        </p>
                    </div>
                    <Button variant="outline" disabled={pending} onClick={() => finish('own_keys', '/provider-connections/new')}>Add provider keys</Button>
                </section>

                <section aria-labelledby="model-setup-dograh" className="space-y-3 rounded-lg border p-4">
                    <div>
                        <h3 id="model-setup-dograh" className="font-medium">{reconnect ? 'Reconnect Dograh models' : 'Dograh models'}</h3>
                        <p className="mt-1 text-sm text-muted-foreground">{reconnect
                            ? "Dograh no longer accepts this installation's key. Reconnect to keep using Dograh models and the agent builder."
                            : 'Use models hosted by Dograh, the platform this app is built on. Needs a Dograh account.'}</p>
                    </div>
                    <DograhAccountConnectFlow
                        onPendingChange={setPending}
                        onConnected={async () => { setConnected('dograh'); await onConnected(); }} />
                </section>
            </div>}

            {!connected && <DialogFooter>
                <Button variant="ghost" disabled={pending} onClick={() => finish('skipped')}>Skip for now</Button>
            </DialogFooter>}
        </DialogContent>
    </Dialog>;
}
