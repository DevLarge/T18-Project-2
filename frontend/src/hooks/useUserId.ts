import { useState } from 'react';

/*
 * Anonymous ID for student reviews, kept in the browser until we have login (#29).
 * It works like a password: whoever knows it can change the user's reviews.
 * The API never sends it back, and the interface never shows it.
 */
export const USER_ID_KEY = 'kk:user-id';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A random version 4 UUID. */
export function createId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();

  // randomUUID only exists on HTTPS and localhost. The VM uses plain HTTP,
  // so there we build the UUID from random bytes ourselves.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// Used when localStorage is unavailable, so the ID at least lasts for this visit.
let sessionId: string | undefined;

/** Reads the saved ID, or creates and saves a new one. */
export function getUserId(): string {
  try {
    const saved = window.localStorage.getItem(USER_ID_KEY);
    if (saved && UUID.test(saved)) return saved;

    const id = createId();
    window.localStorage.setItem(USER_ID_KEY, id);
    return id;
  } catch {
    // Private mode or full storage.
    sessionId ??= createId();
    return sessionId;
  }
}

/** The same ID for the whole visit, read once when the component mounts. */
export function useUserId(): string {
  const [id] = useState(getUserId);
  return id;
}
