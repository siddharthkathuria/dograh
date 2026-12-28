import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { LandingPage } from './LandingPage';

let reducedMotion = false;

beforeEach(() => {
  reducedMotion = false;
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const hidden = () => within(screen.getByRole('tabpanel')).getAllByRole('listitem').filter((line) => line.className.includes('opacity-0'));

it('offers an account only where the installation takes new ones', () => {
  const { rerender } = render(<LandingPage signInHref="/auth/login" signUpHref="/auth/signup" />);
  expect(screen.getByRole('link', { name: 'Create account' }).getAttribute('href')).toBe('/auth/signup');
  rerender(<LandingPage signInHref="/auth/login" />);
  expect(screen.queryByRole('link', { name: 'Create account' })).toBeNull();
  for (const link of screen.getAllByRole('link', { name: 'Sign in' })) expect(link.getAttribute('href')).toBe('/auth/login');
});

it('plays a sample call line by line when its tab is chosen', () => {
  render(<LandingPage signInHref="/auth/login" />);
  expect(hidden()).toHaveLength(0);
  fireEvent.click(screen.getByRole('tab', { name: 'Restaurant' }));
  expect(hidden()).toHaveLength(5);
  for (let tick = 0; tick < 40; tick += 1) act(() => { vi.advanceTimersByTime(250); });
  expect(hidden()).toHaveLength(0);
  expect(screen.getByText('Call ended')).toBeTruthy();
});

it('shows the whole call at once with reduced motion', () => {
  reducedMotion = true;
  render(<LandingPage signInHref="/auth/login" />);
  fireEvent.click(screen.getByRole('tab', { name: 'Shop' }));
  expect(hidden()).toHaveLength(0);
});
