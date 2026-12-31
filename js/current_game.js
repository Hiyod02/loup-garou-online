// Sauvegarde de la partie en cours (localStorage, avec repli mémoire).
export const CURRENT_GAME_KEY = 'loupgarou_current_game_v1';
let memoryGameRaw = null;

export function readCurrentGame() {
  let raw = null;
  try { raw = localStorage.getItem(CURRENT_GAME_KEY); } catch (e) { raw = null; }
  if (!raw) raw = memoryGameRaw;
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    return data && typeof data === 'object' ? data : null;
  } catch (e) {
    return null;
  }
}

export function writeCurrentGame(data) {
  const raw = JSON.stringify(data);
  memoryGameRaw = raw;
  try { localStorage.setItem(CURRENT_GAME_KEY, raw); } catch (e) { /* stockage plein ou bloqué */ }
}

export function clearCurrentGame() {
  memoryGameRaw = null;
  try { localStorage.removeItem(CURRENT_GAME_KEY); } catch (e) { /* ignoré */ }
}

export function hasSavedGame() {
  const data = readCurrentGame();
  return Boolean(data && Array.isArray(data.players) && data.players.length);
}
