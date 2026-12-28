import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import OverviewPage from './page';

const mocks = vi.hoisted(() => ({ overview: vi.fn(), workflows: vi.fn() }));
vi.mock('@/client/sdk.gen', () => ({
  getOverviewApiV1OrganizationsReportsOverviewGet: mocks.overview,
  getWorkflowOptionsApiV1OrganizationsReportsWorkflowsGet: mocks.workflows,
}));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ loading: false, isAuthenticated: true }) }));

const totals = { calls: 4, connected: 3, connect_rate: 75, total_seconds: 600, average_seconds: 190 };
const none = { calls: 0, connected: 0, connect_rate: null, total_seconds: 0, average_seconds: null };
const overview = {
  timezone: 'Asia/Kolkata', start_date: '2026-12-22', end_date: '2026-12-28', totals, previous_totals: none,
  daily: [{ date: '2026-12-28', calls: 4, connected: 3 }],
  outcomes: [{ outcome: 'talked', calls: 3 }, { outcome: 'busy', calls: 1 }],
  hours: [{ weekday: 0, hour: 20, calls: 4, connected: 3 }],
  agents: [{ workflow_id: 7, name: 'Clinic reception', ...totals }], agent_count: 1,
};

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.clearAllMocks();
  mocks.overview.mockResolvedValue({ data: overview });
  mocks.workflows.mockResolvedValue({ data: [{ id: 7, name: 'Clinic reception' }] });
});

it('shows totals, outcomes, hours and agents for the period', async () => {
  render(<OverviewPage />);
  expect(await screen.findByRole('link', { name: 'Clinic reception' })).toBeTruthy();
  expect(mocks.overview.mock.calls[0][0].query.days).toBe(30);
  expect(screen.getAllByText('No calls in the 30 days before')).toHaveLength(4);
  expect(screen.getByRole('button', { name: 'Mon 8 pm: 3 of 4 calls reached a person' })).toBeTruthy();
  fireEvent.click(screen.getAllByRole('button', { name: 'Show table' })[0]);
  expect(within(screen.getByRole('table', { name: 'Calls per day' })).getAllByRole('row')).toHaveLength(2);
});

it('loads another period', async () => {
  render(<OverviewPage />);
  fireEvent.click(await screen.findByRole('button', { name: '7 days' }));
  await waitFor(() => expect(mocks.overview.mock.calls.at(-1)?.[0].query.days).toBe(7));
});

it('points to a first agent when there is none', async () => {
  mocks.overview.mockResolvedValue({ data: { ...overview, totals: none, agents: [], agent_count: 0 } });
  mocks.workflows.mockResolvedValue({ data: [] });
  render(<OverviewPage />);
  expect((await screen.findByRole('link', { name: 'Create an agent' })).getAttribute('href')).toBe('/workflow/create');
});

it('says when calls cannot be loaded and tries again', async () => {
  mocks.overview.mockResolvedValueOnce({ error: { detail: 'You cannot view reports' } });
  render(<OverviewPage />);
  expect((await screen.findByRole('alert')).textContent).toContain('You cannot view reports');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('By agent')).toBeTruthy();
});
