export const CART_NOTE_STORAGE_KEY = "beyond-invitation-cart-note";
export const ORDER_NOTE_MAX_LENGTH = 2000;

/** Null means no note has been saved; an empty string is an intentional clear. */
export function readCartNote(): string | null {
  try {
    const note = sessionStorage.getItem(CART_NOTE_STORAGE_KEY);
    return note === null ? null : note.slice(0, ORDER_NOTE_MAX_LENGTH);
  } catch {
    return null;
  }
}

export function saveCartNote(note: string): void {
  try {
    sessionStorage.setItem(CART_NOTE_STORAGE_KEY, note);
  } catch {
    // The provider keeps the note in memory when tab storage is unavailable.
  }
}
