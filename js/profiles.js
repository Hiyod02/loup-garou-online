// Registre persistant des joueurs, groupes et archives de parties.
// Portage web de profiles.py (SQLite -> localStorage, une seule base JSON).
import * as bareme from './statistics.js';

const STORAGE_KEY = 'loupgarou_web_db_v1';

let _storage = null;
let _db = null;
let _pointsUpdated = false;

// ---------------------------------------------------------------------------
// Stockage
// ---------------------------------------------------------------------------
function _makeMemoryStorage() {
  const mem = new Map();
  return {
    getItem(key) { return mem.has(key) ? mem.get(key) : null; },
    setItem(key, value) { mem.set(key, String(value)); },
    removeItem(key) { mem.delete(key); },
  };
}
const _memoryFallback = _makeMemoryStorage();

function _resolveStorage() {
  if (_storage) return _storage;
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      const ls = globalThis.localStorage;
      // Vérifie que localStorage est réellement utilisable (mode privé, iframe...).
      const probe = '__lg_probe__';
      ls.setItem(probe, '1');
      ls.removeItem(probe);
      _storage = ls;
      return _storage;
    }
  } catch (e) { /* stockage indisponible : repli mémoire */ }
  _storage = _memoryFallback;
  return _storage;
}

function _emptyDb() {
  return {
    players: [],
    groups: [],
    memberships: [],
    matches: [],
    match_players: [],
    settings: {},
    group_compositions: {},
    soirees: [],
    soiree_matches: [],
  };
}

function _normalizeDb(data) {
  const base = _emptyDb();
  if (!data || typeof data !== 'object') return base;
  for (const key of ['players', 'groups', 'memberships', 'matches', 'match_players', 'soirees', 'soiree_matches']) {
    base[key] = Array.isArray(data[key]) ? data[key] : [];
  }
  base.settings = (data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings)) ? data.settings : {};
  base.group_compositions = (data.group_compositions && typeof data.group_compositions === 'object' && !Array.isArray(data.group_compositions))
    ? data.group_compositions : {};
  // Compatibilité : details peut avoir été stocké en chaîne JSON.
  for (const m of base.matches) {
    if (typeof m.details === 'string') {
      try { m.details = JSON.parse(m.details); } catch (e) { m.details = {}; }
    }
    if (!m.details || typeof m.details !== 'object' || Array.isArray(m.details)) m.details = {};
  }
  for (const mp of base.match_players) {
    if (typeof mp.journal === 'string') {
      try { mp.journal = JSON.parse(mp.journal); } catch (e) { mp.journal = []; }
    }
    if (!Array.isArray(mp.journal)) {
      if (typeof mp.details === 'string') {
        try { mp.journal = JSON.parse(mp.details); } catch (e) { mp.journal = []; }
      } else if (Array.isArray(mp.details)) {
        mp.journal = mp.details;
      } else {
        mp.journal = [];
      }
    }
    delete mp.details;
  }
  return base;
}

function _loadDb() {
  const storage = _resolveStorage();
  let data = null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) data = JSON.parse(raw);
  } catch (e) { data = null; }
  _db = _normalizeDb(data);
  if (!_pointsUpdated) _recalculate_points();
  return _db;
}

function _dbh() {
  if (_db) return _db;
  return _loadDb();
}

function _persist() {
  if (!_db) return;
  try {
    _resolveStorage().setItem(STORAGE_KEY, JSON.stringify(_db));
  } catch (e) { /* quota ou stockage indisponible : on garde la base en mémoire */ }
}

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------
function _uuid() {
  try {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
      return globalThis.crypto.randomUUID();
    }
  } catch (e) { /* repli */ }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function _now() {
  return new Date().toISOString().slice(0, 19);
}

function _round1(value) {
  return Math.round((Number(value) + Number.EPSILON) * 10) / 10;
}

function _nocase(value) {
  return String(value == null ? '' : value).toLowerCase();
}

// Comparaison binaire (comme SQLite sans COLLATE).
function _cmpBinary(a, b) {
  a = String(a == null ? '' : a);
  b = String(b == null ? '' : b);
  return a < b ? -1 : (a > b ? 1 : 0);
}

// Comparaison insensible à la casse (comme COLLATE NOCASE).
function _cmpNocase(a, b) {
  return _cmpBinary(_nocase(a), _nocase(b));
}

function _sortBy(arr, cmp) {
  return arr.sort(cmp);
}

// ---------------------------------------------------------------------------
// Initialisation / sauvegarde
// ---------------------------------------------------------------------------
export function configure(storage) {
  if (storage && typeof storage.getItem === 'function') {
    _storage = storage;
    _db = null;
    _pointsUpdated = false;
  }
  _loadDb();
}

// Pour les tests : installe un faux localStorage et recharge une base neuve.
export function _set_storage_for_tests(storage) {
  _storage = storage || null;
  _db = null;
  _pointsUpdated = false;
  _loadDb();
}

export function export_backup() {
  return JSON.stringify(_dbh());
}

// Alias de export_backup (l'original écrivait un fichier SQLite).
export function backup() {
  return export_backup();
}

export function restore_backup(text) {
  let data = text;
  if (typeof text === 'string') {
    try { data = JSON.parse(text); } catch (e) { throw new Error('Sauvegarde invalide.'); }
  }
  if (!data || typeof data !== 'object' || !Array.isArray(data.players)) {
    throw new Error('Sauvegarde invalide.');
  }
  _db = _normalizeDb(data);
  _pointsUpdated = false;
  _recalculate_points();
  _persist();
}

export function restore_backup_bytes(text) {
  return restore_backup(text);
}

// ---------------------------------------------------------------------------
// Barème : recalcul de tous les points archivés
// ---------------------------------------------------------------------------
function _camp(role, is_lover) {
  if (is_lover) return 'Couple';
  if (role === 'Loup-Garou' || role === 'Grand Méchant Loup' || role === 'Infect Père des Loups') return 'Loups-Garous';
  if (role === 'Joueur de flûte' || role === 'Loup-Garou Blanc' || role === 'Ange') return 'Solitaire';
  return 'Village';
}

function _matchCacheEntry(details) {
  const origin = {};
  const pseudoId = {};
  for (const pdata of (details.players || [])) {
    if (pdata && typeof pdata === 'object' && pdata.id) {
      origin[pdata.id] = pdata.initial_role || pdata.role;
      if (pdata.pseudo) pseudoId[pdata.pseudo] = pdata.id;
    }
  }
  const infectesPseudos = new Set();
  for (const e of (details.journal || [])) {
    if (e && typeof e === 'object' && e.action === 'Infect Père des Loups'
        && e.result === 'infecté, devient Loup-Garou') {
      infectesPseudos.add(e.target);
    }
  }
  const infectes = new Set();
  for (const pseudo of infectesPseudos) {
    if (pseudoId[pseudo]) infectes.add(pseudoId[pseudo]);
  }
  return { lovers: new Set(details.lovers || []), origin, infectes };
}

function _recalculate_points() {
  if (_pointsUpdated) return;
  const db = _dbh();
  const matchById = new Map(db.matches.map((m) => [m.id, m]));
  const cache = new Map();
  let changed = false;
  for (const r of db.match_players) {
    const match = matchById.get(r.match_id);
    if (!match) continue;
    let entry = cache.get(r.match_id);
    if (!entry) {
      const details = (match.details && typeof match.details === 'object') ? match.details : {};
      entry = _matchCacheEntry(details);
      cache.set(r.match_id, entry);
    }
    const is_lover = entry.lovers.has(r.player_id);
    const initial_role = entry.origin[r.player_id] || r.role;
    const won = bareme.camp_won(_camp(r.role, is_lover), match.winner, r.role);
    const points = bareme.points_for(r.role, won, is_lover, match.winner, initial_role,
                                     entry.infectes.has(r.player_id));
    const newWon = won ? 1 : 0;
    const newPoints = Math.trunc(points);
    if (r.won !== newWon || r.points !== newPoints) changed = true;
    r.won = newWon;
    r.points = newPoints;
  }
  _pointsUpdated = true;
  if (changed) _persist();
}

// ---------------------------------------------------------------------------
// Joueurs
// ---------------------------------------------------------------------------
export function add_player(name, avatar = 'initial', color = '#355D82') {
  const db = _dbh();
  name = String(name == null ? '' : name).trim();
  if (!name) throw new Error('Le pseudo est obligatoire.');
  const pid = _uuid();
  db.players.push({ id: pid, name, avatar, color, created_at: _now() });
  _persist();
  return pid;
}

export function players(search = '') {
  const db = _dbh();
  const needle = _nocase(search);
  return db.players
    .filter((p) => _nocase(p.name).includes(needle))
    .sort((a, b) => _cmpNocase(a.name, b.name))
    .map((p) => ({ ...p }));
}

export function update_player(pid, name = null, avatar = null, color = null) {
  const db = _dbh();
  const row = db.players.find((p) => p.id === pid);
  if (!row) throw new Error('Joueur introuvable.');
  row.name = name ? String(name).trim() : row.name;
  row.avatar = avatar || row.avatar;
  row.color = color || row.color;
  _persist();
}

// ---------------------------------------------------------------------------
// Groupes
// ---------------------------------------------------------------------------
export function create_group(name, player_ids = []) {
  const db = _dbh();
  const gid = _uuid();
  name = String(name == null ? '' : name).trim();
  if (!name) throw new Error('Nom du groupe obligatoire.');
  const validIds = new Set(db.players.map((p) => p.id));
  for (const pid of player_ids) {
    if (!validIds.has(pid)) throw new Error('Joueur introuvable.');
  }
  db.groups.push({ id: gid, name, created_at: _now() });
  for (const pid of player_ids) {
    db.memberships.push({ group_id: gid, player_id: pid });
  }
  _persist();
  return gid;
}

export function groups() {
  const db = _dbh();
  const playerById = new Map(db.players.map((p) => [p.id, p]));
  const out = [];
  for (const g of [...db.groups].sort((a, b) => _cmpBinary(a.name, b.name))) {
    const memberIds = db.memberships.filter((m) => m.group_id === g.id).map((m) => m.player_id);
    const members = memberIds
      .map((pid) => playerById.get(pid))
      .filter(Boolean)
      .sort((a, b) => _cmpBinary(a.name, b.name))
      .map((p) => ({ ...p }));
    let composition = null;
    const comp = db.group_compositions[g.id];
    if (comp && typeof comp === 'object' && !Array.isArray(comp)) composition = { ...comp };
    out.push({
      id: g.id,
      name: g.name,
      created_at: g.created_at,
      count: memberIds.length,
      players: members,
      composition,
    });
  }
  return out;
}

export function save_group_composition(gid, composition) {
  const db = _dbh();
  if (!gid) throw new Error('Groupe introuvable.');
  const row = db.groups.find((g) => g.id === gid);
  if (!row) throw new Error('Groupe introuvable.');
  const clean = {};
  for (const [role, count] of Object.entries(composition || {})) {
    clean[String(role)] = Math.trunc(Number(count));
  }
  db.group_compositions[gid] = clean;
  _persist();
}

export function add_to_group(gid, pid) {
  const db = _dbh();
  if (!db.groups.some((g) => g.id === gid)) throw new Error('Groupe introuvable.');
  if (!db.players.some((p) => p.id === pid)) throw new Error('Joueur introuvable.');
  if (!db.memberships.some((m) => m.group_id === gid && m.player_id === pid)) {
    db.memberships.push({ group_id: gid, player_id: pid });
    _persist();
  }
}

export function remove_from_group(gid, pid) {
  const db = _dbh();
  const before = db.memberships.length;
  db.memberships = db.memberships.filter((m) => !(m.group_id === gid && m.player_id === pid));
  if (db.memberships.length !== before) _persist();
}

function _deleteMatchesWhere(predicate) {
  const db = _dbh();
  const removed = new Set(db.matches.filter(predicate).map((m) => m.id));
  if (!removed.size) return removed;
  db.matches = db.matches.filter((m) => !removed.has(m.id));
  db.match_players = db.match_players.filter((mp) => !removed.has(mp.match_id));
  db.soiree_matches = db.soiree_matches.filter((sm) => !removed.has(sm.match_id));
  _persist();
  return removed;
}

export function delete_group(gid) {
  const db = _dbh();
  _deleteMatchesWhere((m) => m.group_id === gid);
  db.memberships = db.memberships.filter((m) => m.group_id !== gid);
  delete db.group_compositions[gid];
  db.groups = db.groups.filter((g) => g.id !== gid);
  _persist();
}

// ---------------------------------------------------------------------------
// Parties archivées
// ---------------------------------------------------------------------------
export function save_match(group_id, winner, players_data, details) {
  const db = _dbh();
  const mid = _uuid();
  const now = _now();
  const cleanDetails = (details && typeof details === 'object') ? JSON.parse(JSON.stringify(details)) : {};
  db.matches.push({
    id: mid,
    group_id: group_id || null,
    date: now,
    winner: winner == null ? null : winner,
    details: cleanDetails,
  });
  for (const p of (players_data || [])) {
    const pid = p && p.id;
    if (!pid) continue;
    const journal = Array.isArray(p.journal) ? JSON.parse(JSON.stringify(p.journal)) : [];
    db.match_players.push({
      match_id: mid,
      player_id: pid,
      role: p.role == null ? null : p.role,
      won: p.won ? 1 : 0,
      points: Math.trunc(Number(p.points || 0)),
      journal,
    });
  }
  _persist();
  return mid;
}

export function history(group_id = null, limit = 200) {
  const db = _dbh();
  let rows = db.matches.filter((m) => (group_id ? m.group_id === group_id : true));
  // Tri stable : date décroissante, puis ordre d'insertion pour les dates égales.
  rows = [...rows].sort((a, b) => _cmpBinary(b.date, a.date));
  rows = rows.slice(0, Math.trunc(Number(limit)));
  const playerById = new Map(db.players.map((p) => [p.id, p]));
  return rows.map((m) => {
    const details = (m.details && typeof m.details === 'object') ? JSON.parse(JSON.stringify(m.details)) : {};
    const matchPlayers = db.match_players
      .filter((mp) => mp.match_id === m.id)
      .filter((mp) => playerById.has(mp.player_id))
      .map((mp) => {
        const journal = Array.isArray(mp.journal) ? JSON.parse(JSON.stringify(mp.journal)) : [];
        return {
          match_id: mp.match_id,
          player_id: mp.player_id,
          role: mp.role,
          won: mp.won,
          points: mp.points,
          journal,
          details: journal,
          name: playerById.get(mp.player_id).name,
        };
      });
    return {
      id: m.id,
      group_id: m.group_id == null ? null : m.group_id,
      date: m.date,
      winner: m.winner == null ? null : m.winner,
      details,
      players: matchPlayers,
    };
  });
}

// ---------------------------------------------------------------------------
// Réglages
// ---------------------------------------------------------------------------
export function set_setting(key, value) {
  const db = _dbh();
  db.settings[key] = value === undefined ? null : value;
  _persist();
}

export function get_setting(key, defaultValue = null) {
  const db = _dbh();
  return Object.prototype.hasOwnProperty.call(db.settings, key) ? db.settings[key] : defaultValue;
}

// ---------------------------------------------------------------------------
// Remises à zéro
// ---------------------------------------------------------------------------
export function reset_group_stats(gid) {
  _deleteMatchesWhere((m) => m.group_id === gid);
}

export function reset_all_stats() {
  const db = _dbh();
  _deleteMatchesWhere(() => true);
  delete db.settings.active_soiree;
  _persist();
}

// ---------------------------------------------------------------------------
// Statistiques des joueurs
// ---------------------------------------------------------------------------
export function player_stats(pid) {
  const db = _dbh();
  const matchById = new Map(db.matches.map((m, index) => [m.id, { match: m, index }]));
  const rows = db.match_players
    .filter((mp) => mp.player_id === pid && matchById.has(mp.match_id))
    .map((mp, index) => ({ mp, index, ...matchById.get(mp.match_id) }))
    .sort((a, b) => {
      const d = _cmpBinary(a.match.date, b.match.date);
      if (d !== 0) return d;
      return a.index - b.index;
    })
    .map(({ mp, match }) => ({ ...mp, date: match.date, winner: match.winner }));

  const games = rows.length;
  const wins = rows.reduce((s, r) => s + Math.trunc(Number(r.won) || 0), 0);
  const points = rows.reduce((s, r) => s + Math.trunc(Number(r.points) || 0), 0);
  let streak = 0; let best = 0;
  let lossStreak = 0; let bestLoss = 0;
  for (const r of rows) {
    if (r.won) {
      streak += 1; best = Math.max(best, streak); lossStreak = 0;
    } else {
      lossStreak += 1; bestLoss = Math.max(bestLoss, lossStreak); streak = 0;
    }
  }
  const roles = {};
  const roleMap = new Map();
  for (const r of rows) {
    const role = r.role || 'Inconnu';
    roles[role] = (roles[role] || 0) + 1;
    if (!roleMap.has(role)) roleMap.set(role, { role, games: 0, wins: 0, losses: 0, points: 0 });
    const entry = roleMap.get(role);
    const won = Math.trunc(Number(r.won) || 0);
    entry.games += 1;
    entry.wins += won;
    entry.losses += won ? 0 : 1;
    entry.points += Math.trunc(Number(r.points) || 0);
  }
  const role_stats = [...roleMap.values()];
  for (const entry of role_stats) {
    entry.win_rate = _round1((100.0 * entry.wins) / entry.games);
    entry.points_avg = _round1(entry.points / entry.games);
  }
  // Rôles les plus joués d'abord ; « Inconnu » reste en dernier.
  role_stats.sort((a, b) => {
    const ai = a.role === 'Inconnu' ? 1 : 0;
    const bi = b.role === 'Inconnu' ? 1 : 0;
    if (ai !== bi) return ai - bi;
    if (a.games !== b.games) return b.games - a.games;
    if (a.wins !== b.wins) return b.wins - a.wins;
    return _cmpBinary(_nocase(a.role), _nocase(b.role));
  });
  const favorite = Object.entries(roles)
    .sort((a, b) => (b[1] - a[1]) || _cmpBinary(a[0], b[0]))[0]?.[0] || '';
  const current = games ? (streak ? streak : -lossStreak) : 0;
  return {
    games,
    wins,
    losses: games - wins,
    win_rate: games ? _round1((100 * wins) / games) : 0,
    points,
    points_avg: games ? _round1(points / games) : 0,
    best_score: rows.length ? Math.max(...rows.map((r) => Math.trunc(Number(r.points) || 0))) : null,
    best_streak: best,
    best_loss_streak: bestLoss,
    current_streak: current,
    roles,
    role_stats,
    favorite_role: favorite,
    points_history: rows.map((r) => ({ date: r.date, points: r.points })),
  };
}

export function favorite_role(pid, group_id = null) {
  const db = _dbh();
  const matchById = new Map(db.matches.map((m) => [m.id, m]));
  const counts = new Map();
  for (const mp of db.match_players) {
    if (mp.player_id !== pid) continue;
    if (!mp.role) continue;
    const match = matchById.get(mp.match_id);
    if (!match) continue;
    if (group_id && match.group_id !== group_id) continue;
    counts.set(mp.role, (counts.get(mp.role) || 0) + 1);
  }
  if (!counts.size) return '';
  const entries = [...counts.entries()].sort((a, b) => (b[1] - a[1]) || _cmpNocase(a[0], b[0]));
  return entries[0][0];
}

// ---------------------------------------------------------------------------
// Soirées
// ---------------------------------------------------------------------------
export function create_soiree(name = null) {
  const db = _dbh();
  const sid = _uuid();
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const clean = String(name == null ? '' : name).trim() || `Soirée du ${dd}/${mm}/${now.getFullYear()}`;
  db.soirees.push({ id: sid, name: clean, created_at: _now() });
  _persist();
  return { id: sid, name: clean, round: 1 };
}

export function link_soiree_match(soiree_id, match_id, round_number) {
  const db = _dbh();
  if (!soiree_id || !match_id) return false;
  if (!db.soirees.some((s) => s.id === soiree_id)) return false;
  db.soiree_matches = db.soiree_matches.filter((sm) => !(sm.soiree_id === soiree_id && sm.match_id === match_id));
  db.soiree_matches.push({ soiree_id, match_id, round: Math.trunc(Number(round_number)) });
  _persist();
  return true;
}

export function soiree_leaderboard(soiree_id) {
  const db = _dbh();
  const matchIds = new Set(db.soiree_matches.filter((sm) => sm.soiree_id === soiree_id).map((sm) => sm.match_id));
  const playerById = new Map(db.players.map((p) => [p.id, p]));
  const buckets = new Map();
  for (const mp of db.match_players) {
    if (!matchIds.has(mp.match_id)) continue;
    const player = playerById.get(mp.player_id);
    if (!player) continue;
    if (!buckets.has(player.id)) {
      buckets.set(player.id, { id: player.id, name: player.name, points: 0, games: 0, wins: 0 });
    }
    const b = buckets.get(player.id);
    b.points += Math.trunc(Number(mp.points) || 0);
    b.games += 1;
    b.wins += Math.trunc(Number(mp.won) || 0);
  }
  return [...buckets.values()].sort((a, b) => {
    if (a.points !== b.points) return b.points - a.points;
    if (a.wins !== b.wins) return b.wins - a.wins;
    return _cmpNocase(a.name, b.name);
  });
}

export function soiree_info(soiree_id) {
  const db = _dbh();
  const s = db.soirees.find((x) => x.id === soiree_id);
  if (!s) return null;
  return {
    id: s.id,
    name: s.name,
    created_at: s.created_at,
    matches: db.soiree_matches.filter((sm) => sm.soiree_id === soiree_id).length,
  };
}

export function soirees(limit = 100) {
  const db = _dbh();
  const matchById = new Map(db.matches.map((m) => [m.id, m]));
  const out = [];
  for (const s of db.soirees) {
    const links = db.soiree_matches.filter((sm) => sm.soiree_id === s.id && matchById.has(sm.match_id));
    if (!links.length) continue;
    let lastDate = '';
    for (const link of links) {
      const d = matchById.get(link.match_id).date || '';
      if (_cmpBinary(d, lastDate) > 0) lastDate = d;
    }
    out.push({ id: s.id, name: s.name, created_at: s.created_at, matches: links.length, last_date: lastDate });
  }
  out.sort((a, b) => {
    const d = _cmpBinary(b.last_date, a.last_date);
    if (d !== 0) return d;
    return _cmpBinary(b.created_at, a.created_at);
  });
  return out.slice(0, Math.trunc(Number(limit)));
}

export function soiree_match_details(soiree_id) {
  const db = _dbh();
  if (!soiree_id) return [];
  const matchById = new Map(db.matches.map((m) => [m.id, m]));
  const playerById = new Map(db.players.map((p) => [p.id, p]));
  const links = db.soiree_matches
    .filter((sm) => sm.soiree_id === soiree_id && matchById.has(sm.match_id))
    .map((sm) => ({ round: sm.round, match: matchById.get(sm.match_id) }))
    .sort((a, b) => {
      if (a.round !== b.round) return a.round - b.round;
      return _cmpBinary(a.match.date, b.match.date);
    });
  return links.map(({ round, match }) => {
    let details = {};
    if (match.details && typeof match.details === 'object') {
      try { details = JSON.parse(JSON.stringify(match.details)); } catch (e) { details = {}; }
    }
    const players = db.match_players
      .filter((mp) => mp.match_id === match.id)
      .map((mp) => ({
        id: mp.player_id,
        name: playerById.has(mp.player_id) ? playerById.get(mp.player_id).name : null,
        role: mp.role,
        won: mp.won,
        points: mp.points,
      }));
    return {
      round,
      id: match.id,
      winner: match.winner == null ? null : match.winner,
      date: match.date,
      details,
      players,
    };
  });
}

export function match_replay_data(item) {
  const db = _dbh();
  const details = (item && item.details && typeof item.details === 'object') ? item.details : {};
  const source = Array.isArray(details.players) ? details.players : [];
  const fallback = Array.isArray(item && item.players) ? item.players : [];
  const existing = new Map(players().map((p) => [_nocase(p.name), p.id]));
  const validIds = new Set(db.players.map((p) => p.id));
  const names = []; const ids = []; const seen = new Set();
  for (const p of [...source, ...fallback]) {
    if (!p || typeof p !== 'object') continue;
    const name = String(p.pseudo || p.name || '').trim();
    if (!name || seen.has(_nocase(name))) continue;
    seen.add(_nocase(name));
    let pid = p.id;
    if (!validIds.has(pid)) {
      pid = existing.get(_nocase(name)) || add_player(name);
      existing.set(_nocase(name), pid);
      validIds.add(pid);
    }
    names.push(name);
    ids.push(pid);
  }
  let composition = details.role_counts;
  if (composition && typeof composition === 'object' && !Array.isArray(composition) && Object.keys(composition).length) {
    const clean = {};
    for (const [k, v] of Object.entries(composition)) clean[String(k)] = Math.trunc(Number(v));
    composition = clean;
  } else {
    const counts = {};
    for (const p of (source.length ? source : fallback)) {
      if (!p || typeof p !== 'object') continue;
      const role = p.initial_role || p.role;
      if (role) counts[role] = (counts[role] || 0) + 1;
    }
    if (counts['Voleur']) {
      // Ancienne archive : les deux cartes centrales n'étaient pas gardées.
      const wolves = ['Loup-Garou', 'Grand Méchant Loup', 'Infect Père des Loups', 'Loup-Garou Blanc'];
      counts['Villageois'] = (counts['Villageois'] || 0) + 1;
      const extra = wolves.some((r) => r in counts) ? 'Villageois' : 'Loup-Garou';
      counts[extra] = (counts[extra] || 0) + 1;
    }
    composition = counts;
  }
  return { names, ids, composition, group_id: (item && item.group_id) || null };
}

// ---------------------------------------------------------------------------
// Records et classements
// ---------------------------------------------------------------------------
export function group_records(gid) {
  const empty = () => ({ games: 0, best_score: null, longest_streak: null, best_role: null });
  if (!gid) return empty();
  const db = _dbh();
  const matchById = new Map(db.matches.map((m, index) => [m.id, { match: m, index }]));
  const playerById = new Map(db.players.map((p) => [p.id, p]));
  const games = db.matches.filter((m) => m.group_id === gid).length;
  const rows = [];
  for (const mp of db.match_players) {
    const info = matchById.get(mp.match_id);
    if (!info || info.match.group_id !== gid) continue;
    const player = playerById.get(mp.player_id);
    if (!player) continue;
    rows.push({
      match_id: mp.match_id,
      date: info.match.date || '',
      player_id: mp.player_id,
      name: player.name,
      role: mp.role,
      won: Math.trunc(Number(mp.won) || 0),
      points: Math.trunc(Number(mp.points) || 0),
      _index: info.index,
    });
  }
  if (games <= 0 || !rows.length) return empty();
  const best = rows.reduce((bestRow, r) => {
    if (!bestRow) return r;
    if (r.points !== bestRow.points) return r.points > bestRow.points ? r : bestRow;
    if (r.won !== bestRow.won) return r.won > bestRow.won ? r : bestRow;
    const n = _cmpNocase(r.name, bestRow.name);
    if (n !== 0) return n < 0 ? r : bestRow;
    return _cmpBinary(r.date, bestRow.date) < 0 ? r : bestRow;
  }, null);
  const best_score = { player: best.name, points: best.points, date: best.date };

  const byMatch = new Map();
  for (const r of rows) {
    if (!byMatch.has(r.match_id)) byMatch.set(r.match_id, []);
    byMatch.get(r.match_id).push(r);
  }
  const matchIds = [...byMatch.keys()].sort((a, b) => {
    const da = byMatch.get(a)[0].date || ''; const db_ = byMatch.get(b)[0].date || '';
    const d = _cmpBinary(da, db_);
    if (d !== 0) return d;
    return _cmpBinary(a, b);
  });
  const streakNow = new Map(); const streakBest = new Map(); const names = new Map();
  for (const mid of matchIds) {
    for (const row of byMatch.get(mid)) {
      const pid = row.player_id;
      names.set(pid, row.name);
      if (row.won) {
        streakNow.set(pid, (streakNow.get(pid) || 0) + 1);
        if (streakNow.get(pid) > (streakBest.get(pid) || 0)) streakBest.set(pid, streakNow.get(pid));
      } else {
        streakNow.set(pid, 0);
      }
    }
  }
  let longest_streak = null;
  if (streakBest.size) {
    const entries = [...streakBest.entries()].sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return _cmpNocase(names.get(a[0]), names.get(b[0]));
    });
    const [pid, streak] = entries[0];
    if (streak > 0) longest_streak = { player: names.get(pid), streak };
  }
  // Chaque partie compte une seule fois par rôle, même avec plusieurs joueurs.
  const roles = new Map();
  for (const matchRows of byMatch.values()) {
    const seenRoles = new Map();
    for (const row of matchRows) {
      const role = row.role || 'Inconnu';
      seenRoles.set(role, Boolean(seenRoles.get(role)) || Boolean(row.won));
    }
    for (const [role, won] of seenRoles) {
      if (!roles.has(role)) roles.set(role, { role, games: 0, wins: 0 });
      const entry = roles.get(role);
      entry.games += 1;
      if (won) entry.wins += 1;
    }
  }
  const winnerRoles = [...roles.values()].filter((e) => e.wins > 0);
  let best_role = null;
  if (winnerRoles.length) {
    best_role = winnerRoles.reduce((bestEntry, e) => {
      if (!bestEntry) return e;
      if (e.wins !== bestEntry.wins) return e.wins > bestEntry.wins ? e : bestEntry;
      const ra = e.wins / e.games; const rb = bestEntry.wins / bestEntry.games;
      if (ra !== rb) return ra > rb ? e : bestEntry;
      if (e.games !== bestEntry.games) return e.games > bestEntry.games ? e : bestEntry;
      return _cmpNocase(e.role, bestEntry.role) < 0 ? e : bestEntry;
    }, null);
  }
  return { games, best_score, longest_streak, best_role };
}

export function group_leaderboard(gid) {
  const db = _dbh();
  const memberIds = db.memberships.filter((m) => m.group_id === gid).map((m) => m.player_id);
  const groupMatchIds = new Set(db.matches.filter((m) => m.group_id === gid).map((m) => m.id));
  const buckets = new Map();
  for (const pid of memberIds) {
    const p = db.players.find((x) => x.id === pid);
    if (!p || buckets.has(pid)) continue;
    buckets.set(pid, { id: p.id, name: p.name, points: 0, games: 0, wins: 0 });
  }
  for (const mp of db.match_players) {
    if (!groupMatchIds.has(mp.match_id)) continue;
    const b = buckets.get(mp.player_id);
    if (!b) continue;
    b.points += Math.trunc(Number(mp.points) || 0);
    b.games += 1;
    b.wins += Math.trunc(Number(mp.won) || 0);
  }
  return [...buckets.values()].sort((a, b) => {
    if (a.points !== b.points) return b.points - a.points;
    if (a.wins !== b.wins) return b.wins - a.wins;
    return _cmpNocase(a.name, b.name);
  });
}

export function global_leaderboard() {
  const db = _dbh();
  const buckets = new Map();
  for (const p of db.players) {
    buckets.set(p.id, { id: p.id, name: p.name, points: 0, games: 0, wins: 0 });
  }
  for (const mp of db.match_players) {
    const b = buckets.get(mp.player_id);
    if (!b) continue;
    b.points += Math.trunc(Number(mp.points) || 0);
    b.games += 1;
    b.wins += Math.trunc(Number(mp.won) || 0);
  }
  return [...buckets.values()].sort((a, b) => {
    if (a.points !== b.points) return b.points - a.points;
    if (a.wins !== b.wins) return b.wins - a.wins;
    return _cmpNocase(a.name, b.name);
  });
}

export function statistics_by_camp_and_role(group_id = null) {
  const db = _dbh();
  const matchById = new Map(db.matches.map((m) => [m.id, m]));
  const loversCache = new Map();
  // Regroupe les joueurs par partie : chaque partie compte une fois par camp et par rôle.
  const byMatch = new Map();
  for (const r of db.match_players) {
    const match = matchById.get(r.match_id);
    if (!match) continue;
    if (group_id && match.group_id !== group_id) continue;
    const mid = r.match_id;
    if (!loversCache.has(mid)) {
      const details = (match.details && typeof match.details === 'object') ? match.details : {};
      loversCache.set(mid, new Set((details.lovers || []).map((x) => String(x))));
    }
    if (!byMatch.has(mid)) byMatch.set(mid, { camps: new Map(), roles: new Map() });
    const seen = byMatch.get(mid);
    const is_lover = loversCache.get(mid).has(String(r.player_id));
    const role = r.role || 'Inconnu';
    const camp = _camp(role, is_lover);
    const won = Math.trunc(Number(r.won) || 0) > 0;
    for (const [bucket, key] of [[seen.camps, camp], [seen.roles, role]]) {
      bucket.set(key, Boolean(bucket.get(key)) || won);
    }
  }
  const camps = new Map();
  const roles = new Map();
  const tally = (bucket, seen) => {
    for (const [label, won] of seen) {
      if (!bucket.has(label)) bucket.set(label, { label, games: 0, wins: 0 });
      const entry = bucket.get(label);
      entry.games += 1;
      if (won) entry.wins += 1;
    }
  };
  for (const seen of byMatch.values()) {
    tally(camps, seen.camps);
    tally(roles, seen.roles);
  }
  const finish = (bucket, order) => [...bucket.values()].sort((a, b) => {
    const ai = order.indexOf(a.label); const bi = order.indexOf(b.label);
    const ao = ai < 0 ? order.length : ai; const bo = bi < 0 ? order.length : bi;
    if (ao !== bo) return ao - bo;
    return _cmpBinary(a.label, b.label);
  });
  const camp_order = ['Village', 'Loups-Garous', 'Solitaire', 'Couple'];
  const role_order = Object.keys(bareme.ROLE_POINTS);
  return { camps: finish(camps, camp_order), roles: finish(roles, role_order) };
}

export function couple_stats(pid) {
  const db = _dbh();
  const matchById = new Map(db.matches.map((m) => [m.id, m]));
  let games = 0; let wins = 0;
  for (const mp of db.match_players) {
    if (mp.player_id !== pid) continue;
    const match = matchById.get(mp.match_id);
    if (!match) continue;
    const details = (match.details && typeof match.details === 'object') ? match.details : {};
    const lovers = details.lovers || [];
    if (lovers.some((x) => String(x) === String(pid))) {
      games += 1;
      if (match.winner === 'Amoureux') wins += 1;
    }
  }
  return { games, wins, losses: games - wins };
}

export function save_group_members(name, player_ids) {
  const db = _dbh();
  name = String(name == null ? '' : name).trim();
  if (!name) throw new Error('Nom du groupe obligatoire.');
  let group = db.groups.find((g) => _nocase(g.name) === _nocase(name));
  let gid;
  if (group) {
    gid = group.id;
  } else {
    gid = _uuid();
    db.groups.push({ id: gid, name, created_at: _now() });
  }
  const validIds = new Set(db.players.map((p) => p.id));
  db.memberships = db.memberships.filter((m) => m.group_id !== gid);
  const added = new Set();
  for (const pid of player_ids || []) {
    if (!validIds.has(pid) || added.has(pid)) continue;
    added.add(pid);
    db.memberships.push({ group_id: gid, player_id: pid });
  }
  _persist();
  return gid;
}

export function delete_match(match_id) {
  _deleteMatchesWhere((m) => m.id === match_id);
}

export function delete_player(pid) {
  const db = _dbh();
  db.match_players = db.match_players.filter((mp) => mp.player_id !== pid);
  db.memberships = db.memberships.filter((m) => m.player_id !== pid);
  db.players = db.players.filter((p) => p.id !== pid);
  _persist();
}

// Initialisation au chargement du module (équivalent de profiles.configure()).
try {
  _loadDb();
} catch (e) { /* la base sera chargée au premier appel */ }
