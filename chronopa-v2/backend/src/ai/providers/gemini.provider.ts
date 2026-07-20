import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';
import type { AIProvider, EventSummary, TaskSummary } from '../types';
import { buildTimeParserPrompt, buildDayScriptPrompt } from '../prompts';
import { buildFallbackScript } from '../utils';

export class GeminiProvider implements AIProvider {
  readonly name = 'gemini' as const;
  private model: GenerativeModel | null = null;
  private modelName: string;

  constructor() {
    this.modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    if (process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.startsWith('REPLACE')) {
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      this.model = genAI.getGenerativeModel({ model: this.modelName });
    }
  }

  isAvailable(): boolean {
    return this.model !== null;
  }

  async parseTime(input: string, referenceTime: Date, timezone: string): Promise<string> {
    if (!this.model) throw new Error('Gemini not configured');
    const { system, user } = buildTimeParserPrompt(input, referenceTime, timezone);

    const result = await this.model.generateContent({
      systemInstruction: system,
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { maxOutputTokens: 64, temperature: 0 },
    });

    const text = result.response.text()?.trim();
    if (!text) throw new Error('Empty response from Gemini');
    return text;
  }

  async buildDayScript(
    events: EventSummary[],
    tasks: TaskSummary[],
    userName: string,
    timezone: string
  ): Promise<string> {
    if (!this.model) throw new Error('Gemini not configured');
    const { system, user } = buildDayScriptPrompt(events, tasks, userName, timezone);

    const result = await this.model.generateContent({
      systemInstruction: system,
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { maxOutputTokens: 512, temperature: 0.3 },
    });

    return result.response.text()?.trim() || buildFallbackScript(events, tasks, userName, timezone);
  }

  async chat(systemPrompt: string, userMessage: string): Promise<string> {
    if (!this.model) throw new Error('Gemini not configured');
    const result = await this.model.generateContent({
      systemInstruction: systemPrompt,
      contents: [{ role: 'user', parts: [{ text: userMessage }] }],
      generationConfig: { maxOutputTokens: 1024, temperature: 0.7 },
    });
    return result.response.text()?.trim() || '';
  }
}