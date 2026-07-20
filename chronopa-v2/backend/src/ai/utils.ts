import type { EventSummary, TaskSummary } from './types';

export function getTimeOfDay(): string {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

export function formatTimeInTZ(date: Date, timezone: string): string {
  try {
    return date.toLocaleTimeString('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  }
}

export function buildFallbackScript(
  events: EventSummary[],
  tasks: TaskSummary[],
  name: string,
  timezone: string
): string {
  const greeting = `Good ${getTimeOfDay()}${name ? ', ' + name : ''}.`;
  if (!events.length && !tasks.length) {
    return `${greeting} Your schedule is clear today. Enjoy the free time.`;
  }
  const eventLines = events
    .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
    .map(e => `At ${formatTimeInTZ(e.startTime, timezone)}, ${e.title}${e.location ? ` at ${e.location}` : ''}.`);
  const highTasks = tasks.filter(t => t.priority === 'high');
  const taskLines = highTasks.map(t => `High priority: ${t.title}.`);
  return [greeting, `You have ${events.length} event${events.length !== 1 ? 's' : ''} today.`, ...eventLines, ...taskLines].join(' ');
}

export function parseISOSafe(text: string): Date | null {
  // Extract ISO date from text (handles cases where model adds extra words)
  const isoMatch = text.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/);
  if (!isoMatch) return null;
  const d = new Date(isoMatch[0]);
  return isNaN(d.getTime()) ? null : d;
}