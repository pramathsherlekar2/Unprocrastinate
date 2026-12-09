import { isQuotaExceededError, QUOTA_EXCEEDED_MESSAGE } from './firebase';

export const OFFLINE_AI_KEY_MESSAGE = '🤖 sidekick is offline: AI key not configured';
export const SETUP_ISSUE_MESSAGE = '🤖 sidekick setup issue';
export const BUSY_AI_MESSAGE = '🤖 sidekick is a bit busy right now, try again in a minute';
export const RATE_LIMIT_MESSAGE =
  '🐢 slow down a bit — take a breather and try again in a few minutes';
export const VOICE_UNAVAILABLE_MESSAGE =
  '🤖 sidekick voice is unavailable right now — voice turned off';
export const GENERIC_AI_SNAG_MESSAGE = '🤖 sidekick hit a small snag right now — please retry';

function looksTechnicalOrJson(msg: string): boolean {
  const trimmed = msg.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return true;
  if (/"error"\s*:|"code"\s*:\s*\d+|"status"\s*:\s*"/i.test(trimmed)) return true;
  if (
    /ApiError|GoogleGenAI|SyntaxError|TypeError|Unexpected token|Failed to fetch|NetworkError|ECONN|ETIMEDOUT|AbortError|timed out|stack:|at\s+\w+/i.test(
      trimmed
    )
  ) {
    return true;
  }
  return false;
}

export function sanitizeAiErrorMessage(
  err: unknown,
  fallback = GENERIC_AI_SNAG_MESSAGE
): string {
  const raw =
    typeof err === 'string'
      ? err.trim()
      : err instanceof Error
      ? err.message.trim()
      : '';

  if (!raw) return fallback;

  if (raw === QUOTA_EXCEEDED_MESSAGE || isQuotaExceededError(raw)) {
    return QUOTA_EXCEEDED_MESSAGE;
  }

  if (raw === RATE_LIMIT_MESSAGE || /slow down/i.test(raw)) {
    return RATE_LIMIT_MESSAGE;
  }

  if (raw === OFFLINE_AI_KEY_MESSAGE || /GOOGLE_API_KEY|AI key not configured/i.test(raw)) {
    return OFFLINE_AI_KEY_MESSAGE;
  }

  if (
    raw === SETUP_ISSUE_MESSAGE ||
    /sidekick setup issue|\b(400|401|403|404)\b|API_KEY_INVALID|API key not valid|INVALID_ARGUMENT|PERMISSION_DENIED|NOT_FOUND|UNAUTHENTICATED|no longer available|not found for API version|not allowed/i.test(
      raw
    )
  ) {
    return SETUP_ISSUE_MESSAGE;
  }

  if (raw === BUSY_AI_MESSAGE || /\b503\b|UNAVAILABLE/i.test(raw)) {
    return BUSY_AI_MESSAGE;
  }

  if (looksTechnicalOrJson(raw)) {
    return fallback;
  }

  return raw;
}
