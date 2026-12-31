// Simulation de parties complètes avec bots aléatoires (portage de tests/test_1000_parties.py).
// Sert aux tests de cohérence du moteur et à la comparaison avec le moteur Python.
import { Game, GameError, BASE_ROLES, GROUP_ROLES, WOLF_TEAM, SOLO_ROLES, preset_composition } from '../js/game.js';
import * as event_cards from '../js/events.js';
import * as bareme from '../js/statistics.js';
import { makeRng } from '../js/random.js';

export const VALID_WINNERS = new Set(['Village', 'Loups-Garous', 'Joueur de flûte',
  'Loup-Garou Blanc', 'Ange', 'Amoureux', 'Aucun', 'Abominable Sectaire']);

export function build_compositions() {
  // Compositions couvrant les 33 rôles (les 3 groupes compris).
  const complet = {};
  for (const role of BASE_ROLES) if (!(role in GROUP_ROLES)) complet[role] = 1;
  const groupes = {
    'Deux Sœurs': 2, 'Trois Frères': 3, 'Loup-Garou': 2, 'Villageois': 2,
    'Voleur': 1, 'Voyante': 1, 'Sorcière': 1, 'Chasseur': 1,
    'Corbeau': 1, 'Pyromane': 1, 'Gitane': 1, 'Comédien': 1,
    'Servante Dévouée': 1, 'Garde Champêtre': 1, 'Bouc Émissaire': 1,
    'Juge Bègue': 1, "Chevalier à l'Épée Rouillée": 1,
    "Montreur d'Ours": 1, 'Abominable Sectaire': 1,
  };
  const pacte_12 = preset_composition(12, 'pacte');
  const pacte_16 = preset_composition(16, 'pacte');
  return [['complet', complet], ['groupes', groupes],
    ['pacte_12', pacte_12], ['pacte_16', pacte_16]];
}

function sample(rng, arr, k) {
  const pool = arr.slice();
  rng.shuffle(pool);
  return pool.slice(0, k);
}

function resolve_hunters(g, stats, rng) {
  while (g.pending_hunters.length) {
    const hunter = g.pending_hunters[0];
    const targets = g.living.filter((p) => p.pseudo !== hunter).map((p) => p.pseudo);
    if (targets.length && rng.random() < 0.85) {
      g.resolve_hunter(hunter, rng.choice(targets));
      stats.chasseur_tire += 1;
    } else {
      g.hunter_decline(hunter);
    }
  }
}

function bot_night(g, role, stats, rng) {
  const living = g.living;
  const names = living.map((p) => p.pseudo);
  if (role === 'Voleur') {
    const p = living.find((x) => x.role === 'Voleur');
    if (g.thief_must_swap()) {
      g.thief_choose(p.pseudo, rng.randrange(g.center_cards.length));
    } else {
      const pick = rng.choice([null, 0, 1]);
      if (pick === null) g.thief_choose(p.pseudo, null);
      else g.thief_choose(p.pseudo, Math.min(pick, g.center_cards.length - 1));
    }
  } else if (role === 'Comédien') {
    const left = g.comedien_powers_left();
    if (!left.length || rng.random() < 0.1) g.comedien_act(null);
    else g.comedien_act(rng.choice(left), rng.choice(names));
    stats.comedien += 1;
  } else if (role === 'Cupidon') {
    const [first, second] = sample(rng, names, 2);
    g.cupid_choose(first, second);
  } else if (role === 'Voyante') {
    g.seer_reveal(rng.choice(names));
  } else if (role === 'Renard') {
    g.renard_choose(rng.choice(names));
  } else if (role === 'Enfant Sauvage') {
    const child = living.find((p) => p.role === 'Enfant Sauvage');
    const candidates = names.filter((n) => n !== child.pseudo);
    g.enfant_choose(rng.choice(candidates.length ? candidates : names));
  } else if (role === 'Corbeau') {
    g.corbeau_choose(rng.choice([null, ...names]));
    stats.corbeau += 1;
  } else if (role === 'Pyromane') {
    g.pyro_choose(rng.choice([null, ...names]));
    stats.pyromane += 1;
  } else if (role === 'Salvateur') {
    const candidates = names.filter((n) => n !== g.last_protected);
    if (candidates.length) g.salvateur_protect(rng.choice(candidates));
    else g.salvateur_done = true;
  } else if (role === 'Chien-Loup') {
    g.chien_choose(rng.choice(['village', 'loup']));
  } else if (role === 'Loup-Garou') {
    const candidates = living.filter((p) => !WOLF_TEAM.includes(p.role)).map((p) => p.pseudo);
    if (candidates.length) g.wolves_choose(rng.choice(candidates));
    else g.wolf_done = true;
  } else if (role === 'Loup-Garou Blanc') {
    let candidates = g.white_wolf_targets();
    if (candidates.length) {
      const white = living.find((p) => p.role === 'Loup-Garou Blanc');
      if (white && candidates.includes(white.lover) && candidates.length > 1) {
        candidates = candidates.filter((n) => n !== white.lover);
      }
      g.white_wolf_choose(rng.choice(candidates));
    } else {
      g.white_done = true;
    }
  } else if (role === 'Infect Père des Loups') {
    if (g.wolf_victim && !g.infect_used && rng.random() < 0.5) g.infect_act(true);
    else g.infect_act(false);
  } else if (role === 'Grand Méchant Loup') {
    const targets = g.gm_targets();
    if (targets.length) g.gm_choose(rng.choice(targets));
    else g.gm_done = true;
  } else if (role === 'Sorcière') {
    const victim = g.wolf_victim;
    const save = !!(victim && g.witch_life && rng.random() < 0.4);
    let poison = null;
    if (g.witch_death && rng.random() < 0.35) {
      const pool = living.filter((p) => !(save && p.pseudo === victim)).map((p) => p.pseudo);
      if (pool.length) poison = rng.choice(pool);
    }
    if (save || poison) g.witch_act(save, poison);
    else g.witch_done = true;
  } else if (role === 'Gitane') {
    const card = rng.choice(g.gitane_deck.slice());
    g.gitane_act(card, rng.randrange(4), rng.choice(names));
    stats.gitane += 1;
  } else if (role === 'Joueur de flûte') {
    const targets = g.flute_targets().map((p) => p.pseudo);
    if (targets.length) {
      const picks = sample(rng, targets, Math.min(2, targets.length));
      g.flute_choose(picks[0], picks.length > 1 ? picks[1] : null);
    } else {
      g.flute_done = true;
    }
  } else {
    throw new Error('Rôle de nuit sans bot : ' + role);
  }
}

function bot_day_actions(g, stats, rng) {
  if (g.bourreau_required) g.set_bourreau(rng.choice(g.living.map((p) => p.pseudo)));
  if (g.bredin_pending) {
    const targets = g.living.filter((p) => !WOLF_TEAM.includes(p.role) && !p.bredin).map((p) => p.pseudo);
    if (targets.length) g.set_bredin_ally(rng.choice(targets));
    else g.bredin_pending = false;
  }
  if (g.spirite_today && g.spirit_card_today && !g.spirit_answer_today) {
    g.gitane_answer(rng.choice([true, false]));
  }
  if (g.bouc_voters_pending) {
    if (g.players.some((p) => p.alive && p.role === 'Bouc Émissaire')) {
      const living = g.living.map((p) => p.pseudo);
      g.bouc_set_voters(sample(rng, living, rng.randint(1, living.length)));
      stats.bouc_votants += 1;
    } else {
      g.bouc_voters_pending = false;
    }
  }
  const garde = g.players.find((p) => p.alive && p.role === 'Garde Champêtre');
  if (garde && !g.garde_used_today && g.garde_hand.length && rng.random() < 0.5) {
    g.garde_announce(rng.choice(g.garde_hand.slice()));
    stats.garde_annonce += 1;
    if (g.bourreau_required) g.set_bourreau(rng.choice(g.living.map((p) => p.pseudo)));
    if (g.bredin_pending) {
      const targets = g.living.filter((p) => !WOLF_TEAM.includes(p.role) && !p.bredin).map((p) => p.pseudo);
      if (targets.length) g.set_bredin_ally(rng.choice(targets));
      else g.bredin_pending = false;
    }
    if (g.spirite_today && g.spirit_card_today && !g.spirit_answer_today) {
      g.gitane_answer(rng.choice([true, false]));
    }
  }
}

function bot_votes(g, stats, rng) {
  if (g.vote_cancelled_today) {
    stats.vote_supprime += 1;
    return;
  }
  const juge = g.players.find((p) => p.alive && p.role === 'Juge Bègue');
  if (juge && !g.juge_used && !g.second_vote_pending && rng.random() < 0.25) {
    g.juge_trigger();
    stats.juge += 1;
  }
  for (const second of [false, true]) {
    if (g.winner || g.pending_hunters.length) break;
    if (second && !g.second_vote_pending) break;
    const living = g.living.map((p) => p.pseudo);
    if (!living.length) break;
    const target = rng.choice(living);
    let spared = false;
    if (!second && g.pile_ou_face_active) {
      const coin = g.flip_pile_ou_face();
      stats['pile_ou_face_' + coin] = (stats['pile_ou_face_' + coin] || 0) + 1;
      if (coin === 'pile') continue;
      spared = g.vote(target) === false;
    } else if (!second && g.pacte_du_diable_active && rng.random() < 0.4) {
      g.vote_pacte(target);
      stats.pacte_du_diable += 1;
      continue;
    } else {
      spared = g.vote(target) === false;
    }
    if (!spared && g.winner === null && g.servante_can_take(target) && rng.random() < 0.5) {
      g.servante_take(target);
      stats.servante_prend += 1;
    }
    resolve_hunters(g, stats, rng);
  }
}

export function play_one(counts, seed, events_enabled = true, frequency = 1) {
  // Joue une partie complète et renvoie [Game, statistiques d'actions].
  const rng = makeRng(seed);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const players = total - (counts['Voleur'] ? 2 : 0);
  const names = [];
  for (let i = 0; i < players; i++) names.push(`J${i + 1}`);
  const g = new Game(names, counts, rng);
  g.events_enabled = events_enabled;
  g.event_frequency = frequency;
  if (counts['Abominable Sectaire']) {
    const groups = {};
    names.forEach((name, i) => { groups[name] = i % 2; });
    g.set_sectaire_groups(groups);
  }
  g.start();
  const stats = {};
  const inc = (k) => { stats[k] = (stats[k] || 0) + 1; };
  let turns = 0;
  while (g.winner === null) {
    turns += 1;
    if (turns > 60) throw new Error(`Partie sans fin (graine ${seed})`);
    let guard = 0;
    for (;;) {
      guard += 1;
      if (guard > 600) throw new Error(`Boucle de nuit (graine ${seed})`);
      resolve_hunters(g, stats, rng);
      if (g.winner) break;
      const role = g.next_night_role();
      if (role === null) break;
      bot_night(g, role, stats, rng);
    }
    if (g.winner) break;
    resolve_hunters(g, stats, rng);
    if (g.winner) break;
    g.finish_night();
    resolve_hunters(g, stats, rng);
    if (g.winner) break;
    const event = g.current_event;
    if (event && event.night === g.night_number) inc('carte_' + event.id);
    bot_day_actions(g, stats, rng);
    bot_votes(g, stats, rng);
    resolve_hunters(g, stats, rng);
    if (g.winner) break;
    g.next_day();
  }
  return [g, stats];
}

function stripState(state) {
  // Retire les identifiants aléatoires pour comparer deux moteurs.
  const clone = JSON.parse(JSON.stringify(state));
  delete clone.undo_stack;
  for (const p of clone.players || []) delete p.id;
  return clone;
}

export { stripState };
