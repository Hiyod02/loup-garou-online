// Tests du portage de profiles.py (stockage localStorage / mémoire).
import assert from 'node:assert/strict';

function makeStorage() {
  const m = new Map();
  return {
    getItem(k) { return m.has(k) ? m.get(k) : null; },
    setItem(k, v) { m.set(k, String(v)); },
    removeItem(k) { m.delete(k); },
  };
}

// Faux localStorage installé avant le chargement du module.
const storage = makeStorage();
globalThis.localStorage = storage;

const profiles = await import('../js/profiles.js');
profiles._set_storage_for_tests(storage);

// --- Joueurs ---------------------------------------------------------------
assert.throws(() => profiles.add_player('   '), /pseudo est obligatoire/);
const p1 = profiles.add_player('Alice');
const p2 = profiles.add_player('Bob', 'wolf', '#AA0000');
const p3 = profiles.add_player('Chloé');
const p4 = profiles.add_player('David');
const p5 = profiles.add_player('Emma');
const p6 = profiles.add_player('Félix');
assert.equal(profiles.players().length, 6);
assert.deepEqual(profiles.players().map((p) => p.name), ['Alice', 'Bob', 'Chloé', 'David', 'Emma', 'Félix']);
assert.deepEqual(profiles.players('ali').map((p) => p.name), ['Alice']);
assert.equal(profiles.players().find((p) => p.id === p2).color, '#AA0000');
profiles.update_player(p2, 'Bobby', null, '#00AA00');
assert.equal(profiles.players().find((p) => p.id === p2).name, 'Bobby');
assert.equal(profiles.players().find((p) => p.id === p2).avatar, 'wolf');
assert.equal(profiles.players().find((p) => p.id === p2).color, '#00AA00');
profiles.update_player(p2, 'Bob', null, null);
assert.throws(() => profiles.update_player('nope', 'X'), /Joueur introuvable/);

// --- Réglages ----------------------------------------------------------------
assert.equal(profiles.get_setting('inconnu', 42), 42);
profiles.set_setting('dark_mode', true);
profiles.set_setting('tutorial_seen', { home: true });
assert.equal(profiles.get_setting('dark_mode'), true);
assert.deepEqual(profiles.get_setting('tutorial_seen'), { home: true });
profiles.set_setting('active_soiree', { id: 's0', round: 1 });

// --- Groupes -----------------------------------------------------------------
assert.throws(() => profiles.create_group('  '), /Nom du groupe obligatoire/);
const gid = profiles.create_group('Les Amis', [p1, p2, p3, p4, p5]);
const gidAnge = profiles.create_group('Anges', [p6]);
assert.equal(profiles.groups().length, 2);
const g = profiles.groups().find((x) => x.id === gid);
assert.equal(g.count, 5);
assert.deepEqual(g.players.map((p) => p.name), ['Alice', 'Bob', 'Chloé', 'David', 'Emma']);
assert.equal(g.composition, null);
profiles.save_group_composition(gid, { Voyante: 1, 'Loup-Garou': 1, Villageois: '2', Cupidon: 1 });
assert.deepEqual(profiles.groups().find((x) => x.id === gid).composition,
  { Voyante: 1, 'Loup-Garou': 1, Villageois: 2, Cupidon: 1 });
assert.throws(() => profiles.save_group_composition('nope', {}), /Groupe introuvable/);
profiles.add_to_group(gidAnge, p1);
assert.equal(profiles.groups().find((x) => x.id === gidAnge).count, 2);
profiles.add_to_group(gidAnge, p1); // doublon ignoré
assert.equal(profiles.groups().find((x) => x.id === gidAnge).count, 2);
profiles.remove_from_group(gidAnge, p1);
assert.equal(profiles.groups().find((x) => x.id === gidAnge).count, 1);

// --- Archives de parties -----------------------------------------------------
const playersA = [
  { id: p1, role: 'Voyante', won: true, points: 5, journal: [{ action: 'Voyante' }] },
  { id: p2, role: 'Loup-Garou', won: false, points: -1 },
  { id: p3, role: 'Villageois', won: true, points: 6 },
  { id: p4, role: 'Cupidon', won: true, points: 5 },
  { id: p5, role: 'Villageois', won: true, points: 6 },
];
const detailsA = {
  players: [
    { id: p1, pseudo: 'Alice', role: 'Voyante', initial_role: 'Voyante', alive: true },
    { id: p2, pseudo: 'Bob', role: 'Loup-Garou', initial_role: 'Loup-Garou', alive: false },
    { id: p3, pseudo: 'Chloé', role: 'Villageois', initial_role: 'Villageois', alive: true },
    { id: p4, pseudo: 'David', role: 'Cupidon', initial_role: 'Cupidon', alive: true },
    { id: p5, pseudo: 'Emma', role: 'Villageois', initial_role: 'Villageois', alive: true },
  ],
  lovers: [],
  journal: [],
  role_counts: { Voyante: 1, 'Loup-Garou': 1, Villageois: 2, Cupidon: 1 },
  deaths: ['Bob'],
};
const mA = profiles.save_match(gid, 'Village', playersA, detailsA);

const playersB = [
  { id: p4, role: 'Cupidon', won: true, points: 30 },
  { id: p5, role: 'Villageois', won: true, points: 30 },
  { id: p1, role: 'Voyante', won: false, points: -1 },
  { id: p2, role: 'Loup-Garou', won: false, points: -1 },
  { id: p3, role: 'Villageois', won: false, points: -1 },
];
const detailsB = {
  players: [
    { id: p4, pseudo: 'David', role: 'Cupidon', initial_role: 'Cupidon', alive: true },
    { id: p5, pseudo: 'Emma', role: 'Villageois', initial_role: 'Villageois', alive: true },
    { id: p1, pseudo: 'Alice', role: 'Voyante', initial_role: 'Voyante', alive: false },
    { id: p2, pseudo: 'Bob', role: 'Loup-Garou', initial_role: 'Loup-Garou', alive: false },
    { id: p3, pseudo: 'Chloé', role: 'Villageois', initial_role: 'Villageois', alive: false },
  ],
  lovers: [p4, p5],
  journal: [],
  role_counts: { Voyante: 1, 'Loup-Garou': 1, Villageois: 2, Cupidon: 1 },
  deaths: ['Alice', 'Bob', 'Chloé'],
};
const mB = profiles.save_match(gid, 'Amoureux', playersB, detailsB);

// Archive Ange + transformation (recalcul au chargement/restauration).
const playersC = [
  { id: p6, role: 'Ange', won: false, points: 0 },
  { id: p2, role: 'Loup-Garou', won: true, points: 0 },
  { id: p3, role: 'Loup-Garou', won: true, points: 0 },
  { id: p5, role: 'Loup-Garou', won: true, points: 0 },
];
const detailsC = {
  players: [
    { id: p6, pseudo: 'Félix', role: 'Ange', initial_role: 'Ange', alive: false },
    { id: p2, pseudo: 'Bob', role: 'Loup-Garou', initial_role: 'Chien-Loup', alive: true },
    { id: p3, pseudo: 'Chloé', role: 'Loup-Garou', initial_role: 'Voleur', alive: true },
    { id: p5, pseudo: 'Emma', role: 'Loup-Garou', initial_role: 'Villageois', alive: true },
  ],
  lovers: [],
  journal: [
    { action: 'Infect Père des Loups', target: 'Emma', result: 'infecté, devient Loup-Garou' },
  ],
  deaths: ['Félix'],
};
const mC = profiles.save_match(gidAnge, 'Ange', playersC, detailsC);
// Avant recalcul, les points enregistrés sont ceux fournis.
assert.equal(profiles.history(gidAnge)[0].players.find((p) => p.player_id === p6).points, 0);

// --- Historique --------------------------------------------------------------
let hist = profiles.history();
assert.equal(hist.length, 3);
// Même seconde : l'ordre d'insertion est conservé (tri stable, comme SQLite).
assert.deepEqual(hist.map((m) => m.id), [mA, mB, mC]);
const itemA = profiles.history(gid).find((m) => m.id === mA);
assert.equal(itemA.winner, 'Village');
assert.equal(itemA.group_id, gid);
assert.equal(itemA.details.role_counts.Villageois, 2);
assert.equal(itemA.players.length, 5);
assert.equal(itemA.players.find((p) => p.player_id === p1).name, 'Alice');
assert.deepEqual(itemA.players.find((p) => p.player_id === p1).journal, [{ action: 'Voyante' }]);
assert.equal(profiles.history(gid).length, 2);
assert.equal(profiles.history(gid, 1).length, 1);

// --- Recalcul du barème ------------------------------------------------------
const backupText = profiles.export_backup();
profiles.restore_backup(backupText);
const angeRow = profiles.history(gidAnge)[0].players.find((p) => p.player_id === p6);
assert.equal(angeRow.won, 1);
assert.equal(angeRow.points, 13);
const rowsC = profiles.history(gidAnge)[0].players;
// L'Ange gagne seul : les loups (même transformés) perdent et suivent leur ligne -1.
assert.equal(rowsC.find((p) => p.player_id === p2).points, -1);
assert.equal(rowsC.find((p) => p.player_id === p3).points, -1);
assert.equal(rowsC.find((p) => p.player_id === p5).points, -1);
// Les archives de gid restent correctes après recalcul.
const afterRecalc = profiles.history(gid);
assert.equal(afterRecalc.find((m) => m.id === mB).players.find((p) => p.player_id === p1).points, -1);
assert.equal(afterRecalc.find((m) => m.id === mB).players.find((p) => p.player_id === p4).points, 30);

// --- Statistiques joueur -----------------------------------------------------
const st = profiles.player_stats(p1);
assert.equal(st.games, 2);
assert.equal(st.wins, 1);
assert.equal(st.losses, 1);
assert.equal(st.win_rate, 50);
assert.equal(st.points, 4);
assert.equal(st.points_avg, 2);
assert.equal(st.best_score, 5);
assert.equal(st.best_streak, 1);
assert.equal(st.best_loss_streak, 1);
assert.equal(st.current_streak, -1);
assert.deepEqual(st.roles, { Voyante: 2 });
assert.equal(st.favorite_role, 'Voyante');
assert.equal(st.role_stats.length, 1);
assert.deepEqual(st.role_stats[0], { role: 'Voyante', games: 2, wins: 1, losses: 1, points: 4, win_rate: 50, points_avg: 2 });
assert.deepEqual(st.points_history.map((x) => x.points), [5, -1]);
const empty = profiles.player_stats('inconnu');
assert.equal(empty.games, 0);
assert.equal(empty.best_score, null);
assert.equal(empty.favorite_role, '');
assert.equal(profiles.favorite_role(p2), 'Loup-Garou');
assert.equal(profiles.favorite_role(p2, gidAnge), 'Loup-Garou');
assert.equal(profiles.favorite_role(p1, gidAnge), '');
assert.equal(profiles.favorite_role('inconnu'), '');

// --- Records et classements --------------------------------------------------
const rec = profiles.group_records(gid);
assert.equal(rec.games, 2);
assert.deepEqual(rec.best_score, { player: 'David', points: 30, date: rec.best_score.date });
assert.deepEqual(rec.longest_streak, { player: 'David', streak: 2 });
// Chaque partie compte une seule fois par rôle : Villageois 2/2 (2 joueurs en A), Cupidon 2/2, Voyante 2/1.
assert.deepEqual(rec.best_role, { role: 'Cupidon', games: 2, wins: 2 });
assert.deepEqual(profiles.group_records('inconnu'), { games: 0, best_score: null, longest_streak: null, best_role: null });
assert.deepEqual(profiles.group_records(''), { games: 0, best_score: null, longest_streak: null, best_role: null });

const glb = profiles.group_leaderboard(gid);
assert.deepEqual(glb.map((r) => [r.name, r.points, r.games, r.wins]), [
  ['Emma', 36, 2, 2], ['David', 35, 2, 2], ['Chloé', 5, 2, 1], ['Alice', 4, 2, 1], ['Bob', -2, 2, 0],
]);
const glob = profiles.global_leaderboard();
// Match C (victoire de l'Ange) : Bob, Chloé et Emma perdent 1 point chacun.
assert.deepEqual(glob.map((r) => [r.name, r.points]), [
  ['David', 35], ['Emma', 35], ['Félix', 13], ['Alice', 4], ['Chloé', 4], ['Bob', -3],
]);

const campsRoles = profiles.statistics_by_camp_and_role(gid);
// Chaque partie compte une seule fois par camp et par rôle, même avec plusieurs joueurs.
assert.deepEqual(campsRoles.camps, [
  { label: 'Village', games: 2, wins: 1 },
  { label: 'Loups-Garous', games: 2, wins: 0 },
  { label: 'Couple', games: 1, wins: 1 },
]);
assert.deepEqual(campsRoles.roles.map((r) => r.label), ['Villageois', 'Voyante', 'Cupidon', 'Loup-Garou']);
assert.deepEqual(campsRoles.roles, [
  { label: 'Villageois', games: 2, wins: 2 },
  { label: 'Voyante', games: 2, wins: 1 },
  { label: 'Cupidon', games: 2, wins: 2 },
  { label: 'Loup-Garou', games: 2, wins: 0 },
]);
// Trois loups dans une même partie (perdue) : une seule partie, aucune victoire.
const campsAnge = profiles.statistics_by_camp_and_role(gidAnge);
assert.deepEqual(campsAnge.camps, [
  { label: 'Loups-Garous', games: 1, wins: 0 },
  { label: 'Solitaire', games: 1, wins: 1 },
]);
assert.deepEqual(campsAnge.roles, [
  { label: 'Loup-Garou', games: 1, wins: 0 },
  { label: 'Ange', games: 1, wins: 1 },
]);
// Trois loups gagnants dans une même partie : le rôle compte une partie et une victoire.
const gidLoups = profiles.create_group('Loups', [p2, p3, p5]);
profiles.save_match(gidLoups, 'Loups-Garous', [
  { id: p2, role: 'Loup-Garou', won: true, points: 3 },
  { id: p3, role: 'Loup-Garou', won: true, points: 3 },
  { id: p5, role: 'Loup-Garou', won: true, points: 3 },
], { players: [], lovers: [], journal: [], deaths: [] });
assert.deepEqual(profiles.group_records(gidLoups).best_role, { role: 'Loup-Garou', games: 1, wins: 1 });
profiles.delete_group(gidLoups);
assert.deepEqual(profiles.couple_stats(p4), { games: 1, wins: 1, losses: 0 });
assert.deepEqual(profiles.couple_stats(p1), { games: 0, wins: 0, losses: 0 });

// --- Soirées -----------------------------------------------------------------
const soiree = profiles.create_soiree('Soirée test');
assert.equal(soiree.round, 1);
assert.equal(soiree.name, 'Soirée test');
const auto = profiles.create_soiree('   ');
assert.match(auto.name, /^Soirée du \d\d\/\d\d\/\d{4}$/);
assert.equal(profiles.link_soiree_match(soiree.id, mA, 1), true);
assert.equal(profiles.link_soiree_match(soiree.id, mB, 2), true);
assert.equal(profiles.link_soiree_match('nope', mA, 1), false);
assert.equal(profiles.link_soiree_match(soiree.id, '', 1), false);
const sl = profiles.soiree_leaderboard(soiree.id);
assert.deepEqual(sl.map((r) => [r.name, r.points, r.games, r.wins]), [
  ['Emma', 36, 2, 2], ['David', 35, 2, 2], ['Chloé', 5, 2, 1], ['Alice', 4, 2, 1], ['Bob', -2, 2, 0],
]);
const sinfo = profiles.soiree_info(soiree.id);
assert.equal(sinfo.name, 'Soirée test');
assert.equal(sinfo.matches, 2);
assert.equal(profiles.soiree_info('nope'), null);
const allSoirees = profiles.soirees();
assert.equal(allSoirees.length, 1);
assert.equal(allSoirees[0].matches, 2);
assert.equal(allSoirees[0].id, soiree.id);
assert.ok(allSoirees[0].last_date);
const details = profiles.soiree_match_details(soiree.id);
assert.equal(details.length, 2);
assert.deepEqual(details.map((d) => d.round), [1, 2]);
assert.equal(details[0].id, mA);
assert.equal(details[1].winner, 'Amoureux');
assert.equal(details[1].players.length, 5);
assert.deepEqual(Object.keys(details[1].players[0]).sort(), ['id', 'name', 'points', 'role', 'won']);
assert.equal(details[1].players.find((p) => p.id === p4).name, 'David');
assert.deepEqual(profiles.soiree_match_details('nope'), []);

// --- Rejouer une archive -----------------------------------------------------
const replay = profiles.match_replay_data(profiles.history(gid).find((m) => m.id === mB));
assert.deepEqual(replay.names, ['David', 'Emma', 'Alice', 'Bob', 'Chloé']);
assert.deepEqual(replay.ids, [p4, p5, p1, p2, p3]);
assert.deepEqual(replay.composition, { Voyante: 1, 'Loup-Garou': 1, Villageois: 2, Cupidon: 1 });
assert.equal(replay.group_id, gid);
// Archive ancienne sans role_counts ni pseudo connus.
const legacy = profiles.match_replay_data({
  group_id: null,
  details: { players: [{ pseudo: 'Alice', role: 'Voyante' }, { pseudo: 'Nouveau', role: 'Voleur' }] },
  players: [],
});
assert.deepEqual(legacy.names, ['Alice', 'Nouveau']);
assert.equal(legacy.ids[0], p1);
assert.notEqual(legacy.ids[1], undefined);
assert.deepEqual(legacy.composition, { Voyante: 1, Voleur: 1, Villageois: 1, 'Loup-Garou': 1 });
assert.equal(legacy.group_id, null);

// --- Groupes enregistrés par noms --------------------------------------------
const gidMembers = profiles.save_group_members('Les Amis', [p1, p2, p3]);
assert.equal(gidMembers, gid);
assert.equal(profiles.groups().find((x) => x.id === gid).count, 3);
const gidNew = profiles.save_group_members('Nouveau groupe', [p1, p1, p2, 'inconnu']);
const ng = profiles.groups().find((x) => x.id === gidNew);
assert.equal(ng.count, 2);

// --- Suppressions ------------------------------------------------------------
profiles.delete_match(mA);
assert.equal(profiles.history(gid).length, 1);
assert.equal(profiles.soiree_match_details(soiree.id).length, 1);
assert.equal(profiles.group_records(gid).games, 1);
profiles.reset_group_stats(gid);
assert.equal(profiles.history(gid).length, 0);
assert.ok(profiles.groups().some((x) => x.id === gid), 'le groupe reste après remise à zéro');

profiles.delete_group(gidAnge);
assert.ok(!profiles.groups().some((x) => x.id === gidAnge));
assert.equal(profiles.history(gidAnge).length, 0);
assert.ok(profiles.players().some((p) => p.id === p6), 'la fiche joueur reste');

profiles.delete_player(p6);
assert.ok(!profiles.players().some((p) => p.id === p6));
assert.equal(profiles.player_stats(p6).games, 0);

// --- Sauvegarde / restauration ----------------------------------------------
assert.throws(() => profiles.restore_backup('pas du json'), /Sauvegarde invalide/);
assert.throws(() => profiles.restore_backup('{"foo": 1}'), /Sauvegarde invalide/);
assert.throws(() => profiles.restore_backup_bytes('[]'), /Sauvegarde invalide/);
const snapshot = JSON.parse(profiles.export_backup());
snapshot.settings.test_restore = 'ok';
profiles.restore_backup_bytes(JSON.stringify(snapshot));
assert.equal(profiles.get_setting('test_restore'), 'ok');
profiles.reset_all_stats();
assert.equal(profiles.history().length, 0);
assert.equal(profiles.get_setting('active_soiree'), null);

// --- Persistance entre deux chargements --------------------------------------
profiles.set_setting('theme', 'sombre');
profiles._set_storage_for_tests(storage);
assert.equal(profiles.get_setting('theme'), 'sombre');
assert.equal(profiles.players().length, 6); // 5 joueurs + « Nouveau » créé par match_replay_data
assert.ok(profiles.groups().some((x) => x.id === gid));

// --- Loups transformés : recalcul avec les lignes spéciales ------------------
const gidTrans = profiles.create_group('Transformation', [p1, p2, p3, p5]);
const mD = profiles.save_match(gidTrans, 'Loups-Garous', [
  { id: p2, role: 'Loup-Garou', won: true, points: 0 },
  { id: p3, role: 'Loup-Garou', won: true, points: 0 },
  { id: p5, role: 'Loup-Garou', won: true, points: 0 },
  { id: p1, role: 'Villageois', won: false, points: 0 },
], {
  players: [
    { id: p2, pseudo: 'Bob', role: 'Loup-Garou', initial_role: 'Chien-Loup' },
    { id: p3, pseudo: 'Chloé', role: 'Loup-Garou', initial_role: 'Voleur' },
    { id: p5, pseudo: 'Emma', role: 'Loup-Garou', initial_role: 'Villageois' },
    { id: p1, pseudo: 'Alice', role: 'Villageois', initial_role: 'Voyante' },
  ],
  lovers: [],
  journal: [{ action: 'Infect Père des Loups', target: 'Emma', result: 'infecté, devient Loup-Garou' }],
});
profiles.restore_backup(profiles.export_backup());
const rowsD = profiles.history(gidTrans).find((m) => m.id === mD).players;
assert.equal(rowsD.find((p) => p.player_id === p2).points, 6, 'Chien-Loup transformé : +6');
assert.equal(rowsD.find((p) => p.player_id === p2).won, 1);
assert.equal(rowsD.find((p) => p.player_id === p3).points, 3, 'Voleur devenu Loup-Garou : +3');
assert.equal(rowsD.find((p) => p.player_id === p5).points, 6, 'Infecté transformé : +6');
assert.equal(rowsD.find((p) => p.player_id === p1).points, -1, 'Villageoise perdante : -1');
assert.equal(profiles.player_stats(p1).games, 1);

console.log('profiles.test.mjs : OK');
