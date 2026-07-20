import { aiRouter } from '../ai/router';

export class PAService {

  // Parse natural language time expression -> ISO timestamp
  async parseNaturalTime(input: string, referenceTime: Date, timezone: string): Promise<Date> {
    return aiRouter.parseTime(input, referenceTime, timezone);
  }

  // Build today's voice briefing script
  async buildTodayScript(events: any[], tasks: any[], userName: string, timezone: string): Promise<string> {
    const eventSummaries = events.map(e => ({
      title: e.title,
      startTime: new Date(e.start_time),
      location: e.location
    }));
    const taskSummaries = tasks.map(t => ({
      title: t.title,
      priority: t.priority as 'high' | 'medium' | 'low'
    }));
    return aiRouter.buildDayScript(eventSummaries, taskSummaries, userName, timezone);
  }

  // Handle check-in response and determine next action
  async processCheckinResponse(
    reminderId: string,
    response: 'done' | 'snooze' | 'skip',
    naturalInput?: string,
    timezone?: string
  ): Promise<{ nextFireAt?: Date; confirmationText: string }> {
    if (response === 'done') {
      return { confirmationText: 'Great job! Task marked as complete.' };
    }
    if (response === 'skip') {
      return { confirmationText: 'Reminder dismissed.' };
    }
    if (response === 'snooze' && naturalInput) {
      const nextFireAt = await aiRouter.parseTime(naturalInput, new Date(), timezone || 'UTC');
      const timeStr = new Date(nextFireAt).toLocaleTimeString('en-US', {
        timeZone: timezone || 'UTC',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
      return { nextFireAt, confirmationText: `Got it. I'll remind you at ${timeStr}.` };
    }
    // Default snooze: 30 minutes
    const nextFireAt = new Date(Date.now() + 30 * 60 * 1000);
    return { nextFireAt, confirmationText: 'I will remind you in 30 minutes.' };
  }
}

export const paService = new PAService();