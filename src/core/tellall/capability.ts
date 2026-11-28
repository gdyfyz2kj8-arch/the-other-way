/**
 * Can this phone run the AI Tell-All on-device? WebGPU ships in Safari on
 * iOS 26+. Without it (or on a low-memory device) we use the written line library.
 */
export type TellAllEngine = 'webllm' | 'library';

export function chooseTellAllEngine(env: { gpu?: unknown; deviceMemory?: number }): TellAllEngine {
  if (!env.gpu) return 'library';
  if (env.deviceMemory !== undefined && env.deviceMemory < 4) return 'library';
  return 'webllm';
}

export const detectEnv = () => ({
  gpu: (navigator as Navigator & { gpu?: unknown }).gpu,
  deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
});

/** Small enough for a phone, good enough to write a funny paragraph. */
export const TELLALL_MODELS = [
  'Qwen3-1.7B-q4f16_1-MLC',
  'Qwen3.5-2B-q4f16_1-MLC',
  'Llama-3.2-1B-Instruct-q4f16_1-MLC',
  'Qwen3-0.6B-q4f16_1-MLC',
] as const;
