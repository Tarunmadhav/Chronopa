import type { EventSummary, TaskSummary } from './types';
import { formatTimeInTZ, getTimeOfDay } from './utils';

export function buildTimeParserPrompt(
  input: string,
  referenceTime: Date,
  timezone: string
): { system: string; user: string } {
  return {
    system: `You are a precise time parser. Given a natural language time expression and context, return ONLY a valid ISO 8601 datetime string. No explanation. No markdown. No other text whatsoever. Just the ISO string.

Rules:
- Reference time: ${referenceTime.toISOString()}
- User timezone: ${timezone}
- "morning" = 09:00 local time
- "afternoon" = 14:00 local time
- "evening" / "tonight" = 20:00 local time
- "night" = 21:00 local time
- If ambiguous between AM and PM, prefer the next future occurrence
- If the parsed time is in the past, add 24 hours

Examples:
- "in 30 minutes" → ${new Date(referenceTime.getTime() + 30 * 60000).toISOString()}
- "in 2 hours" → ${new Date(referenceTime.getTime() + 2 * 3600000).toISOString()}`,
    user: input,
  };
}

export function buildDayScriptPrompt(
  events: EventSummary[],
  tasks: TaskSummary[],
  userName: string,
  timezone: string
): { system: string; user: string } {
  const eventData = events.map(e => ({
    time: formatTimeInTZ(e.startTime, timezone),
    title: e.title,
    location: e.location || null,
  }));

  const highPriorityTasks = tasks.filter(t => t.priority === 'high');

  return {
    system: `You are ChronoPA, a personal assistant. Generate a natural, friendly spoken briefing for the user's day.
Keep it concise and conversational — as if spoken aloud. Use the user's name.
Start with an appropriate time-of-day greeting (it is currently ${getTimeOfDay()}).
Mention all events in chronological order. Mention high-priority tasks at the end.
Plain text only — no markdown, no bullets, no headers. Speak naturally.`,
    user: JSON.stringify({ name: userName, events: eventData, highPriorityTasks: highPriorityTasks.map(t => t.title) }),
  };
}