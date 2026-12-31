// Données et aides d'affichage des rôles (portage des fonctions de main.py).
import { WOLF_ROLES, SOLO_ROLES } from './game.js';
import { ROLE_COLORS, ROLE_INFO, CAMP_COLORS } from './roles_data.js';
import * as points_detail from './points_detail.js';
import { camp_won, points_for } from './statistics.js';

export { ROLE_COLORS, ROLE_INFO, CAMP_COLORS };

export function role_slug(role) {
  // Nom de fichier simple pour assets/roles/<slug>.png.
  const text = String(role)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[œŒ]/g, '')
    .replace(/[^A-Za-z0-9]/g, '_')
    .toLowerCase();
  const slug = text.split('_').filter(Boolean).join('_');
  return slug || 'role';
}

export function role_image_path(role) {
  return `assets/roles/${role_slug(role)}.png`;
}

const ROLE_IMAGES = new Set([
  'Voleur', 'Cupidon', 'Salvateur', 'Voyante', 'Loup-Garou', 'Sorcière', 'Villageois',
  'Chasseur', 'Petite Fille', 'Joueur de flûte', 'Ancien', 'Idiot du Village', 'Renard',
  'Loup-Garou Blanc', 'Ange', 'Grand Méchant Loup', 'Infect Père des Loups', 'Chien-Loup',
  'Enfant Sauvage',
]);

export function role_has_image(role) {
  return ROLE_IMAGES.has(role);
}

export function role_camp(role) {
  return (ROLE_INFO[role] && ROLE_INFO[role].camp) || 'Village';
}

// Boutons de filtre de l'écran Composition : [camp, libellé].
export const ROLE_FILTERS = [['Tous', 'Tous'], ['Village', 'Village'],
  ['Loups-Garous', 'Loups-Garous'], ['Solitaire', 'Solitaires'], ['Ambigus', 'Ambigus']];

export function role_matches_filter(role, camp) {
  // Vrai si le rôle doit être affiché pour ce filtre de camp.
  if (camp === null || camp === undefined || camp === 'Tous') return true;
  return role_camp(role) === camp;
}

export function player_camp(player, lovers = []) {
  const isLover = lovers && typeof lovers.has === 'function'
    ? lovers.has(player.pseudo) : (lovers || []).includes(player.pseudo);
  if (isLover) return 'Couple';
  if (player.bredin) return 'Loups-Garous';
  if (WOLF_ROLES.includes(player.role)) return 'Loups-Garous';
  if (SOLO_ROLES.includes(player.role)) return 'Solitaire';
  return 'Village';
}

// Symbole de camp : le camp reste lisible sans distinguer les couleurs.
export const CAMP_SYMBOLS = {
  'Village': '(V)', 'Loups-Garous': '(L)', 'Solitaire': '(S)', 'Couple': '(C)', 'Ambigus': '(A)',
};

export function camp_label(camp) {
  return `${CAMP_SYMBOLS[camp] || '(?)'} ${camp}`;
}

export function game_results(game) {
  // Calcule camp, victoire et points de chaque joueur d'une partie.
  const lovers = new Set(game.lovers || []);
  const infectes = _infected_names(game.action_log);
  const rows = [];
  for (const p of game.players) {
    const camp = player_camp(p, lovers);
    const won = camp_won(camp, game.winner, p.role);
    const points = points_for(p.role, won, lovers.has(p.pseudo), game.winner,
      p.initial_role, infectes.has(p.pseudo));
    rows.push({ player: p, camp, won, points });
  }
  return rows;
}

export function archive_camp(role, is_lover) {
  // Camp d'un joueur archivé, comme player_camp pour une partie en cours.
  if (is_lover) return 'Couple';
  if (WOLF_ROLES.includes(role)) return 'Loups-Garous';
  if (SOLO_ROLES.includes(role)) return 'Solitaire';
  return 'Village';
}

export function _infected_names(actions) {
  return new Set((actions || [])
    .filter((e) => e && typeof e === 'object' && e.action === 'Infect Père des Loups'
      && e.result === 'infecté, devient Loup-Garou')
    .map((e) => e.target));
}

export function points_rows_from_game(game) {
  // Lignes du détail des points pour la partie en cours.
  const lovers = new Set(game.lovers || []);
  const infected = _infected_names(game.action_log);
  const rows = [];
  for (const row of game_results(game)) {
    const p = row.player;
    const info = points_detail.explain_player(
      p.role, row.won, row.points, lovers.has(p.pseudo),
      game.winner, p.initial_role || p.role, infected.has(p.pseudo));
    rows.push({
      name: p.pseudo, role: p.role, initial_role: p.initial_role || p.role,
      camp: row.camp, won: row.won, points: Math.trunc(row.points), ...info,
    });
  }
  return rows;
}

export function points_rows_from_archive(item) {
  // Lignes du détail des points pour une partie archivée.
  const details = item && item.details && typeof item.details === 'object' ? item.details : {};
  const extra = {};
  for (const p of details.players || []) {
    if (p && typeof p === 'object' && p.id) extra[p.id] = p;
  }
  const lovers = new Set((details.lovers || []).map(String));
  const infected = _infected_names(details.journal);
  const rows = [];
  for (const mp of item.players || []) {
    if (!mp || typeof mp !== 'object') continue;
    const pid = mp.player_id;
    const info = extra[pid] || {};
    const name = mp.name || info.pseudo || 'Joueur';
    const role = mp.role || info.role || 'Inconnu';
    const initial = info.initial_role || role;
    const is_lover = lovers.has(String(pid));
    const won = !!mp.won;
    const points = Math.trunc(mp.points || 0);
    const explain = points_detail.explain_player(
      role, won, points, is_lover, item.winner, initial, infected.has(name));
    rows.push({
      name, role, initial_role: initial, camp: archive_camp(role, is_lover),
      won, points, ...explain,
    });
  }
  return rows;
}

export function points_amount_text(value) {
  value = Math.trunc(value);
  return (value > 0 ? `+${value}` : String(value)) + ' pt' + (Math.abs(value) > 1 ? 's' : '');
}

export function points_short(value) {
  value = Math.trunc(value);
  return `${value} pt${Math.abs(value) > 1 ? 's' : ''}`;
}

const CAMP_TEXT_LIGHT = {
  'Village': '#176e45', 'Loups-Garous': '#ad3030', 'Solitaire': '#6b45a3',
  'Couple': '#c73f7a', 'Ambigus': '#9e610f',
};
const CAMP_TEXT_DARK = {
  'Village': '#6bd199', 'Loups-Garous': '#f28585', 'Solitaire': '#bd9ef5',
  'Couple': '#fa8fc2', 'Ambigus': '#f5b861', 'default': '#111c29',
};

export function camp_text_color(camp, darkMode = false) {
  // Couleur lisible d'un camp sur les surfaces claires ou sombres.
  if (darkMode) return CAMP_TEXT_DARK[camp] || '#f1f4f8';
  return CAMP_TEXT_LIGHT[camp] || '#141c29';
}

export function team_color(role, is_couple = false, darkMode = false) {
  // Les amoureux sont toujours identifiés en rose, indépendamment de leur rôle.
  if (is_couple) return camp_text_color('Couple', darkMode);
  if (WOLF_ROLES.includes(role)) return camp_text_color('Loups-Garous', darkMode);
  if (SOLO_ROLES.includes(role)) return camp_text_color('Solitaire', darkMode);
  return camp_text_color('Village', darkMode);
}

export function winner_color(winner, darkMode = false) {
  const map = {
    'Village': 'Village', 'Loups-Garous': 'Loups-Garous', 'Amoureux': 'Couple',
    'Joueur de flûte': 'Solitaire', 'Loup-Garou Blanc': 'Solitaire',
    'Ange': 'Solitaire', 'Abominable Sectaire': 'Solitaire',
  };
  if (map[winner]) return camp_text_color(map[winner], darkMode);
  return darkMode ? '#7fb6f5' : '#274f95';
}

export const WINNER_LABELS = {
  'Village': 'Le village gagne',
  'Loups-Garous': 'Les Loups-Garous gagnent',
  'Amoureux': 'Les Amoureux gagnent',
  'Joueur de flûte': 'Le Joueur de flûte gagne',
  'Loup-Garou Blanc': 'Le Loup-Garou Blanc gagne',
  'Ange': "L'Ange gagne",
  'Abominable Sectaire': "L'Abominable Sectaire gagne",
  'Aucun': 'Aucune victoire',
};

export const VICTORY_IMAGES = {
  'Village': 'assets/victory_village.png',
  'Loups-Garous': 'assets/victory_wolves.png',
  'Amoureux': 'assets/victory_lovers.png',
  'Joueur de flûte': 'assets/victory_flute.png',
  'Loup-Garou Blanc': 'assets/victory_white_wolf.png',
  'Ange': 'assets/victory_angel.png',
  'Abominable Sectaire': 'assets/victory_wolves.png',
  'Aucun': 'assets/victory_village.png',
};

export function role_description(role) {
  return (ROLE_INFO[role] && ROLE_INFO[role].description) || '';
}
