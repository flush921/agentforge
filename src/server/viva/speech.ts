import type { Env } from '../env-schema'

// A key for another OpenAI-compatible provider must never be forwarded here.
export function supportsSpeech(env?: Env): env is Env & { LLM_MODE: 'live'; LLM_API_KEY: string } {
  return !!(
    env?.LLM_MODE === 'live' &&
    env.LLM_API_KEY?.trim() &&
    env.LLM_BASE_URL &&
    URL.canParse(env.LLM_BASE_URL) &&
    new URL(env.LLM_BASE_URL).origin === 'https://api.deepseek.com'
  )
}
