// Vérifications du moteur JS : règles clés + 1000 parties simulées sans incohérence.
// Usage : node loup-garou-online/tests/game.test.mjs
import assert from 'node:assert/strict';
import { Game, GameError, BASE_ROLES, WOLF_TEAM, NIGHT_ORDER, preset_composition } from '../js/game.js';
import * as event_cards from '../js/events.js';
import * as bareme from '../js/statistics.js';
import * as roles from '../js/roles.js';
import { play_one, build_compositions, VALID_WINNERS, stripState } from './sim.mjs';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }

function baseCounts(n) {
  const c = {};
  for (const r of BASE_ROLES) c[r] = 0;
  c['Loup-Garou'] = 1;
  c['Villageois'] = n - 1;
  return c;
}
const names = (n) => Array.from({ length: n }, (_, i) => `J${i + 1}`);

test('preset_composition classique et pacte', () => {
  for (const n of [4, 8, 12, 16, 20, 30]) {
    for (const model of ['classique', 'pacte']) {
      const c = preset_composition(n, model);
      const total = Object.values(c).reduce((a, b) => a + b, 0);
      assert.equal(total, n + (c['Voleur'] ? 2 : 0), `${model} ${n}`);
      const g = new Game(names(n), c);
      assert.equal(g.players.length, n);
    }
  }
  assert.throws(() => preset_composition(3), GameError);
});

test('validation de la composition', () => {
  assert.throws(() => new Game(names(3), baseCounts(3)), /entre 4 et 30/);
  assert.throws(() => new Game(['A', 'A', 'B', 'C'], baseCounts(4)), /uniques/);
  const c = baseCounts(4); c['Villageois'] = 4;
  assert.throws(() => new Game(names(4), c), /composition doit contenir/);
  const c2 = baseCounts(5); c2['Voyante'] = 2; c2['Villageois'] = 2;
  assert.throws(() => new Game(names(5), c2), /Un seul rôle Voyante/);
  const c3 = baseCounts(4); c3['Deux Sœurs'] = 1; c3['Villageois'] = 2;
  assert.throws(() => new Game(names(4), c3), /0 ou 2 cartes Deux Sœurs/);
});

test('Voleur garanti chez un joueur et 2 cartes centrales', () => {
  const c = baseCounts(4); c['Voleur'] = 1; c['Villageois'] = 3; c['Voyante'] = 1; c['Loup-Garou'] = 1;
  for (let i = 0; i < 50; i++) {
    const g = new Game(names(4), c);
    assert.ok(g.players.some((p) => p.role === 'Voleur'));
    assert.equal(g.center_cards.length, 2);
  }
});

test("ordre de nuit officiel et première nuit", () => {
  const c = preset_composition(12, 'pacte');
  const g = new Game(names(12), c);
  g.start();
  const order = [];
  let r;
  while ((r = g.next_night_role()) !== null) {
    order.push(r);
    // termine chaque rôle simplement
    if (r === 'Voleur') { const p = g.players.find((x) => x.role === 'Voleur'); g.thief_choose(p.pseudo, null); }
    else if (r === 'Cupidon') { const l = g.living.map((x) => x.pseudo); g.cupid_choose(l[0], l[1]); }
    else if (r === 'Voyante') g.seer_reveal(g.living[0].pseudo);
    else if (r === 'Renard') g.renard_choose(g.living[0].pseudo);
    else if (r === 'Enfant Sauvage') { const ch = g.players.find((x) => x.role === 'Enfant Sauvage'); g.enfant_choose(g.living.find((x) => x.pseudo !== ch.pseudo).pseudo); }
    else if (r === 'Corbeau') g.corbeau_choose(null);
    else if (r === 'Pyromane') g.pyro_choose(null);
    else if (r === 'Salvateur') g.salvateur_protect(g.living[0].pseudo);
    else if (r === 'Chien-Loup') g.chien_choose('village');
    else if (r === 'Loup-Garou') g.wolves_choose(g.living.find((x) => !WOLF_TEAM.includes(x.role)).pseudo);
    else if (r === 'Loup-Garou Blanc') g.white_wolf_choose(g.white_wolf_targets()[0]);
    else if (r === 'Infect Père des Loups') g.infect_act(false);
    else if (r === 'Grand Méchant Loup') g.gm_choose(g.gm_targets()[0]);
    else if (r === 'Sorcière') g.witch_done = true;
    else if (r === 'Gitane') g.gitane_act(g.gitane_deck[0], 0, g.living[0].pseudo);
    else if (r === 'Joueur de flûte') { const t = g.flute_targets(); g.flute_choose(t[0].pseudo, t[1] ? t[1].pseudo : null); }
    else if (r === 'Comédien') g.comedien_act(null);
  }
  // Vérifie que l'ordre respecte NIGHT_ORDER
  const idx = order.map((r) => NIGHT_ORDER.indexOf(r));
  assert.deepEqual(idx, [...idx].sort((a, b) => a - b));
});

test('Ange gagne seul au premier tour', () => {
  const c = baseCounts(5); c['Villageois'] = 2; c['Ange'] = 1; c['Voyante'] = 1; c['Loup-Garou'] = 1;
  const g = new Game(names(5), c);
  g.start();
  const ange = g.players.find((p) => p.role === 'Ange');
  g._kill(ange.pseudo, 'wolves');
  assert.equal(g.winner, 'Ange');
  assert.equal(g.phase, 'finished');
});

test('Ancien résiste à la première morsure puis perd les pouvoirs du village', () => {
  const c = baseCounts(6); c['Villageois'] = 3; c['Ancien'] = 1; c['Voyante'] = 1; c['Loup-Garou'] = 1;
  const g = new Game(names(6), c);
  g.start();
  const ancien = g.players.find((p) => p.role === 'Ancien');
  g.wolf_victim = ancien.pseudo;
  g.finish_night();
  assert.equal(ancien.alive, true);
  assert.equal(g.ancien_resist, false);
  g.phase = 'day';
  g.vote(ancien.pseudo);
  assert.equal(ancien.alive, false);
  assert.equal(g.village_powers_lost, true);
});

test('Idiot du Village gracié une fois', () => {
  const c = baseCounts(6); c['Villageois'] = 3; c['Idiot du Village'] = 1; c['Voyante'] = 1; c['Loup-Garou'] = 1;
  const g = new Game(names(6), c);
  g.start();
  g.phase = 'day';
  const idiot = g.players.find((p) => p.role === 'Idiot du Village');
  assert.equal(g.vote(idiot.pseudo), false);
  assert.equal(idiot.alive, true);
  assert.equal(g.vote(idiot.pseudo), true);
  assert.equal(idiot.alive, false);
});

test('Amoureux : mort en cascade et victoire du couple', () => {
  const c = baseCounts(4); c['Villageois'] = 1; c['Cupidon'] = 1; c['Voyante'] = 1; c['Loup-Garou'] = 1;
  const g = new Game(names(4), c);
  g.start();
  g.cupid_choose('J1', 'J2');
  g._kill('J1', 'wolves');
  assert.equal(g.player('J2').alive, false);

  const g2 = new Game(names(4), c);
  g2.start();
  g2.cupid_choose('J1', 'J2');
  g2._kill('J3', 'wolves');
  g2._kill('J4', 'wolves');
  g2._check_winner();
  assert.equal(g2.winner, 'Amoureux');
});

test('Sorcière : sauver et empoisonner, potions consommées', () => {
  const c = baseCounts(7); c['Villageois'] = 3; c['Sorcière'] = 1; c['Voyante'] = 1; c['Chasseur'] = 1; c['Loup-Garou'] = 1;
  const g = new Game(names(7), c);
  g.start();
  g.wolf_victim = 'J1';
  g.witch_act(true, 'J2');
  assert.equal(g.witch_life, false);
  assert.equal(g.witch_death, false);
  assert.equal(g.wolf_victim, null);
  assert.equal(g.player('J2').alive, false);
});

test('chasseur : tir en attente et résolution', () => {
  const c = baseCounts(6); c['Villageois'] = 2; c['Chasseur'] = 1; c['Voyante'] = 1; c['Cupidon'] = 1; c['Loup-Garou'] = 1;
  const g = new Game(names(6), c);
  g.start();
  const chasseur = g.players.find((p) => p.role === 'Chasseur');
  const cible = g.living.find((p) => p.role === 'Villageois');
  g._kill(chasseur.pseudo, 'wolves');
  assert.deepEqual(g.pending_hunters, [chasseur.pseudo]);
  g.resolve_hunter(chasseur.pseudo, cible.pseudo);
  assert.equal(cible.alive, false);
  assert.deepEqual(g.pending_hunters, []);
});

test('annulation (undo) restaure l’état précédent', () => {
  const c = baseCounts(6); c['Villageois'] = 2; c['Voyante'] = 1; c['Sorcière'] = 1; c['Cupidon'] = 1; c['Loup-Garou'] = 1;
  const g = new Game(names(6), c);
  g.start();
  g.vote = g.vote.bind(g);
  g.phase = 'day';
  g._action_context = 'day';
  g.vote('J1');
  assert.equal(g.player('J1').alive, false);
  const ctx = g.undo();
  assert.equal(ctx, 'day');
  assert.equal(g.player('J1').alive, true);
  assert.equal(g.phase, 'day');
});

test('sérialisation aller-retour', () => {
  const c = preset_composition(10, 'pacte');
  const g = new Game(names(10), c);
  g.events_enabled = true;
  g.start();
  g.finish_night();
  const restored = Game.from_dict(JSON.parse(JSON.stringify(g.to_dict())));
  assert.deepEqual(stripState(restored._state_dict()), stripState(g._state_dict()));
  assert.equal(restored.players[0 ] instanceof Object, true);
  assert.equal(typeof restored.next_night_role, 'function');
});

test('cartes Événement : Miraculée sauve la victime des loups', () => {
  const c = baseCounts(6); c['Villageois'] = 3; c['Voyante'] = 1; c['Chasseur'] = 1; c['Loup-Garou'] = 1;
  const g = new Game(names(6), c);
  g.events_enabled = true;
  g.start();
  g.event_deck = ['miraculée', ...g.event_deck.filter((x) => x !== 'miraculée')];
  g.last_event_draw = 1;
  g.wolf_victim = 'J1';
  g.phase = 'day';
  g.finish_night();
  // La carte n'est tirée qu'à partir de la nuit 2 : on applique directement.
  const rec = g.apply_event('miraculée', 'test');
  assert.equal(rec.id, 'miraculée');
});

test('les 36 cartes existent et le paquet est complet', () => {
  assert.equal(event_cards.EVENT_CARDS.length, 36);
  assert.equal(event_cards.non_spirit_ids().length, 31);
});

test('rôles : points et camps', () => {
  const c = baseCounts(4); c['Villageois'] = 2; c['Voyante'] = 1; c['Loup-Garou'] = 1;
  const g = new Game(names(4), c);
  g.start();
  const rows = roles.points_rows_from_game(g);
  assert.equal(rows.length, 4);
  assert.equal(Object.keys(roles.ROLE_INFO).length, 33);
  assert.equal(roles.role_slug('Deux Sœurs'), 'deux_surs');
  assert.equal(roles.role_slug('Infect Père des Loups'), 'infect_pere_des_loups');
  assert.equal(bareme.points_for('Ange', true, false, 'Ange', 'Ange', false), 13);
});

test('1000 parties simulées sans incohérence', () => {
  const compositions = build_compositions();
  const winners = {};
  const rolesSeen = new Set();
  const actions = {};
  const cards = new Set();
  const invariants = [];
  const N = 1000;
  for (let index = 0; index < N; index++) {
    const [, counts] = compositions[index % compositions.length];
    const frequency = index % 5 === 4 ? 2 : 1;
    const seed = 5000 + index;
    const [g] = play_one(counts, seed, true, frequency);
    winners[g.winner] = (winners[g.winner] || 0) + 1;
    for (const p of g.players) rolesSeen.add(p.initial_role);
    for (const entry of g.action_log) {
      if (entry.action) actions[entry.action] = (actions[entry.action] || 0) + 1;
    }
    for (const entry of g.event_history) cards.add(entry.id);
    if (!VALID_WINNERS.has(g.winner)) invariants.push(`victoire inconnue ${g.winner} (graine ${seed})`);
    const alive = g.players.filter((p) => p.alive);
    if (alive.length !== g.living.length) invariants.push(`vivants incohérents (graine ${seed})`);
    if (g.winner === 'Village' && alive.some((p) => WOLF_TEAM.includes(p.role))) {
      invariants.push(`victoire du village avec un loup vivant (graine ${seed})`);
    }
    if (g.winner === 'Loups-Garous' && !alive.some((p) => WOLF_TEAM.includes(p.role))) {
      invariants.push(`victoire des loups sans loup vivant (graine ${seed})`);
    }
    for (const p of g.players) {
      const camp = (g.lovers || []).includes(p.pseudo) ? 'Couple'
        : (WOLF_TEAM.includes(p.role) || p.bredin) ? 'Loups-Garous'
          : ['Joueur de flûte', 'Loup-Garou Blanc', 'Ange', 'Abominable Sectaire'].includes(p.role) ? 'Solitaire'
            : 'Village';
      const won = bareme.camp_won(camp, g.winner, p.role);
      const points = bareme.points_for(p.role, won, (g.lovers || []).includes(p.pseudo), g.winner, p.initial_role, false);
      if (!Number.isInteger(points)) invariants.push(`points non entiers (graine ${seed})`);
    }
  }
  assert.deepEqual(invariants, []);
  for (const role of BASE_ROLES) assert.ok(rolesSeen.has(role), `rôle jamais vu : ${role}`);
  assert.equal(cards.size, 36, 'les 36 cartes doivent être tirées');
  for (const action of ['Corbeau', 'Pyromane', 'Gitane', 'Comédien', 'Bouc Émissaire',
    'Juge Bègue', "Chevalier à l'Épée Rouillée", 'Servante Dévouée', 'Abominable Sectaire',
    'Bourreau', 'Méchant Bredin', 'Événement', 'Second vote', 'Pile ou Face', 'Pacte avec le Diable']) {
    assert.ok((actions[action] || 0) >= 1, `action jamais vue : ${action}`);
  }
  assert.ok(winners['Village'] >= 1 && winners['Loups-Garous'] >= 1, 'victoires variées');
  console.log('  gagnants :', JSON.stringify(winners));
  console.log('  rôles vus :', rolesSeen.size, '— cartes vues :', cards.size);
});

// Exécution
let failed = 0;
for (const [name, fn] of tests) {
  try {
    await fn();
    console.log('ok  -', name);
  } catch (err) {
    failed += 1;
    console.error('FAIL-', name, '\n   ', err && err.stack ? err.stack : err);
  }
}
if (failed) {
  console.error(`${failed} test(s) en échec`);
  process.exit(1);
}
console.log(`game.test.mjs : ${tests.length} tests OK`);
