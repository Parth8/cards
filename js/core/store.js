// Everything kept on the phone, in one place. Storage can be full, blocked or cleared at any
// time, so every read has a fallback and every write may quietly fail. Nothing leaves the phone.

export const KEYS = {
  game: "cards.game", // "teenpatti" | "poker"
  table: "cards.table", // per game: { players, blindOpp, style, stake }
  rules: "cards.rules", // house rules: { a23: "second" | "high" | "low" }
  theme: "cards.theme", // "light", or nothing for dark (read before first paint by theme.js)
};

export function read(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function writeText(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}
