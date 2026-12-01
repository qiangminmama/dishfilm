import { useCallback, useEffect, useState } from 'react';
import { recipeApi } from '../api/endpoints';
import type { Options } from '../api/types';

// Option lists rarely change, so fetch once per app session and share the result.
let cached: Options | null = null;
let inflight: Promise<Options> | null = null;

function load(): Promise<Options> {
  if (cached) return Promise.resolve(cached);
  if (!inflight) {
    inflight = recipeApi
      .sample()
      .then((r) => {
        cached = r.options;
        return r.options;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function useOptions() {
  const [options, setOptions] = useState<Options | null>(cached);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (cached) return;
    load()
      .then(setOptions)
      .catch((e: Error) => setError(e.message));
  }, [attempt]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  return { options, error, retry };
}
