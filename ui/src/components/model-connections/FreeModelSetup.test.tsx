import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { FreeModelSetup } from './FreeModelSetup';

const mocks = vi.hoisted(() => ({ status: vi.fn(), save: vi.fn(), ready: vi.fn() }));
vi.mock('@/client/sdk.gen', () => ({ getFreeModelSetup: mocks.status, applyFreeModelSetup: mocks.save }));

const KEY = 'free-tier-test-key-0000000000';

beforeEach(() => {
    vi.resetAllMocks();
    mocks.status.mockResolvedValue({ data: { local_supported: true, local_ready: true } });
    mocks.save.mockResolvedValue({ data: {} });
});

it('saves a pasted Google key and then forgets it', async () => {
    render(<FreeModelSetup onReady={mocks.ready} />);
    const input = screen.getByLabelText('Google AI Studio key') as HTMLInputElement;
    expect(input.type).toBe('password');
    fireEvent.change(input, { target: { value: ` ${KEY}\n` } });
    fireEvent.click(screen.getByText('Use this key'));
    await waitFor(() => expect(mocks.ready).toHaveBeenCalledOnce());
    expect(mocks.save).toHaveBeenCalledWith({ body: { setup: { kind: 'google', api_key: KEY } } });
    expect(input.value).toBe('');
});

it('shows why a key was refused and keeps it for correction', async () => {
    mocks.save.mockResolvedValue({ error: { detail: 'Google did not accept this key.' } });
    render(<FreeModelSetup onReady={mocks.ready} />);
    const input = screen.getByLabelText('Google AI Studio key') as HTMLInputElement;
    fireEvent.change(input, { target: { value: KEY } });
    fireEvent.click(screen.getByText('Use this key'));
    expect((await screen.findByRole('alert')).textContent).toBe('Google did not accept this key.');
    expect(input.value).toBe(KEY);
    expect(mocks.ready).not.toHaveBeenCalled();
});

it('uses the local models without a key', async () => {
    render(<FreeModelSetup onReady={mocks.ready} />);
    fireEvent.click(await screen.findByText('Use local models'));
    await waitFor(() => expect(mocks.ready).toHaveBeenCalledOnce());
    expect(mocks.save).toHaveBeenCalledWith({ body: { setup: { kind: 'local' } } });
});

it('explains how to start local models that are not running', async () => {
    mocks.status.mockResolvedValue({ data: { local_supported: true, local_ready: false } });
    render(<FreeModelSetup onReady={mocks.ready} />);
    await screen.findByText(/start_free\.sh --local-models/);
    expect(screen.queryByText('Use local models')).toBeNull();
});
