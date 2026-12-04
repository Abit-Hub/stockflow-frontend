/** Who is signed in on this device, remembered so queued work is only ever sent for the right person and business. */
const KEY = "sf_identity";

export interface Identity {
  userId: string;
  businessId: string;
  name: string;
  role: string;
}

export const saveIdentity = (i: Identity) => localStorage.setItem(KEY, JSON.stringify(i));
export const clearIdentity = () => localStorage.removeItem(KEY);
export function loadIdentity(): Identity | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Identity) : null;
  } catch {
    return null;
  }
}
