// Tests des modules statistics.js, points_detail.js et soiree_badges.js.
import assert from 'node:assert/strict';
import * as st from '../js/statistics.js';
import * as pd from '../js/points_detail.js';
import * as sb from '../js/soiree_badges.js';

// --- statistics.points_for ---
assert.equal(st.points_for('Villageois', true), 6);
assert.equal(st.points_for('Villageois', false), -1);
assert.equal(st.points_for('Loup-Garou', true, false, 'Loups-Garous'), 3);
assert.equal(st.points_for('Loup-Garou', false, false, 'Village'), -1);
assert.equal(st.points_for('Grand Méchant Loup', true, false, 'Loups-Garous'), 3);
assert.equal(st.points_for('Infect Père des Loups', true, false, 'Loups-Garous'), 3);
assert.equal(st.points_for('Joueur de flûte', true, false, 'Joueur de flûte'), 3);
assert.equal(st.points_for('Joueur de flûte', false, false, 'Village'), 0);
assert.equal(st.points_for('Loup-Garou Blanc', true, false, 'Loup-Garou Blanc'), 9);
assert.equal(st.points_for('Ange', true, false, 'Ange'), 13);
assert.equal(st.points_for('Ange', false, false, 'Village'), -4);
// Ange devenu Villageois : +6 en victoire, -4 en défaite.
assert.equal(st.points_for('Villageois', true, false, 'Village', 'Ange'), 6);
assert.equal(st.points_for('Villageois', false, false, 'Loups-Garous', 'Ange'), -4);
// Amoureux : +30 / 0, sauf rôle solitaire gagnant avec son objectif.
assert.equal(st.points_for('Villageois', true, true, 'Amoureux'), 30);
assert.equal(st.points_for('Villageois', false, true, 'Village'), 0);
assert.equal(st.points_for('Joueur de flûte', true, true, 'Joueur de flûte'), 3);
assert.equal(st.points_for('Ange', true, true, 'Ange'), 13);
// Transformations.
assert.equal(st.points_for('Loup-Garou', true, false, 'Loups-Garous', 'Chien-Loup'), 6);
assert.equal(st.points_for('Villageois', true, false, 'Village', 'Chien-Loup'), 7);
assert.equal(st.points_for('Loup-Garou', true, false, 'Loups-Garous', 'Voleur'), 3);
assert.equal(st.points_for('Loup-Garou', true, false, 'Loups-Garous', 'Voleur', true), 6);
assert.equal(st.points_for('Loup-Garou', false, false, 'Village', 'Enfant Sauvage'), -1);
// Servante Dévouée qui prend un rôle : barème du nouveau rôle.
assert.equal(st.points_for('Voyante', true, false, 'Village', 'Servante Dévouée'), 5);
assert.equal(st.points_for('Inconnu', true), 5);
assert.equal(st.points_for('Inconnu', false), -3);

// --- bareme_key ---
assert.equal(st.bareme_key('Villageois', 'Villageois', 'Amoureux', true, true), st.COUPLE_LABEL);
assert.equal(st.bareme_key('Ange', 'Ange', 'Village', false, false), 'Ange');
assert.equal(st.bareme_key('Villageois', 'Ange', 'Village', false, true), st.ANGE_FAILED_LABEL);
assert.equal(st.bareme_key('Loup-Garou', 'Chien-Loup', 'Loups-Garous', false, true), st.TRANSFORMED_WOLF_LABEL);
assert.equal(st.bareme_key('Loup-Garou', 'Voleur', 'Loups-Garous', false, true), 'Loup-Garou');
assert.equal(st.bareme_key('Villageois', 'Chien-Loup', 'Village', false, true), 'Chien-Loup');

// --- camp_won ---
assert.equal(st.camp_won('Village', 'Village'), true);
assert.equal(st.camp_won('Village', 'Loups-Garous'), false);
assert.equal(st.camp_won('Loups-Garous', 'Loups-Garous'), true);
assert.equal(st.camp_won('Couple', 'Amoureux'), true);
assert.equal(st.camp_won('Solitaire', 'Ange', 'Ange'), true);
assert.equal(st.camp_won('Solitaire', 'Village', 'Ange'), false);
assert.equal(st.camp_won('Solitaire', 'Joueur de flûte'), true);
assert.equal(st.camp_won('Solitaire', 'Village'), false);
assert.equal(st.camp_won('Couple', 'Ange', 'Ange'), true);

// --- points_detail.explain_player ---
assert.equal(pd.signed(5), '+5');
assert.equal(pd.signed(-1), '-1');
assert.equal(pd.signed(0), '0');
let ex = pd.explain_player('Villageois', true, 6, false, 'Village', 'Villageois', false);
assert.deepEqual(ex, {
  rule: 'Villageois', win: 6, loss: -1, expected: 6, outcome: 'Victoire',
  note: 'Barème Villageois : +6 en cas de victoire, -1 en cas de défaite.', points: 6,
});
ex = pd.explain_player('Loup-Garou', false, -1, false, 'Village', 'Chien-Loup', false);
assert.equal(ex.rule, 'Loup-Garou (transformé)');
assert.equal(ex.note, 'Barème Loup-Garou (transformé) : +6 en cas de victoire, -1 en cas de défaite.');
assert.equal(ex.outcome, 'Défaite');
ex = pd.explain_player('Villageois', true, 6, false, 'Village', 'Chien-Loup', false);
assert.equal(ex.rule, 'Chien-Loup resté villageois');
assert.equal(ex.note, 'Barème Chien-Loup resté villageois : +7 en cas de victoire, -1 en cas de défaite.');
ex = pd.explain_player('Loup-Garou', true, 3, false, 'Loups-Garous', 'Voleur', false);
assert.equal(ex.rule, 'Loup-Garou (carte prise par le Voleur)');
ex = pd.explain_player('Villageois', true, 30, true, 'Amoureux', 'Villageois', false);
assert.equal(ex.rule, st.COUPLE_LABEL);
assert.equal(ex.outcome, 'Victoire du couple');
assert.equal(ex.note, 'Barème couple : +30 si les amoureux gagnent, 0 sinon.');
ex = pd.explain_player('Villageois', false, -4, false, 'Loups-Garous', 'Ange', false);
assert.equal(ex.rule, st.ANGE_FAILED_LABEL);
assert.equal(ex.outcome, 'Objectif manqué');
ex = pd.explain_player('Ange', true, 13, false, 'Ange', 'Ange', false);
assert.equal(ex.rule, 'Ange');
assert.equal(ex.outcome, 'Objectif réussi');
ex = pd.explain_player('Joueur de flûte', true, 3, true, 'Joueur de flûte', 'Joueur de flûte', false);
assert.equal(ex.rule, 'Joueur de flûte');
assert.equal(ex.outcome, 'Objectif réussi');
ex = pd.explain_player('Mystère', false, null, false, 'Village', null, false);
assert.equal(ex.rule, 'Mystère (rôle inconnu)');
assert.equal(ex.points, -3);

// --- soiree_badges ---
const matches = [
  { winner: 'Village', details: { lovers: ['p2'], players: [
      { id: 'p1', pseudo: 'Alice', role: 'Villageois', initial_role: 'Villageois', alive: true },
      { id: 'p2', pseudo: 'Bob', role: 'Voyante', initial_role: 'Voyante', alive: true },
      { id: 'p3', pseudo: 'Chloé', role: 'Loup-Garou', initial_role: 'Loup-Garou', alive: false }],
      journal: [{ action: 'Voyante', target: 'Chloé', result: 'Loup-Garou' },
                { action: 'Renard', target: 'Bob', result: 'loup' }] },
    players: [{ id: 'p1', name: 'Alice', role: 'Villageois', won: 1, points: 6 },
              { id: 'p2', name: 'Bob', role: 'Voyante', won: 1, points: 30 },
              { id: 'p3', name: 'Chloé', role: 'Loup-Garou', won: 0, points: -1 }] },
  { winner: 'Loups-Garous', details: { lovers: [], players: [
      { id: 'p1', pseudo: 'Alice', role: 'Loup-Garou', initial_role: 'Loup-Garou', alive: true },
      { id: 'p2', pseudo: 'Bob', role: 'Loup-Garou Blanc', initial_role: 'Loup-Garou Blanc', alive: false },
      { id: 'p4', pseudo: 'David', role: 'Villageois', initial_role: 'Villageois', alive: false },
      { id: 'p5', pseudo: 'Emma', role: 'Chasseur', initial_role: 'Chasseur', alive: false }],
      journal: [] },
    players: [{ id: 'p1', name: 'Alice', role: 'Loup-Garou', won: 1, points: 3 },
              { id: 'p2', name: 'Bob', role: 'Loup-Garou Blanc', won: 0, points: 0 },
              { id: 'p4', name: 'David', role: 'Villageois', won: 0, points: -1 },
              { id: 'p5', name: 'Emma', role: 'Chasseur', won: 0, points: -1 }] },
];
const badges = sb.compute_badges(matches);
assert.equal(badges.length, 3);
assert.equal(badges[0].key, 'survivant');
assert.equal(badges[0].player_name, 'Alice');
assert.equal(badges[0].detail, 'A terminé 2 parties sur 2 en vie');
assert.equal(badges[1].key, 'detective');
assert.equal(badges[1].player_name, 'Bob');
assert.equal(badges[1].detail, '1 loup démasqué');
assert.equal(badges[2].key, 'loup_discret');
assert.equal(badges[2].player_name, 'Alice');
assert.equal(badges[2].detail, 'A survécu en loup à 1 partie sur 1');
assert.deepEqual(sb.compute_badges([]), []);
assert.equal(sb.announcement_text('', [], []), 'La soirée Soirée est terminée. Aucune partie enregistrée.');
const rows = [
  { name: 'Alice', points: 9, wins: 2, games: 2 },
  { name: 'Bob', points: 3, wins: 1, games: 2 },
  { name: 'Chloé', points: -2, wins: 0, games: 2 },
];
assert.match(sb.announcement_text('Vendredi', rows, badges), /La soirée Vendredi est terminée\. Alice remporte le classement avec 9 points\./);
assert.match(sb.share_text('Vendredi', rows, badges), /^Bilan de la soirée — Vendredi\n\nClassement :\n1\. Alice — 9 points \(2 victoires sur 2 parties\)/);

// --- tutorial (nécessite profiles.js ; ignoré s'il n'est pas encore présent) ---
try {
  const tuto = await import('../js/tutorial.js');
  assert.equal(tuto.count(), 8);
  assert.equal(tuto.STEPS.length, 8);
  assert.equal(tuto.step_for('home').number, 1);
  assert.equal(tuto.step_for('inconnu'), null);
} catch (e) {
  if (e && e.code === 'ERR_MODULE_NOT_FOUND') {
    console.log('tutorial.js ignoré : profiles.js pas encore présent');
  } else {
    throw e;
  }
}

console.log('scores.test.mjs : OK');
