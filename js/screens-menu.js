// Écrans de menu : accueil, préparation, noms, groupes, statistiques, joueurs,
// historique, paramètres, tutoriel et pause.
import * as profiles from './profiles.js';
import { hasSavedGame, clearCurrentGame } from './current_game.js';
import {
  h, openModal, copyText, downloadFile, pickFile, applyTheme, isDark, fmtDate, fmtDateTime,
  parseDate,
} from './ui.js';
import {
  homeHero, menuItem, toggleRow, sliderBlock, tutorialTip, tableRow, avatarNode, showRulesDialog,
} from './widgets.js';
import {
  points_amount_text, points_short, winner_color, camp_label, CAMP_SYMBOLS,
  points_rows_from_archive,
} from './roles.js';
import * as tutorial from './tutorial.js';
import * as soiree_badges from './soiree_badges.js';
import * as statistics from './statistics.js';
import {
  role_seconds, timers_are_default, reset_role_seconds, role_timer_key, ROLE_SECONDS,
  DISCUSSION_CHOICES, discussion_seconds_setting, discussion_timer_label,
} from './timers.js';

const MENU = {
  game: '#2c5aa0', green: '#1f7a4d', soiree: '#b86a1e', groups: '#6b579e',
  players: '#237f8a', history: '#b8862a', stats: '#c7527a', tutorial: '#435f99',
};
const PLAYER_COLORS = [
  ['#355D82', 'Bleu'], ['#A34343', 'Rouge'], ['#39734D', 'Vert'],
  ['#875A9C', 'Violet'], ['#C18B35', 'Ocre'], ['#398D91', 'Sarcelle'],
];
const TEXT_SIZES = [[0.9, 'Petit'], [1.0, 'Normal'], [1.15, 'Grand']];

function button(label, kind, onClick, cls = '') {
  return h('button', { class: `btn ${kind} ${cls}`.replace(/\s+/g, ' ').trim(), type: 'button', onclick: onClick }, label);
}

function choiceButton(label, onClick, { selected = false, variant = '' } = {}) {
  return h('button', {
    class: `choice ${variant}${selected ? ' selected' : ''}`.replace(/\s+/g, ' ').trim(), type: 'button',
    onclick: (ev) => onClick(ev, ev.currentTarget),
  }, h('span', { class: 'grow', text: label }), h('span', { class: 'choice-mark', text: selected ? '✓' : '' }));
}

function selectChoice(btn, on) {
  btn.classList.toggle('selected', Boolean(on));
  const mark = btn.querySelector('.choice-mark');
  if (mark) mark.textContent = on ? '✓' : '';
}

function shortNumber(value) {
  const v = Number(value) || 0;
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

function errorText(e) {
  return e && e.message ? e.message : String(e);
}

// ===========================================================================
// Accueil
// ===========================================================================
function startNewGame(app, soiree = false) {
  clearCurrentGame();
  app.player_names = [];
  app.player_ids = [];
  app.active_group_id = null;
  app.pending_composition = null;
  app.pending_cupid_selection = [];
  app.pending_flute_selection = [];
  app.pending_night_role = null;
  app.pending_soiree = Boolean(soiree);
  app.soiree = null;
  if (soiree) app.sfx('soiree');
  app.show('setup');
}

export function renderHome(app) {
  try { app.audio.play_music('lobby'); } catch (e) { /* audio indisponible */ }
  const topbar = document.getElementById('topbar');
  topbar.className = 'topbar';
  topbar.appendChild(h('div', { class: 'grow' }));
  topbar.appendChild(app.settingsButton());

  const screen = document.getElementById('screen');
  screen.appendChild(homeHero());
  tutorialTip(app, screen, 'home');
  screen.appendChild(menuItem({
    icon: '🌙', title: 'Nouvelle partie', sub: 'Créer une partie de 4 à 30 joueurs',
    color: MENU.game, filled: true, onClick: () => startNewGame(app),
  }));
  const active = profiles.get_setting('active_soiree', null);
  if (active && typeof active === 'object' && active.id) {
    screen.appendChild(menuItem({
      icon: '🎉', title: 'Continuer la soirée',
      sub: `${active.name || 'Soirée'} · partie ${active.round || 1}`,
      color: MENU.green, filled: true, onClick: () => app.resume_soiree(),
    }));
  } else {
    screen.appendChild(menuItem({
      icon: '🎉', title: 'Mode soirée', sub: 'Enchaîner les parties et cumuler les points',
      color: MENU.soiree, onClick: () => startNewGame(app, true),
    }));
  }
  if (hasSavedGame()) {
    screen.appendChild(menuItem({
      icon: '▶️', title: 'Reprendre la partie', sub: 'Retrouver la partie sauvegardée',
      color: MENU.green, filled: true, onClick: () => app.resume(),
    }));
  }
  screen.appendChild(menuItem({
    icon: '👥', title: 'Groupes sauvegardés', sub: 'Charger un groupe et son classement',
    color: MENU.groups, onClick: () => app.show('groups'),
  }));
  screen.appendChild(menuItem({
    icon: '🧑', title: 'Joueurs', sub: 'Fiches et statistiques des joueurs',
    color: MENU.players, onClick: () => app.show('players'),
  }));
  screen.appendChild(menuItem({
    icon: '📜', title: 'Historique', sub: 'Revoir les parties terminées',
    color: MENU.history, onClick: () => app.show('history'),
  }));
  screen.appendChild(menuItem({
    icon: '📊', title: 'Statistiques & classement', sub: 'Classement et barème des points',
    color: MENU.stats, onClick: () => app.show('stats'),
  }));
  screen.appendChild(menuItem({
    icon: '🎓', title: 'Tutoriel du meneur', sub: 'Le téléphone mène la partie, étape par étape',
    color: MENU.tutorial, onClick: () => { app.tutorial_return = 'home'; app.show('tutorial'); },
  }));
  screen.appendChild(h('div', { class: 'center-text tiny muted', style: { padding: '6px 0 2px' }, text: 'Version 1.0.0.8' }));
}

// ===========================================================================
// Préparation : nombre de joueurs
// ===========================================================================
function chooseStartGroup(app) {
  const groups = profiles.groups();
  if (!groups.length) { app.alert('Aucun groupe enregistré.'); return; }
  const list = h('div', { class: 'col', style: { gap: '8px' } });
  const dlg = openModal({
    title: "Partir d'un groupe",
    body: h('div', { class: 'scroll-box' }, list),
    actions: [{ label: 'Annuler', kind: 'neutral' }],
  });
  for (const group of groups) {
    const count = group.count ?? (group.players || []).length;
    list.appendChild(choiceButton(`${group.name} — ${count} joueur${count !== 1 ? 's' : ''}`, () => {
      dlg.close();
      app.load_group(group, 'names');
    }));
  }
}

export function renderSetup(app) {
  profiles.configure();
  const soireeMode = Boolean(app.pending_soiree);
  const screen = app.frame({
    title: soireeMode ? 'Nouvelle soirée' : 'Nouvelle partie',
    subtitle: soireeMode ? 'Mode soirée · enchaîne les parties' : '',
    back: 'home',
  });
  tutorialTip(app, screen, 'setup');
  let count = 8;
  const valueLabel = h('div', { class: 'bold center-text grow', style: { fontSize: '2.1rem' }, text: String(count) });
  const minus = h('button', { class: 'btn icon soft', type: 'button', 'aria-label': 'Retirer un joueur', text: '−' });
  const plus = h('button', { class: 'btn icon', type: 'button', 'aria-label': 'Ajouter un joueur', text: '+' });
  const update = () => {
    valueLabel.textContent = String(count);
    minus.disabled = count <= 4;
    plus.disabled = count >= 30;
  };
  minus.addEventListener('click', () => { count = Math.max(4, count - 1); update(); });
  plus.addEventListener('click', () => { count = Math.min(30, count + 1); update(); });
  update();
  screen.appendChild(h('div', { class: 'card gap-lg' },
    h('div', { class: 'bold muted', style: { fontSize: '.92rem' }, text: 'Nombre de joueurs' }),
    h('div', { class: 'row', style: { gap: '14px' } }, minus, valueLabel, plus),
    h('div', { class: 'small muted', text: 'De 4 à 30 joueurs' })));

  const info = h('div', { class: 'card soft' }, h('div', { class: 'eyebrow', text: 'Le téléphone mène la partie' }));
  for (const line of [
    "Il appelle les rôles, lance les minuteurs et annonce les morts.",
    "Chaque joueur découvre son rôle en secret sur le téléphone.",
    "En mode soirée, les points se cumulent et le bilan final décerne des titres.",
  ]) info.appendChild(h('p', { class: 'small', text: '· ' + line }));
  screen.appendChild(info);

  if (profiles.groups().length) {
    screen.appendChild(button("Partir d'un groupe enregistré", 'outline accent-text', () => chooseStartGroup(app)));
  }
  screen.appendChild(h('div', { class: 'spacer' }));
  screen.appendChild(button('Continuer', '', () => {
    app.player_names = new Array(count).fill('');
    app.player_ids = [];
    app.active_group_id = null;
    app.pending_composition = null;
    app.show('names');
  }));
}

// ===========================================================================
// Noms des joueurs
// ===========================================================================
export function renderNames(app) {
  const screen = app.frame({ title: 'Noms des joueurs', back: 'setup' });
  tutorialTip(app, screen, 'names');
  screen.appendChild(h('p', { class: 'small muted', text: 'Entre le prénom ou le pseudo de chaque joueur.' }));
  const names = Array.isArray(app.player_names) ? app.player_names : [];
  const inputs = [];
  const list = h('div', { class: 'col', style: { gap: '8px' } });
  const validate = async () => {
    const cleaned = inputs.map((input) => input.value.trim());
    if (cleaned.some((name) => !name)) {
      await app.alert('Tous les pseudos doivent être renseignés.');
      return;
    }
    if (new Set(cleaned.map((name) => name.toLowerCase())).size !== cleaned.length) {
      await app.alert('Les pseudos doivent être différents.');
      return;
    }
    app.player_names = cleaned;
    app.player_ids = [];
    const known = new Map(profiles.players().map((p) => [p.name.toLowerCase(), p.id]));
    for (const name of cleaned) {
      let pid = known.get(name.toLowerCase());
      if (!pid) {
        try { pid = profiles.add_player(name); } catch (e) { pid = null; }
        if (pid) known.set(name.toLowerCase(), pid);
      }
      app.player_ids.push(pid || '');
    }
    if (app.pending_soiree) app.begin_soiree_from_players();
    app.show('roles');
  };
  names.forEach((name, index) => {
    const input = h('input', {
      class: 'field', type: 'text', placeholder: `Joueur ${index + 1}`, value: name || '',
      autocomplete: 'off', autocapitalize: 'words', maxlength: '24', 'aria-label': `Nom du joueur ${index + 1}`,
    });
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (index + 1 < inputs.length) inputs[index + 1].focus();
      else validate();
    });
    inputs.push(input);
    list.appendChild(h('div', { class: 'row' },
      h('span', { class: 'tiny bold muted right', style: { width: '22px', flex: 'none' }, text: String(index + 1) }),
      input));
  });
  screen.appendChild(list);
  screen.appendChild(h('div', { class: 'spacer' }));
  screen.appendChild(button('Valider les joueurs', 'green', validate));
}

// ===========================================================================
// Groupes enregistrés
// ===========================================================================
function recordsBlock(group) {
  let records;
  try { records = profiles.group_records(group.id); } catch (e) { records = { games: 0 }; }
  const block = h('div', { class: 'card alt tight' }, h('div', { class: 'eyebrow', text: 'Records du groupe' }));
  const games = Math.trunc(Number(records.games) || 0);
  if (games <= 0) {
    block.appendChild(h('p', { class: 'small muted', text: 'Aucune partie jouée pour le moment.' }));
    return block;
  }
  const addRow = (title, value) => {
    block.appendChild(h('div', { class: 'kv' },
      h('span', { class: 'k', text: title }),
      h('span', { class: 'v', text: value })));
  };
  const best = records.best_score;
  if (best) {
    const points = Math.trunc(Number(best.points) || 0);
    addRow('Meilleur score', `${best.player || '?'} — ${points} pt${Math.abs(points) > 1 ? 's' : ''}`);
  }
  const streak = records.longest_streak;
  if (streak) {
    const count = Math.trunc(Number(streak.streak) || 0);
    addRow('Plus longue série', `${streak.player || '?'} — ${count} victoire${count > 1 ? 's' : ''}`);
  }
  const role = records.best_role;
  if (role) addRow('Rôle le plus gagnant', `${role.role || '?'} — ${Math.trunc(Number(role.wins) || 0)}/${Math.trunc(Number(role.games) || 0)}`);
  addRow('Parties jouées', String(games));
  return block;
}

function openCreateGroup(app) {
  const people = profiles.players();
  const nameInput = h('input', { class: 'field', type: 'text', placeholder: 'Nom du groupe', maxlength: '40', autocomplete: 'off' });
  const list = h('div', { class: 'col', style: { gap: '6px' } });
  const chosen = new Set();
  if (!people.length) list.appendChild(h('p', { class: 'small muted center-text', style: { padding: '14px 0' }, text: 'Aucun joueur enregistré pour le moment.' }));
  for (const person of people) {
    const btn = choiceButton(person.name, () => {
      if (chosen.has(person.id)) chosen.delete(person.id); else chosen.add(person.id);
      selectChoice(btn, chosen.has(person.id));
    });
    list.appendChild(btn);
  }
  const body = h('div', { class: 'col' },
    nameInput,
    h('p', { class: 'small muted', text: 'Appuie sur les joueurs à ajouter au groupe.' }),
    h('div', { class: 'scroll-box' }, list));
  openModal({
    title: 'Créer un groupe',
    body,
    actions: [
      {
        label: 'Créer le groupe', kind: 'green', onClick: async (close) => {
          if (!nameInput.value.trim() || !chosen.size) {
            await app.alert('Donne un nom et sélectionne au moins un joueur.');
            return;
          }
          try {
            profiles.create_group(nameInput.value, [...chosen]);
            close();
            app.show('groups');
          } catch (e) {
            await app.alert(errorText(e));
          }
        },
      },
      { label: 'Annuler', kind: 'neutral' },
    ],
  });
}

function showGroupLeaderboard(app, group) {
  const rows = profiles.group_leaderboard(group.id);
  const box = h('div', { class: 'col', style: { gap: '2px' } });
  if (!rows.length) {
    box.appendChild(h('p', { class: 'muted center-text', style: { padding: '18px 0' }, text: 'Aucune partie enregistrée pour ce groupe.' }));
  } else {
    box.appendChild(tableRow([
      { text: '#', width: 24, center: true }, { text: 'Joueur', grow: true },
      { text: 'Points', width: 52, num: true }, { text: 'V / D', width: 62, center: true },
    ], { head: true }));
    box.appendChild(h('hr', { class: 'divider' }));
    rows.forEach((row, index) => {
      const rank = index + 1;
      const games = Math.trunc(Number(row.games) || 0);
      const wins = Math.trunc(Number(row.wins) || 0);
      const points = Math.trunc(Number(row.points) || 0);
      box.appendChild(tableRow([
        { text: String(rank), width: 24, center: true, bold: rank <= 3, accent: rank <= 3, muted: rank > 3 },
        { text: row.name, grow: true, bold: rank <= 3 },
        { text: String(points), width: 52, num: true, bold: true },
        { text: `${wins} / ${games - wins}`, width: 62, center: true, muted: true },
      ]));
    });
  }
  openModal({
    title: 'Classement',
    body: h('div', { class: 'col' },
      h('p', { class: 'small muted', text: group.name || '' }),
      h('div', { class: 'scroll-box' }, box)),
    actions: [{ label: 'Fermer', kind: 'neutral' }],
  });
}

export function renderGroups(app) {
  profiles.configure();
  const screen = app.frame({ title: 'Groupes', subtitle: 'Tes groupes de joueurs enregistrés', back: 'home' });
  const groups = profiles.groups();
  if (!groups.length) {
    screen.appendChild(h('div', { class: 'card' },
      h('div', { class: 'card-title', text: 'Aucun groupe enregistré' }),
      h('p', { class: 'small muted', text: 'Crée un groupe pour retrouver tes joueurs en un geste.' })));
  }
  for (const group of groups) {
    const count = group.count ?? (group.players || []).length;
    const card = h('div', { class: 'card gap-lg' },
      h('div', { class: 'row between' },
        h('span', { class: 'card-title grow', text: group.name || '' }),
        h('span', { class: 'small muted nowrap', text: `${count} joueur${count !== 1 ? 's' : ''}` })),
      recordsBlock(group),
      h('div', { class: 'btn-row' },
        button('Charger', '', () => app.load_group(group, 'roles')),
        button('Classement', 'outline accent-text', () => showGroupLeaderboard(app, group))),
      h('div', { class: 'btn-row' },
        button('Réinitialiser', 'soft', async () => {
          const ok = await app.confirm({
            title: 'Réinitialiser le groupe',
            message: "Remettre à zéro les points et l'historique de ce groupe ? Les joueurs et le groupe sont conservés.",
            confirmText: 'Réinitialiser', cancelText: 'Annuler', danger: true,
          });
          if (!ok) return;
          profiles.reset_group_stats(group.id);
          app.show('groups');
          await app.alert('Statistiques du groupe réinitialisées.');
        }),
        button('Supprimer', 'outline red-text', async () => {
          const ok = await app.confirm({
            title: 'Supprimer le groupe',
            message: "Supprimer ce groupe et son historique ? Les fiches joueurs seront conservées.",
            confirmText: 'Supprimer définitivement', cancelText: 'Annuler', danger: true,
          });
          if (!ok) return;
          profiles.delete_group(group.id);
          app.show('groups');
        })));
    screen.appendChild(card);
  }
  screen.appendChild(h('div', { class: 'spacer' }));
  screen.appendChild(button('+ Créer un groupe', 'green', () => openCreateGroup(app)));
}

// ===========================================================================
// Statistiques & classement
// ===========================================================================
function chooseStatsGroup(app) {
  const groups = profiles.groups();
  const list = h('div', { class: 'col', style: { gap: '8px' } });
  const current = app.group_filter || null;
  const dlg = openModal({
    title: 'Filtrer par groupe',
    body: h('div', { class: 'scroll-box' }, list),
    actions: [{ label: 'Fermer', kind: 'neutral' }],
  });
  const choices = [[null, 'Tous les joueurs'], ...groups.map((g) => [g.id, g.name])];
  for (const [gid, label] of choices) {
    list.appendChild(choiceButton(label, () => {
      app.group_filter = gid;
      dlg.close();
      app.show('stats');
    }, { selected: (gid || null) === current }));
  }
}

function breakdownTable(title, entries) {
  const card = h('div', { class: 'card tight' });
  if (!entries.length) {
    card.appendChild(h('p', { class: 'small muted', style: { padding: '8px 0' }, text: 'Aucune partie enregistrée pour ce filtre.' }));
  } else {
    card.appendChild(tableRow([
      { text: 'Nom', grow: true }, { text: 'Parties', width: 50, num: true },
      { text: 'Victoires', width: 62, num: true }, { text: 'Réussite', width: 60, num: true },
    ], { head: true }));
    card.appendChild(h('hr', { class: 'divider' }));
    entries.forEach((entry) => {
      const games = Math.trunc(Number(entry.games) || 0);
      const wins = Math.trunc(Number(entry.wins) || 0);
      const rate = games ? `${Math.round((100 * wins) / games)} %` : '—';
      const display = CAMP_SYMBOLS[entry.label] ? camp_label(entry.label) : entry.label;
      card.appendChild(tableRow([
        { text: display, grow: true, bold: true },
        { text: String(games), width: 50, num: true, muted: true },
        { text: String(wins), width: 62, num: true, muted: true },
        { text: rate, width: 60, num: true, bold: true },
      ]));
    });
  }
  return h('div', { class: 'col' }, h('div', { class: 'card-title', text: title }), card);
}

export function renderStats(app) {
  profiles.configure();
  const screen = app.frame({ title: 'Statistiques', subtitle: 'Classement, camps et rôles', back: 'home' });
  const groups = profiles.groups();
  let groupId = app.group_filter || null;
  if (groupId && !groups.some((g) => g.id === groupId)) {
    groupId = null;
    app.group_filter = null;
  }
  const groupLabel = (groups.find((g) => g.id === groupId) || {}).name || 'Tous les joueurs';
  screen.appendChild(button(`Groupe : ${groupLabel}`, 'outline accent-text', () => chooseStatsGroup(app)));
  const breakdown = profiles.statistics_by_camp_and_role(groupId);

  screen.appendChild(h('div', { class: 'card-title', text: 'Classement des joueurs' }));
  const rows = groupId ? profiles.group_leaderboard(groupId) : profiles.global_leaderboard();
  const table = h('div', { class: 'card tight' });
  if (!rows.length) {
    table.appendChild(h('p', { class: 'small muted', style: { padding: '8px 0' }, text: 'Aucune partie enregistrée pour le moment.' }));
  } else {
    table.appendChild(tableRow([
      { text: '#', width: 16, center: true }, { text: 'Joueur / rôle préféré', grow: true },
      { text: 'Parties', width: 48, num: true }, { text: 'Points', width: 44, num: true },
      { text: 'V/D', width: 40, center: true }, { text: 'Réussite', width: 58, num: true },
    ], { head: true }));
    table.appendChild(h('hr', { class: 'divider' }));
    rows.forEach((row, index) => {
      const rank = index + 1;
      const games = Math.trunc(Number(row.games) || 0);
      const wins = Math.trunc(Number(row.wins) || 0);
      const points = Math.trunc(Number(row.points) || 0);
      const rate = games ? `${Math.round((100 * wins) / games)} %` : '—';
      let fav = '';
      try { fav = profiles.favorite_role(row.id, groupId); } catch (e) { fav = ''; }
      const accent = rank <= 3;
      const nameNode = h('div', { class: 'col', style: { gap: '0', minWidth: '0' } },
        h('span', { class: `bold${accent ? ' accent-text' : ''}`, style: { fontSize: '.88rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, text: row.name }),
        h('span', { class: 'tiny muted', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, text: 'Rôle préféré : ' + (fav || '—') }));
      table.appendChild(tableRow([
        { text: String(rank), width: 16, center: true, bold: accent, accent, muted: !accent },
        { node: nameNode, grow: true },
        { text: String(games), width: 48, num: true, muted: true },
        { text: String(points), width: 44, num: true, bold: true },
        { text: `${wins}/${games - wins}`, width: 40, center: true, muted: true },
        { text: rate, width: 58, num: true, muted: true },
      ]));
    });
  }
  screen.appendChild(table);
  screen.appendChild(breakdownTable('Victoires par camp', breakdown.camps || []));
  screen.appendChild(breakdownTable('Victoires par rôle', breakdown.roles || []));

  screen.appendChild(h('div', { class: 'card-title', text: 'Barème des points' }));
  screen.appendChild(h('p', { class: 'small muted', text: 'Points gagnés en cas de victoire, perdus en cas de défaite.' }));
  const scale = h('div', { class: 'card tight' });
  scale.appendChild(tableRow([
    { text: 'Rôle', grow: true }, { text: 'Victoire', width: 58, num: true }, { text: 'Défaite', width: 56, num: true },
  ], { head: true }));
  scale.appendChild(h('hr', { class: 'divider' }));
  const lines = [
    ...Object.entries(statistics.ROLE_POINTS),
    [statistics.TRANSFORMED_WOLF_LABEL, statistics.TRANSFORMED_WOLF_POINTS],
    [null, statistics.COUPLE_POINTS],
  ];
  lines.forEach(([role, values]) => {
    const [win, loss] = values;
    scale.appendChild(tableRow([
      { text: role !== null ? role : 'Amoureux (couple)', grow: true },
      { text: `+${win}`, width: 58, num: true, bold: true, node: h('span', { class: 'bold green-text', text: `+${win}` }) },
      { text: String(loss), width: 56, num: true, bold: true, node: h('span', { class: 'bold red-text', text: String(loss) }) },
    ]));
  });
  screen.appendChild(scale);
  screen.appendChild(h('p', { class: 'small muted', text:
    'Un joueur amoureux suit le barème du couple. Un joueur devenu Loup-Garou en cours de partie '
    + '(Chien-Loup, Enfant Sauvage, Voleur, infecté) suit le barème Loup-Garou (transformé). '
    + 'Le Chien-Loup resté villageois suit sa ligne. L’Ange gagne '
    + `+${statistics.ROLE_POINTS['Ange'][0]} s’il réussit son objectif ; s’il devient Villageois : `
    + `+${statistics.ANGE_CONVERTED_WIN_POINTS} en cas de victoire, ${statistics.ROLE_POINTS['Ange'][1]} en cas `
    + 'de défaite. Tous les points archivés sont recalculés avec ce barème. Un rôle final inconnu utilise +5 / -3.' }));
}

// ===========================================================================
// Joueurs
// ===========================================================================
function playerSummary(person) {
  let st;
  try { st = profiles.player_stats(person.id); } catch (e) { return 'Statistiques indisponibles'; }
  const games = Math.trunc(Number(st.games) || 0);
  if (games <= 0) return 'Aucune partie jouée';
  const rate = shortNumber(st.win_rate || 0);
  return `${games} partie${games > 1 ? 's' : ''} · ${rate} % de victoires · ${points_amount_text(st.points || 0)}`;
}

function showPlayerDetails(app, person) {
  const st = profiles.player_stats(person.id);
  const couple = profiles.couple_stats(person.id);
  const hasGames = Math.trunc(Number(st.games) || 0) > 0;
  const tile = (title, value, cls = '') => h('div', { class: 'tile' },
    h('div', { class: `tv ${cls}`.trim(), text: String(value) }),
    h('div', { class: 'tl', text: title }));
  const grid = h('div', { class: 'tiles' },
    tile('Parties jouées', st.games),
    tile('Victoires', st.wins, 'green-text'),
    tile('Taux de victoire', hasGames ? `${shortNumber(st.win_rate || 0)} %` : '—', 'accent-text'),
    tile('Points', st.points, 'accent-text'),
    tile('Points moyens', hasGames ? shortNumber(st.points_avg || 0) : '—'),
    tile('Meilleure série', st.best_streak));
  const current = Math.trunc(Number(st.current_streak) || 0);
  let streakText = '—';
  if (current > 0) streakText = `${current} victoire${current > 1 ? 's' : ''} de suite`;
  else if (current < 0) streakText = `${-current} défaite${-current > 1 ? 's' : ''} de suite`;
  const bestLoss = Math.trunc(Number(st.best_loss_streak) || 0);
  const coupleGames = Math.trunc(Number(couple.games) || 0);
  const coupleWins = Math.trunc(Number(couple.wins) || 0);
  const info = h('div', { class: 'card' });
  const addInfo = (title, value) => info.appendChild(h('div', { class: 'kv' },
    h('span', { class: 'k', text: title }), h('span', { class: 'v', text: value })));
  addInfo('Série en cours', streakText);
  addInfo('Série de défaites', bestLoss > 0 ? `max ${bestLoss}` : '—');
  addInfo('Meilleur score', st.best_score !== null && st.best_score !== undefined ? points_amount_text(st.best_score) : '—');
  addInfo('Défaites', String(st.losses));
  addInfo('Rôle préféré', st.favorite_role || '—');
  addInfo('Couple', `${coupleGames} partie${coupleGames > 1 ? 's' : ''}, ${coupleWins} victoire${coupleWins > 1 ? 's' : ''}`);

  const roleCard = h('div', { class: 'card tight' }, h('div', { class: 'eyebrow', text: 'Victoires par rôle' }));
  const roleRows = st.role_stats || [];
  if (!roleRows.length) {
    roleCard.appendChild(h('p', { class: 'small muted', style: { padding: '6px 0' }, text: 'Aucune partie jouée pour le moment.' }));
  } else {
    roleCard.appendChild(tableRow([
      { text: 'Rôle', grow: true }, { text: 'Parties', width: 48, num: true },
      { text: 'Victoires', width: 54, num: true }, { text: 'Taux', width: 52, num: true },
    ], { head: true }));
    roleCard.appendChild(h('hr', { class: 'divider' }));
    for (const entry of roleRows) {
      roleCard.appendChild(tableRow([
        { text: entry.role || 'Inconnu', grow: true, bold: true },
        { text: String(Math.trunc(Number(entry.games) || 0)), width: 48, num: true, muted: true },
        { text: String(Math.trunc(Number(entry.wins) || 0)), width: 54, num: true, muted: true },
        { text: `${shortNumber(entry.win_rate || 0)} %`, width: 52, num: true, bold: true },
      ]));
    }
  }

  const histCard = h('div', { class: 'card tight' }, h('div', { class: 'eyebrow', text: 'Derniers points' }));
  const historyItems = [...(st.points_history || [])].slice(-5).reverse();
  if (!historyItems.length) {
    histCard.appendChild(h('p', { class: 'small muted', style: { padding: '6px 0' }, text: 'Aucun historique de points.' }));
  }
  for (const item of historyItems) {
    const points = Math.trunc(Number(item.points) || 0);
    histCard.appendChild(h('div', { class: 'row between' },
      h('span', { class: 'small muted', text: fmtDate(item.date) }),
      h('span', { class: `small bold ${points >= 0 ? 'green-text' : 'red-text'}`, text: points_amount_text(points) })));
  }

  openModal({
    title: person.name,
    body: h('div', { class: 'scroll-box', style: { maxHeight: '60vh' } },
      h('div', { class: 'col', style: { gap: '10px' } }, grid, info, roleCard, histCard)),
    actions: [{ label: 'Fermer', kind: 'neutral' }],
  });
}

function showPlayerEditor(app, person) {
  const palette = PLAYER_COLORS.map(([value, label]) => ({ value, label }));
  if (person && !palette.some((p) => p.value === person.color)) palette.push({ value: person.color, label: 'Actuelle' });
  let selected = person ? person.color : palette[0].value;
  const nameInput = h('input', {
    class: 'field', type: 'text', placeholder: 'Prénom ou pseudo', maxlength: '24', autocomplete: 'off',
    value: person ? person.name : '',
  });
  const previewHolder = h('div');
  const caption = h('span', { class: 'bold grow' });
  const drawPreview = () => {
    previewHolder.replaceChildren(avatarNode(nameInput.value, selected, 'lg'));
    const label = (palette.find((p) => p.value === selected) || {}).label || 'Personnalisée';
    caption.textContent = `Couleur : ${label}`;
  };
  const swatches = new Map();
  const grid = h('div', { class: 'swatches' });
  for (const entry of palette) {
    const swatch = h('button', {
      class: 'swatch', type: 'button', style: { '--sw': entry.value }, 'aria-label': `Couleur ${entry.label}`,
      onclick: () => {
        selected = entry.value;
        for (const [value, node] of swatches) node.classList.toggle('selected', value === selected);
        drawPreview();
      },
    });
    swatches.set(entry.value, swatch);
    grid.appendChild(swatch);
  }
  for (const [value, node] of swatches) node.classList.toggle('selected', value === selected);
  nameInput.addEventListener('input', drawPreview);
  drawPreview();
  const body = h('div', { class: 'col' },
    h('label', { class: 'field-label', text: 'Pseudo' }),
    nameInput,
    h('div', { class: 'row', style: { gap: '12px', padding: '4px 0' } }, previewHolder, caption),
    grid);
  openModal({
    title: person ? 'Modifier le joueur' : 'Nouveau joueur',
    body,
    actions: [
      {
        label: 'Enregistrer', kind: 'green', onClick: async (close) => {
          try {
            if (person) profiles.update_player(person.id, nameInput.value, null, selected);
            else profiles.add_player(nameInput.value, 'initial', selected);
            close();
            app.show('players');
          } catch (e) {
            await app.alert(errorText(e));
          }
        },
      },
      { label: 'Annuler', kind: 'neutral' },
    ],
  });
}

export function renderPlayers(app) {
  profiles.configure();
  const screen = app.frame({ title: 'Joueurs', subtitle: 'Fiches et statistiques individuelles', back: 'home' });
  const people = profiles.players();
  if (!people.length) {
    screen.appendChild(h('div', { class: 'card' },
      h('div', { class: 'card-title', text: 'Aucun joueur enregistré' }),
      h('p', { class: 'small muted', text: 'Crée un joueur ou lance une partie : les joueurs sont ajoutés automatiquement.' })));
  }
  for (const person of people) {
    const card = h('div', { class: 'card' },
      h('div', { class: 'row' },
        avatarNode(person.name, person.color),
        h('div', { class: 'col grow', style: { gap: '0' } },
          h('span', { class: 'bold', style: { fontSize: '1.02rem' }, text: person.name }),
          h('span', { class: 'tiny muted', text: playerSummary(person) }))),
      h('div', { class: 'btn-row' },
        button('Stats', 'soft accent-text sm', () => showPlayerDetails(app, person)),
        button('Modifier', 'soft sm', () => showPlayerEditor(app, person)),
        button('Supprimer', 'soft red-text sm', async () => {
          const ok = await app.confirm({
            title: 'Supprimer ce joueur ?',
            message: `Supprimer définitivement ${person.name} ? Sa fiche, ses statistiques personnelles et son association aux groupes seront supprimées. Les parties archivées restent dans l'historique, sans ses lignes de statistiques.`,
            confirmText: 'Supprimer définitivement', cancelText: 'Annuler', danger: true,
          });
          if (!ok) return;
          try {
            profiles.delete_player(person.id);
            app.show('players');
          } catch (e) {
            await app.alert('Suppression impossible : ' + errorText(e));
          }
        })));
    screen.appendChild(card);
  }
  screen.appendChild(h('div', { class: 'spacer' }));
  screen.appendChild(button('+ Créer un joueur', 'green', () => showPlayerEditor(app, null)));
}

// ===========================================================================
// Historique
// ===========================================================================
const MOIS_FR = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout',
  'septembre', 'octobre', 'novembre', 'decembre'];

function normalizeSearch(text) {
  return String(text ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function matchSearchBlob(item, groupNames) {
  const details = (item.details && typeof item.details === 'object') ? item.details : {};
  const parts = [String(item.winner ?? ''), String(item.date ?? '')];
  const moment = parseDate(item.date);
  if (moment) {
    const dd = String(moment.getDate()).padStart(2, '0');
    const mm = String(moment.getMonth() + 1).padStart(2, '0');
    const hh = String(moment.getHours()).padStart(2, '0');
    const mi = String(moment.getMinutes()).padStart(2, '0');
    parts.push(`${dd}/${mm}/${moment.getFullYear()}`, `${dd}/${mm}/${moment.getFullYear()} ${hh}:${mi}`,
      `${hh}:${mi}`, `${moment.getDate()} ${MOIS_FR[moment.getMonth()]} ${moment.getFullYear()}`);
  }
  const groupId = item.group_id;
  if (groupId && groupNames[groupId]) parts.push(String(groupNames[groupId]));
  const soiree = (details.soiree && typeof details.soiree === 'object') ? details.soiree : {};
  if (soiree.name) parts.push(String(soiree.name));
  for (const player of (item.players || [])) {
    if (player && typeof player === 'object') {
      parts.push(String(player.name ?? ''));
      parts.push(String(player.role ?? ''));
    }
  }
  return normalizeSearch(parts.join(' '));
}

function matchMatchesQuery(item, groupNames, query) {
  const tokens = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const blob = matchSearchBlob(item, groupNames);
  return tokens.every((token) => blob.includes(token));
}

function fmtJournalValue(value) {
  if (Array.isArray(value)) return value.map(String).join(' et ');
  if (value === null || value === undefined) return '—';
  return String(value);
}

function journalText(details) {
  const lines = [];
  for (const action of (details.journal || [])) {
    const rawDetail = action.player || action.target || action.couple || action.charmed || action.result || '';
    const detail = fmtJournalValue(rawDetail);
    const result = action.result;
    const suffix = result && String(result) !== detail ? ` → ${result}` : '';
    lines.push(`Nuit ${action.night ?? '?'} — ${action.action || 'Action'} : ${detail}${suffix}`);
  }
  return lines.join('\n') || 'Aucune action enregistrée.';
}

function historyMatchRow(app, item, groupNames) {
  const groupId = item.group_id;
  let subtitle = fmtDate(item.date) + (groupId && groupNames[groupId] ? ` · ${groupNames[groupId]}` : '');
  const details = (item.details && typeof item.details === 'object') ? item.details : {};
  const soireeMeta = (details.soiree && typeof details.soiree === 'object') ? details.soiree : {};
  if (soireeMeta.name) {
    subtitle += ` · ${soireeMeta.name}`;
    if (soireeMeta.round) subtitle += ` (partie ${soireeMeta.round})`;
  }
  const winner = item.winner || 'Aucune victoire';
  const row = menuItem({
    icon: '🏆', title: winner, sub: subtitle, color: winner_color(item.winner, isDark()),
    onClick: () => showMatch(app, item),
  });
  return h('div', { class: 'row top', style: { gap: '8px' } },
    row,
    h('button', {
      class: 'icon-btn', type: 'button', 'aria-label': 'Supprimer la partie', title: 'Supprimer la partie', text: '×',
      style: { background: 'var(--red-soft)', color: 'var(--red)', width: '46px', height: 'auto', alignSelf: 'stretch', borderRadius: '16px', fontSize: '1.4rem' },
      onclick: async () => {
        const ok = await app.confirm({
          title: 'Supprimer la partie',
          message: "Supprimer cette partie de l'historique et ses points ?",
          confirmText: 'Supprimer définitivement', cancelText: 'Annuler', danger: true,
        });
        if (!ok) return;
        profiles.delete_match(item.id);
        app.show('history');
      },
    }));
}

function showMatch(app, item) {
  const details = (item.details && typeof item.details === 'object') ? item.details : {};
  const roles = (item.players || []).map((p) => `${p.name || '?'} — ${p.role || '?'}`).join('\n');
  const lovers = Array.isArray(details.lovers) ? details.lovers : [];
  const idToName = {};
  for (const p of (item.players || [])) idToName[p.player_id] = p.name || '?';
  const coupleNames = lovers.map((x) => idToName[x] || x);
  const couple = coupleNames.length ? coupleNames.join(' et ') : 'Aucun';
  const deaths = (details.deaths || []).join(', ') || 'Aucune';
  const soireeMeta = (details.soiree && typeof details.soiree === 'object') ? details.soiree : {};

  const header = h('div', { class: 'card alt' },
    h('div', { class: 'card-title', text: `Victoire : ${item.winner}` }));
  const metaParts = [fmtDateTime(item.date)];
  if (soireeMeta.name) metaParts.push(`Soirée : ${soireeMeta.name}` + (soireeMeta.round ? ` (partie ${soireeMeta.round})` : ''));
  let groupName = '';
  try { groupName = (profiles.groups().find((g) => g.id === item.group_id) || {}).name || ''; } catch (e) { groupName = ''; }
  if (groupName) metaParts.push(groupName);
  header.appendChild(h('p', { class: 'small muted', text: metaParts.join(' · ') }));

  const body = h('div', { class: 'col', style: { gap: '10px' } }, header);
  for (const [title, text] of [['Rôles', roles], ['Couple', couple], ['Éliminations', deaths], ['Journal', journalText(details)]]) {
    body.appendChild(h('div', { class: 'card tight' },
      h('div', { class: 'eyebrow', text: title }),
      h('div', { class: 'pre small', text: text || '—' })));
  }
  const dlg = openModal({
    title: 'Récapitulatif de la partie',
    body: h('div', { class: 'scroll-box', style: { maxHeight: '58vh' } }, body),
    actions: [
      {
        label: 'Détail des points', kind: 'outline accent-text',
        onClick: () => { try { showPoints(app, points_rows_from_archive(item)); } catch (e) { app.alert(errorText(e)); } },
      },
      { label: 'Fermer', kind: 'neutral' },
    ],
  });
  let soireeRecord = null;
  if (soireeMeta.id) {
    try { soireeRecord = profiles.soiree_info(soireeMeta.id); } catch (e) { soireeRecord = null; }
  }
  const extra = h('div', { class: 'col', style: { gap: '8px' } });
  if (soireeRecord && Math.trunc(Number(soireeRecord.matches) || 0) > 0) {
    extra.appendChild(button('Voir le bilan de la soirée', 'soft accent-text sm', () => {
      dlg.close();
      try {
        const rows = profiles.soiree_leaderboard(soireeMeta.id);
        const badges = soiree_badges.compute_badges(profiles.soiree_match_details(soireeMeta.id));
        app.show_soiree_summary(soireeMeta.name || soireeRecord.name || 'Soirée', rows, badges, 'history', false);
      } catch (e) {
        app.alert(errorText(e));
      }
    }));
  }
  extra.appendChild(button('Rejouer cette composition', 'green sm', async () => {
    let data;
    try { data = profiles.match_replay_data(item); } catch (e) {
      dlg.close();
      await app.alert('Rejeu impossible : ' + errorText(e));
      return;
    }
    if (!data.names || data.names.length < 4) {
      dlg.close();
      await app.alert("Cette partie n'a pas assez de joueurs pour être rejouée.");
      return;
    }
    dlg.close();
    app.prepare_replay(data);
  }));
  const bodyEl = dlg.body.firstChild;
  if (bodyEl) bodyEl.appendChild(extra);
}

function showPoints(app, rows, title = 'Détail des points') {
  const sorted = [...(rows || [])].sort((a, b) => {
    const diff = Math.trunc(Number(b.points) || 0) - Math.trunc(Number(a.points) || 0);
    if (diff !== 0) return diff;
    return String(a.name || '').toLowerCase() < String(b.name || '').toLowerCase() ? -1 : 1;
  });
  const box = h('div', { class: 'col', style: { gap: '8px' } },
    h('p', { class: 'small muted', text: 'Chaque ligne montre la règle appliquée au joueur. Le barème ne change pas.' }));
  if (!sorted.length) box.appendChild(h('p', { class: 'muted', text: 'Aucun joueur à détailler.' }));
  for (const entry of sorted) {
    const points = Math.trunc(Number(entry.points) || 0);
    const tone = points > 0 ? 'green-text' : (points < 0 ? 'red-text' : 'muted');
    const roleText0 = entry.role || 'Inconnu';
    const initial = entry.initial_role || roleText0;
    const roleText = initial !== roleText0 ? `${roleText0} (départ : ${initial})` : roleText0;
    const camp = entry.camp || 'Village';
    box.appendChild(h('div', { class: 'card alt tight' },
      h('div', { class: 'row between' },
        h('span', { class: 'bold grow', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, text: entry.name || '?' }),
        h('span', { class: `bold nowrap ${tone}`, text: points_amount_text(points) })),
      h('div', { class: 'small bold', text: `${camp_label(camp)} · ${roleText} · ${entry.outcome || ''}` }),
      h('div', { class: 'small muted', text: entry.note || '' })));
  }
  openModal({
    title, body: h('div', { class: 'scroll-box' }, box),
    actions: [{ label: 'Fermer', kind: 'neutral' }],
  });
}

export function renderHistory(app) {
  profiles.configure();
  const screen = app.frame({ title: 'Historique', subtitle: 'Parties terminées et bilans de soirée', back: 'home' });
  if (!['matches', 'soirees'].includes(app.history_tab)) app.history_tab = 'matches';
  const tabs = h('div', { class: 'btn-row' },
    choiceButton('Parties', () => { app.history_tab = 'matches'; app.show('history'); }, { selected: app.history_tab === 'matches' }),
    choiceButton('Bilans de soirée', () => { app.history_tab = 'soirees'; app.show('history'); }, { selected: app.history_tab === 'soirees' }));
  screen.appendChild(tabs);

  if (app.history_tab === 'soirees') {
    const items = profiles.soirees();
    if (!items.length) {
      screen.appendChild(h('div', { class: 'card' },
        h('div', { class: 'card-title', text: 'Aucun bilan de soirée' }),
        h('p', { class: 'small muted', text: 'Termine une soirée en mode soirée pour retrouver ici son classement et ses titres.' })));
      return;
    }
    for (const soiree of items) {
      let rows = [];
      try { rows = profiles.soiree_leaderboard(soiree.id); } catch (e) { rows = []; }
      const count = Math.trunc(Number(soiree.matches) || 0);
      const meta = [];
      const lastDate = fmtDate(soiree.last_date);
      if (soiree.last_date) meta.push('Dernière partie : ' + lastDate);
      if (rows.length) meta.push(`Vainqueur : ${rows[0].name || '?'} — ${points_short(rows[0].points || 0)}`);
      screen.appendChild(h('div', { class: 'card gap-lg' },
        h('div', { class: 'row between' },
          h('span', { class: 'card-title grow', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, text: soiree.name || 'Soirée' }),
          h('span', { class: 'small muted nowrap', text: `${count} partie${count > 1 ? 's' : ''}` })),
        meta.length ? h('p', { class: 'small muted', text: meta.join(' · ') }) : null,
        button('Voir le bilan', 'outline accent-text', () => {
          if (!soiree.id) return;
          try {
            let info = null;
            let leaderboard = [];
            let badges = [];
            try {
              info = profiles.soiree_info(soiree.id);
              leaderboard = profiles.soiree_leaderboard(soiree.id);
              badges = soiree_badges.compute_badges(profiles.soiree_match_details(soiree.id));
            } catch (e) { info = null; leaderboard = []; badges = []; }
            const title = soiree.name || (info && info.name) || 'Soirée';
            app.show_soiree_summary(title, leaderboard, badges, 'history', false);
          } catch (e) { app.alert(errorText(e)); }
        })));
    }
    return;
  }

  // Onglet Parties
  const allItems = profiles.history();
  const groupNames = {};
  for (const group of profiles.groups()) groupNames[group.id] = group.name;
  const searchInput = h('input', { class: 'field', type: 'search', placeholder: 'Joueur, rôle ou date', autocomplete: 'off', 'aria-label': 'Rechercher une partie' });
  const infoLabel = h('div', { class: 'tiny muted' });
  const listBox = h('div', { class: 'col', style: { gap: '8px' } });
  const refill = () => {
    clearNode(listBox);
    const query = searchInput.value.trim();
    const items = query ? allItems.filter((item) => matchMatchesQuery(item, groupNames, query)) : allItems;
    const total = allItems.length;
    if (query) {
      const count = items.length;
      let text = `${count} partie${count > 1 ? 's' : ''} trouvée${count > 1 ? 's' : ''}`;
      if (count !== total) text += ` sur ${total}`;
      infoLabel.textContent = text;
    } else {
      infoLabel.textContent = total ? `${total} partie${total > 1 ? 's' : ''}` : '';
    }
    if (!items.length) {
      listBox.appendChild(h('div', { class: 'card' },
        h('div', { class: 'card-title', text: query ? 'Aucune partie trouvée' : 'Aucune partie archivée' }),
        h('p', { class: 'small muted', text: query ? "Essaie un autre nom de joueur, de rôle ou une autre date." : 'Termine une partie pour la retrouver ici.' })));
      return;
    }
    for (const item of items) listBox.appendChild(historyMatchRow(app, item, groupNames));
  };
  searchInput.addEventListener('input', refill);
  screen.appendChild(h('div', { class: 'row', style: { gap: '6px' } },
    searchInput,
    h('button', { class: 'btn soft sm narrow', type: 'button', text: 'Effacer', onclick: () => { searchInput.value = ''; refill(); searchInput.focus(); } })));
  screen.appendChild(infoLabel);
  screen.appendChild(listBox);
  refill();
}

function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

// ===========================================================================
// Paramètres
// ===========================================================================
function clearSearchParams() { /* espace réservé */ }

function textScaleLabel(value) {
  const target = Number(value);
  for (const [scale, label] of TEXT_SIZES) {
    if (Math.abs(scale - target) < 0.02) return label;
  }
  return 'Normal';
}

function chooseDiscussionDialog(app, onDone = null) {
  const current = discussion_seconds_setting();
  const list = h('div', { class: 'col', style: { gap: '8px' } });
  const dlg = openModal({
    title: 'Minuteur de débat',
    body: h('div', { class: 'col' },
      h('p', { class: 'small muted', text: "Temps de discussion avant le vote du village. Le téléphone prévient quand le temps est écoulé." }),
      list),
    actions: [{ label: 'Fermer', kind: 'neutral' }],
  });
  for (const value of DISCUSSION_CHOICES) {
    const label = value <= 0 ? 'Désactivé' : discussion_timer_label(value);
    list.appendChild(choiceButton(label, () => {
      profiles.set_setting('discussion_seconds', value);
      dlg.close();
      if (typeof onDone === 'function') onDone();
    }, { selected: value === current }));
  }
}

function chooseNightTimersDialog(app) {
  const desc = h('p', { class: 'small muted', text: 'Durée en secondes par rôle. 0 = pas de minuteur.' });
  const list = h('div', { class: 'col', style: { gap: '6px' } });
  const values = {};
  const labels = {};
  for (const role of Object.keys(ROLE_SECONDS)) {
    values[role] = role_seconds(role);
    const label = h('span', { class: 'bold center-text', style: { width: '46px', flex: 'none' }, text: `${values[role]} s` });
    labels[role] = label;
    const change = (delta) => {
      values[role] = Math.max(0, Math.min(180, values[role] + delta));
      label.textContent = `${values[role]} s`;
      profiles.set_setting(role_timer_key(role), values[role]);
    };
    list.appendChild(h('div', { class: 'row', style: { gap: '6px' } },
      h('span', { class: 'grow small', text: role }),
      h('button', { class: 'btn xs w-auto', type: 'button', style: { background: 'var(--red-soft)', color: 'var(--red)', minWidth: '40px' }, 'aria-label': `Réduire le minuteur de ${role}`, text: '−', onclick: () => change(-5) }),
      label,
      h('button', { class: 'btn xs w-auto', type: 'button', style: { minWidth: '40px' }, 'aria-label': `Augmenter le minuteur de ${role}`, text: '+', onclick: () => change(5) })));
  }
  openModal({
    title: 'Minuteur de nuit',
    body: h('div', { class: 'col' }, desc, h('div', { class: 'scroll-box', style: { maxHeight: '46vh' } }, list)),
    actions: [
      {
        label: 'Réinitialiser les durées', kind: 'green', onClick: (close) => {
          reset_role_seconds();
          close();
          if (app.screen === 'settings') app.show('settings');
        },
      },
      { label: 'Fermer', kind: 'neutral' },
    ],
  });
}

function chooseVoiceDialog(app) {
  const voices = app.narrator.list_voices();
  const current = profiles.get_setting('narrator_voice', '') || '';
  const list = h('div', { class: 'col', style: { gap: '8px' } });
  const dlg = openModal({
    title: 'Voix du narrateur',
    body: h('div', { class: 'col' }, h('div', { class: 'scroll-box' }, list)),
    actions: [{ label: 'Fermer', kind: 'neutral' }],
  });
  const pick = (name) => {
    app.narrator.set_voice(name);
    dlg.close();
    if (app.screen === 'settings') app.show('settings');
    if (name) app.narrator.say('Voix du narrateur sélectionnée.');
  };
  list.appendChild(choiceButton('Automatique', () => pick(''), { selected: !current }));
  for (const voice of voices) {
    list.appendChild(choiceButton(voice.label, () => pick(voice.name), { selected: voice.name === current }));
  }
  if (!voices.length) {
    list.appendChild(h('p', { class: 'small muted', style: { padding: '8px 0' }, text: "Aucune voix française disponible sur cet appareil. Le choix de voix fonctionne avec la synthèse vocale du navigateur." }));
  }
}

function chooseMusicThemeDialog(app) {
  const themes = app.audio.list_themes();
  const current = profiles.get_setting('music_theme', '') || '';
  const list = h('div', { class: 'col', style: { gap: '8px' } });
  const dlg = openModal({
    title: 'Thème musical',
    body: h('div', { class: 'scroll-box' }, list),
    actions: [{ label: 'Fermer', kind: 'neutral' }],
  });
  const pick = (name) => {
    app.audio.set_music_theme(name);
    dlg.close();
    if (app.screen === 'settings') app.show('settings');
  };
  list.appendChild(choiceButton('Automatique (mélange)', () => pick(''), { selected: !current }));
  for (const name of themes) {
    list.appendChild(choiceButton(name, () => pick(name), { selected: name === current }));
  }
  if (!themes.length) {
    list.appendChild(h('p', { class: 'small muted', text: "Aucun fichier audio trouvé dans assets/audio/." }));
  }
}

function chooseTextSizeDialog(app) {
  const current = Number(profiles.get_setting('text_scale', 1.0));
  const list = h('div', { class: 'col', style: { gap: '8px' } });
  const dlg = openModal({
    title: 'Taille du texte',
    body: list,
    actions: [{ label: 'Fermer', kind: 'neutral' }],
  });
  for (const [scale, label] of TEXT_SIZES) {
    list.appendChild(choiceButton(label, () => {
      profiles.set_setting('text_scale', scale);
      applyTheme();
      dlg.close();
      if (app.screen === 'settings') app.show('settings');
    }, { selected: Math.abs(scale - current) < 0.02 }));
  }
}

function stampNow() {
  const n = new Date();
  const p = (v) => String(v).padStart(2, '0');
  return `${n.getFullYear()}${p(n.getMonth() + 1)}${p(n.getDate())}_${p(n.getHours())}${p(n.getMinutes())}${p(n.getSeconds())}`;
}

async function backupToFile(app) {
  let text;
  const filename = `loup_garou_backup_${stampNow()}.json`;
  try { text = profiles.backup(); } catch (e) { await app.alert('Sauvegarde impossible : ' + errorText(e)); return; }
  downloadFile(filename, text, 'application/json');
  await app.alert(`Sauvegarde créée :\n${filename}\n\nLe fichier a été téléchargé.`);
}

async function shareBackup(app) {
  let text;
  const filename = `loup_garou_backup_${stampNow()}.json`;
  try { text = profiles.backup(); } catch (e) { await app.alert('Sauvegarde impossible : ' + errorText(e)); return; }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([text], filename, { type: 'application/json' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Sauvegarde Loup-Garou' });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  downloadFile(filename, text, 'application/json');
  await app.alert(`Sauvegarde exportée :\n${filename}\n\nLe fichier a été téléchargé.`);
}

async function restoreBackup(app) {
  const picked = await pickFile('.json,application/json,.sqlite3,.db');
  if (!picked) return;
  try {
    profiles.restore_backup(picked.content);
  } catch (e) {
    await app.alert('Restauration impossible : ' + errorText(e));
    return;
  }
  applyTheme();
  await app.alert('Sauvegarde restaurée.');
}

export function renderSettings(app) {
  profiles.configure();
  const dark = Boolean(profiles.get_setting('dark_mode', false));
  const modeButton = app.iconButton(dark ? '☀️' : '🌙', 'Changer de thème', () => {
    const newDark = !Boolean(profiles.get_setting('dark_mode', false));
    profiles.set_setting('dark_mode', newDark);
    applyTheme();
    app.show('settings');
  });
  const screen = app.frame({
    title: 'Paramètres', subtitle: 'Audio, narration, confort et données',
    back: () => app.show(app.settings_return || 'home'), actions: [modeButton],
  });
  const rerender = () => { if (app.screen === 'settings') app.show('settings'); };

  // Audio
  const musicOn = Boolean(profiles.get_setting('music_enabled', true));
  const sfxOn = Boolean(profiles.get_setting('sfx_enabled', true));
  const audio = h('div', { class: 'card col' }, h('div', { class: 'eyebrow', text: 'Audio' }));
  audio.appendChild(toggleRow('Musique', musicOn, () => { app.audio.set_music_enabled(!musicOn); rerender(); }));
  audio.appendChild(sliderBlock('Volume musique', Number(profiles.get_setting('music_volume', 0.35)) * 100,
    (v) => app.audio.set_music_volume(v / 100)));
  audio.appendChild(button(`Thème musical : ${profiles.get_setting('music_theme', '') || 'Automatique (mélange)'}`, 'soft sm', () => chooseMusicThemeDialog(app)));
  audio.appendChild(h('hr', { class: 'divider' }));
  audio.appendChild(toggleRow('Effets sonores', sfxOn, () => { app.audio.set_sfx_enabled(!sfxOn); rerender(); }));
  audio.appendChild(sliderBlock('Volume effets sonores', Number(profiles.get_setting('sfx_volume', 0.8)) * 100,
    (v) => app.audio.set_sfx_volume(v / 100)));
  screen.appendChild(audio);

  // Narration
  const voiceOn = Boolean(profiles.get_setting('voice', true));
  const narration = h('div', { class: 'card col' }, h('div', { class: 'eyebrow', text: 'Narration' }));
  narration.appendChild(toggleRow('Voix de narration', voiceOn, () => {
    profiles.set_setting('voice', !voiceOn);
    if (voiceOn) app.narrator.stop();
    rerender();
  }));
  narration.appendChild(sliderBlock('Volume de la voix', Number(profiles.get_setting('narrator_volume', 100)),
    (v) => profiles.set_setting('narrator_volume', Math.round(v))));
  narration.appendChild(sliderBlock('Vitesse de la voix', Number(profiles.get_setting('narrator_speed', 50)),
    (v) => { profiles.set_setting('narrator_speed', Math.round(v)); app.narrator.set_rate(); }));
  const voiceName = profiles.get_setting('narrator_voice', '') || '';
  narration.appendChild(button(`Voix : ${app.narrator.voice_label(voiceName)}`, 'soft sm', () => chooseVoiceDialog(app)));
  screen.appendChild(narration);

  // Partie
  const part = h('div', { class: 'card col' }, h('div', { class: 'eyebrow', text: 'Partie' }));
  part.appendChild(button(`Minuteur de nuit : ${timers_are_default() ? 'Par défaut (25 à 45 s)' : 'Personnalisé'}`, 'soft sm', () => chooseNightTimersDialog(app)));
  part.appendChild(button(`Minuteur de débat : ${discussion_timer_label(discussion_seconds_setting())}`, 'soft sm', () => chooseDiscussionDialog(app, rerender)));
  const keepOn = Boolean(profiles.get_setting('keep_screen_on', true));
  part.appendChild(toggleRow("Garder l'écran allumé", keepOn, () => {
    const next = !Boolean(profiles.get_setting('keep_screen_on', true));
    profiles.set_setting('keep_screen_on', next);
    document.dispatchEvent(new CustomEvent('lg-keep-screen', { detail: next }));
    rerender();
  }));
  screen.appendChild(part);

  // Affichage et confort
  const comfort = h('div', { class: 'card col' }, h('div', { class: 'eyebrow', text: 'Affichage et confort' }));
  const scale = Number(profiles.get_setting('text_scale', 1.0));
  comfort.appendChild(button(`Taille du texte : ${textScaleLabel(scale)}`, 'soft sm', () => chooseTextSizeDialog(app)));
  const dysOn = Boolean(profiles.get_setting('dyslexic_font', false));
  comfort.appendChild(toggleRow('Police lisible (dyslexie)', dysOn, () => {
    profiles.set_setting('dyslexic_font', !dysOn);
    applyTheme();
    rerender();
  }));
  const contrastOn = Boolean(profiles.get_setting('high_contrast', false));
  comfort.appendChild(toggleRow('Contraste renforcé', contrastOn, () => {
    profiles.set_setting('high_contrast', !contrastOn);
    applyTheme();
    rerender();
  }));
  const vibrationOn = Boolean(profiles.get_setting('vibration', true));
  comfort.appendChild(toggleRow('Vibration aux actions importantes', vibrationOn, () => {
    const next = !Boolean(profiles.get_setting('vibration', true));
    profiles.set_setting('vibration', next);
    if (next) { try { if (navigator.vibrate) navigator.vibrate(35); } catch (e) { /* ignoré */ } }
    rerender();
  }));
  screen.appendChild(comfort);

  // Tutoriel
  const helpCard = h('div', { class: 'card col' }, h('div', { class: 'eyebrow', text: 'Tutoriel du meneur' }));
  helpCard.appendChild(toggleRow('Conseils au premier passage', tutorial.enabled(), () => {
    tutorial.set_enabled(!tutorial.enabled());
    rerender();
  }));
  helpCard.appendChild(button('Ouvrir le tutoriel du meneur', 'outline accent-text sm', () => {
    app.tutorial_return = 'settings';
    app.show('tutorial');
  }));
  helpCard.appendChild(button('Revoir les conseils', 'soft sm', async () => {
    tutorial.reset();
    tutorial.set_enabled(true);
    rerender();
    await app.alert("Les conseils du meneur s'afficheront de nouveau.");
  }));
  screen.appendChild(helpCard);

  // Sauvegarde et données
  const data = h('div', { class: 'card col' }, h('div', { class: 'eyebrow', text: 'Sauvegarde et données' }));
  data.appendChild(button('Sauvegarder la base de données', 'green sm', () => backupToFile(app)));
  data.appendChild(button('Partager la sauvegarde', 'outline accent-text sm', () => shareBackup(app)));
  data.appendChild(button('Restaurer une sauvegarde', 'soft sm', () => restoreBackup(app)));
  data.appendChild(h('hr', { class: 'divider' }));
  data.appendChild(button('Réinitialiser toutes les statistiques', 'danger', async () => {
    const ok = await app.confirm({
      title: 'Réinitialiser les statistiques',
      message: "Supprimer toutes les statistiques et l'historique des parties ? Les joueurs et les groupes sont conservés.",
      confirmText: 'Tout supprimer', cancelText: 'Annuler', danger: true,
    });
    if (!ok) return;
    profiles.reset_all_stats();
    await app.alert('Statistiques réinitialisées.');
  }));
  screen.appendChild(data);
}

// ===========================================================================
// Tutoriel
// ===========================================================================
export function renderTutorial(app) {
  const backDest = app.tutorial_return || 'home';
  const screen = app.frame({ title: 'Tutoriel du meneur', subtitle: 'Le téléphone mène la partie', back: backDest });
  const intro = h('div', { class: 'card soft' },
    h('div', { class: 'eyebrow', text: 'Principe' }),
    h('p', { class: 'small', text: "Le téléphone est le meneur automatique : il appelle les rôles dans l'ordre, gère les minuteurs, annonce les morts, distribue les rôles en secret et calcule les points. Les joueurs n'ont qu'à suivre l'écran." }));
  screen.appendChild(intro);
  tutorial.STEPS.forEach((step, index) => {
    screen.appendChild(h('div', { class: 'card' },
      h('div', { class: 'row top' },
        h('span', { class: 'tiny bold accent-text', style: { flex: 'none', paddingTop: '3px' }, text: `${index + 1}/${tutorial.count()}` }),
        h('span', { class: 'bold grow', text: step.title })),
      h('p', { class: 'small', text: step.text })));
  });
  screen.appendChild(h('div', { class: 'spacer' }));
  screen.appendChild(button('Fermer le tutoriel', 'soft', () => app.show(backDest)));
}

// ===========================================================================
// Pause
// ===========================================================================
export function renderPause(app) {
  app.settings_return = 'pause';
  const gear = app.iconButton('⚙', 'Paramètres', () => {
    app.settings_return = 'pause';
    app.show('settings');
  });
  const screen = app.frame({ title: 'Partie en pause', actions: [gear] });
  screen.appendChild(h('div', { class: 'card center-text' },
    h('div', { class: 'card-title', text: 'La partie est sauvegardée' }),
    h('p', { class: 'small muted', text: "Tu peux reprendre la partie maintenant ou plus tard, même après avoir fermé l'application." })));
  screen.appendChild(button('Reprendre la partie', 'green', () => {
    if (app.game) app.game.paused = false;
    app.show(app.pause_return || 'night');
  }));
  screen.appendChild(button('Aide-mémoire des règles', 'outline accent-text', () => showRulesDialog(app)));
  screen.appendChild(button('Tutoriel du meneur', 'outline accent-text', () => {
    app.tutorial_return = 'pause';
    app.show('tutorial');
  }));
  const game = app.game;
  if (game && Array.isArray(game.undo_stack) && game.undo_stack.length) {
    screen.appendChild(button('Annuler la dernière action', 'soft', () => app.request_undo()));
  }
  screen.appendChild(button("Retour à l'accueil", 'soft', () => {
    app.narrator.stop();
    app.show('home');
  }));
}
