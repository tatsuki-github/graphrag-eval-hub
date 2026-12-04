export type SupportedModel = 'gpt-4o-mini' | 'claude-3-5-haiku' | 'gemini-2.5-flash';

interface ModelPricing {
  inputPer1MTokensUsd: number;
  outputPer1MTokensUsd: number;
  provider: 'openai' | 'anthropic' | 'google';
}

const MODEL_PRICING: Record<SupportedModel, ModelPricing> = {
  'gpt-4o-mini': {
    inputPer1MTokensUsd: 0.15,
    outputPer1MTokensUsd: 0.6,
    provider: 'openai',
  },
  'claude-3-5-haiku': {
    inputPer1MTokensUsd: 0.8,
    outputPer1MTokensUsd: 4.0,
    provider: 'anthropic',
  },
  'gemini-2.5-flash': {
    inputPer1MTokensUsd: 0.15,
    outputPer1MTokensUsd: 0.6,
    provider: 'google',
  },
};

export function getModelProvider(model: SupportedModel): ModelPricing['provider'] {
  return MODEL_PRICING[model].provider;
}

export function calculateTokenCostUsd(
  model: SupportedModel,
  inputTokens: number,
  outputTokens: number
): number {
  if (inputTokens < 0 || outputTokens < 0) {
    throw new Error('Token counts must be non-negative');
  }
  const pricing = MODEL_PRICING[model];
  const inputCost = (inputTokens / 1_000_000) * pricing.inputPer1MTokensUsd;
  const outputCost = (outputTokens / 1_000_000) * pricing.outputPer1MTokensUsd;
  return Number((inputCost + outputCost).toFixed(6));
}

export function estimateTokenCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.max(1, Math.ceil(trimmed.length / 3.5));
}
