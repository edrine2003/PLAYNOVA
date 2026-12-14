/**
 * matatuPrefs.js — shared Matatu preference helpers.
 * Imported by both MatatuGame and MatatuCustomize to avoid circular imports.
 */

export const TABLE_THEMES = [
  { id: 'dark',    label: 'Midnight',      bg: 'radial-gradient(ellipse at center,#1a1535 0%,#0d0b20 50%,#050408 100%)' },
  { id: 'neon',    label: 'Neon Arena',    bg: 'radial-gradient(ellipse at center,#1a0a2e 0%,#0d0520 50%,#050010 100%)' },
  { id: 'felt',    label: 'Felt Blue',     bg: 'radial-gradient(ellipse at center,#1a3a5c 0%,#0f2340 50%,#070f20 100%)' },
  { id: 'uganda',  label: 'Uganda Gold',   bg: 'radial-gradient(ellipse at center,#3d2a0a 0%,#1f1505 50%,#0a0800 100%)' },
  { id: 'green',   label: 'Classic Green', bg: 'radial-gradient(ellipse at center,#2d5a1b 0%,#1a3a0f 50%,#0d2008 100%)' },
]

export const CARD_BACKS = [
  { id: 'purple_neon', label: 'Purple Neon',   preview: { bg: 'linear-gradient(135deg,#4c1d95,#7c3aed)', border: '#A78BFA' } },
  { id: 'blue_silver', label: 'Blue & Silver', preview: { bg: 'linear-gradient(135deg,#1a2a6c,#1e3a8a)', border: '#94A3B8' } },
  { id: 'black_gold',  label: 'Black & Gold',  preview: { bg: 'linear-gradient(135deg,#111,#333)',       border: '#F59E0B' } },
  { id: 'red_gold',    label: 'Red & Gold',    preview: { bg: 'linear-gradient(135deg,#8B1A1A,#C0392B)', border: '#FFD700' } },
  { id: 'uganda_flag', label: 'Uganda 🇺🇬',   preview: { bg: 'linear-gradient(135deg,#000,#D90012,#FCD116)', border: '#fff' } },
]

/** Return the CSS style object for a card back id. */
export function getCardBackStyle(id) {
  return CARD_BACKS.find(c => c.id === id)?.preview || CARD_BACKS[0].preview
}

/** Return the CSS gradient string for a table theme id. */
export function getTableBg(id) {
  return TABLE_THEMES.find(t => t.id === id)?.bg || TABLE_THEMES[0].bg
}

/** Load persisted preferences from localStorage (safe — returns {} on error). */
export function getPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('pz_matatu_prefs') || '{}')
    // Apply defaults for first-time users
    return {
      cardBack:   'purple_neon',
      tableBg:    'dark',
      animations: true,
      sounds:     true,
      ...saved,
    }
  } catch {
    return { cardBack: 'purple_neon', tableBg: 'dark', animations: true, sounds: true }
  }
}

/** Persist preferences to localStorage. */
export function savePreferences(prefs) {
  localStorage.setItem('pz_matatu_prefs', JSON.stringify(prefs))
}
