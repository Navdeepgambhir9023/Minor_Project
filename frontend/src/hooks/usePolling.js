import { useState, useEffect, useRef } from 'react';

/**
 * Poll a resource at regular intervals.
 * @param {Function} fetchFn - async fetch function returning data
 * @param {number} interval - ms between polls
 * @param {boolean} enabled - pause polling when false
 */
const usePolling = (fetchFn, interval = 5000, enabled = true) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const timerRef = useRef(null);
  const isMountedRef = useRef(true);

  const fetch = async () => {
    try {
      const result = await fetchFn();
      if (isMountedRef.current) {
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(err?.response?.data?.error || err.message);
      }
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    isMountedRef.current = true;

    if (!enabled) return;

    fetch();
    timerRef.current = setInterval(fetch, interval);

    return () => {
      isMountedRef.current = false;
      clearInterval(timerRef.current);
    };
  }, [enabled, interval]);

  return { data, loading, error, refetch: fetch };
};

export default usePolling;
