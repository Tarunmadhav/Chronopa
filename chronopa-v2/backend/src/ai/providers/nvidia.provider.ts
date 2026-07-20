import OpenAI from 'openai';
import type { AIProvider, EventSummary, TaskSummary } from '../types';
import { buildTimeParserPrompt, buildDayScriptPrompt } from '../prompts';
import { buildFallbackScript } from '../utils';

// NVIDIA NIM exposes an OpenAI-compatible API endpoint.
// We point the OpenAI SDK at NVIDIA's base URL with an NVIDIA API key.
export class NvidiaProvider implements AIProvider {
  readonly name = 'nvidia' as const;
  private client: OpenAI | null = null;
  private model: string;

  constructor() {
    this.model = process.env.NVIDIA_MODEL || 'meta/llama-3.1-70b-instruct';
    const baseURL = process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1';

    if (process.env.NVIDIA_API_KEY && !process.env.NVIDIA_API_KEY.startsWith('REPLACE')) {
      this.client = new OpenAI({
        apiKey: process.env.NVIDIA_API_KEY,
        baseURL,
      });
    }
  }

  isAvailable(): boolean {
    return this.client !== null;
  }

  async parseTime(input: string, referenceTime: Date, timezone: string): Promise<string> {
    if (!this.client) throw new Error('NVIDIA NIM not configured');
    const { system, user } = buildTimeParserPrompt(input, referenceTime, timezone);

    const completion = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      max_tokens: 64,
      temperature: 0,
    });

    const text = completion.choices[0]?.message?.content?.trim();
    if (!text) throw new Error('Empty response from NVIDIA NIM');
    return text;
  }

  async buildDayScript(
    events: EventSummary[],
    tasks: TaskSummary[],
    userName: string,
    timezone: string
  ): Promise<string> {
    if (!this.client) throw new Error('NVIDIA NIM not configured');
    const { system, user } = buildDayScriptPrompt(events, tasks, userName, timezone);

    const completion = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      max_tokens: 512,
      temperature: 0.3,
    });

    return completion.choices[0]?.message?.content?.trim()
      || buildFallbackScript(events, tasks, userName, timezone);
  }

  async chat(systemPrompt: string, userMessage: string): Promise<string> {
    if (!this.client) throw new Error('NVIDIA NIM not configured');
    const completion = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      max_tokens: 1024,
      temperature: 0.7,
    });
    return completion.choices[0]?.message?.content?.trim() || '';
  }
}