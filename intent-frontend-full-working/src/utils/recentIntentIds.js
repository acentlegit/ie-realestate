/**
 * Shared recent intent IDs for Seller, Lender, Inspector portals.
 * Like Agent's request list: pick a session without typing. Buyer flow pushes intent id here.
 */
const KEY = "uip_recent_intent_ids";
const MAX = 20;

export function getRecentIntentIds() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function addRecentIntentId(id, label = "") {
  if (!id || String(id).trim() === "") return;
  const sid = String(id).trim();
  try {
    const list = getRecentIntentIds();
    const filtered = list.filter((e) => e.id !== sid);
    const entry = { id: sid, label: label || sid.slice(0, 12) + "...", createdAt: new Date().toISOString() };
    const next = [entry, ...filtered].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (e) {
    console.warn("[recentIntentIds] add failed:", e);
  }
}
