// Contrôleur de l'application : état, navigation, sauvegarde de la partie en cours,
// et logique commune aux écrans (fin de partie, annulation, soirée).
import * as profiles from './profiles.js';
import { Game, GameError } from './game.js';
import AudioManager from './audio.js';
import Narrator from './narration.js';
import { h, clear, alertDialog, confirmDialog, eliminateConfirm, toast, vibrate } from './ui.js';
import { camp_label, winner_color, points_short } from './roles.js';
import { camp_won } from './statistics.js';
import { player_camp, game_results, points_short as ptsShort } from './roles.js';
import * as soiree_badges from './soiree_badges.js';
import { renderHome, renderSetup, renderNames, renderGroups, renderStats, renderPlayers,
  renderHistory, renderSettings, renderTutorial, renderPause } from './screens-menu.js';
import { renderRoles, renderReveal, renderLovers, renderTransition, renderNight,
  renderHunter, renderDay, renderVictory, renderSoireeSummary } from './screens-game.js';
import { readCurrentGame, writeCurrentGame, clearCurrentGame, hasSavedGame } from './current_game.js';

export { readCurrentGame, clearCurrentGame, hasSavedGame };

function intOr(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

const ROUTES = {
  home: renderHome, setup: renderSetup, names: renderNames, groups: renderGroups,
  roles: renderRoles, reveal: renderReveal, lovers: renderLovers, transition: renderTransition,
  night: renderNight, hunter: renderHunter, day: renderDay, victory: renderVictory,
  soiree_summary: renderSoireeSummary, stats: renderStats, players: renderPlayers,
  history: renderHistory, settings: renderSettings, pause: renderPause, tutorial: renderTutorial,
};

export class App {
  constructor() {
    profiles.configure();
    this.pending_cupid_selection = [];
    this.pending_flute_selection = [];
    this.pending_night_role = null;
    this.pending_composition = null;
    this.active_group_id = null;
    this.soiree = null;
    this.soiree_summary = null;
    this.pending_soiree = false;
    this.tutorial_return = 'home';
    this.audio = new AudioManager();
    this.narrator = new Narrator();
    this.player_names = [];
    this.player_ids = [];
    this.game = null;
    this.reveal_index = 0;
    this.lover_index = 0;
    this.morning_deaths = [];
    this.night_intro_pending = false;
    this.hunter_return = 'day';
    this.transition_callback = null;
    this.pause_return = 'night';
    this.settings_return = 'home';
    this.roles_filter = 'Tous';
    this.group_filter = null;
    this.history_tab = 'matches';
    this.screen = 'home';
    this._cleanup = [];
    this._token = 0;
  }

  // ------------------------------------------------------------------
  // Navigation et cycle de vie des écrans
  // ------------------------------------------------------------------
  addCleanup(fn) {
    if (typeof fn === 'function') this._cleanup.push(fn);
    return fn;
  }

  runCleanup() {
    const list = this._cleanup;
    this._cleanup = [];
    for (const fn of list) {
      try { fn(); } catch (e) { /* nettoyage sans risque */ }
    }
  }

  // Programme une action différée, annulée si on change d'écran.
  after(ms, fn) {
    let cancel = null;
    const id = setTimeout(() => {
      this._cleanup = this._cleanup.filter((x) => x !== cancel);
      fn();
    }, ms);
    cancel = () => clearTimeout(id);
    this._cleanup.push(cancel);
    return cancel;
  }

  // Intervalle annulé automatiquement au changement d'écran.
  every(ms, fn) {
    const id = setInterval(fn, ms);
    const cancel = () => clearInterval(id);
    this._cleanup.push(cancel);
    return cancel;
  }

  show(name) {
    this.runCleanup();
    this.screen = name;
    this._token += 1;
    const screenEl = document.getElementById('screen');
    const topbar = document.getElementById('topbar');
    clear(screenEl);
    clear(topbar);
    screenEl.className = 'screen';
    topbar.className = 'topbar';
    const fn = ROUTES[name] || ROUTES.home;
    fn(this);
    window.scrollTo(0, 0);
  }

  // Construit l'en-tête (barre supérieure) et renvoie la zone d'écran.
  frame({ title = '', subtitle = '', back = null, actions = [], border = true } = {}) {
    const topbar = document.getElementById('topbar');
    const screen = document.getElementById('screen');
    clear(topbar);
    topbar.className = `topbar${border ? ' has-border' : ''}`;
    if (back !== null && back !== undefined) {
      topbar.appendChild(h('button', {
        class: 'icon-btn', type: 'button', 'aria-label': 'Retour', text: '←',
        onclick: () => {
          this.audio.sfx('click');
          if (typeof back === 'function') back();
          else this.show(back);
        },
      }));
    }
    topbar.appendChild(h('div', { class: 'tb-titles' },
      h('div', { class: 'tb-title', text: title }),
      subtitle ? h('div', { class: 'tb-sub', text: subtitle }) : null));
    if (actions.length) {
      const holder = h('div', { class: 'tb-actions' });
      for (const action of actions) holder.appendChild(action);
      topbar.appendChild(holder);
    }
    return screen;
  }

  iconButton(text, label, onClick, extra = '') {
    return h('button', {
      class: `icon-btn ${extra}`.trim(), type: 'button', 'aria-label': label, title: label, text,
      onclick: onClick,
    });
  }

  pauseButton() {
    return this.iconButton('⏸', 'Pause', () => {
      this.audio.sfx('click');
      this.openPause();
    });
  }

  settingsButton() {
    return this.iconButton('⚙', 'Paramètres', () => {
      this.audio.sfx('click');
      this.settings_return = 'home';
      this.show('settings');
    });
  }

  // ------------------------------------------------------------------
  // Retours simples
  // ------------------------------------------------------------------
  alert(message, title = '') {
    return alertDialog(message, title);
  }

  confirm(options) {
    return confirmDialog(options);
  }

  eliminateConfirm(name, message = null) {
    return eliminateConfirm(name, message);
  }

  sfx(key) {
    try { this.audio.sfx(key); } catch (e) { /* ignoré */ }
  }

  vibrate(pattern = 35) {
    vibrate(pattern);
  }

  toast(message) {
    toast(message);
  }

  // ------------------------------------------------------------------
  // Sauvegarde de la partie en cours
  // ------------------------------------------------------------------
  save_game({
    reveal_index = undefined, stage = undefined, lover_index = undefined,
    night_state = undefined, soiree = undefined,
  } = {}) {
    if (!this.game) return null;
    const previous = readCurrentGame() || {};
    const data = this.game.to_dict();
    if (soiree === undefined) soiree = this.soiree;
    if (soiree) data._soiree = { ...soiree };
    if (night_state === undefined && previous && typeof previous === 'object' && '_night_state' in previous) {
      data._night_state = previous._night_state;
    } else if (night_state !== undefined) {
      data._night_state = night_state;
    }
    data._stage = stage || (this.game.phase === 'day' ? 'day' : 'night');
    if (reveal_index !== undefined && reveal_index !== null) data._reveal_index = Math.trunc(reveal_index);
    if (lover_index !== undefined && lover_index !== null) data._lover_index = Math.trunc(lover_index);
    writeCurrentGame(data);
    return data;
  }

  async resume() {
    const data = readCurrentGame();
    if (!data || !Array.isArray(data.players) || !data.players.length) {
      await this.alert('Aucune partie sauvegardée.');
      return;
    }
    try {
      this.game = Game.from_dict(data);
      this.game.paused = false;
      const saved_soiree = data._soiree;
      this.soiree = (saved_soiree && typeof saved_soiree === 'object' && saved_soiree.id) ? { ...saved_soiree } : null;
      if (this.soiree) profiles.set_setting('active_soiree', { ...this.soiree });
      this.pending_soiree = false;
      const stage = data._stage || 'night';
      this.reveal_index = intOr(data._reveal_index, this.game.players.length);
      this.lover_index = intOr(data._lover_index, 0);
      const night_state = (data._night_state && typeof data._night_state === 'object') ? data._night_state : {};
      this.pending_cupid_selection = Array.isArray(night_state.cupid_selection) ? [...night_state.cupid_selection] : [];
      this.pending_flute_selection = Array.isArray(night_state.flute_selection) ? [...night_state.flute_selection] : [];
      this.pending_night_role = night_state.role || null;
      if (stage === 'reveal') {
        this.show('reveal');
      } else if (stage === 'lovers') {
        this.show('lovers');
      } else if (stage === 'hunter') {
        this.hunter_return = this.game.phase === 'night' ? 'night' : 'day';
        this.show('hunter');
      } else {
        this.show(this.game.phase === 'night' ? 'night' : 'day');
      }
    } catch (e) {
      await this.alert('Sauvegarde impossible à charger : ' + (e && e.message ? e.message : String(e)));
    }
  }

  // ------------------------------------------------------------------
  // Soirée
  // ------------------------------------------------------------------
  save_soiree_state() {
    if (this.soiree) profiles.set_setting('active_soiree', { ...this.soiree });
  }

  begin_soiree_from_players() {
    if (!this.pending_soiree) return;
    this.soiree = profiles.create_soiree();
    Object.assign(this.soiree, {
      player_names: [...this.player_names],
      player_ids: [...this.player_ids],
      group_id: this.active_group_id,
      composition: null,
    });
    this.pending_soiree = false;
    this.save_soiree_state();
    this.sfx('soiree');
  }

  async resume_soiree() {
    const active = profiles.get_setting('active_soiree', null);
    if (!active || typeof active !== 'object' || !active.id) {
      this.soiree = null;
      await this.alert('Aucune soirée en cours.');
      return;
    }
    this.soiree = { ...active };
    this.pending_soiree = false;
    const names = (Array.isArray(active.player_names) ? active.player_names : []).map(String);
    const ids = Array.isArray(active.player_ids) ? [...active.player_ids] : [];
    if (names.length >= 4) {
      this.player_names = names;
      this.player_ids = ids;
      this.active_group_id = active.group_id || null;
      const composition = active.composition;
      this.pending_composition = (composition && typeof composition === 'object' && Object.keys(composition).length)
        ? { ...composition } : null;
      this.pending_cupid_selection = [];
      this.pending_flute_selection = [];
      this.pending_night_role = null;
      this.morning_deaths = [];
      this.night_intro_pending = false;
      this.game = null;
      this.show('roles');
    } else {
      this.show('setup');
    }
  }

  record_soiree_match(match_id, game = null) {
    if (!this.soiree || !match_id) return false;
    const round_no = intOr(this.soiree.round, 1);
    if (!profiles.link_soiree_match(this.soiree.id, match_id, round_no)) return false;
    this.soiree.round = round_no + 1;
    this.save_soiree_state();
    return true;
  }

  show_soiree_summary(name, rows, badges = [], back = 'home', announce = true) {
    this.soiree_summary = {
      name: name || 'Soirée', rows: [...(rows || [])], badges: [...(badges || [])],
      back, announce: Boolean(announce),
    };
    this.show('soiree_summary');
  }

  prepare_replay(data) {
    this.player_names = [...(data.names || [])];
    this.player_ids = [...(data.ids || [])];
    const composition = data.composition || {};
    this.pending_composition = Object.keys(composition).length ? { ...composition } : null;
    this.active_group_id = data.group_id || null;
    this.pending_cupid_selection = [];
    this.pending_flute_selection = [];
    this.pending_night_role = null;
    this.pending_soiree = false;
    this.soiree = null;
    this.morning_deaths = [];
    this.night_intro_pending = false;
    this.game = null;
    this.show('roles');
  }

  async load_group(group, destination = 'roles') {
    const members = group.players || [];
    if (members.length < 4 || members.length > 30) {
      await this.alert('Un groupe doit contenir entre 4 et 30 joueurs.');
      return false;
    }
    this.player_names = members.map((p) => p.name);
    this.player_ids = members.map((p) => p.id);
    this.active_group_id = group.id;
    const comp = group.composition;
    this.pending_composition = (comp && typeof comp === 'object') ? { ...comp } : null;
    this.show(destination);
    return true;
  }

  // Classement cumulé de la soirée, partie en cours incluse.
  soiree_standings(soiree) {
    profiles.configure();
    const rows = new Map(profiles.soiree_leaderboard(soiree.id).map((row) => [row.id, { ...row }]));
    const g = this.game;
    if (g && !g._statistics_recorded) {
      for (const row of game_results(g)) {
        const p = row.player;
        if (!rows.has(p.id)) rows.set(p.id, { id: p.id, name: p.pseudo, points: 0, games: 0, wins: 0 });
        const entry = rows.get(p.id);
        entry.name = p.pseudo;
        entry.points = Math.trunc(entry.points || 0) + Math.trunc(row.points || 0);
        entry.games = Math.trunc(entry.games || 0) + 1;
        entry.wins = Math.trunc(entry.wins || 0) + (row.won ? 1 : 0);
      }
    }
    const names = Array.isArray(soiree.player_names) ? soiree.player_names : [];
    const ids = Array.isArray(soiree.player_ids) ? soiree.player_ids : [];
    for (let i = 0; i < names.length; i++) {
      const player_name = String(names[i] || '').trim();
      const pid = ids[i];
      if (player_name && pid && !rows.has(pid)) {
        rows.set(pid, { id: pid, name: player_name, points: 0, games: 0, wins: 0 });
      }
    }
    return [...rows.values()].sort((a, b) => {
      const d1 = intOr(b.points, 0) - intOr(a.points, 0);
      if (d1 !== 0) return d1;
      const d2 = intOr(b.wins, 0) - intOr(a.wins, 0);
      if (d2 !== 0) return d2;
      return String(a.name || '').toLowerCase() < String(b.name || '').toLowerCase() ? -1 : 1;
    });
  }

  add_player_to_soiree(raw_name) {
    const soiree = this.soiree;
    if (!soiree) return 'Aucune soirée en cours.';
    const name = String(raw_name || '').trim();
    if (!name) return 'Renseigne le prénom ou le pseudo.';
    let names = Array.isArray(soiree.player_names) ? [...soiree.player_names] : [];
    let ids = Array.isArray(soiree.player_ids) ? [...soiree.player_ids] : [];
    const game = this.game;
    if (!names.length && game) {
      names = game.players.map((p) => p.pseudo);
      ids = game.players.map((p) => p.id);
    }
    if (names.length >= 30) return 'Le jeu est limité à 30 joueurs.';
    if (names.some((n) => String(n).toLowerCase() === name.toLowerCase())) return 'Ce joueur est déjà dans la soirée.';
    let pid;
    try {
      profiles.configure();
      const existing = profiles.players().find((p) => p.name.toLowerCase() === name.toLowerCase());
      pid = existing ? existing.id : profiles.add_player(name);
    } catch (e) {
      return 'Ajout impossible : ' + (e && e.message ? e.message : String(e));
    }
    while (ids.length < names.length) ids.push('');
    names.push(name);
    ids.push(pid);
    soiree.player_names = names;
    soiree.player_ids = ids;
    this.player_names = [...names];
    this.player_ids = [...ids];
    this.save_soiree_state();
    return '';
  }

  // ------------------------------------------------------------------
  // Fin de partie, enregistrement et rejeu
  // ------------------------------------------------------------------
  async finish_game(replay = false) {
    const game = this.game;
    if (!game) return;
    const soiree = this.soiree;
    if (!game._statistics_recorded) {
      game._statistics_recorded = true;
      try {
        profiles.configure();
        const archived = [];
        for (const row of game_results(game)) {
          const p = row.player;
          archived.push({ id: p.id, role: p.role, won: row.won, points: row.points, journal: game.action_log });
        }
        const loversPseudo = new Set(game.lovers || []);
        const details = {
          players: game.players.map((p) => p.to_dict()),
          lovers: game.players.filter((p) => loversPseudo.has(p.pseudo)).map((p) => p.id),
          deaths: game.deaths, journal: game.action_log,
          role_counts: { ...game.role_counts },
        };
        if (soiree) details.soiree = { id: soiree.id, name: soiree.name, round: soiree.round || 1 };
        const match_id = profiles.save_match(this.active_group_id || null, game.winner, archived, details);
        if (match_id && soiree) this.record_soiree_match(match_id, game);
      } catch (e) {
        console.warn('Archive joueurs non enregistrée:', e);
      }
    }
    clearCurrentGame();
    if (replay) {
      const names = game.players.map((p) => p.pseudo);
      const ids = game.players.map((p) => p.id);
      const composition = { ...game.role_counts };
      let nextSoiree = soiree ? { ...soiree } : null;
      if (nextSoiree) {
        const extra_names = Array.isArray(nextSoiree.player_names) ? nextSoiree.player_names : [];
        const extra_ids = Array.isArray(nextSoiree.player_ids) ? nextSoiree.player_ids : [];
        const seen = new Set(names.map((name) => String(name).toLowerCase()));
        for (let i = 0; i < extra_names.length; i++) {
          const name = String(extra_names[i] || '').trim();
          const pid = extra_ids[i];
          if (!name || !pid || seen.has(name.toLowerCase())) continue;
          seen.add(name.toLowerCase());
          names.push(name);
          ids.push(pid);
          composition['Villageois'] = intOr(composition['Villageois'], 0) + 1;
        }
        nextSoiree.player_names = names;
        nextSoiree.player_ids = ids;
      }
      this.player_names = names;
      this.player_ids = ids;
      this.pending_composition = composition;
      this.pending_cupid_selection = [];
      this.pending_flute_selection = [];
      this.pending_night_role = null;
      this.morning_deaths = [];
      this.night_intro_pending = false;
      this.pending_soiree = false;
      if (nextSoiree) this.soiree = nextSoiree;
      this.game = null;
      vibrate(35);
      this.show('roles');
    } else {
      this.pending_soiree = false;
      this.show('home');
    }
  }

  next_night_phase() {
    if (!this.game) return;
    if (this.game.pending_hunters) {
      this.hunter_return = this.game.phase === 'night' ? 'night' : 'day';
      this.show('hunter');
    } else if (this.game.winner) {
      this.audio.play_victory();
      this.show('victory');
    } else {
      this.show('night');
    }
  }

  after_lovers() {
    this.transition_callback = () => this.show('night');
    this.show('transition');
  }

  start_next_night() {
    if (!this.game) return;
    this.game.next_day();
    this.save_game();
    this.morning_deaths = [];
    this.night_intro_pending = true;
    this.narrator.night_start();
    this.audio.play_music('night', true);
    this.show('night');
  }

  // ------------------------------------------------------------------
  // Annulation (pile d'annulation du moteur)
  // ------------------------------------------------------------------
  async request_undo() {
    const game = this.game;
    if (!game || !Array.isArray(game.undo_stack) || !game.undo_stack.length) {
      await this.alert("Aucune action à annuler.");
      return;
    }
    const ok = await this.confirm({
      title: 'Annuler la dernière action',
      message: "Revenir juste avant la dernière action du meneur ? Les choix suivants devront être refaits.",
      confirmText: "Annuler l'action", cancelText: 'Retour', danger: false,
    });
    if (ok) await this.undo_last_action();
  }

  async undo_last_action() {
    const game = this.game;
    if (!game || !Array.isArray(game.undo_stack) || !game.undo_stack.length) {
      await this.alert("Aucune action à annuler.");
      return;
    }
    const context = game.undo();
    if (context === null || context === undefined) {
      await this.alert("Aucune action à annuler.");
      return;
    }
    this.pending_cupid_selection = [];
    this.pending_flute_selection = [];
    this.pending_night_role = null;
    this.night_intro_pending = false;
    const restored = this.game;
    restored.paused = false;
    restored.timer_remaining = null;
    if (context === 'day') {
      this.morning_deaths = restored.phase === 'day' ? [...new Set(restored.deaths)] : [];
      restored._action_context = 'day';
      this.save_game({ stage: 'day', night_state: {} });
      this.show('day');
      return;
    }
    if (typeof context === 'string' && context.startsWith('hunter:')) {
      this.hunter_return = context.split(':')[1] || 'day';
      if (restored.pending_hunters.length) {
        this.save_game({ stage: 'hunter', night_state: {} });
        this.show('hunter');
      } else {
        this.save_game({ stage: 'night', night_state: {} });
        this.show('night');
      }
      return;
    }
    if (restored.pending_hunters.length) {
      this.hunter_return = 'night';
      this.save_game({ stage: 'hunter', night_state: {} });
      this.show('hunter');
    } else if (restored.winner) {
      this.show('victory');
    } else if (restored.phase === 'day') {
      this.morning_deaths = [...new Set(restored.deaths)];
      this.save_game({ stage: 'day', night_state: {} });
      this.show('day');
    } else {
      restored._action_context = 'night';
      this.save_game({ stage: 'night', night_state: {} });
      this.show('night');
    }
  }

  // ------------------------------------------------------------------
  // Pause
  // ------------------------------------------------------------------
  openPause() {
    if (typeof this._dayStopDiscussion === 'function') this._dayStopDiscussion();
    if (this.game) this.game.paused = true;
    this.pause_return = this.screen;
    this.show('pause');
  }

  // Récapitulatif texte de la partie (partage).
  recap_text() {
    const g = this.game;
    if (!g) return '';
    const winner = g.winner || 'Village';
    const lovers = new Set(g.lovers || []);
    const now = new Date();
    const lines = [`Loup-Garou — Victoire : ${winner}`,
      now.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })];
    let group_name = '';
    try {
      const gid = this.active_group_id;
      group_name = (profiles.groups().find((group) => group.id === gid) || {}).name || '';
    } catch (e) { group_name = ''; }
    if (group_name) lines.push('Groupe : ' + group_name);
    const soiree = this.soiree;
    if (soiree) lines.push(`Soirée : ${soiree.name || 'Soirée'} — partie ${soiree.round || 1}`);
    const winners = [];
    const losers = [];
    for (const player of g.players) {
      const camp = player_camp(player, lovers);
      let role = player.role;
      if (player.initial_role && player.initial_role !== player.role) role = `${player.role} (${player.initial_role})`;
      const target = camp_won(camp, winner, player.role) ? winners : losers;
      target.push(`${player.pseudo} — ${role}`);
    }
    lines.push('');
    lines.push('Gagnants : ' + (winners.length ? winners.join(', ') : 'aucun'));
    lines.push('Perdants : ' + (losers.length ? losers.join(', ') : 'aucun'));
    return lines.join('\n');
  }
}

export { profiles, Game, GameError, soiree_badges, camp_label, winner_color, points_short, ptsShort };
export default App;
