import { useState, useEffect, useCallback } from 'react';

export function useStorage<T>(key: string, initialValue: T): [T, (value: T | ((val: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const item = window.localStorage.getItem(key);
        return item ? JSON.parse(item) : initialValue;
      }
    } catch (error) {
      console.warn(`Error reading localStorage key "${key}":`, error);
    }
    return initialValue;
  });

  useEffect(() => {
    // Check if Chrome extension storage is available
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get([key], (result) => {
        if (result && result[key] !== undefined) {
          setStoredValue(result[key]);
        }
      });
    }
  }, [key]);

  // Keep other components that use the same key in step
  useEffect(() => {
    const sync = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail.key === key) setStoredValue(detail.value);
    };
    window.addEventListener('devtab-storage', sync);
    return () => window.removeEventListener('devtab-storage', sync);
  }, [key]);

  const setValue = useCallback((value: T | ((val: T) => T)) => {
    setStoredValue((prev) => {
      const next = value instanceof Function ? value(prev) : value;
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
        if (typeof chrome !== 'undefined' && chrome.storage?.local) {
          chrome.storage.local.set({ [key]: next });
        }
      } catch (error) {
        console.warn(`Error setting storage key "${key}":`, error);
      }
      queueMicrotask(() =>
        window.dispatchEvent(new CustomEvent('devtab-storage', { detail: { key, value: next } }))
      );
      return next;
    });
  }, [key]);

  return [storedValue, setValue];
}
