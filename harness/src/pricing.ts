/**
 * pricing.ts — Model pricing table loaded from config.
 *
 * WHY: We compute cost per run from token counts. Keeping prices in a config
 * file (not hardcoded) lets us update them without changing code, and ensures
 * the per-run cost cap works across providers.
 *
 * Prices are in USD per 1M tokens, the standard unit most providers use.
 */
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";

const ModelPricingSchema = z.object({
  input_per_1m: z.number().nonnegative(),
  output_per_1m: z.number().nonnegative(),
});

const PricingConfigSchema = z.record(z.string(), ModelPricingSchema);

export type ModelPricing = z.infer<typeof ModelPricingSchema>;

// Default pricing for well-known models (USD per 1M tokens)
const DEFAULT_PRICING: Record<string, ModelPricing> = {
  "gpt-4o": { input_per_1m: 2.5, output_per_1m: 10 },
  "gpt-4o-mini": { input_per_1m: 0.15, output_per_1m: 0.6 },
  "gpt-4.1": { input_per_1m: 2.0, output_per_1m: 8.0 },
  "gpt-4.1-mini": { input_per_1m: 0.4, output_per_1m: 1.6 },
  "gpt-4.1-nano": { input_per_1m: 0.1, output_per_1m: 0.4 },
  "claude-sonnet-4-20250514": { input_per_1m: 3.0, output_per_1m: 15 },
  "claude-haiku-4-20250514": { input_per_1m: 0.8, output_per_1m: 4.0 },
  "gemini-2.5-flash": { input_per_1m: 0.15, output_per_1m: 0.6 },
  "gemini-2.5-pro": { input_per_1m: 1.25, output_per_1m: 10 },
  "mock-llm-v1": { input_per_1m: 0, output_per_1m: 0 },
  "mock-do-nothing-v1": { input_per_1m: 0, output_per_1m: 0 },
};

let cachedPricing: Record<string, ModelPricing> | null = null;

export function loadPricing(
  configPath = "config/pricing.yaml"
): Record<string, ModelPricing> {
  if (cachedPricing) return cachedPricing;

  const resolved = resolve(configPath);
  if (existsSync(resolved)) {
    const raw = readFileSync(resolved, "utf-8");
    const parsed = PricingConfigSchema.parse(parseYaml(raw));
    cachedPricing = { ...DEFAULT_PRICING, ...parsed };
  } else {
    cachedPricing = { ...DEFAULT_PRICING };
  }
  return cachedPricing;
}

export function computeCost(
  modelName: string,
  tokensIn: number,
  tokensOut: number
): number {
  const pricing = loadPricing();
  const p = pricing[modelName];
  if (!p) return 0; // Unknown model: log 0, don't crash
  return (tokensIn * p.input_per_1m + tokensOut * p.output_per_1m) / 1_000_000;
}

export function resetPricingCache(): void {
  cachedPricing = null;
}
