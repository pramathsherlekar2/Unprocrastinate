export interface DebouncedWriter<T> {
  schedule: (payload: T) => void;
  flush: () => Promise<void>;
  cancel: () => void;
}

/**
 * Coalesces rapid partial or full config writes into a single Firestore write.
 * Passing objects merges keys so concurrent slider/toggle changes never overwrite each other.
 */
export function createDebouncedWriter<T>(
  commit: (payload: T) => Promise<void>,
  delayMs = 600
): DebouncedWriter<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: T | null = null;
  let hasPending = false;

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const flush = async () => {
    clearTimer();
    if (!hasPending || pending === null) return;
    const toCommit = pending;
    pending = null;
    hasPending = false;
    await commit(toCommit);
  };

  const schedule = (payload: T) => {
    if (
      hasPending &&
      pending !== null &&
      typeof pending === 'object' &&
      !Array.isArray(pending) &&
      typeof payload === 'object' &&
      payload !== null &&
      !Array.isArray(payload)
    ) {
      pending = { ...(pending as Record<string, unknown>), ...(payload as Record<string, unknown>) } as T;
    } else {
      pending = payload;
    }
    hasPending = true;
    clearTimer();
    timer = setTimeout(() => {
      void flush();
    }, delayMs);
  };

  const cancel = () => {
    clearTimer();
    pending = null;
    hasPending = false;
  };

  return { schedule, flush, cancel };
}

export function shallowEqualRecord<T extends object>(a: T | null | undefined, b: T | null | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const aRec = a as Record<string, unknown>;
  const bRec = b as Record<string, unknown>;
  const keysA = Object.keys(aRec);
  const keysB = Object.keys(bRec);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    const va = aRec[key];
    const vb = bRec[key];
    if (va === vb) continue;
    if (Array.isArray(va) && Array.isArray(vb)) {
      if (va.length !== vb.length) return false;
      for (let i = 0; i < va.length; i += 1) {
        if (va[i] !== vb[i]) return false;
      }
      continue;
    }
    return false;
  }
  return true;
}
