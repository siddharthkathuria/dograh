import type { CallOutcome } from '@/client/types.gen';

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const OUTCOME_LABELS: Record<CallOutcome['outcome'], string> = {
  talked: 'Talked to someone',
  voicemail: 'Voicemail',
  no_answer: 'No answer',
  busy: 'Busy',
  failed: 'Failed',
  not_connected: 'Not connected',
  in_progress: 'In progress',
};

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null) return '–';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours) return `${hours.toLocaleString()}h ${minutes}m`;
  return minutes ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

export const formatRate = (rate: number | null | undefined) => (rate == null ? '–' : `${rate}%`);

export function formatHour(hour: number): string {
  return `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'}`;
}

/** A calendar date from the API, which has no time or timezone. */
export function formatDay(date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
}

export function plural(count: number, noun: string): string {
  return `${count.toLocaleString()} ${noun}${count === 1 ? '' : 's'}`;
}
