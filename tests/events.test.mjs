// Vérifie le portage de events.py vers js/events.js.
import assert from 'node:assert/strict';
import * as events from '../js/events.js';
import { makeRng } from '../js/random.js';

const cards = events.EVENT_CARDS;
assert.equal(cards.length, 36, '36 cartes');
assert.equal(cards.filter((c) => c.moon === 'pleine').length, 24, '24 Pleine Lune');
assert.equal(cards.filter((c) => c.moon === 'croissant').length, 7, '7 Premier Croissant');
assert.equal(cards.filter((c) => c.moon === 'nouvelle').length, 5, '5 Nouvelle Lune');
assert.equal(cards.filter((c) => c.spirit).length, 5, '5 Spiritisme');
assert.equal(events.non_spirit_ids().length, 31, '31 cartes hors Spiritisme');
assert.equal(new Set(cards.map((c) => c.id)).size, 36, 'identifiants uniques');

for (const c of cards) {
  for (const key of ['id', 'name', 'moon', 'timing', 'auto', 'manual', 'text']) {
    assert.ok(key in c, `${c.id} possède ${key}`);
  }
  assert.equal(typeof c.text, 'string');
  assert.ok(c.text.length > 20, `${c.id} texte non vide`);
}
for (const c of cards.filter((x) => x.spirit)) {
  assert.equal(c.questions.length, 4, `${c.id} a 4 questions`);
  assert.equal(c.moon, 'pleine');
  assert.equal(c.timing, 'immediat');
  assert.equal(typeof c.spirit, 'number');
}

// get_event par identifiant et par nom (casse indifférente)
assert.equal(events.get_event('miraculée').name, 'Miraculée');
assert.equal(events.get_event('Spiritisme (3)').spirit, 3);
assert.equal(events.get_event('Spiritisme (3)').questions[0], 'La Voyante a-t-elle découvert au moins un Loup-Garou ?');
assert.equal(events.get_event('bal du samedi soir').id, 'bal_du_samedi_soir');
assert.equal(events.get_event('inconnue'), null);
assert.equal(events.get_event(null), null);
assert.equal(events.get_event(undefined), null);

// Libellés
assert.equal(events.moon_label(events.get_event('deluge')), 'Pleine Lune');
assert.equal(events.timing_label(events.get_event('bourreau')), 'Effet permanent');
assert.equal(events.moon_label({}), '');

// Pioche mélangée : mêmes 36 identifiants
const rng = makeRng(42);
const deck = events.shuffled_deck(rng);
assert.equal(deck.length, 36);
assert.deepEqual([...deck].sort(), cards.map((c) => c.id).sort());
const deck2 = events.shuffled_deck(makeRng(43));
assert.notDeepEqual(deck, deck2, 'deux graines différentes donnent un ordre différent');

// Totaux de texte (comparés aux totaux Python : 36 cartes, 9357 caractères de texte, 483 de noms)
const totalText = cards.reduce((sum, c) => sum + c.text.length, 0);
const totalNames = cards.reduce((sum, c) => sum + c.name.length, 0);
const totalQuestions = cards.reduce((sum, c) => sum + (c.questions || []).reduce((s, q) => s + q.length, 0), 0);
console.log('JS totals:', { cards: cards.length, totalText, totalNames, totalQuestions });
assert.equal(totalText, 9357);
assert.equal(totalNames, 483);

// L'export par défaut expose la même chose
assert.equal(events.default.EVENT_CARDS.length, 36);
assert.equal(typeof events.default.get_event, 'function');
console.log('events.test.mjs : OK');
