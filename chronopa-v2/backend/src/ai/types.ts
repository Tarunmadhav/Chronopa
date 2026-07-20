export interface AIProvider {
  name: 'anthropic' | 'gemini' | 'nvidia';
  isAvailable(): boolean;

  /**
   * Parse a natural language time expression into an ISO timestamp.
   * @param input - e.g. "in 30 minutes", "tomorrow morning", "next Monday at 9"
   * @param referenceTime - current time (for relative expressions)
   * @param timezone - IANA timezone string, e.g. "Asia/Kolkata"
   * @returns ISO 8601 datetime string
   */
  parseTime(input: string, referenceTime: Date, timezone: string): Promise<string>;

  /**
   * Build a natural language day briefing script for TTS.
   * @param events - today's events sorted by start time
   * @param tasks - high-priority tasks due today
   * @param userName - user's display name
   * @param timezone - IANA timezone
   * @returns plain text string ready for Text-to-Speech
   */
  buildDayScript(
    events: EventSummary[],
    tasks: TaskSummary[],
    userName: string,
    timezone: string
  ): Promise<string>;

  /**
   * General chat completion for future PA features.
   */
  chat(systemPrompt: string, userMessage: string): Promise<string>;
}

export interface EventSummary {
  title: string;
  startTime: Date;
  location?: string;
}

export interface TaskSummary {
  title: string;
  priority: 'high' | 'medium' | 'low';
}

export type ProviderName = 'anthropic' | 'gemini' | 'nvidia';