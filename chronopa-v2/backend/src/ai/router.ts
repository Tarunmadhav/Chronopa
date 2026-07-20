import type { AIProvider, ProviderName, EventSummary, TaskSummary } from './types';
import { AnthropicProvider } from './providers/anthropic.provider';
import { GeminiProvider } from './providers/gemini.provider';
import { NvidiaProvider } from './providers/nvidia.provider';
import { parseISOSafe, buildFallbackScript } from './utils';
import fs from 'fs';
import path from 'path';

class AIRouter {
  private providers: Map<ProviderName, AIProvider>;
  private activeProvider: ProviderName;
  private fallbackChain: ProviderName[];
  private timeoutMs: number;

  constructor() {
    // Initialize all providers (each checks its own API key)
    this.providers = new Map<ProviderName, AIProvider>([
      ['anthropic', new AnthropicProvider()],
      ['gemini', new GeminiProvider()],
      ['nvidia', new NvidiaProvider()],
    ]);

    // Active provider from env
    this.activeProvider = (process.env.AI_PROVIDER as ProviderName) || 'gemini';

    // Fallback chain from env
    const chainEnv = process.env.AI_FALLBACK_CHAIN || 'gemini,anthropic,nvidia';
    this.fallbackChain = chainEnv.split(',').map(s => s.trim() as ProviderName);

    this.timeoutMs = parseInt(process.env.AI_TIMEOUT_MS || '8000', 10);

    this.logStatus();
  }

  private logStatus(): void {
    const available = [...this.providers.entries()]
      .filter(([, p]) => p.isAvailable())
      .map(([name]) => name);
    const unavailable = [...this.providers.entries()]
      .filter(([, p]) => !p.isAvailable())
      .map(([name]) => name);

    console.log(`[AIRouter] Active: ${this.activeProvider}`);
    console.log(`[AIRouter] Available: ${available.join(', ') || 'none'}`);
    if (unavailable.length) {
      console.log(`[AIRouter] Not configured: ${unavailable.join(', ')} (missing API keys in .env)`);
    }
  }

  /** Switch active provider at runtime */
  setProvider(name: ProviderName): void {
    if (!this.providers.has(name)) throw new Error(`Unknown provider: ${name}`);
    const provider = this.providers.get(name)!;
    if (!provider.isAvailable()) throw new Error(`Provider ${name} is not configured — add API key to .env`);
    this.activeProvider = name;
    console.log(`[AIRouter] Switched to: ${name}`);
  }

  getActiveProvider(): ProviderName {
    return this.activeProvider;
  }

  getProviderStatus(): Record<ProviderName, { available: boolean; active: boolean }> {
    return Object.fromEntries(
      [...this.providers.entries()].map(([name, p]) => [
        name,
        { available: p.isAvailable(), active: name === this.activeProvider },
      ])
    ) as Record<ProviderName, { available: boolean; active: boolean }>;
  }

  private async withFallback<T>(
    method: string,
    fn: (provider: AIProvider) => Promise<T>,
    fallback: T
  ): Promise<T> {
    const chain: ProviderName[] = [
      this.activeProvider,
      ...this.fallbackChain.filter(p => p !== this.activeProvider),
    ];

    for (const providerName of chain) {
      const provider = this.providers.get(providerName);
      if (!provider?.isAvailable()) continue;

      const start = Date.now();
      try {
        const result = await Promise.race([
          fn(provider),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`${providerName} timeout after ${this.timeoutMs}ms`)), this.timeoutMs)
          ),
        ]);
        this.logCall(providerName, method, Date.now() - start, 'success');
        return result;
      } catch (err: any) {
        this.logCall(providerName, method, Date.now() - start, `error: ${err.message}`);
        console.warn(`[AIRouter] ${providerName} failed for ${method}: ${err.message}. Trying next...`);
      }
    }

    console.warn(`[AIRouter] All providers failed for ${method}. Using hardcoded fallback.`);
    return fallback;
  }

  private logCall(provider: string, method: string, latencyMs: number, status: string): void {
    try {
      const logPath = path.join('E:\\ChronoPA\\memory\\ai-provider-log.md');
      const line = `| ${new Date().toISOString()} | ${provider} | ${method} | ${latencyMs}ms | ${status} |\n`;
      if (!fs.existsSync(logPath)) {
        fs.writeFileSync(logPath, '# AI Provider Call Log\n\n| Timestamp | Provider | Method | Latency | Status |\n|-----------|----------|--------|---------|--------|\n');
      }
      fs.appendFileSync(logPath, line);
    } catch { /* non-critical */ }
  }

  // ── Public API ─────────────────────────────────────────────────────

  async parseTime(input: string, referenceTime: Date, timezone: string): Promise<Date> {
    const defaultFallback = new Date(referenceTime.getTime() + 30 * 60 * 1000);

    const isoString = await this.withFallback(
      'parseTime',
      (provider) => provider.parseTime(input, referenceTime, timezone),
      defaultFallback.toISOString()
    );

    const { parseISOSafe } = await import('./utils');
    const parsed = parseISOSafe(isoString);
    if (!parsed || parsed <= referenceTime) {
      console.warn(`[AIRouter] parseTime returned invalid/past date: ${isoString}. Using +30min.`);
      return defaultFallback;
    }
    return parsed;
  }

  async buildDayScript(
    events: EventSummary[],
    tasks: TaskSummary[],
    userName: string,
    timezone: string
  ): Promise<string> {
    const { buildFallbackScript } = await import('./utils');
    return this.withFallback(
      'buildDayScript',
      (provider) => provider.buildDayScript(events, tasks, userName, timezone),
      buildFallbackScript(events, tasks, userName, timezone)
    );
  }

  async chat(systemPrompt: string, userMessage: string): Promise<string> {
    return this.withFallback(
      'chat',
      (provider) => provider.chat(systemPrompt, userMessage),
      'I was unable to process that request. Please try again.'
    );
  }
}

// Singleton — import this everywhere
export const aiRouter = new AIRouter();