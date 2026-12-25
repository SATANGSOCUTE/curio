'use client';
import { useSyncExternalStore } from 'react';

export type Lang = 'th' | 'en';
const KEY = 'curio_lang_v1';
const listeners = new Set<() => void>();
let memory: Lang = 'th';

function read(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'en' || v === 'th' ? v : memory;
  } catch {
    return memory;
  }
}

function setLang(next: Lang | ((prev: Lang) => Lang)) {
  memory = typeof next === 'function' ? next(read()) : next;
  try {
    localStorage.setItem(KEY, memory);
  } catch {
    // storage blocked: keep the in-memory value
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener('storage', l);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', l);
  };
}

export function useLang() {
  return [useSyncExternalStore(subscribe, read, (): Lang => 'th'), setLang] as const;
}
