/** Drops the automatic draft of a forum text (after it is sent). Browser-only. */
export function clearDraft(key: string | undefined) {
  if (!key) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // storage blocked: nothing to clear
  }
}
