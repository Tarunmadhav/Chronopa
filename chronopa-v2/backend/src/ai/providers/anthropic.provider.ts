import Anthropic from '@anthropic-ai/sdk';
import type { AIProvider, EventSummary, TaskSummary } from '../types';
import { buildTimeParserPrompt, buildDayScriptPrompt } from '../prompts';
import { formatTimeInTZ, getTimeOfDay } from '../utils';

export class AnthropicProvider implements AIProvider {
  readonly name = 'anthropic' as const;
  private client: Anthropic | null = null;
  private model: string;

  constructor() {
    this.model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6';
    if (process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY.startsWith('REPLACE')) {
      this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    }
  }

  isAvailable(): boolean {
    return this.client !== null;
  }

  async parseTime(input: string, referenceTime: Date, timezone: string): Promise<string> {
    if (!this.client) throw new Error('Anthropic not configured');
    const { system, user } = buildTimeParserPrompt(input, referenceTime, timezone);

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 64,
      system,
      messages: [{ role: 'user', content: user }],
    });

    const text = (response.content[0] as any).text?.trim();
    if (!text) throw new Error('Empty response from Anthropic');
    return text;
  }

  async buildDayScript(
    events: EventSummary[],
    tasks: TaskSummary[],
    userName: string,
    timezone: string
  ): Promise<string> {
    if (!this.client) throw new Error('Anthropic not configured');
    const { system, user } = buildDayScriptPrompt(events, tasks, userName, timezone);

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 512,
      system,
      messages: [{ role: 'user', content: user }],
    });

    return (response.content[0] as any).text?.trim() || buildFallbackScript(events, tasks, userName, timezone);
  }

  async chat(systemPrompt: string, userMessage: string): Promise<string> {
    if (!this.client) throw new Error('Anthropic not configured');
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 1024,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    });
    return (response.content[0] as any).text?.trim() || '';
  }
}

function buildFallbackScript(events: EventSummary[], tasks: TaskSummary[], name: string, tz: string): string {
  const greeting = `Good ${getTimeOfDay()}${name ? ', ' + name : ''}.`;
  if (!events.length && !tasks.length) return `${greeting} Your schedule is clear today.`;
  const lines = events.map(e => `At ${formatTimeInTZ(e.startTime, tz)}, ${e.title}${e.location ? ` at ${e.location}` : ''}.`);
  return `${greeting} You have ${events.length} events today. ${lines.join(' ')}`;
}