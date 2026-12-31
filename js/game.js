// Moteur du jeu Loup-Garou — portage fidèle de game.py (version 1.0.0.8).
// 33 rôles, cartes Événement Nouvelle Lune, ordre de nuit officiel du Pacte.
import { defaultRng } from './random.js';
import * as event_cards from './events.js';

// Les 33 rôles des trois extensions réunies dans Le Pacte.
export const BASE_ROLES = [
  'Villageois', 'Loup-Garou', 'Voyante', 'Sorcière', 'Chasseur', 'Cupidon',
  'Voleur', 'Petite Fille', 'Salvateur', 'Joueur de flûte',
  'Ancien', 'Idiot du Village', 'Renard',
  'Loup-Garou Blanc', 'Ange', 'Grand Méchant Loup', 'Infect Père des Loups',
  'Chien-Loup', 'Enfant Sauvage',
  // Nouveaux rôles (Nouvelle Lune, Le Village, Personnages)
  'Bouc Émissaire', 'Corbeau', 'Pyromane',
  // Extension Personnages
  "Montreur d'Ours", 'Gitane', 'Deux Sœurs', 'Trois Frères', 'Juge Bègue',
  "Chevalier à l'Épée Rouillée", 'Comédien', 'Servante Dévouée',
  'Abominable Sectaire', 'Garde Champêtre', 'Villageois-Villageois',
];

// Loups-Garous qui dévorent ensemble chaque nuit.
export const WOLF_ROLES = ['Loup-Garou', 'Grand Méchant Loup', 'Infect Père des Loups'];
// Le Loup-Garou Blanc dévore aussi avec la meute, mais son objectif est solitaire.
export const WOLF_TEAM = [...WOLF_ROLES, 'Loup-Garou Blanc'];
// Rôles solitaires : chacun a son propre objectif de victoire.
export const SOLO_ROLES = ['Joueur de flûte', 'Loup-Garou Blanc', 'Ange', 'Abominable Sectaire'];
// Rôles qui agissent la première nuit uniquement.
export const FIRST_NIGHT_ROLES = ['Voleur', 'Cupidon', 'Chien-Loup', 'Enfant Sauvage'];
// Pouvoirs du village perdus quand le village élimine l'Ancien.
export const VILLAGE_POWER_ROLES = ['Voyante', 'Sorcière', 'Chasseur', 'Cupidon', 'Salvateur',
  'Renard', 'Corbeau', 'Pyromane', 'Gitane', 'Comédien'];
// Pouvoirs nocturnes qu'un joueur infecté par l'Infect Père des Loups conserve.
export const KEPT_POWER_ROLES = ['Renard', 'Salvateur', 'Voyante', 'Sorcière', 'Corbeau',
  'Pyromane', 'Gitane', 'Comédien'];

// Ordre de réveil des rôles pendant la nuit (ordre officiel du Pacte, p. 24).
export const NIGHT_ORDER = [
  'Voleur', 'Comédien', 'Cupidon', 'Voyante', 'Renard', 'Enfant Sauvage',
  'Corbeau', 'Pyromane', 'Salvateur', 'Chien-Loup', 'Loup-Garou',
  'Loup-Garou Blanc', 'Infect Père des Loups', 'Grand Méchant Loup',
  'Sorcière', 'Gitane', 'Joueur de flûte',
];
// Le Grand Méchant Loup perd sa seconde victime dès qu'un Loup-Garou, un
// Enfant Sauvage ou un Chien-Loup est éliminé (texte officiel du Pacte).
export const GM_STOP_ROLES = ['Chien-Loup', 'Enfant Sauvage'];

// Rôles uniques : un seul exemplaire par partie, comme la Voyante.
export const UNIQUE_ROLES = ['Voyante', 'Sorcière', 'Voleur', 'Chasseur', 'Petite Fille',
  'Cupidon', 'Salvateur', 'Joueur de flûte', 'Ancien',
  'Idiot du Village', 'Renard', 'Loup-Garou Blanc', 'Ange',
  'Grand Méchant Loup', 'Infect Père des Loups', 'Chien-Loup',
  'Enfant Sauvage', 'Bouc Émissaire', 'Corbeau', 'Pyromane',
  "Montreur d'Ours", 'Gitane', 'Juge Bègue',
  "Chevalier à l'Épée Rouillée", 'Comédien', 'Servante Dévouée',
  'Abominable Sectaire', 'Garde Champêtre'];

// Rôles en plusieurs exemplaires : 0 ou exactement ce nombre de cartes.
export const GROUP_ROLES = { 'Deux Sœurs': 2, 'Trois Frères': 3 };

// Les 3 pouvoirs que le Comédien peut utiliser (une fois chacun).
export const COMEDIEN_POWERS = ['Voyante', 'Renard', 'Salvateur'];

export class GameError extends Error {
  constructor(message) {
    super(message);
    this.name = 'GameError';
  }
}

// Modèles de composition automatiques.
export const CLASSIC_NON_WOLF = ['Voyante', 'Sorcière', 'Chasseur', 'Cupidon', 'Salvateur',
  'Petite Fille', 'Voleur', 'Joueur de flûte'];
export const PACTE_NON_WOLF = ['Voyante', 'Sorcière', 'Chasseur', 'Cupidon', 'Salvateur',
  'Renard', 'Ancien', 'Idiot du Village', 'Petite Fille',
  'Chien-Loup', 'Enfant Sauvage', 'Joueur de flûte', 'Voleur',
  'Ange', 'Bouc Émissaire', 'Corbeau', 'Pyromane',
  "Montreur d'Ours", 'Gitane', 'Juge Bègue',
  "Chevalier à l'Épée Rouillée", 'Comédien', 'Servante Dévouée',
  'Abominable Sectaire', 'Garde Champêtre', 'Deux Sœurs',
  'Trois Frères'];
export const PACTE_WOLVES = [['Infect Père des Loups', 8], ['Grand Méchant Loup', 12],
  ['Loup-Garou Blanc', 16]];

export function preset_composition(player_count, model = 'classique') {
  // Composition conseillée pour un nombre de joueurs (4 à 30).
  const n = parseInt(player_count, 10);
  if (!(n >= 4 && n <= 30)) throw new GameError('Il faut entre 4 et 30 joueurs.');
  const key = String(model || 'classique').trim().toLowerCase();
  if (key !== 'classique' && key !== 'pacte') throw new GameError('Modèle de composition inconnu.');
  const counts = {};
  for (const role of BASE_ROLES) counts[role] = 0;
  const wolf_total = Math.max(1, Math.floor(n / 4));
  const named_wolves = [];
  if (key === 'pacte') {
    for (const [role, threshold] of PACTE_WOLVES) {
      if (n >= threshold && named_wolves.length < wolf_total - 1) named_wolves.push(role);
    }
  }
  counts['Loup-Garou'] = Math.max(1, wolf_total - named_wolves.length);
  for (const role of named_wolves) counts[role] = 1;
  const wolf_cards = WOLF_TEAM.reduce((sum, role) => sum + counts[role], 0);
  const remaining_players = n - wolf_cards;
  const priority = key === 'pacte' ? PACTE_NON_WOLF : CLASSIC_NON_WOLF;
  const villagers_reserve = Math.max(1, Math.floor(n / 6));
  const max_uniques = Math.max(0, remaining_players - villagers_reserve);
  let used_slots = 0;
  for (const role of priority) {
    if (used_slots >= max_uniques) break;
    const need = GROUP_ROLES[role] || 1;
    if (used_slots + need > max_uniques) continue;
    counts[role] = need;
    used_slots += need;
  }
  const extra = counts['Voleur'] ? 2 : 0;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  counts['Villageois'] = n + extra - total;
  return counts;
}

function makeUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export class Player {
  constructor(pseudo, role = 'Villageois') {
    this.pseudo = pseudo;
    this.role = role;
    this.alive = true;
    this.lover = null;
    this.is_captain = false;
    this.id = makeUuid();
    this.avatar = 'initial';
    this.color = '#355D82';
    this.initial_role = role;
    this.model = null;
    this.bredin = false;
  }

  to_dict() {
    return {
      pseudo: this.pseudo, role: this.role, alive: this.alive, lover: this.lover,
      is_captain: this.is_captain, id: this.id, avatar: this.avatar, color: this.color,
      initial_role: this.initial_role, model: this.model, bredin: this.bredin,
    };
  }

  static from_dict(data) {
    const d = data || {};
    const p = new Player(d.pseudo, d.role === undefined || d.role === null ? 'Villageois' : d.role);
    if (d.id) p.id = d.id;
    if (d.alive !== undefined) p.alive = !!d.alive;
    p.lover = d.lover === undefined ? null : d.lover;
    p.is_captain = !!d.is_captain;
    if (d.avatar !== undefined) p.avatar = d.avatar;
    if (d.color !== undefined) p.color = d.color;
    p.initial_role = d.initial_role || p.role;
    p.model = d.model === undefined ? null : d.model;
    p.bredin = !!d.bredin;
    return p;
  }
}

const clone = (value) => JSON.parse(JSON.stringify(value));

export class Game {
  constructor(names, role_counts, rng = null) {
    // Champs du dataclass (mêmes valeurs par défaut que game.py).
    this.names = names;
    this.role_counts = role_counts;
    this.players = [];
    this.center_cards = [];
    this.night_number = 0;
    this.phase = 'setup';
    this.lovers = null;
    this.witch_life = true;
    this.witch_death = true;
    this.wolf_victim = null;
    this.deaths = [];
    this.history = [];
    this.winner = null;
    this.thief_done = false;
    this.cupid_done = false;
    this.seer_done = false;
    this.wolf_done = false;
    this.witch_done = false;
    this.salvateur_done = false;
    this.flute_done = false;
    this.protected = null;
    this.last_protected = null;
    this.charmed = [];
    this.pending_hunters = [];
    this.current_night_role = null;
    this.action_log = [];
    this.paused = false;
    this.timer_remaining = null;
    this.gm_victim = null;
    this.infected_target = null;
    this.infect_used = false;
    this.infect_done = false;
    this.gm_done = false;
    this.white_done = false;
    this.renard_done = false;
    this.renard_power = true;
    this.chien_done = false;
    this.enfant_done = false;
    this.ancien_resist = true;
    this.village_powers_lost = false;
    this.idiot_revealed = false;
    this.wolf_dead_ever = false;
    this.undo_stack = [];
    this.events_enabled = false;
    this.event_frequency = 1;
    this.event_deck = [];
    this.event_discard = [];
    this.event_history = [];
    this.current_event = null;
    this.last_event_draw = 0;
    this.vote_cancelled_today = false;
    this.lovers_hate_today = false;
    this.hide_wolf_victim_roles = false;
    this.somnambulisme = false;
    this.toucher_mortel = false;
    this.bourreau = null;
    this.bourreau_required = false;
    this.hide_vote_role = false;
    this.bredin_ally = null;
    this.bredin_pending = false;
    this.pile_ou_face_active = false;
    this.pacte_du_diable_active = false;
    this.pacte_debtors = [];
    this.second_vote_if_wolf = false;
    this.second_vote_if_not_wolf = false;
    this.retour_de_flamme_next_night = false;
    this.spectre_next_night = false;
    this.nuit_des_fous_next_night = false;
    this.dernier_elimine = null;
    this.death_causes = {};
    this.last_wolf_victim = null;
    this.spirite_today = null;
    this.spirit_card_today = null;
    this.spirit_question_today = null;
    this.spirit_answer_today = null;
    this.gitane_deck = [1, 2, 3, 4, 5];
    this.gitane_pending = null;
    this.bouc_voters_pending = false;
    this.allowed_voters = null;
    this.allowed_voters_day = null;
    this.corbeau_done = false;
    this.corbeau_target = null;
    this.pyro_done = false;
    this.pyro_used = false;
    this.pyro_target = null;
    this.comedien_done = false;
    this.comedien_used = [];
    this.gitane_done = false;
    this.juge_used = false;
    this.juge_second_vote_requested = false;
    this.second_vote_pending = false;
    this.second_vote_reason = null;
    this.chevalier_curse = null;
    this.servante_used = false;
    this.servante_taken_from = null;
    this.sectaire_groups = null;
    this.garde_hand = [];
    this.garde_used_today = false;
    this.seer_public_result = null;
    this.seer_public_night = 0;
    Object.defineProperty(this, '_rng', {
      value: rng || defaultRng, writable: true, enumerable: false, configurable: true,
    });

    // __post_init__
    if (!(this.names.length >= 4 && this.names.length <= 30)) {
      throw new GameError('Il faut entre 4 et 30 joueurs.');
    }
    if (this.names.some((n) => !String(n).trim())) {
      throw new GameError('Les pseudos ne peuvent pas être vides.');
    }
    const folded = new Set(this.names.map((n) => String(n).toLowerCase()));
    if (folded.size !== this.names.length) {
      throw new GameError('Les pseudos doivent être uniques.');
    }
    const counts = {};
    for (const r of BASE_ROLES) counts[r] = parseInt((this.role_counts || {})[r] || 0, 10);
    if (Object.values(counts).some((v) => v < 0)) {
      throw new GameError('Un compteur de rôle ne peut pas être négatif.');
    }
    for (const role of UNIQUE_ROLES) {
      if (counts[role] > 1) throw new GameError(`Un seul rôle ${role} maximum par partie.`);
    }
    for (const [role, size] of Object.entries(GROUP_ROLES)) {
      if (counts[role] !== 0 && counts[role] !== size) {
        throw new GameError(`Il faut 0 ou ${size} cartes ${role}.`);
      }
    }
    const expected = this.names.length + (counts['Voleur'] ? 2 : 0);
    const sum = Object.values(counts).reduce((a, b) => a + b, 0);
    if (sum !== expected) {
      throw new GameError(`La composition doit contenir ${expected} cartes` +
        (counts['Voleur'] ? ' (joueurs + 2 cartes centrales avec le Voleur).' : '.'));
    }
    let deck = [];
    for (const [r, c] of Object.entries(counts)) {
      for (let i = 0; i < c; i++) deck.push(r);
    }
    // Si le Voleur est choisi, garantir qu'au moins un exemplaire soit distribué
    // à un joueur plutôt que de tomber par hasard dans les deux cartes centrales.
    let guaranteed_thief = null;
    if (counts['Voleur']) {
      deck.splice(deck.indexOf('Voleur'), 1);
      guaranteed_thief = 'Voleur';
    }
    this._rng.shuffle(deck);
    let dealt;
    if (guaranteed_thief) {
      dealt = [guaranteed_thief];
      for (let i = 0; i < this.names.length - 1; i++) dealt.push(deck.pop());
    } else {
      dealt = [];
      for (let i = 0; i < this.names.length; i++) dealt.push(deck.pop());
    }
    this._rng.shuffle(dealt);
    this.players = this.names.map((n, i) => new Player(n, dealt[i]));
    this.center_cards = counts['Voleur'] ? deck.slice() : [];
  }

  get living() {
    return this.players.filter((p) => p.alive);
  }

  player(name) {
    for (const p of this.players) {
      if (p.pseudo === name) return p;
    }
    throw new GameError('Joueur introuvable.');
  }

  start() {
    this.phase = 'night';
    if (this.night_number === 0) this.night_number = 1;
    if (this.events_enabled && !this.event_deck.length && !this.event_history.length) {
      this.event_deck = event_cards.shuffled_deck(this._rng);
    }
    if (this.players.some((p) => p.role === 'Garde Champêtre') && !this.garde_hand.length) {
      this.init_garde_hand();
    }
    return "Le village s'endort. Tout le monde ferme les yeux. La nuit commence.";
  }

  alive_with_role(role) {
    return this.players.filter((p) => p.alive && p.role === role);
  }

  kept_power_role(p) {
    // Pouvoir nocturne conservé par un joueur infecté (règle du Pacte).
    if (p.role !== 'Loup-Garou' || !this.infect_used) return null;
    if (!this.action_log.some((e) => e.action === 'Infect Père des Loups' && e.target === p.pseudo
      && e.result === 'infecté, devient Loup-Garou')) return null;
    let role = p.initial_role;
    if (role === 'Voleur') {
      // Le Voleur a pu prendre un rôle à pouvoir nocturne la première nuit.
      for (const e of this.action_log) {
        if (e.action === 'Voleur' && e.player === p.pseudo) role = e.result;
      }
    }
    return KEPT_POWER_ROLES.includes(role) ? role : null;
  }

  has_night_role(role) {
    // Vrai si un joueur vivant détient ce rôle ou son pouvoir conservé.
    return this.players.some((p) => p.alive && (p.role === role || this.kept_power_role(p) === role));
  }

  flute_targets() {
    // Joueurs vivants que le Joueur de flûte peut encore charmer.
    return this.living.filter((p) => p.role !== 'Joueur de flûte' && !this.charmed.includes(p.pseudo));
  }

  gm_targets() {
    // Victimes possibles pour la seconde proie du Grand Méchant Loup.
    return this.living
      .filter((p) => !WOLF_TEAM.includes(p.role) && p.pseudo !== this.wolf_victim
        && p.pseudo !== this.infected_target)
      .map((p) => p.pseudo);
  }

  white_wolf_targets() {
    // Autres loups que le Loup-Garou Blanc peut éliminer.
    return this.living.filter((p) => WOLF_ROLES.includes(p.role)).map((p) => p.pseudo);
  }

  // ------------------------------------------------------------------
  // Voisinage et camps (ordre du cercle = ordre des joueurs)
  // ------------------------------------------------------------------
  living_names() {
    return this.players.filter((p) => p.alive).map((p) => p.pseudo);
  }

  _living_after(name) {
    // Joueurs vivants après `name` en tournant dans le sens du cercle (gauche).
    const names = this.living_names();
    if (!names.length) return [];
    if (names.includes(name)) {
      const idx = names.indexOf(name);
      return names.slice(idx + 1).concat(names.slice(0, idx));
    }
    const seat = this.players.findIndex((p) => p.pseudo === name);
    if (seat < 0) return names.slice();
    const after = this.players.slice(seat + 1).filter((p) => p.alive).map((p) => p.pseudo);
    const before = this.players.slice(0, seat + 1).filter((p) => p.alive).map((p) => p.pseudo);
    return after.concat(before);
  }

  _living_before(name) {
    // Joueurs vivants avant `name` (droite).
    const names = this.living_names();
    if (!names.length) return [];
    if (names.includes(name)) {
      const idx = names.indexOf(name);
      return names.slice(0, idx).reverse().concat(names.slice(idx + 1).reverse());
    }
    const seat = this.players.findIndex((p) => p.pseudo === name);
    if (seat < 0) return names.slice().reverse();
    const before = this.players.slice(0, seat).reverse().filter((p) => p.alive).map((p) => p.pseudo);
    const after = this.players.slice(seat).reverse().filter((p) => p.alive).map((p) => p.pseudo);
    return before.concat(after);
  }

  _next_living_after(name, direction = 1) {
    const order = direction >= 0 ? this._living_after(name) : this._living_before(name);
    if (order.length) return order[0];
    const living = this.living_names();
    return living.length ? living[0] : null;
  }

  first_wolf_left_of(name, wolf_roles = null) {
    // Premier Loup-Garou vivant à gauche (sens du cercle) de `name`.
    const roles = wolf_roles || WOLF_TEAM;
    for (const candidate of this._living_after(name)) {
      if (roles.includes(this.player(candidate).role)) return candidate;
    }
    return null;
  }

  first_wolf_right_of(name, wolf_roles = null) {
    const roles = wolf_roles || WOLF_TEAM;
    for (const candidate of this._living_before(name)) {
      if (roles.includes(this.player(candidate).role)) return candidate;
    }
    return null;
  }

  neighbor_left(name) {
    const living = this.living_names();
    if (!living.includes(name) || living.length < 2) return null;
    return living[(living.indexOf(name) + 1) % living.length];
  }

  neighbor_right(name) {
    const living = this.living_names();
    if (!living.includes(name) || living.length < 2) return null;
    return living[(living.indexOf(name) - 1 + living.length) % living.length];
  }

  // ------------------------------------------------------------------
  // Nouveaux rôles : Bouc Émissaire, Corbeau, Pyromane, Montreur d'Ours,
  // Gitane, Juge Bègue, Chevalier, Comédien, Servante, Sectaire, Garde.
  // ------------------------------------------------------------------
  alive_holders(role) {
    // Joueurs vivants qui détiennent ce rôle ou son pouvoir conservé.
    return this.players.filter((p) => p.alive && (p.role === role || this.kept_power_role(p) === role));
  }

  comedien_powers_left() {
    return COMEDIEN_POWERS.filter((p) => !this.comedien_used.includes(p));
  }

  comedien_act(power = null, target = null) {
    // Le Comédien utilise une de ses 3 cartes-pouvoirs (une fois chacune).
    if (this.comedien_done) throw new GameError("Le Comédien a déjà agi cette nuit.");
    if (!this.has_night_role('Comédien')) throw new GameError('Le Comédien est indisponible.');
    if (power === null || power === undefined) {
      this.comedien_done = true;
      this.action_log.push({ night: this.night_number, action: 'Comédien', result: 'passe' });
      return null;
    }
    if (!COMEDIEN_POWERS.includes(power)) throw new GameError('Pouvoir du Comédien inconnu.');
    if (this.comedien_used.includes(power)) throw new GameError('Cette carte du Comédien a déjà été utilisée.');
    const result = { power };
    let detail;
    if (power === 'Voyante') {
      const p = this.player(target);
      if (!p.alive) throw new GameError('Ce joueur est éliminé.');
      result.target = target;
      result.role = p.role;
      detail = `rôle de ${target} : ${p.role}`;
    } else if (power === 'Renard') {
      const group = this._renard_group(target);
      const found = group.some((name) => WOLF_TEAM.includes(this.player(name).role));
      result.target = target;
      result.group = group;
      result.found = found;
      detail = `groupe ${group.join(', ')} : ${found ? 'un loup' : 'aucun loup'}`;
    } else { // Salvateur
      const p = this.player(target);
      if (!p.alive) throw new GameError('Ce joueur est éliminé.');
      this.protected = target;
      result.target = target;
      result.protected = target;
      detail = `${target} est protégé cette nuit`;
    }
    this.comedien_used.push(power);
    this.comedien_done = true;
    this.action_log.push({ night: this.night_number, action: 'Comédien', target: power, result: detail, detail: result });
    result.message = detail;
    return result;
  }

  corbeau_choose(target = null) {
    // Le Corbeau désigne un joueur : +2 voix au prochain vote.
    if (this.corbeau_done) throw new GameError('Le Corbeau a déjà agi cette nuit.');
    if (!this.has_night_role('Corbeau')) throw new GameError('Le Corbeau est indisponible.');
    if (target === null || target === undefined) {
      this.corbeau_done = true;
      this.action_log.push({ night: this.night_number, action: 'Corbeau', result: 'passe' });
      return null;
    }
    const p = this.player(target);
    if (!p.alive) throw new GameError('Ce joueur est éliminé.');
    this.corbeau_done = true;
    this.corbeau_target = target;
    this.action_log.push({ night: this.night_number, action: 'Corbeau', target, result: '+2 voix au prochain vote' });
    return target;
  }

  pyro_choose(target = null) {
    // Le Pyromane désigne une maison (une seule fois dans la partie).
    if (this.pyro_done) throw new GameError('Le Pyromane a déjà agi cette nuit.');
    if (!this.has_night_role('Pyromane')) throw new GameError('Le Pyromane est indisponible.');
    if (this.pyro_used) {
      this.pyro_done = true;
      throw new GameError('Le Pyromane a déjà utilisé son pouvoir.');
    }
    if (target === null || target === undefined) {
      this.pyro_done = true;
      this.action_log.push({ night: this.night_number, action: 'Pyromane', result: 'passe' });
      return null;
    }
    const p = this.player(target);
    if (!p.alive) throw new GameError('Ce joueur est éliminé.');
    this.pyro_done = true;
    this.pyro_used = true;
    this.pyro_target = target;
    this.action_log.push({ night: this.night_number, action: 'Pyromane', target, result: 'maison désignée' });
    return target;
  }

  gitane_act(card = null, question = null, target = null) {
    // La Gitane choisit une carte Spiritisme, une question et un Spirite.
    if (this.gitane_done) throw new GameError('La Gitane a déjà agi cette nuit.');
    if (!this.has_night_role('Gitane')) throw new GameError('La Gitane est indisponible.');
    if (card === null || card === undefined) {
      this.gitane_done = true;
      this.action_log.push({ night: this.night_number, action: 'Gitane', result: 'passe' });
      return null;
    }
    const c = Number(card);
    const q = Number(question);
    if (!Number.isInteger(c) || !Number.isInteger(q)) throw new GameError('Carte ou question invalide.');
    if (!this.gitane_deck.includes(c)) throw new GameError('Cette carte Spiritisme a déjà été utilisée.');
    if (!(q >= 0 && q < 4)) throw new GameError('Question invalide.');
    const p = this.player(target);
    if (!p.alive) throw new GameError('Ce joueur est éliminé.');
    this.gitane_deck.splice(this.gitane_deck.indexOf(c), 1);
    this.gitane_pending = { card: c, question: q, target };
    this.gitane_done = true;
    this.action_log.push({ night: this.night_number, action: 'Gitane', card: c, question: q, target, result: 'Spirite désigné pour le matin' });
    return { ...this.gitane_pending };
  }

  gitane_answer(answer) {
    // Enregistre la réponse (oui/non) du défunt à la question Spiritisme.
    if (!this.spirite_today) throw new GameError('Aucune question Spiritisme en cours.');
    this.spirit_answer_today = answer ? 'oui' : 'non';
    this.action_log.push({ night: this.night_number, action: 'Spiritisme', target: this.spirite_today, result: this.spirit_answer_today });
  }

  vote_tie() {
    // Égalité au vote : le Bouc Émissaire est éliminé s'il est en vie.
    if (this.phase !== 'day') throw new GameError('Action disponible seulement le jour.');
    const bouc = this.players.find((p) => p.alive && p.role === 'Bouc Émissaire');
    if (bouc) {
      this._kill(bouc.pseudo, 'vote');
      this.action_log.push({ night: this.night_number, action: 'Vote', target: bouc.pseudo, result: 'égalité : Bouc Émissaire éliminé' });
      this._check_winner();
      return bouc.pseudo;
    }
    this.action_log.push({ night: this.night_number, action: 'Vote', result: "égalité : personne n'est éliminé" });
    return null;
  }

  bouc_set_voters(names) {
    // Le Bouc Émissaire désigne les joueurs qui voteront au prochain jour.
    if (!this.bouc_voters_pending) throw new GameError("Le Bouc Émissaire n'a pas de prérogative à exercer.");
    const living = new Set(this.living.map((p) => p.pseudo));
    const chosen = [];
    for (const name of names) {
      if (living.has(name) && !chosen.includes(name)) chosen.push(name);
    }
    if (!chosen.length) throw new GameError('Désigne au moins un joueur vivant.');
    this.allowed_voters = chosen;
    this.allowed_voters_day = this.night_number + 1;
    this.bouc_voters_pending = false;
    this.action_log.push({ night: this.night_number, action: 'Bouc Émissaire', voters: chosen.slice(), result: 'votants du lendemain' });
    return chosen.slice();
  }

  juge_trigger() {
    // Le Juge Bègue exige un second vote immédiat (une fois par partie).
    if (this.phase !== 'day') throw new GameError('Le Juge Bègue agit pendant le vote du jour.');
    const juge = this.players.find((p) => p.alive && p.role === 'Juge Bègue');
    if (!juge) throw new GameError('Le Juge Bègue est indisponible.');
    if (this.juge_used) throw new GameError("Le Juge Bègue a déjà utilisé son pouvoir.");
    this.juge_used = true;
    this.juge_second_vote_requested = true;
    this.action_log.push({ night: this.night_number, action: 'Juge Bègue', result: 'second vote demandé' });
    return true;
  }

  montreur_holder() {
    for (const p of this.players) {
      if (!p.alive) continue;
      if (p.role === "Montreur d'Ours" || this._gm_stop_card(p) === "Montreur d'Ours") return p;
    }
    return null;
  }

  bear_growl() {
    // L'ours grogne chaque matin si un loup est son voisin vivant ou s'il est infecté.
    const holder = this.montreur_holder();
    if (!holder) return false;
    if (WOLF_TEAM.includes(holder.role)) return true;
    for (const name of [this.neighbor_left(holder.pseudo), this.neighbor_right(holder.pseudo)]) {
      if (name && WOLF_TEAM.includes(this.player(name).role)) return true;
    }
    return false;
  }

  servante_can_take(victim) {
    const servante = this.players.find((p) => p.alive && p.role === 'Servante Dévouée');
    if (!servante || this.servante_used) return false;
    if (servante.lover || servante.bredin) return false;
    let v;
    try {
      v = this.player(victim);
    } catch (e) {
      return false;
    }
    if (v.pseudo === servante.pseudo || v.alive) return false;
    if (v.role === 'Servante Dévouée') return false;
    return true;
  }

  servante_take(victim) {
    // La Servante Dévouée prend la carte du dernier éliminé, sans la révéler.
    if (!this.servante_can_take(victim)) throw new GameError('La Servante Dévouée ne peut pas prendre ce rôle.');
    const servante = this.players.find((p) => p.alive && p.role === 'Servante Dévouée');
    const new_role = this.player(victim).role;
    if (new_role === 'Chasseur' && this.pending_hunters.includes(victim)) {
      this.pending_hunters.splice(this.pending_hunters.indexOf(victim), 1);
    }
    servante.role = new_role;
    // Capacité du nouveau rôle réinitialisée comme à la première nuit.
    const flags = {
      'Voyante': 'seer_done', 'Renard': 'renard_done',
      'Salvateur': 'salvateur_done', 'Joueur de flûte': 'flute_done',
      'Corbeau': 'corbeau_done', 'Pyromane': 'pyro_done',
      'Gitane': 'gitane_done', 'Comédien': 'comedien_done',
      'Infect Père des Loups': 'infect_done',
      'Grand Méchant Loup': 'gm_done', 'Loup-Garou Blanc': 'white_done',
      'Sorcière': 'witch_done', 'Chien-Loup': 'chien_done',
      'Enfant Sauvage': 'enfant_done', 'Cupidon': 'cupid_done',
    };
    if (flags[new_role]) this[flags[new_role]] = false;
    if (new_role === 'Sorcière') {
      this.witch_life = true;
      this.witch_death = true;
    }
    if (new_role === 'Renard') this.renard_power = true;
    if (new_role === 'Pyromane') this.pyro_used = false;
    if (new_role === 'Juge Bègue') this.juge_used = false;
    this.servante_used = true;
    this.servante_taken_from = victim;
    this.action_log.push({ night: this.night_number, action: 'Servante Dévouée', player: servante.pseudo, target: victim, result: `prend le rôle ${new_role} (carte non révélée)` });
    // Si elle prend la carte du dernier loup, le village n'a pas encore gagné.
    this._check_winner();
    return new_role;
  }

  set_sectaire_groups(groups) {
    // Définit les deux groupes de l'Abominable Sectaire (0 et 1).
    if (!groups || typeof groups !== 'object' || Array.isArray(groups)) throw new GameError('Groupes du Sectaire invalides.');
    const names = new Set(this.players.map((p) => p.pseudo));
    const keys = Object.keys(groups);
    if (keys.length !== names.size || !keys.every((k) => names.has(k))) throw new GameError('Chaque joueur doit être dans un groupe.');
    const values = new Set(Object.values(groups).map((v) => Number(v)));
    if (!(values.has(0) && values.has(1) && values.size === 2)) throw new GameError('Il faut deux groupes non vides.');
    const clean = {};
    for (const [name, group] of Object.entries(groups)) clean[name] = parseInt(group, 10);
    this.sectaire_groups = clean;
    this.action_log.push({ night: this.night_number, action: 'Abominable Sectaire', result: 'groupes définis' });
    return { ...this.sectaire_groups };
  }

  _sectaire_wins() {
    const sectaire = this.players.find((p) => p.alive && p.role === 'Abominable Sectaire');
    if (!sectaire || !this.sectaire_groups) return false;
    const own = this.sectaire_groups[sectaire.pseudo];
    const hated = this.players.filter((p) => p.pseudo in this.sectaire_groups
      && this.sectaire_groups[p.pseudo] !== own);
    return hated.length > 0 && hated.every((p) => !p.alive);
  }

  init_garde_hand(rng = null, count = 3) {
    // Le Garde Champêtre reçoit 3 cartes Événement (hors Spiritisme).
    const r = rng || this._rng;
    if (!this.garde_hand.length) {
      const pool = event_cards.non_spirit_ids();
      r.shuffle(pool);
      this.garde_hand = pool.slice(0, count);
    }
    return this.garde_hand;
  }

  garde_announce(card_id) {
    // Le Garde Champêtre annonce une carte de sa main pendant la journée.
    if (this.phase !== 'day') throw new GameError('Le Garde Champêtre annonce pendant la journée.');
    if (!this.players.some((p) => p.alive && p.role === 'Garde Champêtre')) throw new GameError('Le Garde Champêtre est indisponible.');
    if (this.garde_used_today) throw new GameError("Le Garde Champêtre a déjà annoncé un événement aujourd'hui.");
    const card = event_cards.get_event(card_id);
    if (!card || card.spirit) throw new GameError("Le Garde Champêtre ne peut pas annoncer cette carte.");
    if (!this.garde_hand.includes(card.id)) throw new GameError("Cette carte n'est pas dans la main du Garde Champêtre.");
    this.garde_hand.splice(this.garde_hand.indexOf(card.id), 1);
    this.garde_used_today = true;
    return this.apply_event(card.id, 'garde');
  }

  set_bredin_ally(name) {
    // Désigne l'allié secret des Loups-Garous (événement Méchant Bredin).
    if (!this.bredin_pending) throw new GameError("Aucun allié à désigner.");
    const p = this.player(name);
    if (!p.alive || WOLF_TEAM.includes(p.role) || p.bredin) throw new GameError("L'allié doit être un joueur non Loup-Garou en vie.");
    p.bredin = true;
    this.bredin_ally = name;
    this.bredin_pending = false;
    this.action_log.push({ night: this.night_number, action: 'Méchant Bredin', target: name, result: 'allié secret des Loups-Garous' });
    return name;
  }

  set_bourreau(name) {
    // Élit le Bourreau (événement Bourreau).
    if (!this.bourreau_required) throw new GameError('Aucun Bourreau à élire.');
    const p = this.player(name);
    if (!p.alive) throw new GameError('Le Bourreau doit être en vie.');
    this.bourreau = name;
    this.bourreau_required = false;
    this.hide_vote_role = true;
    this.action_log.push({ night: this.night_number, action: 'Bourreau', target: name, result: 'élu Bourreau' });
    return name;
  }

  // ------------------------------------------------------------------
  // Cartes Événement (extension Nouvelle Lune)
  // ------------------------------------------------------------------
  init_events(enabled = null, frequency = null, rng = null) {
    if (enabled !== null && enabled !== undefined) this.events_enabled = !!enabled;
    if (frequency !== null && frequency !== undefined) this.event_frequency = Math.max(1, parseInt(frequency, 10));
    if (this.events_enabled && !this.event_deck.length && !this.event_history.length) {
      this.event_deck = event_cards.shuffled_deck(rng || this._rng);
    }
    return this.event_deck;
  }

  event_due(night = null) {
    // Vrai si une carte doit être tirée le matin de cette nuit.
    if (!this.events_enabled) return false;
    const n = night === null || night === undefined ? this.night_number : night;
    const freq = Math.max(1, parseInt(this.event_frequency || 1, 10));
    return n > 1 && (n - 2) % freq === 0;
  }

  _draw_event_id(rng = null) {
    const r = rng || this._rng;
    if (!this.event_deck.length) {
      let pool = this.event_discard.length ? this.event_discard.slice() : event_cards.shuffled_deck(r);
      r.shuffle(pool);
      this.event_deck = pool;
      this.event_discard = [];
    }
    return this.event_deck.shift();
  }

  draw_morning_event(rng = null) {
    // Tire et applique la carte du matin selon la fréquence choisie.
    if (!this.events_enabled || this.last_event_draw === this.night_number) return null;
    if (this.current_event && this.current_event.night === this.night_number) return this.current_event;
    if (!this.event_due()) {
      this.last_event_draw = this.night_number;
      return null;
    }
    this.last_event_draw = this.night_number;
    const card_id = this._draw_event_id(rng);
    return this.apply_event(card_id, 'pioche', rng);
  }

  apply_event(card_id, source = 'manuel', rng = null) {
    // Applique une carte Événement (par identifiant ou par nom).
    const card = event_cards.get_event(card_id);
    if (!card) throw new GameError('Carte Événement inconnue.');
    if (this.event_deck.includes(card.id)) this.event_deck.splice(this.event_deck.indexOf(card.id), 1);
    if (!this.event_discard.includes(card.id)) this.event_discard.push(card.id);
    const result = this._apply_event_effect(card, rng);
    const record = {
      night: this.night_number, id: card.id, name: card.name,
      moon: card.moon, timing: card.timing, source,
      text: card.text, result,
      auto: !!card.auto, manual: !!card.manual,
      spirit: card.spirit === undefined ? null : card.spirit,
    };
    this.current_event = record;
    this.event_history.push(record);
    this.action_log.push({ night: this.night_number, action: 'Événement', target: card.name, result });
    return record;
  }

  _apply_event_effect(card, rng = null) {
    const cid = card.id;
    const r = rng || this._rng;
    if (cid === 'miraculée') {
      const victim = this.last_wolf_victim;
      if (victim) {
        const p = this.player(victim);
        if (!p.alive && p.role !== 'Ange') {
          p.alive = true;
          this.deaths = this.deaths.filter((n) => n !== victim);
          if (this.pending_hunters.includes(victim)) this.pending_hunters.splice(this.pending_hunters.indexOf(victim), 1);
          p.role = 'Villageois';
          delete this.death_causes[victim];
          if (this.history.length && this.history[this.history.length - 1].night === this.night_number) {
            const last = this.history[this.history.length - 1];
            last.deaths = (last.deaths || []).filter((n) => n !== victim);
          }
          return `${victim} revient dans la partie comme Simple Villageois.`;
        }
      }
      return 'Aucune victime des Loups-Garous à sauver : aucun effet.';
    }
    if (cid === 'deluge') {
      if (this.living.length >= 6) {
        this.vote_cancelled_today = true;
        return "Le vote du village est supprimé aujourd'hui.";
      }
      return 'Moins de 6 joueurs en jeu : la carte ne s\'applique pas.';
    }
    if (cid === 'jour_des_fous') {
      this.lovers_hate_today = true;
      return ("Les Amoureux se détestent aujourd'hui : si l'un meurt, l'autre reste en vie. " +
        'Échangez les pouvoirs Sorcière/Voyante, Chasseur/Petite Fille et ' +
        'Salvateur/Ancien pour la journée.');
    }
    if (cid === 'cueillette_sylvestre') {
      if (!this.witch_life) {
        this.witch_life = true;
        return 'La Sorcière récupère une potion de vie.';
      }
      if (!this.witch_death) {
        this.witch_death = true;
        return 'La Sorcière récupère une potion de mort.';
      }
      return "La Sorcière n'a aucune potion utilisée à récupérer.";
    }
    if (cid === 'pacte_avec_le_diable') {
      this.pacte_du_diable_active = true;
      return 'Après le vote, le condamné peut faire un pacte avec le diable.';
    }
    if (cid === 'pile_ou_face') {
      this.pile_ou_face_active = true;
      return 'Après le vote, le meneur tire à pile ou face la grâce du condamné (bouton au moment du vote).';
    }
    if (cid === 'enthousiasme') {
      this.second_vote_if_wolf = true;
      return 'Si le prochain éliminé par le village est un Loup-Garou, un second vote aura lieu.';
    }
    if (cid === 'mecontentement') {
      this.second_vote_if_not_wolf = true;
      return 'Si le prochain éliminé par le village n\'est pas un Loup-Garou, un second vote aura lieu.';
    }
    if (cid === 'retour_de_flamme') {
      this.retour_de_flamme_next_night = true;
      return 'Effet actif pour la nuit suivante.';
    }
    if (cid === 'le_spectre') {
      this.spectre_next_night = true;
      return 'Effet actif pour la nuit suivante.';
    }
    if (cid === 'nuit_des_fous') {
      this.nuit_des_fous_next_night = true;
      return 'Nuit des Fous active pour la nuit suivante (pouvoirs échangés, voir le texte).';
    }
    if (cid === 'ensevelissement') {
      this.hide_wolf_victim_roles = true;
      return 'Les rôles des victimes des Loups-Garous ne seront plus dévoilés.';
    }
    if (cid === 'somnambulisme') {
      this.somnambulisme = true;
      return 'À partir de maintenant, le rôle découvert par la Voyante est annoncé à voix haute.';
    }
    if (cid === 'toucher_mortel') {
      this.toucher_mortel = true;
      return 'Règle permanente : la victime des Loups-Garous doit être touchée par un loup.';
    }
    if (cid === 'bourreau') {
      this.bourreau_required = true;
      return 'Élisez un Bourreau (bouton sur l\'écran du jour).';
    }
    if (cid === 'mechant_bredin') {
      this.bredin_pending = true;
      return "Désignez l'allié secret des Loups-Garous (bouton sur l'écran du jour).";
    }
    if (card.spirit) {
      const dead = this.dernier_elimine;
      const spirite = dead ? this._next_living_after_dead(dead) : (this.living_names()[0] || null);
      this.spirite_today = spirite;
      this.spirit_card_today = card.spirit;
      this.spirit_question_today = null;
      this.spirit_answer_today = null;
      if (spirite) {
        return (`Spirite : ${spirite}. Lisez les 4 questions de la carte, ` +
          'puis le Spirite en pose une au premier joueur éliminé.');
      }
      return 'Aucun joueur vivant pour être Spirite.';
    }
    if (card.manual) return 'À appliquer par le meneur.';
    return 'Aucun effet particulier : tour normal.';
  }

  _next_living_after_dead(dead) {
    const order = this._living_after(dead);
    if (order.length) return order[0];
    const names = this.living_names();
    return names.length ? names[0] : null;
  }

  death_role_visible(name) {
    // Faux si l'identité de ce mort doit rester cachée.
    const cause = this.death_causes[name];
    if ((cause === 'wolves' || cause === 'grand_méchant_loup') && this.hide_wolf_victim_roles) return false;
    if (cause === 'vote' && this.hide_vote_role) return false;
    if (name === this.servante_taken_from) return false;
    return true;
  }

  death_role_label(name) {
    return this.death_role_visible(name) ? this.player(name).role : null;
  }

  next_night_role() {
    if (this.winner || this.phase === 'finished') {
      this.current_night_role = null;
      return null;
    }
    const flags = {
      'Voleur': this.thief_done, 'Cupidon': this.cupid_done,
      'Chien-Loup': this.chien_done, 'Enfant Sauvage': this.enfant_done,
      'Renard': this.renard_done, 'Salvateur': this.salvateur_done,
      'Voyante': this.seer_done, 'Loup-Garou': this.wolf_done,
      'Infect Père des Loups': this.infect_done,
      'Grand Méchant Loup': this.gm_done,
      'Loup-Garou Blanc': this.white_done,
      'Sorcière': this.witch_done, 'Joueur de flûte': this.flute_done,
      'Comédien': this.comedien_done, 'Corbeau': this.corbeau_done,
      'Pyromane': this.pyro_done, 'Gitane': this.gitane_done,
    };
    for (const role of NIGHT_ORDER) {
      if (FIRST_NIGHT_ROLES.includes(role) && this.night_number > 1) continue;
      if (VILLAGE_POWER_ROLES.includes(role) && this.village_powers_lost) continue;
      if (role === 'Loup-Garou') {
        if (!this.players.some((p) => p.alive && WOLF_TEAM.includes(p.role))) continue;
        // S'il ne reste que des loups vivants, la meute n'a aucune cible.
        if (!this.players.some((p) => p.alive && !WOLF_TEAM.includes(p.role))) {
          this.wolf_done = true;
          continue;
        }
      } else if (!this.has_night_role(role)) {
        continue;
      }
      if (flags[role]) continue;
      if (role === 'Sorcière') {
        const can_save = this.witch_life && !!this.wolf_victim;
        const can_poison = this.witch_death;
        if (!can_save && !can_poison) {
          this.witch_done = true;
          continue;
        }
      } else if (role === 'Joueur de flûte') {
        if (!this.flute_targets().length) {
          this.flute_done = true;
          continue;
        }
      } else if (role === 'Infect Père des Loups') {
        if (this.infect_used || !this.wolf_victim) {
          this.infect_done = true;
          continue;
        }
      } else if (role === 'Grand Méchant Loup') {
        if (this.wolf_dead_ever || !this.gm_targets().length) {
          this.gm_done = true;
          continue;
        }
      } else if (role === 'Loup-Garou Blanc') {
        // Une nuit sur deux (nuits paires) et seulement s'il reste un loup.
        if (this.night_number % 2 !== 0 || !this.white_wolf_targets().length) {
          this.white_done = true;
          continue;
        }
      } else if (role === 'Renard') {
        if (!this.renard_power) {
          this.renard_done = true;
          continue;
        }
      } else if (role === 'Comédien') {
        if (!this.comedien_powers_left().length) {
          this.comedien_done = true;
          continue;
        }
      } else if (role === 'Pyromane') {
        if (this.pyro_used) {
          this.pyro_done = true;
          continue;
        }
      } else if (role === 'Gitane') {
        if (!this.gitane_deck.length) {
          this.gitane_done = true;
          continue;
        }
      }
      this.current_night_role = role;
      return role;
    }
    this.current_night_role = null;
    return null;
  }

  _renard_group(center) {
    const center_player = this.player(center);
    if (!center_player.alive) throw new GameError('Ce joueur est éliminé.');
    const living = this.players.filter((p) => p.alive).map((p) => p.pseudo);
    const index = living.indexOf(center);
    const total = living.length;
    return [...new Set([living[(index - 1 + total) % total], living[index], living[(index + 1) % total]])];
  }

  thief_must_swap() {
    // Vrai si les deux cartes centrales sont des Loups-Garous.
    return this.center_cards.length === 2 && this.center_cards.every((r) => WOLF_TEAM.includes(r));
  }

  thief_choose(player_name, center_index = null) {
    // Le Voleur échange sa carte contre une carte centrale, ou la garde.
    const thief = this.player(player_name);
    if (thief.role !== 'Voleur' || this.night_number !== 1 || this.thief_done) {
      throw new GameError('Action du Voleur indisponible.');
    }
    if (this.center_cards.length !== 2) throw new GameError('Carte centrale invalide.');
    if (center_index === null || center_index === undefined) {
      // Règle officielle : si les deux cartes centrales sont des Loups-Garous,
      // le Voleur est obligé d'en prendre une.
      if (this.thief_must_swap()) {
        throw new GameError('Les deux cartes centrales sont des Loups-Garous : le Voleur doit en prendre une.');
      }
      this.thief_done = true;
      this.action_log.push({ night: this.night_number, action: 'Voleur', player: player_name, result: 'Voleur' });
      return 'Voleur';
    }
    if (center_index !== 0 && center_index !== 1) throw new GameError('Carte centrale invalide.');
    const taken = this.center_cards[center_index];
    this.center_cards[center_index] = thief.role;
    thief.role = taken;
    this.thief_done = true;
    this.action_log.push({ night: this.night_number, action: 'Voleur', player: player_name, result: thief.role });
    return thief.role;
  }

  cupid_choose(first, second) {
    if (this.night_number !== 1 || this.cupid_done || first === second) {
      throw new GameError('Sélection des amoureux invalide.');
    }
    this.player(first);
    this.player(second);
    this.lovers = [first, second];
    this.player(first).lover = second;
    this.player(second).lover = first;
    this.cupid_done = true;
    this.action_log.push({ night: this.night_number, action: 'Cupidon', couple: [first, second] });
  }

  seer_reveal(target) {
    if (this.seer_done) throw new GameError('La Voyante a déjà utilisé son pouvoir cette nuit.');
    const p = this.player(target);
    if (!p.alive) throw new GameError('Ce joueur est éliminé.');
    this.seer_done = true;
    this.action_log.push({ night: this.night_number, action: 'Voyante', target, result: p.role });
    if (this.somnambulisme) {
      this.seer_public_result = p.role;
      this.seer_public_night = this.night_number;
      this.action_log.push({ night: this.night_number, action: 'Somnambulisme', result: p.role });
    }
    return p.role;
  }

  salvateur_protect(target) {
    if (this.salvateur_done) throw new GameError('Le Salvateur a déjà protégé quelqu\'un cette nuit.');
    const p = this.player(target);
    if (!p.alive) throw new GameError('Ce joueur est éliminé.');
    if (this.last_protected && target === this.last_protected) {
      throw new GameError('Le Salvateur ne peut pas protéger la même personne deux nuits de suite.');
    }
    this.protected = target;
    this.salvateur_done = true;
    this.action_log.push({ night: this.night_number, action: 'Salvateur', target });
    return target;
  }

  wolves_choose(target) {
    const p = this.player(target);
    if (!p.alive || WOLF_TEAM.includes(p.role)) throw new GameError('Cible des Loups invalide.');
    this.wolf_victim = target;
    this.wolf_done = true;
    this.action_log.push({ night: this.night_number, action: 'Loups-Garous', target });
    if (target === this.protected) {
      this.action_log.push({ night: this.night_number, action: 'Salvateur', target, result: 'protégé' });
    }
  }

  infect_act(infect = true) {
    // L'Infect Père des Loups transforme (ou non) la victime des loups.
    if (this.infect_done) throw new GameError("L'Infect Père des Loups a déjà agi cette nuit.");
    if (!this.players.some((p) => p.alive && p.role === 'Infect Père des Loups')) {
      throw new GameError("L'Infect Père des Loups est indisponible.");
    }
    if (!infect) {
      this.infect_done = true;
      return null;
    }
    if (this.infect_used) throw new GameError("L'Infect Père des Loups a déjà utilisé son pouvoir.");
    const victim = this.wolf_victim;
    if (!victim) throw new GameError('Aucune victime des Loups à infecter.');
    const p = this.player(victim);
    this.infect_done = true;
    this.infect_used = true;
    if (p.role === 'Ancien' && this.ancien_resist) {
      // L'Ancien n'est pas affecté par sa première morsure.
      this.ancien_resist = false;
      this.wolf_victim = null;
      this.action_log.push({ night: this.night_number, action: 'Infect Père des Loups', target: victim, result: 'résiste : aucune infection' });
      return `${victim} résiste à la morsure : il n'est pas infecté.`;
    }
    p.role = 'Loup-Garou';
    this.infected_target = victim;
    this.wolf_victim = null;
    this.action_log.push({ night: this.night_number, action: 'Infect Père des Loups', target: victim, result: 'infecté, devient Loup-Garou' });
    return `${victim} est infecté : il devient Loup-Garou.`;
  }

  gm_choose(target) {
    // Seconde victime du Grand Méchant Loup.
    if (this.gm_done) throw new GameError('Le Grand Méchant Loup a déjà agi cette nuit.');
    if (this.wolf_dead_ever) throw new GameError('Le Grand Méchant Loup ne peut plus dévorer de seconde victime.');
    if (!this.players.some((p) => p.alive && p.role === 'Grand Méchant Loup')) {
      throw new GameError('Le Grand Méchant Loup est indisponible.');
    }
    const victim = this.player(target);
    if (!victim.alive || WOLF_TEAM.includes(victim.role)
      || target === this.wolf_victim || target === this.infected_target) {
      throw new GameError('Cible du Grand Méchant Loup invalide.');
    }
    this.gm_victim = target;
    this.gm_done = true;
    this.action_log.push({ night: this.night_number, action: 'Grand Méchant Loup', target });
    return target;
  }

  white_wolf_choose(target) {
    // Le Loup-Garou Blanc élimine un autre loup, une nuit sur deux.
    if (this.white_done) throw new GameError('Le Loup-Garou Blanc a déjà agi cette nuit.');
    if (this.night_number % 2 !== 0) throw new GameError("Le Loup-Garou Blanc n'agit qu'une nuit sur deux.");
    if (!this.players.some((p) => p.alive && p.role === 'Loup-Garou Blanc')) {
      throw new GameError('Le Loup-Garou Blanc est indisponible.');
    }
    const victim = this.player(target);
    if (!victim.alive || !WOLF_ROLES.includes(victim.role)) {
      throw new GameError('Le Loup-Garou Blanc doit éliminer un autre Loup-Garou.');
    }
    this.white_done = true;
    this.action_log.push({ night: this.night_number, action: 'Loup-Garou Blanc', target, result: 'éliminé' });
    this._kill(target, 'white_wolf');
    this._check_winner();
    return target;
  }

  renard_choose(center) {
    // Le Renard flaire le joueur central et ses deux voisins vivants.
    if (this.renard_done) throw new GameError('Le Renard a déjà flairé cette nuit.');
    // has_night_role couvre aussi le Renard infecté qui garde son pouvoir.
    if (!this.has_night_role('Renard')) throw new GameError('Le Renard est indisponible.');
    if (!this.renard_power) throw new GameError('Le Renard a perdu son pouvoir.');
    const center_player = this.player(center);
    if (!center_player.alive) throw new GameError('Ce joueur est éliminé.');
    const living = this.players.filter((p) => p.alive).map((p) => p.pseudo);
    const index = living.indexOf(center);
    const total = living.length;
    const group = [...new Set([living[(index - 1 + total) % total], living[index], living[(index + 1) % total]])];
    const found = group.some((name) => WOLF_TEAM.includes(this.player(name).role));
    if (!found) this.renard_power = false;
    this.renard_done = true;
    this.action_log.push({ night: this.night_number, action: 'Renard', target: center, group, result: found ? 'loup' : 'aucun loup' });
    return [group, found];
  }

  chien_choose(choice) {
    // Choix définitif du Chien-Loup la première nuit.
    if (this.night_number !== 1 || this.chien_done) throw new GameError('Choix du Chien-Loup indisponible.');
    const player = this.players.find((p) => p.alive && p.role === 'Chien-Loup');
    if (!player) throw new GameError('Le Chien-Loup est indisponible.');
    if (choice !== 'village' && choice !== 'loup') throw new GameError('Choix du Chien-Loup invalide.');
    const new_role = choice === 'village' ? 'Villageois' : 'Loup-Garou';
    player.role = new_role;
    this.chien_done = true;
    this.action_log.push({ night: this.night_number, action: 'Chien-Loup', player: player.pseudo, result: new_role });
    return new_role;
  }

  enfant_choose(model) {
    // L'Enfant Sauvage choisit son modèle la première nuit.
    if (this.night_number !== 1 || this.enfant_done) throw new GameError("Choix de l'Enfant Sauvage indisponible.");
    const child = this.players.find((p) => p.alive && p.role === 'Enfant Sauvage');
    if (!child) throw new GameError("L'Enfant Sauvage est indisponible.");
    if (model === child.pseudo) throw new GameError("L'Enfant Sauvage ne peut pas se choisir lui-même.");
    const target = this.player(model);
    if (!target.alive) throw new GameError('Ce joueur est éliminé.');
    child.model = model;
    this.enfant_done = true;
    this.action_log.push({ night: this.night_number, action: 'Enfant Sauvage', player: child.pseudo, target: model });
    return model;
  }

  flute_choose(first, second = null) {
    if (this.flute_done) throw new GameError('Le Joueur de flûte a déjà charmé cette nuit.');
    const available = new Set(this.flute_targets().map((p) => p.pseudo));
    const picks = [];
    for (const name of [first, second]) {
      if (!name) continue;
      if (picks.includes(name)) throw new GameError('Choisis deux joueurs différents.');
      if (!available.has(name)) throw new GameError(`${name} est déjà charmé, éliminé ou introuvable.`);
      picks.push(name);
    }
    if (!picks.length) throw new GameError('Choisis au moins un joueur à charmer.');
    if (picks.length < 2 && available.size >= 2) throw new GameError('Le Joueur de flûte doit charmer deux joueurs.');
    this.charmed.push(...picks);
    this.flute_done = true;
    this.action_log.push({ night: this.night_number, action: 'Joueur de flûte', charmed: picks });
    this._check_winner();
    return picks;
  }

  witch_act(save = false, poison_target = null) {
    if (this.witch_done) throw new GameError('La Sorcière a déjà agi.');
    if (save && poison_target && poison_target === this.wolf_victim) {
      throw new GameError('La Sorcière ne peut pas sauver et empoisonner la même personne pendant la même nuit.');
    }
    // Tout valider avant de consommer une potion.
    let target = null;
    if (save) {
      if (!this.witch_life || !this.wolf_victim) throw new GameError('Potion de vie indisponible.');
    }
    if (poison_target) {
      if (!this.witch_death) throw new GameError('Potion de mort indisponible.');
      target = this.player(poison_target);
      if (!target.alive) throw new GameError('La cible est déjà morte.');
    }
    if (save) {
      this.witch_life = false;
      this.wolf_victim = null;
    }
    if (target !== null) {
      this.witch_death = false;
      this._kill(poison_target, 'potion');
    }
    this.witch_done = true;
    this.action_log.push({ night: this.night_number, action: 'Sorcière', save: !!save, poison: poison_target });
  }

  _gm_stop_card(p) {
    // Carte d'origine du joueur, en tenant compte du Voleur.
    let card = p.initial_role;
    if (card === 'Voleur') {
      for (const e of this.action_log) {
        if (e.action === 'Voleur' && e.player === p.pseudo) card = e.result;
      }
    }
    return card;
  }

  _mark_dead(p, cause) {
    // Marque un joueur mort et applique les effets liés à cette mort.
    p.alive = false;
    if (!this.deaths.includes(p.pseudo)) this.deaths.push(p.pseudo);
    this.death_causes[p.pseudo] = cause;
    this.dernier_elimine = p.pseudo;
    // Règle officielle du Pacte : la seconde victime du Grand Méchant Loup
    // est perdue dès qu'un Loup-Garou, un Enfant Sauvage ou un Chien-Loup
    // est éliminé (même resté du côté du village).
    if (WOLF_TEAM.includes(p.role) || GM_STOP_ROLES.includes(this._gm_stop_card(p))) {
      this.wolf_dead_ever = true;
    }
    if (p.role === 'Chasseur' && !this.village_powers_lost && !this.pending_hunters.includes(p.pseudo)) {
      this.pending_hunters.push(p.pseudo);
    }
    if (p.role === 'Bouc Émissaire') this.bouc_voters_pending = true;
    if (p.role === "Chevalier à l'Épée Rouillée" && (cause === 'wolves' || cause === 'grand_méchant_loup')) {
      const wolf = this.first_wolf_left_of(p.pseudo);
      if (wolf) {
        this.chevalier_curse = wolf;
        this.action_log.push({ night: this.night_number, action: "Chevalier à l'Épée Rouillée", target: wolf, result: 'contaminé : mourra au début de la nuit suivante' });
      }
    }
    if (this.bourreau === p.pseudo) {
      this.bourreau = null;
      if (this.players.some((q) => q.alive)) this.bourreau_required = true;
    }
    if (p.role === 'Ancien' && (cause === 'vote' || cause === 'potion' || cause === 'hunter')) {
      this.village_powers_lost = true;
      this.action_log.push({ night: this.night_number, action: 'Ancien', target: p.pseudo, result: 'les pouvoirs du village sont perdus' });
    }
    // L'Enfant Sauvage devient Loup-Garou dès que son modèle meurt.
    for (const child of this.players) {
      if (child.alive && child.role === 'Enfant Sauvage' && child.model === p.pseudo) {
        child.role = 'Loup-Garou';
        this.action_log.push({ night: this.night_number, action: 'Enfant Sauvage', player: child.pseudo, result: `${p.pseudo} éliminé : devient Loup-Garou` });
      }
    }
    // L'Ange gagne seul s'il est éliminé au premier tour.
    if (p.role === 'Ange' && this.night_number <= 1 && this.winner === null) {
      this.winner = 'Ange';
      this.phase = 'finished';
      this.action_log.push({ night: this.night_number, action: 'Ange', target: p.pseudo, result: 'gagne seul' });
    }
  }

  _kill(name, cause) {
    const p = this.player(name);
    if (!p.alive) return [];
    this._mark_dead(p, cause);
    const cascaded = [];
    if (p.lover && !this.lovers_hate_today) {
      const lover = this.player(p.lover);
      if (lover.alive) {
        this._mark_dead(lover, 'lover');
        cascaded.push(lover.pseudo);
      }
    }
    return cascaded;
  }

  resolve_hunter(hunter_name, target) {
    if (!this.pending_hunters.includes(hunter_name)) throw new GameError("Ce Chasseur n'a pas de tir en attente.");
    const victim = this.player(target);
    if (!victim.alive || victim.pseudo === hunter_name) throw new GameError('Cible invalide.');
    this.pending_hunters.splice(this.pending_hunters.indexOf(hunter_name), 1);
    this._kill(target, 'hunter');
    this._check_winner();
  }

  hunter_decline(hunter_name) {
    // Le Chasseur choisit de ne pas tirer.
    if (!this.pending_hunters.includes(hunter_name)) throw new GameError("Ce Chasseur n'a pas de tir en attente.");
    this.pending_hunters.splice(this.pending_hunters.indexOf(hunter_name), 1);
  }

  _night_wolf_kill(victim, cause) {
    // Applique une mort causée par les loups la nuit. Renvoie true si tué.
    const p = this.player(victim);
    // La protection du Salvateur ne fonctionne pas sur la Petite Fille.
    if (victim === this.protected && p.role !== 'Petite Fille') {
      this.action_log.push({ night: this.night_number, action: 'Salvateur', target: victim, result: 'protection réussie' });
      return false;
    }
    if (p.role === 'Ancien' && this.ancien_resist) {
      this.ancien_resist = false;
      this.action_log.push({ night: this.night_number, action: 'Ancien', target: victim, result: 'résiste à sa première morsure' });
      return false;
    }
    this._kill(victim, cause);
    return true;
  }

  finish_night() {
    // Pyromane : si sa maison est celle des loups, le premier loup à droite
    // de la victime est carbonisé et il n'y a aucune victime.
    if (this.pyro_target && this.wolf_victim === this.pyro_target) {
      const victim = this.player(this.pyro_target);
      if (victim.alive && !WOLF_TEAM.includes(victim.role)) {
        const wolf = this.first_wolf_right_of(this.pyro_target);
        this.wolf_victim = null;
        this.gm_victim = null;
        if (wolf) this._kill(wolf, 'pyromane');
        this.action_log.push({
          night: this.night_number, action: 'Pyromane', target: this.pyro_target,
          result: wolf ? `la maison de la victime brûle : ${wolf} carbonisé` : 'la maison de la victime brûle',
        });
      }
    }
    // Retour de Flamme (Premier Croissant).
    if (this.retour_de_flamme_next_night) {
      this.retour_de_flamme_next_night = false;
      if (this.wolf_victim) {
        const victim = this.player(this.wolf_victim);
        if (victim.role === 'Villageois') {
          victim.role = 'Loup-Garou';
          this.wolf_victim = null;
          this.action_log.push({ night: this.night_number, action: 'Retour de Flamme', target: victim.pseudo, result: 'devient Loup-Garou' });
        } else {
          const wolf = this.first_wolf_left_of(victim.pseudo);
          this.wolf_victim = null;
          if (wolf) this._kill(wolf, 'retour_de_flamme');
          this.action_log.push({ night: this.night_number, action: 'Retour de Flamme', target: victim.pseudo, result: wolf ? `${wolf} foudroyé` : 'aucun loup à foudroyer' });
        }
      } else {
        this.action_log.push({ night: this.night_number, action: 'Retour de Flamme', result: 'aucune victime' });
      }
    }
    // Le Spectre (Premier Croissant).
    if (this.spectre_next_night) {
      this.spectre_next_night = false;
      if (this.wolf_victim) {
        const victim = this.player(this.wolf_victim);
        const old_wolf = this.first_wolf_left_of(victim.pseudo);
        victim.role = 'Loup-Garou';
        this.wolf_victim = null;
        this.action_log.push({ night: this.night_number, action: 'Le Spectre', target: victim.pseudo, result: 'devient Loup-Garou' });
        if (old_wolf) {
          this._kill(old_wolf, 'spectre');
          this.action_log[this.action_log.length - 1].result = `devient Loup-Garou ; ${old_wolf} éliminé`;
        }
      }
    }
    if (this.nuit_des_fous_next_night) this.nuit_des_fous_next_night = false;
    let wolf_victim_name = null;
    if (this.wolf_victim) {
      if (this._night_wolf_kill(this.wolf_victim, 'wolves')) wolf_victim_name = this.wolf_victim;
    }
    this.last_wolf_victim = wolf_victim_name;
    if (this.gm_victim) this._night_wolf_kill(this.gm_victim, 'grand_méchant_loup');
    this.wolf_victim = null;
    this.gm_victim = null;
    this.infected_target = null;
    this.pyro_target = null;
    // Gitane : la question Spiritisme est posée le matin suivant.
    if (this.gitane_pending) {
      this.spirite_today = this.gitane_pending.target;
      this.spirit_card_today = this.gitane_pending.card;
      this.spirit_question_today = this.gitane_pending.question;
      this.spirit_answer_today = null;
      this.gitane_pending = null;
    }
    this.phase = 'day';
    // Carte Événement du matin avant de décider la victoire : Miraculée
    // peut sauver la dernière victime et relancer la partie.
    this.draw_morning_event();
    const result = [...new Set(this.deaths)];
    this.history.push({ night: this.night_number, deaths: result.slice() });
    this._check_winner();
    return result;
  }

  vote(target, second = null) {
    // Vote du village. Renvoie false si l'Idiot du Village est gracié.
    const p = this.player(target);
    if (this.phase !== 'day' || !p.alive) throw new GameError('Vote invalide.');
    if (second === null || second === undefined) second = !!this.second_vote_pending;
    if (second) {
      this.second_vote_pending = false;
      this.second_vote_reason = null;
    }
    if (p.role === 'Idiot du Village' && !this.idiot_revealed) {
      this.idiot_revealed = true;
      this.corbeau_target = null;
      this.action_log.push({ night: this.night_number, action: 'Vote', target, result: 'Idiot du Village gracié' });
      return false;
    }
    this._kill(target, 'vote');
    this.action_log.push({ night: this.night_number, action: 'Vote', target, second: !!second });
    if (!second) {
      this.corbeau_target = null;
      this.pacte_du_diable_active = false;
    }
    if (!second && this.winner === null) {
      let reason = null;
      if (this.juge_second_vote_requested) {
        reason = 'Juge Bègue';
        this.juge_second_vote_requested = false;
      }
      if (this.second_vote_if_wolf) {
        if (WOLF_TEAM.includes(p.role)) reason = reason || 'Enthousiasme';
        this.second_vote_if_wolf = false;
      }
      if (this.second_vote_if_not_wolf) {
        if (!WOLF_TEAM.includes(p.role)) reason = reason || 'Mécontentement';
        this.second_vote_if_not_wolf = false;
      }
      if (reason) {
        this.second_vote_pending = true;
        this.second_vote_reason = reason;
        this.action_log.push({ night: this.night_number, action: 'Second vote', result: reason });
      }
    }
    this._check_winner();
    return true;
  }

  flip_pile_ou_face(coin = null) {
    // Tire à pile ou face (une fois) pour l'événement Pile ou Face.
    if (!this.pile_ou_face_active) return null;
    this.pile_ou_face_active = false;
    const c = (coin === 'pile' || coin === 'face') ? coin : this._rng.choice(['pile', 'face']);
    this.action_log.push({ night: this.night_number, action: 'Pile ou Face', target: null, result: c });
    return c;
  }

  vote_pile_ou_face(target, coin = null) {
    // Résout le vote avec Pile ou Face. Renvoie 'pile' ou 'face'.
    const c = this.flip_pile_ou_face(coin);
    if (c === 'pile') {
      this.action_log.push({ night: this.night_number, action: 'Vote', target, result: 'gracié par Pile ou Face' });
      return 'pile';
    }
    this.vote(target);
    return 'face';
  }

  vote_pacte(target) {
    // Le condamné survit par un pacte avec le diable et devient débiteur.
    const p = this.player(target);
    if (this.phase !== 'day' || !p.alive) throw new GameError('Vote invalide.');
    this.pacte_du_diable_active = false;
    if (!this.pacte_debtors.includes(target)) this.pacte_debtors.push(target);
    this.corbeau_target = null;
    this.action_log.push({ night: this.night_number, action: 'Pacte avec le Diable', target, result: 'survit' });
    return target;
  }

  _check_winner() {
    // L'Ange vainqueur au premier tour garde sa victoire définitive.
    if (this.winner === 'Ange') {
      this.phase = 'finished';
      return;
    }
    // On recalcule la victoire : un Chasseur qui tire après un vote peut
    // changer le résultat (les morts ne sont pas encore tous appliqués).
    this.winner = null;
    const alive = this.living;
    const flute = alive.find((p) => p.role === 'Joueur de flûte') || null;
    const others = alive.filter((p) => flute === null || p.pseudo !== flute.pseudo);
    const white_wolf = alive.some((p) => p.role === 'Loup-Garou Blanc');
    const wolves = alive.filter((p) => WOLF_ROLES.includes(p.role));
    const villagers = alive.filter((p) => !WOLF_ROLES.includes(p.role) && p.role !== 'Loup-Garou Blanc');
    if (!alive.length) {
      // Pacte : s'il ne reste aucun survivant, aucun camp ne remporte la victoire.
      this.winner = 'Aucun';
    } else if (this._sectaire_wins()) {
      this.winner = 'Abominable Sectaire';
    } else if (flute && alive.length > 1 && others.length && others.every((p) => this.charmed.includes(p.pseudo))) {
      this.winner = 'Joueur de flûte';
    } else if (this.lovers && alive.length === 2 && alive.every((p) => this.lovers.includes(p.pseudo))) {
      this.winner = 'Amoureux';
    } else if (alive.length === 1 && alive[0].role === 'Loup-Garou Blanc') {
      this.winner = 'Loup-Garou Blanc';
    } else if (!wolves.length && !white_wolf) {
      this.winner = 'Village';
      // L'Ange encore en jeu au premier tour devient simple villageois.
      for (const p of alive) {
        if (p.role === 'Ange') {
          p.role = 'Villageois';
          this.action_log.push({ night: this.night_number, action: 'Ange', player: p.pseudo, result: 'devient Villageois' });
        }
      }
    } else if (wolves.length && !villagers.length && !white_wolf) {
      this.winner = 'Loups-Garous';
    }
    if (this.winner) this.phase = 'finished';
  }

  next_day() {
    if (this.night_number === 1) {
      // L'Ange qui n'a pas gagné au premier tour devient simple Villageois.
      for (const p of this.players) {
        if (p.alive && p.role === 'Ange') {
          p.role = 'Villageois';
          this.action_log.push({ night: 1, action: 'Ange', player: p.pseudo, result: 'devient Villageois' });
        }
      }
    }
    this.night_number += 1;
    this.deaths = [];
    this.wolf_victim = null;
    this.gm_victim = null;
    this.infected_target = null;
    this.thief_done = this.cupid_done = this.seer_done = false;
    this.wolf_done = this.witch_done = false;
    this.salvateur_done = this.flute_done = false;
    this.infect_done = this.gm_done = this.white_done = this.renard_done = false;
    this.corbeau_done = this.pyro_done = this.comedien_done = this.gitane_done = false;
    this.corbeau_target = null;
    this.garde_used_today = false;
    this.juge_second_vote_requested = false;
    this.second_vote_pending = false;
    this.second_vote_reason = null;
    this.vote_cancelled_today = false;
    this.lovers_hate_today = false;
    this.pile_ou_face_active = false;
    this.pacte_du_diable_active = false;
    this.current_event = null;
    this.spirite_today = null;
    this.spirit_card_today = null;
    this.spirit_question_today = null;
    this.spirit_answer_today = null;
    this.seer_public_result = null;
    this.last_wolf_victim = null;
    if (this.allowed_voters && this.allowed_voters_day && this.allowed_voters_day < this.night_number) {
      this.allowed_voters = null;
      this.allowed_voters_day = null;
    }
    this.last_protected = this.protected;
    this.protected = null;
    this.current_night_role = null;
    this.phase = 'night';
    // Chevalier à l'Épée Rouillée : le loup contaminé meurt au début de la nuit.
    if (this.chevalier_curse) {
      const cursed = this.chevalier_curse;
      this.chevalier_curse = null;
      if (this.player(cursed).alive) {
        this._kill(cursed, 'chevalier');
        this.action_log.push({ night: this.night_number, action: "Chevalier à l'Épée Rouillée", target: cursed, result: 'meurt au début de la nuit' });
      }
    }
    return "Le village s'endort. Tout le monde ferme les yeux. La nuit commence.";
  }

  _state_dict() {
    // État sérialisable, sans la pile d'annulation.
    const data = clone({ ...this });
    delete data.undo_stack;
    data.players = this.players.map((p) => p.to_dict());
    data.lovers = this.lovers ? this.lovers.slice() : null;
    return data;
  }

  to_dict() {
    const data = this._state_dict();
    data.undo_stack = clone(this.undo_stack);
    return data;
  }

  undo() {
    // Restaure l'état juste avant la dernière action du meneur.
    if (!this.undo_stack.length) return null;
    const entry = this.undo_stack.pop();
    const stack = this.undo_stack;
    const restored = Game.from_dict(entry.state || {});
    Object.assign(this, restored);
    this.undo_stack = stack;
    return entry.context || 'night';
  }

  static from_dict(data) {
    const obj = Object.create(Game.prototype);
    const d = data || {};
    for (const [key, value] of Object.entries(d)) obj[key] = value;
    obj.players = (d.players || []).map((p) => Player.from_dict(p));
    // Compatibilité avec les sauvegardes antérieures à la version 1.0.0.5.
    const defaults = {
      timer_remaining: null, action_log: [], paused: false,
      salvateur_done: false, flute_done: false,
      protected: null, last_protected: null, charmed: [],
      gm_victim: null, infected_target: null, infect_used: false,
      infect_done: false, gm_done: false, white_done: false,
      renard_done: false, renard_power: true, chien_done: false,
      enfant_done: false, ancien_resist: true,
      village_powers_lost: false, idiot_revealed: false,
      wolf_dead_ever: false, undo_stack: [],
      events_enabled: false, event_frequency: 1,
      event_deck: [], event_discard: [], event_history: [],
      current_event: null, last_event_draw: 0,
      vote_cancelled_today: false, lovers_hate_today: false,
      hide_wolf_victim_roles: false, somnambulisme: false,
      toucher_mortel: false, bourreau: null,
      bourreau_required: false, hide_vote_role: false,
      bredin_ally: null, bredin_pending: false,
      pile_ou_face_active: false, pacte_du_diable_active: false,
      pacte_debtors: [], second_vote_if_wolf: false,
      second_vote_if_not_wolf: false,
      retour_de_flamme_next_night: false, spectre_next_night: false,
      nuit_des_fous_next_night: false, dernier_elimine: null,
      death_causes: {}, last_wolf_victim: null,
      spirite_today: null, spirit_card_today: null,
      spirit_question_today: null, spirit_answer_today: null,
      gitane_deck: [1, 2, 3, 4, 5], gitane_pending: null,
      bouc_voters_pending: false, allowed_voters: null,
      allowed_voters_day: null, corbeau_done: false,
      corbeau_target: null, pyro_done: false, pyro_used: false,
      pyro_target: null, comedien_done: false,
      comedien_used: [], gitane_done: false, juge_used: false,
      juge_second_vote_requested: false, second_vote_pending: false,
      second_vote_reason: null, chevalier_curse: null,
      servante_used: false, servante_taken_from: null,
      sectaire_groups: null, garde_hand: [],
      garde_used_today: false, seer_public_result: null,
      seer_public_night: 0,
    };
    for (const [key, value] of Object.entries(defaults)) {
      if (!(key in obj) || obj[key] === null || obj[key] === undefined) {
        obj[key] = value !== null && typeof value === 'object' ? clone(value) : value;
      }
    }
    if (!Array.isArray(obj.charmed)) obj.charmed = [];
    if (!Array.isArray(obj.undo_stack)) obj.undo_stack = [];
    obj.lovers = d.lovers && d.lovers.length ? Array.from(d.lovers) : null;
    obj.pending_hunters = d.pending_hunters || [];
    Object.defineProperty(obj, '_rng', {
      value: defaultRng, writable: true, enumerable: false, configurable: true,
    });
    return obj;
  }
}

// Équivalent du décorateur @_undoable de game.py : enregistre l'état du jeu
// juste avant chaque action du meneur (25 annulations au maximum).
const UNDOABLE_METHODS = [
  'comedien_act', 'corbeau_choose', 'pyro_choose', 'gitane_act', 'servante_take',
  'garde_announce', 'set_bredin_ally', 'set_bourreau', 'thief_choose',
  'cupid_choose', 'seer_reveal', 'salvateur_protect', 'wolves_choose',
  'infect_act', 'gm_choose', 'white_wolf_choose', 'renard_choose',
  'chien_choose', 'enfant_choose', 'flute_choose', 'witch_act',
  'resolve_hunter', 'hunter_decline', 'vote',
];
for (const name of UNDOABLE_METHODS) {
  const original = Game.prototype[name];
  Game.prototype[name] = function (...args) {
    const snapshot = this._state_dict();
    const context = this._action_context !== undefined ? this._action_context : 'night';
    const result = original.apply(this, args);
    this.undo_stack.push({ state: snapshot, context });
    if (this.undo_stack.length > 25) this.undo_stack.splice(0, this.undo_stack.length - 25);
    return result;
  };
}

export default {
  Game, GameError, Player, BASE_ROLES, WOLF_ROLES, WOLF_TEAM, SOLO_ROLES,
  FIRST_NIGHT_ROLES, VILLAGE_POWER_ROLES, KEPT_POWER_ROLES, NIGHT_ORDER,
  GM_STOP_ROLES, UNIQUE_ROLES, GROUP_ROLES, COMEDIEN_POWERS, preset_composition,
};
