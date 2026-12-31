// Tests Node des modules audio.js et narration.js (sans navigateur).
import assert from 'node:assert/strict';
import { AudioManager, AUDIO_FILES, SFX_FILE_NAMES, ROLE_SFX } from '../js/audio.js';
import {
  Narrator, ROLE_WAKE, ROLE_PROMPTS, ROLE_SLEEP,
} from '../js/narration.js';
import * as profiles from '../js/profiles.js';

// --- Audio : découverte des morceaux ---
const manager = new AudioManager();
assert.deepEqual(manager.tracks.night, [
  'Musique-suspense.mp3', 'nuit_brume.wav', 'nuit_loups.wav', 'nuit_lune.wav',
  'nuit_orage.wav', 'nuit_tension.wav', 'nuit_village.wav',
]);
assert.deepEqual(manager.tracks.day, [
  'Musique-jour.wav', 'jour_marche.wav', 'jour_soleil.wav', 'jour_village.wav',
]);
assert.deepEqual(manager.tracks.victory, [
  'Victoire.mp3', 'victoire_loups.wav', 'victoire_soiree.wav', 'victoire_village.wav',
]);
assert.deepEqual(manager.tracks.lobby, ['soiree_accueil.wav', 'soiree_veillee.wav']);
assert.equal(AUDIO_FILES.length, 37);
assert.equal(manager.list_themes().length, 17);
assert.equal(SFX_FILE_NAMES.vote, 'vote.wav');
assert.equal(ROLE_SFX['Voyante'], 'seer');
assert.equal(ROLE_SFX['Loup-Garou'], 'wolf');

// En Node (pas d'objet Audio), toutes les lectures sont sans effet et sans erreur.
assert.doesNotThrow(() => manager.play_music('night'));
assert.doesNotThrow(() => manager.play_music('day', true));
assert.doesNotThrow(() => manager.play_victory());
assert.doesNotThrow(() => manager.sfx('click'));
assert.doesNotThrow(() => manager.sfx('inconnu'));
assert.doesNotThrow(() => manager.role_sfx('Voyante'));
assert.doesNotThrow(() => manager.set_music_volume(0.5));
assert.doesNotThrow(() => manager.set_sfx_volume(0.6));
assert.doesNotThrow(() => manager.set_music_enabled(false));
assert.doesNotThrow(() => manager.set_music_enabled(true));
assert.doesNotThrow(() => manager.stop_music());
assert.equal(profiles.get_setting('music_volume'), 0.5);
assert.equal(profiles.get_setting('sfx_volume'), 0.6);

// --- Narration : textes identiques au Python ---
assert.equal(Object.keys(ROLE_WAKE).length, 33);
assert.equal(Object.keys(ROLE_SLEEP).length, 33);
assert.equal(Object.keys(ROLE_PROMPTS).length, 19);
assert.equal(ROLE_WAKE['Voyante'], 'La voyante se réveille.');
assert.equal(ROLE_WAKE['Deux Sœurs'], 'Les deux sœurs se réveillent.');
assert.equal(ROLE_WAKE['Chevalier à l\'Épée Rouillée'], "Le chevalier à l'épée rouillée se réveille.");
assert.equal(ROLE_SLEEP['Loup-Garou'], 'Les loups-garous se rendorment.');
assert.equal(ROLE_PROMPTS['Sorcière'], 'Choisis si tu utilises une potion.');

const narrator = new Narrator();
assert.equal(narrator.voice_volume(), 1.0);
assert.equal(narrator.speech_rate(), 1.0);
assert.equal(narrator.wake('Voyante'),
  'La voyante se réveille. Choisis un joueur à observer.');
assert.equal(narrator.sleep('Voleur'), 'Le voleur se rendort.');
assert.equal(narrator.night_start(),
  'La nuit tombe sur le village. Tout le monde ferme les yeux.');
assert.equal(narrator.announce_winner('Village'),
  'Les villageois ont triomphé. Le village est sauvé !');
assert.equal(narrator.announce_winner('Ange'),
  "L'ange a été éliminé au premier tour. Il gagne seul !");
assert.equal(narrator.announce_role('Léa', 'Voyante'),
  'Léa, qui était Voyante, a été éliminé.');
assert.equal(narrator.vote_start(), 'Le village doit maintenant désigner un suspect.');
assert.equal(narrator.hunter_done(), "Le pouvoir du chasseur a été utilisé.");

// Morning avec un faux objet Game (death_role_label).
const fakeGame = {
  death_role_label: (name) => (name === 'Léa' ? 'Voyante' : null),
  player: (name) => ({ role: 'Villageois' }),
};
assert.doesNotThrow(() => narrator.morning(['Léa', 'Tom'], fakeGame));
assert.doesNotThrow(() => narrator.morning([], fakeGame));
assert.doesNotThrow(() => narrator.soiree_summary('Soirée test', [], []));
assert.doesNotThrow(() => narrator.say('Texte privé', true));

// Réglages de voix : vitesse et volume.
profiles.set_setting('narrator_speed', 100);
assert.equal(narrator.speech_rate(), 1.5);
profiles.set_setting('narrator_speed', 0);
assert.equal(narrator.speech_rate(), 0.5);
profiles.set_setting('narrator_volume', 40);
assert.equal(narrator.voice_volume(), 0.4);

console.log('audio + narration: OK');
