// src/hooks/usePolling.js
import { useState, useEffect, useCallback, useRef } from 'react';

export const usePolling = (fetchFn, options = {}) => {
  const {
    interval = 15000,
    enabled = true,
    initialData = null,
    onSuccess,
    onError
  } = options;

  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchFnRef = useRef(fetchFn);
  const intervalRef = useRef(null);
  const mountedRef = useRef(false);

  // Keep fetchFn ref updated
  useEffect(() => {
    fetchFnRef.current = fetchFn;
  }, [fetchFn]);

  const execute = useCallback(async () => {
    if (!enabled) return;

    setLoading(true);
    setError(null);

    try {
      const result = await fetchFnRef.current();
      if (mountedRef.current) {
        setData(result);
        setLastUpdated(new Date());
        onSuccess?.(result);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err);
        onError?.(err);
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [enabled, onSuccess, onError]);

  // Initial fetch and polling
  useEffect(() => {
    mountedRef.current = true;

    // Initial fetch
    execute();

    // Set up polling
    if (enabled) {
      intervalRef.current = setInterval(execute, interval);
    }

    return () => {
      mountedRef.current = false;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [execute, interval, enabled]);

  const refresh = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    execute();
    if (enabled) {
      intervalRef.current = setInterval(execute, interval);
    }
  }, [execute, interval, enabled]);

  return {
    data,
    loading,
    error,
    lastUpdated,
    refresh,
    isStale: lastUpdated ? (Date.now() - lastUpdated.getTime()) > interval * 2 : true
  };
};