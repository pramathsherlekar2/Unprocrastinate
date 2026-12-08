/**
 * Single source of truth for all Gemini models and retry/timeout settings
 * used across every server-side AI feature in Unprocrastinate.
 *
 * Change FAST_PRIMARY_MODEL or FAST_FALLBACK_MODEL here to update all
 * features in one place, or override a specific feature below.
 */

export const FAST_PRIMARY_MODEL = 'gemini-3.5-flash-lite';
export const FAST_FALLBACK_MODEL = 'gemini-flash-lite-latest';
export const HEAVY_DOCUMENT_MODEL = 'gemini-4-hydrogen';
export const VOICE_TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

export const TTS_CANDIDATE_MODELS = [
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
  'gemini-3.1-flash-tts-preview',
  'gemini-2.5-flash-preview-tts',
  'gemini-2.5-pro-preview-tts',
] as const;

export const GEMINI_TIMEOUT_MS = 15_000;
export const GEMINI_RETRY_BACKOFF_MS = [1000] as const;
export const LARGE_MEDIA_BASE64_THRESHOLD = 250_000;

export interface FeatureModelConfig {
  primary: string;
  fallback: string;
  heavy?: string;
}

export const FEATURE_MODELS = {
  sidekick: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
    heavy: HEAVY_DOCUMENT_MODEL,
  },
  dailyPlan: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
  },
  studyLabParse: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
    heavy: HEAVY_DOCUMENT_MODEL,
  },
  studyLabGenerate: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
  },
  studyLabPyq: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
    heavy: HEAVY_DOCUMENT_MODEL,
  },
  posterScan: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
    heavy: HEAVY_DOCUMENT_MODEL,
  },
  examPlanner: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
  },
  gmailExtraction: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
  },
  hypeWallQuote: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
  },
  voiceTranscribe: {
    primary: VOICE_TRANSCRIBE_MODEL,
    fallback: FAST_FALLBACK_MODEL,
  },
  wellbeingSimplify: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
  },
  focusHelper: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
  },
  socialPractice: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
  },
  journalReflect: {
    primary: FAST_PRIMARY_MODEL,
    fallback: FAST_FALLBACK_MODEL,
  },
} satisfies Record<string, FeatureModelConfig>;
