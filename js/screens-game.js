// Écrans de jeu : composition, attribution secrète, amoureux, nuit, chasseur,
// jour et vote, victoire, bilan de soirée.
import * as profiles from './profiles.js';
import {
  BASE_ROLES, UNIQUE_ROLES, GROUP_ROLES, COMEDIEN_POWERS, WOLF_TEAM, preset_composition, Game,
} from './game.js';
import { h, clear, openModal, isDark, copyText, vibrate } from './ui.js';
import {
  ROLE_COLORS, CAMP_COLORS, ROLE_FILTERS, role_matches_filter, role_camp,
  player_camp, points_rows_from_game, points_short, camp_label, team_color,
  winner_color, WINNER_LABELS, CAMP_SYMBOLS,
} from './roles.js';
import { camp_won } from './statistics.js';
import {
  roleCard, roleHeadingColor, tutorialTip, tableRow, showPointsDialog, showRulesDialog, eventCardNode,
} from './widgets.js';
import {
  role_seconds, discussion_seconds_setting, discussion_timer_label, clock_text,
} from './timers.js';
import * as events from './events.js';
import * as soiree_badges from './soiree_badges.js';
import * as tutorial from './tutorial.js';

// ---------------------------------------------------------------------------
// Aides locales
// ---------------------------------------------------------------------------
function errorText(e) {
  return e && e.message ? e.message : String(e);
}

function button(label, kind, onClick, cls = '') {
  return h('button', { class: `btn ${kind} ${cls}`.replace(/\s+/g, ' ').trim(), type: 'button', onclick: onClick }, label);
}

function readableTextOn(bg) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(bg || ''));
  if (!m) return '#ffffff';
  const rgb = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const L = 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
  const white = 1.05 / (L + 0.05);
  const dark = (L + 0.05) / (0.0052 + 0.05);
  return dark > white ? '#0b0f16' : '#ffffff';
}

function coloredButton(label, bg, onClick) {
  return h('button', {
    class: 'btn', type: 'button', style: { background: bg, color: readableTextOn(bg) }, text: label, onclick: onClick,
  });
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

function resetDom() {
  clear(document.getElementById('screen'));
  clear(document.getElementById('topbar'));
  document.getElementById('screen').className = 'screen';
  document.getElementById('topbar').className = 'topbar';
}

function nightEmblem() {
  return h('div', { class: 'night-emblem' });
}

function sample(arr, k) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, k);
}

const ROLE_DONE_FLAG = {
  'Voleur': 'thief_done', 'Cupidon': 'cupid_done', 'Voyante': 'seer_done',
  'Loup-Garou': 'wolf_done', 'Sorcière': 'witch_done', 'Salvateur': 'salvateur_done',
  'Joueur de flûte': 'flute_done', 'Chien-Loup': 'chien_done', 'Enfant Sauvage': 'enfant_done',
  'Renard': 'renard_done', 'Infect Père des Loups': 'infect_done',
  'Grand Méchant Loup': 'gm_done', 'Loup-Garou Blanc': 'white_done',
  'Comédien': 'comedien_done', 'Corbeau': 'corbeau_done', 'Pyromane': 'pyro_done',
  'Gitane': 'gitane_done',
};

// ===========================================================================
// Composition
// ===========================================================================
export function renderRoles(app) {
  profiles.configure();
  const soiree = app.soiree;
  const subtitle = soiree
    ? `${soiree.name || 'Soirée'} · partie ${soiree.round || 1}`
    : 'Répartis les rôles entre les joueurs';
  const screen = app.frame({ title: 'Composition', subtitle, back: 'names' });
  const playerCount = app.player_names.length;
  const counts = {};
  for (const role of BASE_ROLES) counts[role] = 0;

  const validComposition = (comp) => {
    if (!comp || typeof comp !== 'object' || Array.isArray(comp)) return false;
    if (!(playerCount >= 4 && playerCount <= 30)) return false;
    let total = 0;
    for (const [role, value] of Object.entries(comp)) {
      if (!BASE_ROLES.includes(role)) return false;
      const count = Number(value);
      if (!Number.isInteger(count) || count < 0) return false;
      if (UNIQUE_ROLES.includes(role) && count > 1) return false;
      if (role in GROUP_ROLES && count !== 0 && count !== GROUP_ROLES[role]) return false;
      total += count;
    }
    const extra = (Number(comp['Voleur']) || 0) > 0 ? 2 : 0;
    return total === playerCount + extra;
  };
  const pending = app.pending_composition;
  if (pending && validComposition(pending)) {
    for (const [role, value] of Object.entries(pending)) {
      if (role in counts) counts[role] = Math.trunc(Number(value)) || 0;
    }
  }
  app.pending_composition = null;

  let orderEnabled = false;
  const originalOrder = [...app.player_names];
  const originalIds = [...app.player_ids];
  if (!['Tous', 'Village', 'Loups-Garous', 'Solitaire', 'Ambigus'].includes(app.roles_filter)) app.roles_filter = 'Tous';

  let eventsEnabled = false;
  try { eventsEnabled = Boolean(profiles.get_setting('events_enabled', false)); } catch (e) { eventsEnabled = false; }
  let eventFreq = 1;
  try { eventFreq = Math.max(1, Math.min(3, Number.parseInt(profiles.get_setting('event_frequency', 1), 10) || 1)); } catch (e) { eventFreq = 1; }

  // --- Boutons de modèle
  screen.appendChild(h('div', { class: 'btn-row' },
    button('Modèle Classique', 'outline accent-text sm', () => applyPreset('classique')),
    button('Modèle Pacte', 'outline accent-text sm', () => applyPreset('pacte'))));

  // --- Ordre de passage
  const orderBtn = button("Mélanger l'ordre de passage", 'soft sm', () => shuffleOrder());
  screen.appendChild(orderBtn);

  // --- Filtre par camp
  const filterRow = h('div', { class: 'row wrap', style: { gap: '6px' } });
  const campButtons = new Map();
  for (const [camp, label] of ROLE_FILTERS) {
    const btn = h('button', {
      class: 'btn xs w-auto', type: 'button', style: { flex: 'none' }, text: label,
      onclick: () => { app.roles_filter = camp; refreshFilterButtons(); buildRoleList(); },
    });
    campButtons.set(camp, btn);
    filterRow.appendChild(btn);
  }
  screen.appendChild(filterRow);

  // --- Résumé des cartes
  const totalCount = h('span', { class: 'bold accent-text', text: '0 / 0' });
  const meterFill = h('span', { style: { width: '0%' } });
  const totalLabel = h('div', { class: 'small muted' });
  screen.appendChild(h('div', { class: 'card' },
    h('div', { class: 'row between' }, h('span', { class: 'small muted', text: 'Cartes sélectionnées' }), totalCount),
    h('div', { class: 'meter' }, meterFill),
    totalLabel));

  // --- Cartes Événement
  const eventsCard = h('div', { class: 'card' },
    h('div', { class: 'eyebrow', text: 'Cartes Événement · Nouvelle Lune' }),
    h('p', { class: 'tiny muted', text: "36 cartes : 24 Pleine Lune, 7 Premier Croissant et 5 Nouvelle Lune. Elles s'ajoutent aux règles normales. À chaque matin tiré, la carte est appliquée ; les effets sociaux restent à lire par le meneur." }));
  const enabledBtns = new Map();
  const freqBtns = new Map();
  const enabledRow = h('div', { class: 'row', style: { gap: '6px' } });
  for (const [label, value] of [['Avec cartes', true], ['Sans cartes', false]]) {
    const b = h('button', { class: 'btn sm soft', type: 'button', style: { flex: '1' }, text: label, onclick: () => setEvents({ enabled: value }) });
    enabledBtns.set(value, b);
    enabledRow.appendChild(b);
  }
  const freqRow = h('div', { class: 'row', style: { gap: '6px' } });
  for (const [label, value] of [['Chaque matin', 1], ['1 matin sur 2', 2], ['1 matin sur 3', 3]]) {
    const b = h('button', { class: 'btn sm soft', type: 'button', style: { flex: '1' }, text: label, onclick: () => setEvents({ frequency: value }) });
    freqBtns.set(value, b);
    freqRow.appendChild(b);
  }
  const eventsSummary = h('div', { class: 'small muted' });
  eventsCard.appendChild(enabledRow);
  eventsCard.appendChild(freqRow);
  eventsCard.appendChild(eventsSummary);
  screen.appendChild(eventsCard);

  // --- Liste des rôles
  const listBox = h('div', { class: 'col', style: { gap: '8px' } });
  screen.appendChild(listBox);

  screen.appendChild(h('div', { class: 'spacer' }));
  screen.appendChild(button('LANCER LA PARTIE', 'green', () => launch()));
  screen.appendChild(button('Sauvegarder ce groupe', 'outline accent-text sm', () => saveGroup()));

  const rows = new Map();
  const sumCounts = () => Object.values(counts).reduce((a, b) => a + b, 0);

  function refresh() {
    for (const [role, node] of rows) node.textContent = String(counts[role] || 0);
    const total = sumCounts();
    const extra = (counts['Voleur'] || 0) > 0 ? 2 : 0;
    const target = playerCount + extra;
    totalCount.textContent = `${total} / ${target}`;
    totalCount.classList.toggle('green-text', total === target);
    totalCount.classList.toggle('accent-text', total !== target);
    meterFill.style.width = `${target > 0 ? Math.min(100, Math.round((100 * total) / target)) : 0}%`;
    meterFill.style.background = total === target ? 'var(--green)' : 'var(--accent)';
    totalLabel.textContent = `${playerCount} joueurs` + (extra ? ' + 2 cartes centrales' : '');
  }

  function refreshFilterButtons() {
    for (const [camp, btn] of campButtons) {
      const active = camp === app.roles_filter;
      btn.className = `btn xs w-auto ${active ? '' : 'soft'}`;
    }
  }

  function setActiveBtn(btn, on) { btn.className = `btn sm ${on ? 'green' : 'soft'}`; }

  function refreshEventsButtons() {
    for (const [value, btn] of enabledBtns) setActiveBtn(btn, eventsEnabled === value);
    for (const [value, btn] of freqBtns) setActiveBtn(btn, eventsEnabled && eventFreq === value);
    if (eventsEnabled) {
      const freqLabel = ({ 1: 'chaque matin', 2: '1 matin sur 2', 3: '1 matin sur 3' })[eventFreq] || 'chaque matin';
      eventsSummary.textContent = `Cartes Événement activées : ${freqLabel}.`;
    } else {
      eventsSummary.textContent = 'Cartes Événement désactivées : la partie suit les règles normales.';
    }
  }

  function setEvents({ enabled, frequency }) {
    if (enabled !== undefined) eventsEnabled = Boolean(enabled);
    if (frequency !== undefined) eventFreq = Math.max(1, Math.min(3, Math.trunc(frequency)));
    try {
      profiles.set_setting('events_enabled', eventsEnabled ? 1 : 0);
      profiles.set_setting('event_frequency', eventFreq);
    } catch (e) { /* réglage facultatif */ }
    refreshEventsButtons();
  }

  function buildRoleList() {
    clear(listBox);
    rows.clear();
    if (app.roles_filter === 'Tous') tutorialTip(app, listBox, 'roles');
    for (const role of BASE_ROLES) {
      if (!role_matches_filter(role, app.roles_filter)) continue;
      const value = h('span', { class: 'step-val', text: String(counts[role] || 0) });
      const note = (role in GROUP_ROLES)
        ? h('div', { class: 'step-note', text: `${GROUP_ROLES[role]} cartes pour ${GROUP_ROLES[role]} joueurs (0 ou ${GROUP_ROLES[role]})` })
        : null;
      const card = h('div', { class: 'card', style: { gap: '8px' } },
        roleCard(role, { compact: true }),
        h('div', { class: 'stepper' },
          h('button', { class: 'step-btn minus', type: 'button', 'aria-label': `Retirer ${role}`, text: '−', onclick: () => change(role, -1) }),
          value,
          h('button', { class: 'step-btn plus', type: 'button', 'aria-label': `Ajouter ${role}`, text: '+', onclick: () => change(role, 1) })),
        note);
      listBox.appendChild(card);
      rows.set(role, value);
    }
    refresh();
  }

  function change(role, delta) {
    const n = app.player_names.length;
    if (delta < 0 && counts[role] <= 0) return;
    if (delta > 0 && UNIQUE_ROLES.includes(role) && counts[role] >= 1) {
      app.alert(`Un seul rôle ${role} maximum par partie.`);
      return;
    }
    let proposed;
    if (role in GROUP_ROLES) {
      proposed = delta > 0 ? GROUP_ROLES[role] : 0;
      if (proposed === counts[role]) return;
    } else if (delta > 0) {
      if (UNIQUE_ROLES.includes(role)) proposed = counts[role] === 0 ? 1 : counts[role];
      else proposed = counts[role] + 1;
    } else {
      proposed = counts[role] - 1;
    }
    if (proposed === counts[role] && delta !== 0 && !(role in GROUP_ROLES)) return;
    const total = sumCounts() - counts[role] + proposed;
    const thiefCount = role === 'Voleur' ? proposed : counts['Voleur'];
    const maximum = n + (thiefCount > 0 ? 2 : 0);
    if (delta > 0 && total > maximum) return;
    if (delta < 0 && total < 0) return;
    if (delta < 0 && total > maximum) return;
    counts[role] = proposed;
    refresh();
  }

  function applyPreset(model) {
    try {
      const preset = preset_composition(playerCount, model);
      for (const role of BASE_ROLES) counts[role] = Math.trunc(Number(preset[role]) || 0);
      refresh();
    } catch (e) {
      app.alert(errorText(e));
    }
  }

  function shuffleOrder() {
    orderEnabled = !orderEnabled;
    if (orderEnabled) {
      const pairs = originalOrder.map((name, index) => [name, originalIds[index] ?? '']);
      for (let i = pairs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
      }
      app.player_names = pairs.map((x) => x[0]);
      app.player_ids = pairs.map((x) => x[1]);
      orderBtn.classList.remove('soft');
      orderBtn.classList.add('green');
      orderBtn.textContent = 'Ordre de passage mélangé';
    } else {
      app.player_names = [...originalOrder];
      app.player_ids = [...originalIds];
      orderBtn.classList.remove('green');
      orderBtn.classList.add('soft');
      orderBtn.textContent = "Mélanger l'ordre de passage";
    }
  }

  function saveGroup() {
    const nameInput = h('input', { class: 'field', type: 'text', placeholder: 'Nom du groupe', maxlength: '40', autocomplete: 'off' });
    openModal({
      title: 'Enregistrer le groupe',
      body: h('div', { class: 'col' }, h('label', { class: 'field-label', text: 'Nom du groupe' }), nameInput),
      actions: [
        {
          label: 'Enregistrer', kind: 'green', onClick: async (close) => {
            try {
              const gid = profiles.save_group_members(nameInput.value, app.player_ids);
              app.active_group_id = gid;
              profiles.save_group_composition(gid, { ...counts });
              close();
              await app.alert('Groupe et composition enregistrés.');
            } catch (e) {
              await app.alert(errorText(e));
            }
          },
        },
        { label: 'Annuler', kind: 'neutral' },
      ],
    });
  }

  function launch() {
    const n = app.player_names.length;
    const extra = (counts['Voleur'] || 0) > 0 ? 2 : 0;
    if (sumCounts() !== n + extra) {
      app.alert(`La composition doit contenir ${n + extra} cartes.`);
      return;
    }
    for (const [role, size] of Object.entries(GROUP_ROLES)) {
      if (![0, size].includes(counts[role] || 0)) {
        app.alert(`Il faut 0 ou ${size} cartes ${role}.`);
        return;
      }
    }
    if ((counts['Abominable Sectaire'] || 0) > 0) {
      askSectaireGroups();
      return;
    }
    startGame();
  }

  function askSectaireGroups() {
    const names = [...app.player_names];
    const groups = {};
    names.forEach((name, index) => { groups[name] = index % 2; });
    const list = h('div', { class: 'col', style: { gap: '8px' } });
    const buttons = new Map();
    const refreshButtons = () => {
      for (const [name, btn] of buttons) btn.querySelector('.grow').textContent = `${name} — Groupe ${groups[name] === 0 ? 'A' : 'B'}`;
    };
    for (const name of names) {
      const btn = choiceButton(`${name} — Groupe ${groups[name] === 0 ? 'A' : 'B'}`, () => {
        groups[name] = 1 - groups[name];
        refreshButtons();
      });
      buttons.set(name, btn);
      list.appendChild(btn);
    }
    openModal({
      title: 'Abominable Sectaire',
      body: h('div', { class: 'col' },
        h('p', { class: 'small', text: "Le village est divisé en deux groupes secrets (A et B). L'Abominable Sectaire gagne seul quand tous les joueurs de l'autre groupe sont éliminés. Touche un joueur pour changer son groupe." }),
        h('div', { class: 'scroll-box' }, list)),
      actions: [
        {
          label: 'Valider et lancer la partie', kind: 'green', onClick: async (close) => {
            const values = new Set(Object.values(groups));
            if (!(values.has(0) && values.has(1))) {
              await app.alert('Les deux groupes doivent avoir au moins un joueur.');
              return;
            }
            close();
            startGame(groups);
          },
        },
        { label: 'Annuler', kind: 'neutral' },
      ],
    });
  }

  function startGame(sectaireGroups = null) {
    try {
      const game = new Game([...app.player_names], { ...counts });
      app.game = game;
      for (const p of game.players) {
        const index = app.player_names.indexOf(p.pseudo);
        if (index >= 0 && app.player_ids[index]) p.id = app.player_ids[index];
      }
      game.events_enabled = Boolean(eventsEnabled);
      game.event_frequency = Math.trunc(eventFreq) || 1;
      if (sectaireGroups) {
        try { game.set_sectaire_groups(sectaireGroups); } catch (e) { game.sectaire_groups = { ...sectaireGroups }; }
      }
      game.start();
      if (app.soiree) {
        app.soiree.player_names = [...app.player_names];
        app.soiree.player_ids = [...app.player_ids];
        app.soiree.group_id = app.active_group_id || null;
        app.soiree.composition = { ...counts };
        app.save_soiree_state();
      }
      app.reveal_index = 0;
      app.save_game({ reveal_index: 0, stage: 'reveal' });
      vibrate(45);
      app.show('reveal');
    } catch (e) {
      app.alert(errorText(e));
    }
  }

  refreshFilterButtons();
  refreshEventsButtons();
  buildRoleList();
}

// ===========================================================================
// Attribution secrète
// ===========================================================================
export function renderReveal(app) {
  const g = app.game;
  if (!g) { app.show('home'); return; }
  const total = g.players.length;
  const index = app.reveal_index;
  const pauseBtn = app.iconButton('⏸', 'Pause', () => {
    app.save_game({ reveal_index: app.reveal_index, stage: 'reveal' });
    app.pause_return = 'reveal';
    g.paused = true;
    app.show('pause');
  });
  if (index >= total) {
    const screen = app.frame({ title: 'Attribution secrète', actions: [pauseBtn] });
    screen.appendChild(h('div', { class: 'spacer' }));
    screen.appendChild(h('div', { class: 'card center-text', style: { gap: '8px', padding: '20px' } },
      h('div', { class: 'card-title', style: { fontSize: '1.25rem' }, text: 'Tous les rôles ont été distribués' }),
      h('p', { class: 'small muted', text: "Le village peut maintenant s'endormir." })));
    screen.appendChild(h('div', { class: 'spacer' }));
    screen.appendChild(button('Commencer la nuit', 'green', () => {
      app.save_game({ reveal_index: g.players.length, stage: 'night' });
      app.night_intro_pending = true;
      app.narrator.night_start();
      app.audio.play_music('night', true);
      app.sfx('nightfall');
      app.show('night');
    }));
    return;
  }
  const p = g.players[index];
  const screen = app.frame({ title: 'Attribution secrète', actions: [pauseBtn] });
  screen.appendChild(h('div', { class: 'bold muted small', text: `Joueur ${index + 1} sur ${total}` }));
  tutorialTip(app, screen, 'reveal');
  screen.appendChild(h('div', { class: 'spacer' }));
  screen.appendChild(h('div', { class: 'card center-text', style: { gap: '6px', padding: '20px' } },
    h('div', { class: 'small muted', text: 'Passe le téléphone à' }),
    h('div', { class: 'bold', style: { fontSize: '1.75rem', lineHeight: '1.15' }, text: p.pseudo }),
    h('p', { class: 'tiny muted', text: "Personne d'autre ne doit regarder l'écran." })));
  screen.appendChild(h('div', { class: 'spacer' }));
  screen.appendChild(button('Afficher mon rôle', '', () => {
    vibrate(30);
    tutorial.mark_seen('reveal');
    app.sfx('gift');
    resetDom();
    const s = app.frame({ title: 'Attribution secrète' });
    s.appendChild(h('div', { class: 'spacer' }));
    s.appendChild(h('div', { class: 'bold center-text', style: { fontSize: '1.2rem' }, text: p.pseudo }));
    s.appendChild(roleCard(p.role, { full: true }));
    s.appendChild(h('div', { class: 'tiny muted center-text', text: "Personne d'autre ne doit regarder l'écran." }));
    s.appendChild(h('div', { class: 'spacer' }));
    s.appendChild(button('Masquer et joueur suivant', 'green', () => {
      app.reveal_index += 1;
      app.save_game({ reveal_index: app.reveal_index, stage: 'reveal' });
      app.show('reveal');
    }));
  }));
}

// ===========================================================================
// Amoureux (information privée)
// ===========================================================================
export function renderLovers(app) {
  const g = app.game;
  if (!g) { app.show('home'); return; }
  const pauseBtn = app.iconButton('⏸', 'Pause', () => {
    app.save_game({ reveal_index: g.players.length, stage: 'lovers', lover_index: app.lover_index });
    app.pause_return = 'lovers';
    g.paused = true;
    app.show('pause');
  });
  const finishLovers = () => {
    app.save_game({ reveal_index: g.players.length, stage: 'lovers' });
    app.pending_cupid_selection = [];
    app.pending_flute_selection = [];
    app.after_lovers();
  };
  if (!g.lovers) {
    const screen = app.frame({ title: 'Cupidon', subtitle: 'Information privée', actions: [pauseBtn] });
    screen.appendChild(h('div', { class: 'spacer' }));
    screen.appendChild(h('div', { class: 'card center-text', style: { padding: '20px', gap: '8px' } },
      h('div', { class: 'bold', style: { fontSize: '1.15rem' }, text: 'Aucun couple formé cette partie.' }),
      h('p', { class: 'small muted', text: 'La nuit continue quand le meneur est prêt.' })));
    screen.appendChild(h('div', { class: 'spacer' }));
    screen.appendChild(button('Continuer la partie', 'green', finishLovers));
    return;
  }
  if (app.lover_index >= g.players.length) {
    const screen = app.frame({ title: 'Cupidon', subtitle: 'Information privée', actions: [pauseBtn] });
    screen.appendChild(h('div', { class: 'spacer' }));
    screen.appendChild(h('div', { class: 'card center-text', style: { padding: '20px', gap: '8px' } },
      h('div', { class: 'bold', style: { fontSize: '1.1rem' }, text: 'Tous les joueurs ont vu leur information privée.' }),
      h('p', { class: 'small muted', text: 'La nuit continue quand le meneur est prêt.' })));
    screen.appendChild(h('div', { class: 'spacer' }));
    screen.appendChild(button('Continuer la partie', 'green', finishLovers));
    return;
  }
  const p = g.players[app.lover_index];
  const screen = app.frame({ title: 'Cupidon', subtitle: 'Information privée', actions: [pauseBtn] });
  screen.appendChild(h('div', { class: 'bold muted small', text: `Joueur ${app.lover_index + 1} sur ${g.players.length}` }));
  screen.appendChild(h('div', { class: 'spacer' }));
  screen.appendChild(h('div', { class: 'card center-text', style: { gap: '6px', padding: '20px' } },
    h('div', { class: 'small muted', text: 'Passe le téléphone à' }),
    h('div', { class: 'bold', style: { fontSize: '1.75rem', lineHeight: '1.15' }, text: p.pseudo }),
    h('p', { class: 'tiny muted', text: "Personne d'autre ne doit regarder l'écran." })));
  screen.appendChild(h('div', { class: 'spacer' }));
  screen.appendChild(button('Voir mon information', '', () => {
    resetDom();
    const s = app.frame({ title: 'Cupidon', subtitle: 'Information privée' });
    s.appendChild(h('div', { class: 'bold', style: { fontSize: '1.3rem' }, text: p.pseudo }));
    const card = h('div', { class: 'card center-text', style: { padding: '20px', gap: '8px' } });
    if ((g.lovers || []).includes(p.pseudo)) {
      card.appendChild(h('div', { class: 'eyebrow', text: 'Tu es en couple avec' }));
      card.appendChild(h('div', { class: 'bold', style: { fontSize: '1.75rem', color: 'var(--pink, #c73f7a)' }, text: p.lover }));
      card.appendChild(h('p', { class: 'small muted', text: "Si l'un de vous meurt, l'autre meurt aussi." }));
    } else {
      card.appendChild(h('div', { class: 'bold', style: { fontSize: '1.2rem' }, text: "Tu n'es pas amoureux/amoureuse." }));
    }
    s.appendChild(card);
    s.appendChild(h('div', { class: 'spacer' }));
    const finalPlayer = app.lover_index >= g.players.length - 1;
    s.appendChild(button(finalPlayer ? 'Continuer la partie' : 'Masquer', 'green', () => {
      app.lover_index += 1;
      app.save_game({ reveal_index: g.players.length, stage: 'lovers', lover_index: app.lover_index });
      app.show('lovers');
    }));
  }));
}

// ===========================================================================
// Transition de nuit (5 secondes)
// ===========================================================================
export function renderTransition(app) {
  const screen = app.frame({ title: '', border: false });
  screen.classList.add('center');
  screen.appendChild(nightEmblem());
  screen.appendChild(h('h2', { class: 'center-text', style: { fontSize: '1.55rem', fontWeight: '900' }, text: 'Phase de nuit' }));
  screen.appendChild(h('p', { class: 'center-text muted', text: "Le village s'endort..." }));
  app.after(5000, () => {
    const callback = app.transition_callback;
    app.transition_callback = null;
    if (typeof callback === 'function') callback();
  });
}

// ===========================================================================
// Phase de nuit
// ===========================================================================
const NIGHT_MANDATORY = ['Voyante', 'Cupidon', 'Voleur', 'Sorcière', 'Salvateur',
  'Joueur de flûte', 'Chien-Loup', 'Enfant Sauvage', 'Infect Père des Loups', 'Grand Méchant Loup'];

export function renderNight(app) {
  const state = {
    role: null, roleSeconds: 0, seconds: 0, timerLabel: null, timerCancel: null, timerLimit: null,
    completed: false, selected: [], cupidButtons: new Map(), selectionLabel: null,
    fluteSelected: [], fluteButtons: new Map(), fluteLabel: null,
    comedienPower: null, gitaneCard: null, gitaneQuestion: 0,
    witchSave: false, witchPoison: null, witchPoisonButtons: new Map(),
    witchSaveButton: null, witchStatus: null,
  };
  app.addCleanup(() => stopTimer());

  function stopTimer() {
    if (state.timerCancel) {
      try { state.timerCancel(); } catch (e) { /* ignoré */ }
      state.timerCancel = null;
    }
  }

  function pauseGame() {
    stopTimer();
    const g = app.game;
    g.paused = true;
    const limit = Math.trunc(state.roleSeconds || 0);
    if (limit > 0) g.timer_remaining = Math.max(1, Math.trunc(state.seconds || limit));
    else g.timer_remaining = null;
    const nightState = {
      role: state.role,
      cupid_selection: state.role === 'Cupidon' ? [...state.selected] : [],
      flute_selection: state.role === 'Joueur de flûte' ? [...state.fluteSelected] : [],
    };
    app.save_game({ reveal_index: app.reveal_index, stage: 'night', night_state: nightState });
    app.pending_cupid_selection = nightState.cupid_selection;
    app.pending_flute_selection = nightState.flute_selection;
    app.pending_night_role = nightState.role;
    app.pause_return = 'night';
    app.show('pause');
  }

  function updateTimer() {
    if (!state.timerLabel) return;
    const remaining = Math.max(0, Math.trunc(state.seconds));
    state.timerLabel.textContent = `${remaining} s`;
    state.timerLabel.classList.toggle('warn', remaining <= 10);
    state.timerLabel.style.color = remaining <= 10 ? 'var(--red)' : roleHeadingColor(state.role);
  }

  async function tick() {
    state.seconds -= 1;
    updateTimer();
    if (state.seconds > 0 && state.seconds <= 5) app.sfx('tick');
    if (state.seconds > 0) return;
    stopTimer();
    app.sfx('timeout');
    app.narrator.say(`Le temps du rôle ${state.role} est écoulé.`);
    if (state.role === 'Voleur') {
      const p = app.game.players.find((pl) => pl.alive && pl.role === 'Voleur');
      if (p && app.game.center_cards.length) {
        thiefPick(p, Math.floor(Math.random() * app.game.center_cards.length), true);
        return;
      }
    } else if (state.role === 'Cupidon') {
      const living = app.game.living.map((p) => p.pseudo);
      if (living.length >= 2) {
        state.selected = sample(living, 2);
        cupidValidate(true);
        return;
      }
    } else if (state.role === 'Joueur de flûte') {
      const targets = app.game.flute_targets().map((p) => p.pseudo);
      if (targets.length) {
        state.fluteSelected = sample(targets, Math.min(2, targets.length));
        fluteValidate(true);
        return;
      }
    } else if (state.role === 'Voyante') {
      if (state.timerLabel) state.timerLabel.textContent = '0 s';
      await app.alert("Temps écoulé. Choisis un joueur pour découvrir son rôle.");
      return;
    } else if (state.role === 'Chien-Loup') {
      try {
        app.game.chien_choose('village');
        showActionResult("Temps écoulé : tu restes Villageois.\nChoix automatique.");
        return;
      } catch (e) { /* continue */ }
    } else if (state.role === 'Enfant Sauvage') {
      const child = app.game.players.find((p) => p.alive && p.role === 'Enfant Sauvage');
      const choices = app.game.living.filter((p) => !child || p.pseudo !== child.pseudo).map((p) => p.pseudo);
      if (child && choices.length) {
        const model = choices[Math.floor(Math.random() * choices.length)];
        try {
          app.game.enfant_choose(model);
          showActionResult(`Ton modèle est ${model}.\nChoix aléatoire (temps écoulé).`);
          return;
        } catch (e) { /* continue */ }
      }
    }
    complete();
  }

  function complete() {
    if (state.completed) return;
    state.completed = true;
    stopTimer();
    const g = app.game;
    const flag = ROLE_DONE_FLAG[state.role];
    if (flag) g[flag] = true;
    app.narrator.sleep(state.role);
    app.sfx('sleep');
    if (state.role === 'Cupidon' && g.lovers) {
      app.lover_index = 0;
      app.save_game({ reveal_index: g.players.length, stage: 'lovers', lover_index: 0 });
      app.transition_callback = () => app.show('lovers');
    } else {
      app.save_game({ reveal_index: g.players.length, stage: 'night' });
      app.transition_callback = () => app.next_night_phase();
    }
    app.show('transition');
  }

  function skip() {
    complete();
  }

  function showActionResult(message) {
    stopTimer();
    app.save_game({ reveal_index: app.game.players.length, stage: 'night' });
    resetDom();
    const screen = app.frame({ title: 'Phase de nuit', subtitle: `Nuit ${app.game.night_number}` });
    screen.classList.add('center');
    const card = h('div', { class: 'card center-text', style: { gap: '8px', padding: '20px' } },
      h('div', { class: 'eyebrow', style: { color: roleHeadingColor(state.role) }, text: String(state.role || '').toUpperCase() }),
      h('div', { class: 'pre bold', style: { fontSize: '1.15rem' }, text: message }));
    screen.appendChild(card);
    screen.appendChild(button('Annuler cette action', 'soft sm', () => app.request_undo()));
    screen.appendChild(button('SUIVANT', 'green', () => complete()));
  }

  // --- Actions des rôles ---------------------------------------------------
  function thiefPick(p, index, automatic = false) {
    try {
      const newRole = app.game.thief_choose(p.pseudo, index);
      const log = app.game.action_log[app.game.action_log.length - 1];
      if (log) log.automatic = Boolean(automatic);
      app.sfx('gift');
      let message;
      if (newRole === 'Voleur') {
        message = "Tu gardes ta carte de Voleur.\nTu n'as plus de pouvoir pour le reste de la partie."
          + (automatic ? '\nChoix aléatoire (temps écoulé).' : '');
      } else {
        message = `Ton nouveau rôle est :\n${newRole}` + (automatic ? '\nChoix aléatoire (temps écoulé).' : '');
      }
      showActionResult(message);
    } catch (e) { app.alert(errorText(e)); }
  }

  function toggleCupid(name) {
    if (state.selected.includes(name)) state.selected = state.selected.filter((x) => x !== name);
    else if (state.selected.length < 2) state.selected.push(name);
    for (const [pseudo, btn] of state.cupidButtons) selectChoice(btn, state.selected.includes(pseudo));
    if (state.selectionLabel) {
      state.selectionLabel.textContent = `${state.selected.length}/2 sélectionnés`;
      state.selectionLabel.classList.toggle('green-text', state.selected.length === 2);
      state.selectionLabel.classList.toggle('muted', state.selected.length !== 2);
    }
    app.pending_cupid_selection = [...state.selected];
    app.pending_night_role = 'Cupidon';
    app.save_game({
      reveal_index: app.reveal_index, stage: 'night',
      night_state: { role: 'Cupidon', cupid_selection: [...state.selected] },
    });
  }

  function cupidValidate(automatic = false) {
    if (state.selected.length !== 2) { app.alert('Sélectionne exactement deux joueurs.'); return; }
    try {
      app.game.cupid_choose(state.selected[0], state.selected[1]);
      const log = app.game.action_log[app.game.action_log.length - 1];
      if (log) log.automatic = Boolean(automatic);
      app.sfx('love');
      app.pending_cupid_selection = [];
      app.pending_night_role = null;
      const suffix = automatic ? '\nCouple choisi au hasard (temps écoulé).' : '';
      showActionResult(`Les amoureux sont :\n${state.selected[0]} et ${state.selected[1]}${suffix}`);
    } catch (e) { app.alert(errorText(e)); }
  }

  function salvateurPick(name) {
    try {
      app.game.salvateur_protect(name);
      app.sfx('wake');
      showActionResult(`${name} est protégé cette nuit.\nLes Loups-Garous ne peuvent pas le tuer.`);
    } catch (e) { app.alert(errorText(e)); }
  }

  function chienPick(choice) {
    try {
      const newRole = app.game.chien_choose(choice);
      app.sfx(newRole !== 'Villageois' ? 'wolf' : 'wake');
      const text = newRole === 'Villageois'
        ? 'Tu restes Villageois pour toute la partie.'
        : 'Tu rejoins les Loups-Garous : tu dévoreras avec eux chaque nuit.';
      showActionResult(text);
    } catch (e) { app.alert(errorText(e)); }
  }

  function enfantPick(name) {
    try {
      const model = app.game.enfant_choose(name);
      app.sfx('wake');
      showActionResult(`Ton modèle est ${model}.\nS'il meurt, tu deviendras Loup-Garou.`);
    } catch (e) { app.alert(errorText(e)); }
  }

  function renardPick(name) {
    try {
      const [group, found] = app.game.renard_choose(name);
      app.sfx('seer');
      const names = group.join(', ');
      const message = found
        ? `Groupe flairé : ${names}.\nOUI, au moins un loup s'y cache.`
        : `Groupe flairé : ${names}.\nNON, aucun loup dans ce groupe.\nTu perds ton pouvoir pour le reste de la partie.`;
      showActionResult(message);
    } catch (e) { app.alert(errorText(e)); }
  }

  function infectPick(infect) {
    try {
      const message = app.game.infect_act(infect);
      app.sfx('wolf');
      if (message) showActionResult(message);
      else complete();
    } catch (e) { app.alert(errorText(e)); }
  }

  async function gmPick(name) {
    if (await app.eliminateConfirm(name)) gmConfirm(name);
  }

  function gmConfirm(name) {
    try {
      app.game.gm_choose(name);
      app.sfx('wolf');
      complete();
    } catch (e) { app.alert(errorText(e)); }
  }

  async function whiteWolfPick(name) {
    if (await app.eliminateConfirm(name, `Le Loup-Garou Blanc élimine ${name}. Confirmer ?`)) whiteWolfConfirm(name);
  }

  function whiteWolfConfirm(name) {
    try {
      app.game.white_wolf_choose(name);
      app.sfx('wolf');
      app.sfx('death');
      showActionResult(`${name} est éliminé par le Loup-Garou Blanc.`);
    } catch (e) { app.alert(errorText(e)); }
  }

  function toggleFlute(name) {
    if (state.fluteSelected.includes(name)) state.fluteSelected = state.fluteSelected.filter((x) => x !== name);
    else if (state.fluteSelected.length < 2) state.fluteSelected.push(name);
    for (const [pseudo, btn] of state.fluteButtons) selectChoice(btn, state.fluteSelected.includes(pseudo));
    if (state.fluteLabel) {
      state.fluteLabel.textContent = `${state.fluteSelected.length}/2 charmés`;
      state.fluteLabel.classList.toggle('green-text', state.fluteSelected.length === 2);
      state.fluteLabel.classList.toggle('muted', state.fluteSelected.length !== 2);
    }
    app.pending_flute_selection = [...state.fluteSelected];
    app.pending_night_role = 'Joueur de flûte';
    app.save_game({
      reveal_index: app.reveal_index, stage: 'night',
      night_state: { role: 'Joueur de flûte', flute_selection: [...state.fluteSelected] },
    });
  }

  function fluteValidate(automatic = false) {
    const available = app.game.flute_targets().length;
    const needed = Math.min(2, available);
    if (state.fluteSelected.length !== needed) {
      app.alert(`Sélectionne exactement ${needed} joueur(s) à charmer.`);
      return;
    }
    try {
      const picks = [...state.fluteSelected];
      const charmed = app.game.flute_choose(picks[0], picks.length > 1 ? picks[1] : null);
      const log = app.game.action_log[app.game.action_log.length - 1];
      if (log) log.automatic = Boolean(automatic);
      app.sfx('flute');
      app.pending_flute_selection = [];
      app.pending_night_role = null;
      const suffix = automatic ? '\nChoix aléatoire (temps écoulé).' : '';
      showActionResult('Joueurs charmés :\n' + charmed.join(' et ') + suffix);
    } catch (e) { app.alert(errorText(e)); }
  }

  async function seerPick(name) {
    try {
      const roleResult = app.game.seer_reveal(name);
      app.sfx('seer');
      await app.alert(`Rôle de ${name} :\n${roleResult}`);
      complete();
    } catch (e) { await app.alert(errorText(e)); }
  }

  function comedienSetPower(power) {
    state.comedienPower = power;
    enter();
  }

  function comedienPick(name) {
    const power = state.comedienPower;
    try {
      const result = app.game.comedien_act(power, name);
      app.sfx(power === 'Voyante' || power === 'Renard' ? 'seer' : 'wake');
      let message;
      if (power === 'Voyante') {
        message = `Carte Voyante utilisée.\nRôle de ${name} : ${result.role}`;
      } else if (power === 'Renard') {
        const names = result.group.join(', ');
        message = result.found
          ? `Carte Renard utilisée.\nGroupe flairé : ${names}.\nOUI, au moins un loup s'y cache.`
          : `Carte Renard utilisée.\nGroupe flairé : ${names}.\nNON, aucun loup dans ce groupe.`;
      } else {
        message = `Carte Salvateur utilisée.\n${name} est protégé cette nuit.`;
      }
      state.comedienPower = null;
      showActionResult(message);
    } catch (e) { app.alert(errorText(e)); }
  }

  function corbeauPick(name) {
    try {
      app.game.corbeau_choose(name);
      app.sfx('wake');
      showActionResult(`${name} est accusé par le Corbeau.\nIl recevra 2 voix supplémentaires au prochain vote du village.`);
    } catch (e) { app.alert(errorText(e)); }
  }

  function pyroPick(name) {
    try {
      app.game.pyro_choose(name);
      app.sfx('wake');
      showActionResult(`La maison de ${name} est désignée.\nSi les Loups-Garous dévorent ${name} cette nuit, le premier loup à sa droite est carbonisé et il n'y a aucune victime.`);
    } catch (e) { app.alert(errorText(e)); }
  }

  function gitaneSetCard(card) {
    state.gitaneCard = card;
    state.gitaneQuestion = 0;
    enter();
  }

  function gitaneSetQuestion(question) {
    state.gitaneQuestion = question;
    enter();
  }

  function gitanePick(name) {
    try {
      const card = state.gitaneCard;
      const question = state.gitaneQuestion || 0;
      app.game.gitane_act(card, question, name);
      app.sfx('seer');
      const text = (events.SPIRIT_CARDS[card] || [])[question] || '';
      showActionResult(`Carte Spiritisme (${card}), question ${question + 1}.\n« ${text} »\nSpirite : ${name}.\nLe matin, ${name} posera cette question au premier éliminé.`);
    } catch (e) { app.alert(errorText(e)); }
  }

  async function wolfPick(name) {
    if (await app.eliminateConfirm(name)) wolfConfirm(name);
  }

  function wolfConfirm(name) {
    try {
      app.game.wolves_choose(name);
      app.sfx('wolf');
      complete();
    } catch (e) { app.alert(errorText(e)); }
  }

  function toggleWitchSave() {
    state.witchSave = !state.witchSave;
    const victim = app.game.wolf_victim;
    if (state.witchSave && state.witchPoison === victim) {
      state.witchPoison = null;
      for (const btn of state.witchPoisonButtons.values()) selectChoice(btn, false);
    }
    if (state.witchSaveButton) selectChoice(state.witchSaveButton, state.witchSave);
    const victimBtn = state.witchPoisonButtons.get(victim);
    if (victimBtn) {
      victimBtn.disabled = state.witchSave;
      victimBtn.style.opacity = state.witchSave ? '0.45' : '1';
    }
    refreshWitchStatus();
  }

  function toggleWitchPoison(name) {
    if (state.witchSave && name === app.game.wolf_victim) {
      app.alert("Tu as choisi de sauver cette personne : tu ne peux pas aussi l'empoisonner.");
      return;
    }
    state.witchPoison = state.witchPoison === name ? null : name;
    for (const [player, btn] of state.witchPoisonButtons) selectChoice(btn, player === state.witchPoison);
    refreshWitchStatus();
  }

  function refreshWitchStatus() {
    const parts = [];
    if (state.witchSave) parts.push('sauver la victime');
    if (state.witchPoison) parts.push('éliminer ' + state.witchPoison);
    if (!state.witchStatus) return;
    state.witchStatus.textContent = 'Actions : ' + (parts.length ? parts.join(' et ') : 'aucune');
    state.witchStatus.classList.toggle('muted', !parts.length);
  }

  async function confirmWitch() {
    const poison = state.witchPoison;
    const save = state.witchSave;
    if (poison) {
      const ok = await app.eliminateConfirm(poison);
      if (!ok) return;
    }
    witchAction(save, poison);
  }

  function witchAction(save, poison) {
    try {
      app.game.witch_act(save, poison);
      app.sfx('potion');
      complete();
    } catch (e) { app.alert(errorText(e)); }
  }

  function targetButtons(screen, callback, excludeWolves = false) {
    const g = app.game;
    const list = h('div', { class: 'col', style: { gap: '8px' } });
    for (const p of g.living) {
      if (excludeWolves && WOLF_TEAM.includes(p.role)) continue;
      list.appendChild(choiceButton(p.pseudo, () => callback(p.pseudo)));
    }
    screen.appendChild(list);
  }

  function buildWitch(screen) {
    const g = app.game;
    const victim = g.wolf_victim;
    state.witchSave = false;
    state.witchPoison = null;
    screen.appendChild(h('p', { class: 'bold', text: `Victime des Loups : ${victim || 'personne'}` }));
    const life = h('div', { class: 'card alt' }, h('div', { class: 'eyebrow green', text: 'Potion de vie' }));
    state.witchSaveButton = null;
    if (g.witch_life && victim) {
      state.witchSaveButton = choiceButton(`Sauver ${victim}`, toggleWitchSave, { variant: 'green' });
      life.appendChild(state.witchSaveButton);
    } else {
      life.appendChild(h('p', { class: 'small muted', text: 'Potion de vie indisponible' }));
    }
    screen.appendChild(life);
    const death = h('div', { class: 'card alt' }, h('div', { class: 'eyebrow red', text: 'Potion de mort' }));
    state.witchPoisonButtons = new Map();
    if (g.witch_death) {
      for (const player of g.living) {
        if (state.witchSave && player.pseudo === victim) continue;
        const btn = choiceButton(`Éliminer ${player.pseudo}`, () => toggleWitchPoison(player.pseudo), { variant: 'red' });
        state.witchPoisonButtons.set(player.pseudo, btn);
        death.appendChild(btn);
      }
    } else {
      death.appendChild(h('p', { class: 'small muted', text: 'Potion de mort déjà utilisée' }));
    }
    screen.appendChild(death);
    state.witchStatus = h('div', { class: 'small bold muted', text: 'Aucune potion sélectionnée.' });
    screen.appendChild(state.witchStatus);
    screen.appendChild(button('Confirmer mes choix', 'green', confirmWitch));
  }

  function buildAction(screen) {
    const g = app.game;
    if (state.role === 'Voleur') {
      const p = g.players.find((pl) => pl.alive && pl.role === 'Voleur');
      if (p) {
        screen.appendChild(h('p', { class: 'small muted', text: "Choisis l'un des deux rôles disponibles :" }));
        g.center_cards.forEach((roleName, i) => {
          const color = CAMP_COLORS[role_camp(roleName)] || '#274f95';
          screen.appendChild(coloredButton(roleName, color, () => thiefPick(p, i)));
        });
        if (g.thief_must_swap()) {
          screen.appendChild(h('p', { class: 'small muted', text: 'Les deux cartes centrales sont des Loups-Garous : tu dois en prendre une.' }));
        } else {
          screen.appendChild(h('p', { class: 'small muted', text: "Tu peux aussi garder ta carte de Voleur : tu n'auras alors plus de pouvoir." }));
          screen.appendChild(button('Garder mon rôle de Voleur', 'soft sm', () => thiefPick(p, null)));
        }
        screen.appendChild(h('div', { class: 'spacer' }));
      }
    } else if (state.role === 'Cupidon') {
      screen.appendChild(h('p', { class: 'small muted', text: 'Sélectionne deux joueurs à unir.' }));
      const pending = app.pending_night_role === 'Cupidon' ? app.pending_cupid_selection : [];
      state.selected = pending.filter((n) => g.players.some((p) => p.pseudo === n && p.alive)).slice(0, 2);
      app.pending_cupid_selection = [...state.selected];
      state.cupidButtons = new Map();
      const list = h('div', { class: 'col', style: { gap: '8px' } });
      for (const p of g.players) {
        const btn = choiceButton(p.pseudo, () => toggleCupid(p.pseudo), { variant: 'pink', selected: state.selected.includes(p.pseudo) });
        state.cupidButtons.set(p.pseudo, btn);
        list.appendChild(btn);
      }
      screen.appendChild(list);
      state.selectionLabel = h('div', {
        class: `bold center-text small ${state.selected.length === 2 ? 'green-text' : 'muted'}`,
        text: `${state.selected.length}/2 sélectionnés`,
      });
      screen.appendChild(state.selectionLabel);
      screen.appendChild(coloredButton('Valider les amoureux', CAMP_COLORS['Couple'], () => cupidValidate(false)));
    } else if (state.role === 'Salvateur') {
      screen.appendChild(h('p', { class: 'small muted', text: 'Choisis un joueur à protéger des Loups-Garous cette nuit.' }));
      if (g.last_protected) {
        screen.appendChild(h('p', { class: 'small muted', text: `Protégé la nuit dernière : ${g.last_protected} — interdit ce soir.` }));
      }
      const list = h('div', { class: 'col', style: { gap: '8px' } });
      for (const p of g.living) {
        if (g.last_protected && p.pseudo === g.last_protected) continue;
        list.appendChild(choiceButton(`Protéger ${p.pseudo}`, () => salvateurPick(p.pseudo)));
      }
      screen.appendChild(list);
    } else if (state.role === 'Joueur de flûte') {
      screen.appendChild(h('p', { class: 'small muted', text: 'Charme deux joueurs.' }));
      const pending = app.pending_night_role === 'Joueur de flûte' ? app.pending_flute_selection : [];
      const targets = g.flute_targets().map((p) => p.pseudo);
      state.fluteSelected = pending.filter((n) => targets.includes(n)).slice(0, 2);
      app.pending_flute_selection = [...state.fluteSelected];
      state.fluteButtons = new Map();
      const list = h('div', { class: 'col', style: { gap: '8px' } });
      for (const p of g.flute_targets()) {
        const btn = choiceButton(p.pseudo, () => toggleFlute(p.pseudo), { selected: state.fluteSelected.includes(p.pseudo) });
        state.fluteButtons.set(p.pseudo, btn);
        list.appendChild(btn);
      }
      screen.appendChild(list);
      state.fluteLabel = h('div', {
        class: `bold center-text small ${state.fluteSelected.length === 2 ? 'green-text' : 'muted'}`,
        text: `${state.fluteSelected.length}/2 charmés`,
      });
      screen.appendChild(state.fluteLabel);
      screen.appendChild(button('Valider les charmes', '', () => fluteValidate(false)));
    } else if (state.role === 'Chien-Loup') {
      screen.appendChild(h('p', { class: 'small muted', text: 'Choisis ton camp pour toute la partie.' }));
      screen.appendChild(h('p', { class: 'small muted', text: 'Villageois : tu gagnes avec le village et tu ne te réveilles plus la nuit. Loup-Garou : tu dévores avec les loups chaque nuit.' }));
      screen.appendChild(h('div', { class: 'spacer' }));
      screen.appendChild(coloredButton('Rester Villageois', CAMP_COLORS['Village'], () => chienPick('village')));
      screen.appendChild(coloredButton('Rejoindre les Loups-Garous', CAMP_COLORS['Loups-Garous'], () => chienPick('loup')));
      screen.appendChild(h('div', { class: 'spacer' }));
    } else if (state.role === 'Enfant Sauvage') {
      screen.appendChild(h('p', { class: 'small muted', text: 'Choisis ton modèle parmi les joueurs.' }));
      screen.appendChild(h('p', { class: 'small muted', text: 'Si ton modèle meurt, tu deviendras Loup-Garou.' }));
      const child = g.players.find((p) => p.alive && p.role === 'Enfant Sauvage');
      const list = h('div', { class: 'col', style: { gap: '8px' } });
      for (const p of g.living) {
        if (child && p.pseudo === child.pseudo) continue;
        list.appendChild(choiceButton(p.pseudo, () => enfantPick(p.pseudo)));
      }
      screen.appendChild(list);
    } else if (state.role === 'Renard') {
      screen.appendChild(h('p', { class: 'small muted', text: 'Choisis le joueur central du groupe de trois à flairer.' }));
      screen.appendChild(h('p', { class: 'small muted', text: "Le groupe comprend ce joueur et ses deux voisins vivants. S'il n'y a aucun loup, tu perds ton pouvoir." }));
      targetButtons(screen, renardPick);
    } else if (state.role === 'Infect Père des Loups') {
      const victim = g.wolf_victim;
      screen.appendChild(h('p', { class: 'bold', text: `Victime des Loups : ${victim || 'personne'}` }));
      screen.appendChild(h('p', { class: 'small muted', text: "Une seule fois dans la partie, tu peux infecter la victime au lieu de la dévorer. Elle survit, devient Loup-Garou et garde son éventuel pouvoir nocturne (Voyante, Sorcière, Salvateur, Renard)." }));
      screen.appendChild(h('div', { class: 'spacer' }));
      if (victim) {
        screen.appendChild(coloredButton(`Infecter ${victim}`, CAMP_COLORS['Loups-Garous'], () => infectPick(true)));
        screen.appendChild(button('Ne pas infecter', 'soft sm', () => infectPick(false)));
      }
      screen.appendChild(h('div', { class: 'spacer' }));
    } else if (state.role === 'Grand Méchant Loup') {
      screen.appendChild(h('p', { class: 'small muted', text: 'Dévore une seconde victime cette nuit.' }));
      screen.appendChild(h('p', { class: 'small muted', text: "Tu ne peux pas dévorer un Loup-Garou ni la victime des loups. Si un Loup-Garou, un Enfant Sauvage ou un Chien-Loup est éliminé, tu perds ce pouvoir." }));
      const list = h('div', { class: 'col', style: { gap: '8px' } });
      for (const name of g.gm_targets()) list.appendChild(choiceButton(name, () => gmPick(name)));
      screen.appendChild(list);
    } else if (state.role === 'Loup-Garou Blanc') {
      screen.appendChild(h('p', { class: 'small muted', text: 'Élimine un autre Loup-Garou cette nuit.' }));
      screen.appendChild(h('p', { class: 'small muted', text: 'Une nuit sur deux, tu peux éliminer un autre loup. Tu gagnes seul, en restant le dernier survivant.' }));
      const list = h('div', { class: 'col', style: { gap: '8px' } });
      for (const name of g.white_wolf_targets()) list.appendChild(choiceButton(name, () => whiteWolfPick(name)));
      screen.appendChild(list);
    } else if (state.role === 'Comédien') {
      const left = g.comedien_powers_left();
      if (!left.length) {
        screen.appendChild(h('p', { class: 'small muted', text: 'Plus aucune carte-pouvoir disponible.' }));
        return;
      }
      if (!left.includes(state.comedienPower)) state.comedienPower = left[0];
      screen.appendChild(h('p', { class: 'small muted', text: 'Choisis une carte-pouvoir, puis un joueur.' }));
      const row = h('div', { class: 'row wrap', style: { gap: '6px' } });
      for (const power of COMEDIEN_POWERS) {
        if (!left.includes(power)) continue;
        row.appendChild(button(power, state.comedienPower === power ? 'sm' : 'soft sm', () => comedienSetPower(power), 'w-auto'));
      }
      screen.appendChild(row);
      const hints = {
        'Voyante': "Voyante : découvre le rôle secret d'un joueur.",
        'Renard': "Renard : flaire un groupe de trois joueurs voisins. Si aucun loup n'y est, la carte est perdue comme pour le Renard.",
        'Salvateur': 'Salvateur : protège un joueur des Loups-Garous cette nuit (tu peux te protéger).',
      };
      screen.appendChild(h('p', { class: 'small muted', text: hints[state.comedienPower] || '' }));
      screen.appendChild(h('div', { class: 'tiny muted', text: 'Cartes déjà utilisées : ' + (g.comedien_used.join(', ') || 'aucune') }));
      const list = h('div', { class: 'col', style: { gap: '8px' } });
      for (const p of g.living) list.appendChild(choiceButton(p.pseudo, () => comedienPick(p.pseudo)));
      screen.appendChild(list);
    } else if (state.role === 'Corbeau') {
      screen.appendChild(h('p', { class: 'small muted', text: 'Désigne le joueur accusé par le Corbeau.' }));
      screen.appendChild(h('p', { class: 'small muted', text: 'Le joueur désigné reçoit 2 voix supplémentaires lors du prochain vote du village.' }));
      targetButtons(screen, corbeauPick);
    } else if (state.role === 'Pyromane') {
      screen.appendChild(h('p', { class: 'small muted', text: 'Désigne une maison (un joueur) à brûler.' }));
      screen.appendChild(h('p', { class: 'small muted', text: "Une seule fois dans la partie. Si les Loups-Garous dévorent cet habitant cette nuit, le premier loup à sa droite est carbonisé et il n'y a aucune victime." }));
      targetButtons(screen, pyroPick);
    } else if (state.role === 'Gitane') {
      const deck = [...g.gitane_deck];
      if (!deck.length) {
        screen.appendChild(h('p', { class: 'small muted', text: 'Toutes les cartes Spiritisme ont été utilisées.' }));
        return;
      }
      if (!deck.includes(state.gitaneCard)) state.gitaneCard = deck[0];
      if (![0, 1, 2, 3].includes(state.gitaneQuestion)) state.gitaneQuestion = 0;
      screen.appendChild(h('p', { class: 'small muted', text: 'Choisis une carte Spiritisme, une question et le Spirite.' }));
      const row = h('div', { class: 'row wrap', style: { gap: '6px' } });
      for (const num of deck) {
        row.appendChild(button(`Carte ${num}`, state.gitaneCard === num ? 'sm' : 'soft sm', () => gitaneSetCard(num), 'w-auto'));
      }
      screen.appendChild(row);
      const questions = events.SPIRIT_CARDS[state.gitaneCard] || [];
      screen.appendChild(h('p', { class: 'small muted pre', text: questions.map((q, i) => `${i + 1}. ${q}`).join('\n') }));
      const qrow = h('div', { class: 'row wrap', style: { gap: '6px' } });
      for (let i = 0; i < questions.length; i++) {
        qrow.appendChild(button(`Question ${i + 1}`, state.gitaneQuestion === i ? 'sm' : 'soft sm', () => gitaneSetQuestion(i), 'w-auto'));
      }
      screen.appendChild(qrow);
      screen.appendChild(h('div', { class: 'bold small', text: 'Qui devient Spirite ce matin ?' }));
      const list = h('div', { class: 'col', style: { gap: '8px' } });
      for (const p of g.living) list.appendChild(choiceButton(p.pseudo, () => gitanePick(p.pseudo)));
      screen.appendChild(list);
    } else if (state.role === 'Voyante') {
      screen.appendChild(h('p', { class: 'small muted', text: 'Choisis un joueur pour découvrir son rôle.' }));
      targetButtons(screen, seerPick);
    } else if (state.role === 'Loup-Garou') {
      screen.appendChild(h('p', { class: 'small muted', text: 'Les Loups choisissent une victime.' }));
      targetButtons(screen, wolfPick, true);
    } else if (state.role === 'Sorcière') {
      buildWitch(screen);
    }
  }

  function enter() {
    stopTimer();
    resetDom();
    state.completed = false;
    state.timerLabel = null;
    const g = app.game;
    g._action_context = 'night';
    state.roleSeconds = 0;
    if (g.pending_hunters.length) {
      app.hunter_return = 'night';
      app.show('hunter');
      return;
    }
    if (g.winner) {
      app.audio.play_victory();
      app.show('victory');
      return;
    }
    if (app.night_intro_pending) {
      app.night_intro_pending = false;
      const intro = app.frame({ title: 'Phase de nuit', subtitle: `Nuit ${g.night_number}` });
      intro.classList.add('center');
      intro.appendChild(nightEmblem());
      intro.appendChild(h('h2', { class: 'center-text', style: { fontSize: '1.4rem', fontWeight: '900' }, text: 'La nuit tombe sur le village...' }));
      app.after(5000, () => { if (app.screen === 'night' && app.game) enter(); });
      return;
    }
    state.role = g.next_night_role();
    if (!state.role) {
      const wait = app.frame({ title: 'Phase de nuit', subtitle: `Nuit ${g.night_number}` });
      wait.classList.add('center');
      wait.appendChild(h('div', { class: 'center-text muted bold', style: { fontSize: '1.25rem' }, text: 'Le village se réveille...' }));
      app.after(5000, () => { if (app.screen === 'night' && app.game) morning(); });
      return;
    }
    app.narrator.wake(state.role);
    app.audio.role_sfx(state.role);
    app.audio.play_music('night');
    const pause = app.iconButton('⏸', 'Pause', pauseGame);
    const screen = app.frame({ title: 'Phase de nuit', subtitle: `Nuit ${g.night_number}`, actions: [pause] });
    tutorialTip(app, screen, 'night');
    const roleColor = roleHeadingColor(state.role);
    const banner = h('div', { class: 'banner-role' },
      h('div', { class: 'col', style: { gap: '0' } },
        h('div', { class: 'br-title', style: { color: roleColor }, text: state.role }),
        h('div', { class: 'br-sub', text: 'se réveille' })));
    state.roleSeconds = role_seconds(state.role);
    if (state.roleSeconds > 0) {
      state.timerLabel = h('div', { class: 'br-timer', style: { color: roleColor }, text: '' });
      banner.appendChild(state.timerLabel);
    }
    screen.appendChild(banner);
    buildAction(screen);
    if (!NIGHT_MANDATORY.includes(state.role)) {
      screen.appendChild(button('Passer', 'soft sm', () => skip()));
    }
    if (state.roleSeconds > 0) {
      state.seconds = (g.timer_remaining !== null && g.timer_remaining !== undefined) ? g.timer_remaining : state.roleSeconds;
      g.timer_remaining = null;
      state.timerCancel = app.every(1000, tick);
      updateTimer();
    }
  }

  function morning() {
    stopTimer();
    const g = app.game;
    let deaths = g.finish_night();
    const event = g.draw_morning_event();
    if (event && event.id === 'miraculée') deaths = deaths.filter((n) => g.player(n).alive);
    if (deaths.length) app.sfx('death');
    app.morning_deaths = deaths;
    app.narrator.morning(deaths, g);
    app.save_game();
    if (g.pending_hunters.length) {
      app.hunter_return = 'day';
      app.show('hunter');
    } else if (g.winner) {
      app.audio.play_victory();
      app.show('victory');
    } else {
      app.show('day');
    }
  }

  enter();
}

// ===========================================================================
// Le Chasseur
// ===========================================================================
export function renderHunter(app) {
  const pauseGame = () => {
    app.save_game({ stage: 'hunter' });
    app.pause_return = 'hunter';
    if (app.game) app.game.paused = true;
    app.show('pause');
  };

  async function shootConfirm(target) {
    const g = app.game;
    const hunterNow = g.pending_hunters[0];
    if (!hunterNow) { enter(); return; }
    try {
      g._action_context = 'hunter:' + (app.hunter_return || 'day');
      const before = new Set(g.deaths);
      g.resolve_hunter(hunterNow, target);
      app.sfx('shot');
      app.sfx('death');
      app.narrator.hunter_done();
      app.save_game();
      const newlyDead = g.players.filter((p) => g.deaths.includes(p.pseudo) && !before.has(p.pseudo)).map((p) => p.pseudo);
      if (app.hunter_return === 'day') app.morning_deaths = [...new Set(g.deaths)];
      const details = newlyDead.map((name) => `${name} — ${g.player(name).role}`);
      await app.alert('Élimination du Chasseur :\n' + details.join('\n'));
      if (app.screen === 'hunter') enter();
    } catch (e) {
      await app.alert(errorText(e));
    }
  }

  async function shoot(name) {
    const ok = await app.eliminateConfirm(name);
    if (ok) await shootConfirm(name);
  }

  async function noShot() {
    const g = app.game;
    g._action_context = 'hunter:' + (app.hunter_return || 'day');
    const hunterNow = g.pending_hunters[0];
    if (!hunterNow) { enter(); return; }
    try {
      g.hunter_decline(hunterNow);
    } catch (e) {
      await app.alert(errorText(e));
      return;
    }
    app.save_game();
    enter();
  }

  function enter() {
    resetDom();
    const g = app.game;
    if (!g) { app.show('home'); return; }
    g._action_context = 'hunter:' + (app.hunter_return || 'day');
    const pause = app.iconButton('⏸', 'Pause', pauseGame);
    if (!g.pending_hunters.length) {
      const destination = app.hunter_return || 'day';
      if (destination === 'after_vote') {
        if (g.winner) app.show('victory');
        else app.start_next_night();
      } else if (g.winner) {
        app.show('victory');
      } else {
        app.show(destination);
      }
      return;
    }
    const hunter = g.pending_hunters[0];
    if ((app.hunter_return || 'day') === 'night') app.narrator.say('Le village se réveille.');
    const screen = app.frame({ title: 'Le Chasseur', subtitle: `${hunter} était Chasseur`, actions: [pause] });
    tutorialTip(app, screen, 'night');
    app.narrator.hunter_prompt();
    screen.appendChild(h('p', { class: 'small muted', text: 'Choisis un joueur vivant à éliminer.' }));
    const list = h('div', { class: 'col', style: { gap: '8px' } });
    for (const p of g.living) {
      if (p.pseudo !== hunter) list.appendChild(choiceButton(p.pseudo, () => shoot(p.pseudo), { variant: 'red' }));
    }
    screen.appendChild(list);
    screen.appendChild(button('Ne pas tirer', 'soft', () => noShot()));
  }

  enter();
}

// ===========================================================================
// Jour et vote du village
// ===========================================================================
export function renderDay(app) {
  const state = {
    discussionCancel: null, discussionLeft: 0, discussionDeadline: 0, discussionButton: null,
  };
  app.addCleanup(() => {
    stopDiscussion();
    if (app._dayStopDiscussion === stopDiscussion) app._dayStopDiscussion = null;
  });
  app._dayStopDiscussion = stopDiscussion;

  function stopDiscussion() {
    if (state.discussionCancel) {
      try { state.discussionCancel(); } catch (e) { /* ignoré */ }
      state.discussionCancel = null;
    }
    state.discussionLeft = 0;
  }

  function discussionText() {
    const seconds = discussion_seconds_setting();
    if (state.discussionCancel) {
      const left = Math.max(0, Math.trunc(state.discussionLeft));
      return `Débat · ${clock_text(left)} — Arrêter`;
    }
    if (seconds <= 0) return 'Minuteur de débat · désactivé';
    return `Minuteur de débat · ${discussion_timer_label(seconds)}`;
  }

  function refreshDiscussionButton() {
    if (state.discussionButton && state.discussionButton.isConnected) {
      state.discussionButton.textContent = discussionText();
    }
  }

  function discussionFinished() {
    try { app.sfx('timeout'); } catch (e) { /* ignoré */ }
    vibrate(90);
    app.alert('Temps de débat terminé.\nPassez au vote du village.');
  }

  function tickDiscussion() {
    if (app.screen !== 'day' || !app.game) { stopDiscussion(); return; }
    const left = (state.discussionDeadline - Date.now()) / 1000;
    state.discussionLeft = Math.max(0, Math.trunc(left + 0.999));
    if (left <= 0) {
      stopDiscussion();
      refreshDiscussionButton();
      discussionFinished();
      return;
    }
    refreshDiscussionButton();
  }

  function startDiscussion(seconds) {
    stopDiscussion();
    state.discussionDeadline = Date.now() + seconds * 1000;
    state.discussionLeft = Math.trunc(seconds);
    vibrate(30);
    refreshDiscussionButton();
    state.discussionCancel = app.every(250, tickDiscussion);
  }

  function toggleDiscussion() {
    if (state.discussionCancel) {
      stopDiscussion();
      refreshDiscussionButton();
      return;
    }
    const seconds = discussion_seconds_setting();
    if (seconds <= 0) {
      chooseDiscussion(onDiscussionChosen);
      return;
    }
    startDiscussion(seconds);
  }

  function chooseDiscussion(onDone) {
    const current = discussion_seconds_setting();
    const labels = { 0: 'Désactivé', 60: '1 min', 120: '2 min', 180: '3 min', 300: '5 min' };
    const list = h('div', { class: 'col', style: { gap: '8px' } });
    const dlg = openModal({
      title: 'Minuteur de débat',
      body: h('div', { class: 'col' },
        h('p', { class: 'small muted', text: "Temps de discussion avant le vote du village. Le téléphone prévient quand le temps est écoulé." }),
        h('div', { class: 'scroll-box' }, list)),
      actions: [{ label: 'Fermer', kind: 'neutral' }],
    });
    for (const value of [0, 60, 120, 180, 300]) {
      const label = value <= 0 ? 'Désactivé' : (labels[value] || discussion_timer_label(value));
      list.appendChild(choiceButton(label, () => {
        profiles.set_setting('discussion_seconds', value);
        dlg.close();
        if (typeof onDone === 'function') onDone();
      }, { selected: value === current }));
    }
  }

  function onDiscussionChosen() { refreshDiscussionButton(); }

  function discussionRow() {
    state.discussionButton = button(discussionText(), 'outline accent-text', toggleDiscussion);
    state.discussionButton.style.flex = '1';
    state.discussionButton.style.width = 'auto';
    return h('div', { class: 'btn-row' },
      state.discussionButton,
      h('button', { class: 'btn soft sm narrow', type: 'button', text: 'Régler', onclick: () => chooseDiscussion(onDiscussionChosen) }));
  }

  function pauseGame() {
    stopDiscussion();
    app.game.paused = true;
    app.save_game({ stage: 'day' });
    app.pause_return = 'day';
    app.show('pause');
  }

  async function spiritAnswer(answer) {
    try {
      app.game.gitane_answer(answer);
      buildDay();
    } catch (e) {
      await app.alert(errorText(e));
    }
  }

  function bearCardNode() {
    const g = app.game;
    if (!g.montreur_holder()) return null;
    const card = h('div', { class: 'card' },
      h('div', { class: 'eyebrow', style: { color: roleHeadingColor("Montreur d'Ours") }, text: "Montreur d'Ours" }));
    if (g.bear_growl()) {
      card.appendChild(h('p', { class: 'small bold', text: "L'ours grogne ! Un Loup-Garou est l'un des deux voisins vivants du Montreur d'Ours (ou il a été infecté)." }));
    } else {
      card.appendChild(h('p', { class: 'small muted', text: "L'ours ne grogne pas : aucun Loup-Garou n'est son voisin vivant." }));
    }
    return card;
  }

  function spiritCardNode() {
    const g = app.game;
    if (!(g.spirite_today && g.spirit_card_today)) return null;
    const card = h('div', { class: 'card' },
      h('div', { class: 'eyebrow', style: { color: roleHeadingColor('Gitane') }, text: 'Spiritisme' }));
    const questions = events.SPIRIT_CARDS[g.spirit_card_today] || [];
    card.appendChild(h('div', { class: 'bold', text: `Spirite : ${g.spirite_today}` }));
    card.appendChild(h('p', { class: 'tiny muted', text: "Le Spirite lit les questions à voix haute, puis en pose une seule au premier joueur éliminé (réponse oui ou non)." }));
    const chosen = g.spirit_question_today;
    if (chosen === null || chosen === undefined) {
      card.appendChild(h('p', { class: 'small pre', text: questions.map((q, i) => `${i + 1}. ${q}`).join('\n') }));
    } else if (chosen >= 0 && chosen < questions.length) {
      card.appendChild(h('p', { class: 'small bold', text: `Question ${chosen + 1} : ${questions[chosen]}` }));
    }
    if (g.spirit_answer_today) {
      card.appendChild(h('div', { class: 'bold', text: `Réponse du défunt : ${String(g.spirit_answer_today).toUpperCase()}` }));
    } else {
      card.appendChild(h('div', { class: 'btn-row' },
        button('Réponse OUI', 'outline accent-text sm', () => spiritAnswer(true)),
        button('Réponse NON', 'soft sm', () => spiritAnswer(false))));
    }
    return card;
  }

  function dayNotesNode() {
    const g = app.game;
    const lines = [];
    if (g.corbeau_target) lines.push(`Corbeau : ${g.corbeau_target} recevra 2 voix supplémentaires.`);
    if (g.allowed_voters && g.allowed_voters_day === g.night_number) {
      lines.push('Bouc Émissaire : seuls ' + g.allowed_voters.join(', ') + " peuvent voter aujourd'hui.");
    }
    if (g.pile_ou_face_active) lines.push('Pile ou Face : le prochain vote est soumis à un tirage à pile ou face.');
    if (g.pacte_du_diable_active) lines.push('Pacte avec le Diable : le condamné peut choisir de survivre.');
    if (g.juge_second_vote_requested) lines.push('Juge Bègue : un second vote suivra le premier vote du jour.');
    if (!lines.length) return null;
    const card = h('div', { class: 'card' }, h('div', { class: 'eyebrow', text: 'Effets du jour' }));
    for (const line of lines) card.appendChild(h('p', { class: 'small', text: line }));
    return card;
  }

  async function jugeAction() {
    try {
      app.game.juge_trigger();
      await app.alert('Le Juge Bègue exige un second vote immédiat sans débat.');
      if (app.screen === 'day') buildDay();
    } catch (e) {
      await app.alert(errorText(e));
    }
  }

  function boucDialog() {
    const g = app.game;
    const chosen = [];
    const buttons = new Map();
    const list = h('div', { class: 'col', style: { gap: '8px' } });
    for (const p of g.living) {
      const btn = choiceButton(p.pseudo, () => {
        const index = chosen.indexOf(p.pseudo);
        if (index >= 0) chosen.splice(index, 1); else chosen.push(p.pseudo);
        selectChoice(btn, chosen.includes(p.pseudo));
      });
      buttons.set(p.pseudo, btn);
      list.appendChild(btn);
    }
    openModal({
      title: 'Bouc Émissaire',
      body: h('div', { class: 'col' },
        h('p', { class: 'small', text: "Le Bouc Émissaire désigne les joueurs qui auront le droit de voter au prochain jour." }),
        h('div', { class: 'scroll-box' }, list)),
      actions: [
        {
          label: 'Valider', kind: 'green', onClick: async (close) => {
            try {
              const voters = g.bouc_set_voters(chosen);
              close();
              await app.alert('Votants du lendemain :\n' + voters.join(', '));
              if (app.screen === 'day') buildDay();
            } catch (e) {
              await app.alert(errorText(e));
            }
          },
        },
        { label: 'Fermer', kind: 'neutral' },
      ],
    });
  }

  function bourreauDialog() {
    const g = app.game;
    const list = h('div', { class: 'col', style: { gap: '8px' } });
    const dlg = openModal({
      title: 'Élire le Bourreau',
      body: h('div', { class: 'col' },
        h('p', { class: 'small', text: "Les villageois élisent un Bourreau. Lui seul connaîtra l'identité des victimes du vote." }),
        h('div', { class: 'scroll-box' }, list)),
      actions: [{ label: 'Fermer', kind: 'neutral' }],
    });
    for (const p of g.living) {
      list.appendChild(choiceButton(p.pseudo, async () => {
        try {
          g.set_bourreau(p.pseudo);
          dlg.close();
          await app.alert(`${p.pseudo} est élu Bourreau.`);
          if (app.screen === 'day') buildDay();
        } catch (e) {
          await app.alert(errorText(e));
        }
      }));
    }
  }

  function bredinDialog() {
    const g = app.game;
    const list = h('div', { class: 'col', style: { gap: '8px' } });
    const dlg = openModal({
      title: 'Méchant Bredin',
      body: h('div', { class: 'col' },
        h('p', { class: 'small', text: "Désigne l'allié secret des Loups-Garous : un joueur non Loup-Garou en vie. Il reste villageois mais partage la victoire des loups." }),
        h('div', { class: 'scroll-box' }, list)),
      actions: [{ label: 'Fermer', kind: 'neutral' }],
    });
    const targets = g.living.filter((p) => !WOLF_TEAM.includes(p.role) && !p.bredin);
    for (const p of targets) {
      list.appendChild(choiceButton(p.pseudo, async () => {
        try {
          g.set_bredin_ally(p.pseudo);
          dlg.close();
          await app.alert(`${p.pseudo} devient l'allié secret des Loups-Garous.`);
          if (app.screen === 'day') buildDay();
        } catch (e) {
          await app.alert(errorText(e));
        }
      }));
    }
  }

  function gardeDialog() {
    const g = app.game;
    const list = h('div', { class: 'col', style: { gap: '8px' } });
    const dlg = openModal({
      title: 'Garde Champêtre',
      body: h('div', { class: 'col' },
        h('p', { class: 'small', text: "Le Garde Champêtre annonce une carte de sa main. La carte s'applique immédiatement à la place du tirage du matin." }),
        h('div', { class: 'scroll-box' }, list)),
      actions: [{ label: 'Fermer', kind: 'neutral' }],
    });
    for (const cardId of [...g.garde_hand]) {
      const card = events.get_event(cardId);
      if (!card) continue;
      list.appendChild(button(`${card.name} · ${events.moon_label(card)}`, 'outline accent-text sm', async () => {
        try {
          const record = g.garde_announce(cardId);
          dlg.close();
          await app.alert(`Carte annoncée : ${record.name}.\n${record.result}`);
          if (app.screen === 'day') buildDay();
        } catch (e) {
          await app.alert(errorText(e));
        }
      }));
      list.appendChild(h('p', { class: 'tiny muted', text: card.text || '' }));
    }
  }

  function dayActionsNode() {
    const g = app.game;
    const bouc = g.bouc_voters_pending && g.players.some((p) => p.alive && p.role === 'Bouc Émissaire');
    const juge = g.players.find((p) => p.alive && p.role === 'Juge Bègue');
    const garde = g.players.find((p) => p.alive && p.role === 'Garde Champêtre');
    const canJuge = juge && !g.juge_used && !g.juge_second_vote_requested && !g.second_vote_pending;
    const canGarde = garde && !g.garde_used_today && g.garde_hand.length > 0;
    if (!(bouc || canJuge || g.bourreau_required || g.bredin_pending || canGarde)) return null;
    const card = h('div', { class: 'card' }, h('div', { class: 'eyebrow', text: 'Actions du jour' }));
    if (bouc) card.appendChild(button('Bouc Émissaire : désigner les votants du lendemain', 'outline accent-text sm', boucDialog));
    if (canJuge) card.appendChild(button('Juge Bègue : exiger un second vote', 'outline accent-text sm', jugeAction));
    if (g.bourreau_required) card.appendChild(button('Élire le Bourreau', 'outline accent-text sm', bourreauDialog));
    if (g.bredin_pending) card.appendChild(button("Méchant Bredin : désigner l'allié secret", 'outline accent-text sm', bredinDialog));
    if (canGarde) card.appendChild(button('Garde Champêtre : annoncer une carte', 'outline accent-text sm', gardeDialog));
    return card;
  }

  function showDead() {
    const g = app.game;
    const dead = g.players.filter((p) => !p.alive);
    const box = h('div', { class: 'col', style: { gap: '8px' } });
    if (!dead.length) box.appendChild(h('p', { class: 'muted center-text', text: 'Aucun joueur éliminé.' }));
    for (const player of dead) {
      if (g.death_role_visible(player.pseudo)) {
        const camp = player_camp(player, g.lovers || []);
        const color = team_color(player.role, (g.lovers || []).includes(player.pseudo), isDark());
        box.appendChild(h('div', { class: 'bold', style: { color }, text: `${player.pseudo} — ${player.role} (${camp_label(camp)})` }));
      } else {
        box.appendChild(h('div', { class: 'bold muted', text: `${player.pseudo} — rôle caché` }));
      }
    }
    openModal({
      title: 'Joueurs éliminés',
      body: h('div', { class: 'scroll-box' }, box),
      actions: [{ label: 'Fermer', kind: 'neutral' }],
    });
  }

  function continueAfterVote() {
    const g = app.game;
    if (!g) return;
    if (g.pending_hunters.length) {
      app.hunter_return = 'after_vote';
      app.show('hunter');
    } else if (g.winner) {
      app.audio.play_victory();
      app.show('victory');
    } else if (g.second_vote_pending) {
      buildDay();
    } else {
      app.start_next_night();
    }
  }

  async function finishVoteAlert(n, prefix = '', extra = null) {
    const g = app.game;
    const eliminated = [n];
    if (g.lovers && g.lovers.includes(n)) {
      const other = g.lovers.find((x) => x !== n);
      if (other && !g.player(other).alive) eliminated.push(other);
    }
    const unique = [...new Set(eliminated)];
    const details = unique.map((name) => (g.death_role_visible(name) ? `${name} — ${g.player(name).role}` : `${name} — rôle caché`));
    let message = prefix + 'Vote terminé.\n' + details.join('\n');
    if (extra) message += '\n' + extra;
    if (g.village_powers_lost && g.death_causes[n] === 'vote') message += '\nLes pouvoirs du village sont perdus.';
    if (g.second_vote_pending) message += `\nSecond vote immédiat : ${g.second_vote_reason || 'événement'}.`;
    app.narrator.vote_end();
    for (const name of unique) {
      if (g.death_role_visible(name)) app.narrator.announce_role(name, g.player(name).role);
    }
    app.save_game();
    if (g.winner) app.morning_deaths = unique;
    await app.alert(message);
    continueAfterVote();
  }

  function askServante(n, prefix = '') {
    const g = app.game;
    const take = async (close) => {
      close();
      try {
        g.servante_take(n);
      } catch (e) {
        await app.alert(errorText(e));
        return;
      }
      await finishVoteAlert(n, prefix, `La Servante Dévouée prend la carte de ${n} sans la révéler.\nLe rôle du mort reste caché ; les effets de sa mort sont annulés.`);
    };
    const refuse = (close) => {
      close();
      finishVoteAlert(n, prefix);
    };
    openModal({
      title: 'Servante Dévouée',
      dismissable: false,
      body: h('p', { class: 'modal-msg', text: `${n} vient d'être éliminé par le vote. La Servante Dévouée peut prendre sa carte sans la dévoiler. Son nouveau rôle est réinitialisé et les effets du mort sont annulés. Que fait la Servante Dévouée ?` }),
      actions: [
        { label: 'Prendre la carte', kind: '', onClick: take },
        { label: 'Ne pas prendre', kind: 'soft', onClick: refuse },
      ],
    });
  }

  async function voteConfirm(n) {
    try {
      const g = app.game;
      g._action_context = 'day';
      const coin = g.pile_ou_face_active ? g.flip_pile_ou_face() : null;
      if (coin === 'pile') {
        app.sfx('vote');
        const message = `Vote terminé.\nPile ou Face : PILE.\n${n} est gracié par le village.`;
        app.save_game();
        await app.alert(message);
        continueAfterVote();
        return;
      }
      const spared = g.vote(n) === false;
      app.sfx('vote');
      if (spared) app.sfx('gift'); else app.sfx('death');
      const prefix = coin === 'face' ? 'Pile ou Face : FACE.\n' : '';
      if (spared) {
        const message = prefix + `Vote terminé.\n${n} — Idiot du Village\n`
          + "Le village le gracie : il survit, perd son droit de vote et il n'y a pas de nouveau vote aujourd'hui.";
        app.narrator.vote_end();
        app.save_game();
        await app.alert(message);
        continueAfterVote();
        return;
      }
      if (g.winner === null && g.servante_can_take(n)) {
        askServante(n, prefix);
        return;
      }
      await finishVoteAlert(n, prefix);
    } catch (e) {
      await app.alert(errorText(e));
    }
  }

  async function votePacteConfirm(n) {
    try {
      const g = app.game;
      g._action_context = 'day';
      g.vote_pacte(n);
      app.sfx('gift');
      const message = `Vote terminé.\n${n} fait un pacte avec le Diable : il survit.\n${n} est inscrit sur la liste des débiteurs du diable.`;
      app.save_game();
      await app.alert(message);
      continueAfterVote();
    } catch (e) {
      await app.alert(errorText(e));
    }
  }

  function vote(n) {
    stopDiscussion();
    refreshDiscussionButton();
    const g = app.game;
    const askNormal = async () => {
      const ok = await app.eliminateConfirm(n, `Le village élimine ${n}. Confirmer le vote ?`);
      if (ok) await voteConfirm(n);
    };
    if (!g.second_vote_pending && g.pacte_du_diable_active) {
      openModal({
        title: 'Pacte avec le Diable',
        body: h('p', { class: 'modal-msg', text: `Le village condamne ${n}. Le condamné peut faire un pacte avec le diable : il survit à ce vote, mais s'il appartient au camp des vaincus à la fin de la partie, il sera exclu de la partie suivante.` }),
        actions: [
          { label: 'Pacte : le condamné survit', kind: '', onClick: (close) => { close(); votePacteConfirm(n); } },
          { label: 'Éliminer normalement', kind: 'soft', onClick: (close) => { close(); askNormal(); } },
          { label: 'Annuler', kind: 'neutral' },
        ],
      });
      return;
    }
    askNormal();
  }

  function buildDay() {
    stopDiscussion();
    state.discussionButton = null;
    resetDom();
    const g = app.game;
    if (!g) { app.show('home'); return; }
    g._action_context = 'day';
    app.audio.play_music('day', true);
    app.narrator.village_wakes();
    let deaths = [...(app.morning_deaths || [])];
    let event = null;
    if (g.current_event && g.current_event.night === g.night_number) event = g.current_event;
    else if (!g.winner) event = g.draw_morning_event();
    if (event && event.id === 'miraculée') {
      deaths = deaths.filter((n) => g.player(n).alive);
      app.morning_deaths = deaths;
    }
    const pause = app.iconButton('⏸', 'Pause', pauseGame);
    const screen = app.frame({ title: 'Le village se réveille', subtitle: `Jour ${g.night_number}`, actions: [pause] });
    tutorialTip(app, screen, 'day');
    const card = h('div', { class: 'card' }, h('div', { class: 'eyebrow red', text: 'Éliminations de la nuit' }));
    if (deaths.length) {
      for (const name of deaths) {
        const deadPlayer = g.player(name);
        if (g.death_role_visible(name)) {
          const camp = player_camp(deadPlayer, g.lovers || []);
          const color = team_color(deadPlayer.role, (g.lovers || []).includes(deadPlayer.pseudo), isDark());
          card.appendChild(h('div', { class: 'bold', style: { color }, text: `${name} — ${deadPlayer.role} (${camp_label(camp)})` }));
        } else {
          card.appendChild(h('div', { class: 'bold muted', text: `${name} — rôle caché` }));
        }
      }
    } else {
      card.appendChild(h('div', { class: 'bold', text: 'Aucun mort cette nuit' }));
      card.appendChild(h('div', { class: 'small muted', text: 'Le village se réveille au complet.' }));
    }
    if (g.village_powers_lost) {
      card.appendChild(h('p', { class: 'small bold red-text', text: "L'Ancien a été éliminé : les pouvoirs du village sont perdus jusqu'à la fin de la partie." }));
    }
    if (g.seer_public_result && g.seer_public_night === g.night_number) {
      card.appendChild(h('p', { class: 'small bold accent-text', text: `Somnambulisme : la Voyante a découvert un ${g.seer_public_result}.` }));
    }
    screen.appendChild(card);
    if (g.winner) {
      app.narrator.announce_winner(g.winner);
      app.audio.play_victory();
      app.show('victory');
      return;
    }
    if (event) screen.appendChild(eventCardNode(event));
    const bear = bearCardNode();
    if (bear) screen.appendChild(bear);
    const spirit = spiritCardNode();
    if (spirit) screen.appendChild(spirit);
    const notes = dayNotesNode();
    if (notes) screen.appendChild(notes);
    const actions = dayActionsNode();
    if (actions) screen.appendChild(actions);
    app.narrator.vote_start();
    if (g.vote_cancelled_today) {
      screen.appendChild(h('div', { class: 'card-title', text: 'Vote supprimé' }));
      screen.appendChild(h('p', { class: 'small muted', text: "Déluge : le vote du village est supprimé aujourd'hui. Passe à la nuit suivante." }));
      screen.appendChild(h('div', { class: 'spacer' }));
      screen.appendChild(button('PASSER À LA NUIT SUIVANTE', 'green', () => app.start_next_night()));
    } else {
      screen.appendChild(h('div', { class: 'card-title', text: g.second_vote_pending ? 'Second vote du village' : 'Vote du village' }));
      screen.appendChild(h('div', { class: 'small muted', text: !g.second_vote_pending ? 'Un seul joueur peut être éliminé.' : `Second vote immédiat : ${g.second_vote_reason || 'événement'}.` }));
      screen.appendChild(discussionRow());
      const list = h('div', { class: 'col', style: { gap: '8px' } });
      for (const p of g.living) list.appendChild(choiceButton(p.pseudo, () => vote(p.pseudo)));
      screen.appendChild(list);
    }
    screen.appendChild(button('Voir tous les joueurs éliminés', 'soft sm', () => showDead()));
  }

  app.audio.sfx('bell');
  app.audio.sfx('dawn');
  buildDay();
}

// ===========================================================================
// Fin de partie (victoire)
// ===========================================================================
const VICTORY_STYLE = {
  'Loups-Garous': { bg: [0.11, 0.025, 0.035], accent: [0.98, 0.52, 0.44], image: 'assets/victory_wolves.png' },
  'Amoureux': { bg: [0.17, 0.05, 0.10], accent: [0.98, 0.60, 0.78], image: 'assets/victory_lovers.png' },
  'Joueur de flûte': { bg: [0.09, 0.045, 0.16], accent: [0.80, 0.65, 1.0], image: 'assets/victory_flute.png' },
  'Loup-Garou Blanc': { bg: [0.025, 0.07, 0.13], accent: [0.72, 0.86, 1.0], image: 'assets/victory_white_wolf.png' },
  'Ange': { bg: [0.16, 0.11, 0.03], accent: [1.0, 0.84, 0.48], image: 'assets/victory_angel.png' },
  'Abominable Sectaire': { bg: [0.11, 0.03, 0.09], accent: [0.96, 0.55, 0.78], image: '' },
  'Aucun': { bg: [0.10, 0.10, 0.12], accent: [0.82, 0.82, 0.86], image: '' },
  'Village': { bg: [0.03, 0.14, 0.09], accent: [0.64, 0.92, 0.66], image: 'assets/victory_village.png' },
};
const VICTORY_TITLES = {
  'Loups-Garous': 'LES LOUPS-GAROUS', 'Village': 'LE VILLAGE', 'Amoureux': 'LES AMOUREUX',
  'Joueur de flûte': 'LE JOUEUR DE FLÛTE', 'Loup-Garou Blanc': 'LE LOUP-GAROU BLANC', 'Ange': "L'ANGE",
  'Abominable Sectaire': "L'ABOMINABLE SECTAIRE", 'Aucun': 'AUCUNE VICTOIRE',
};
const BRIGHT = {
  'Village': 'rgb(184, 235, 189)', 'Loups-Garous': 'rgb(255, 158, 143)',
  'Solitaire': 'rgb(212, 184, 255)', 'Couple': 'rgb(255, 163, 209)',
};

function rgbCss(t, factor = 1) {
  const c = t.slice(0, 3).map((v) => Math.round(Math.max(0, Math.min(1, v * factor)) * 255));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function roleText(player) {
  if (player.initial_role && player.initial_role !== player.role) return `${player.role} (${player.initial_role})`;
  return player.role;
}

export function renderVictory(app) {
  const g = app.game;
  if (!g) { app.show('home'); return; }
  vibrate(60);
  const topbar = document.getElementById('topbar');
  topbar.className = 'topbar hidden';
  clear(topbar);
  const screen = document.getElementById('screen');
  screen.className = 'screen';
  clear(screen);

  const winner = g.winner || 'Village';
  const style = VICTORY_STYLE[winner] || VICTORY_STYLE['Village'];
  const dark = Boolean(profiles.get_setting('dark_mode', false));
  const factor = dark ? 0.8 : 1.0;
  const accent = rgbCss(style.accent);
  const victory = h('div', {
    class: 'victory',
    style: { '--vic-bg': `linear-gradient(180deg, ${rgbCss(style.bg, factor)} 0%, ${rgbCss(style.bg, factor * 0.45)} 100%)` },
  });
  screen.appendChild(victory);

  if (style.image) {
    const img = h('img', { class: 'v-hero', src: style.image, alt: '' });
    img.addEventListener('error', () => img.remove());
    victory.appendChild(img);
  }
  victory.appendChild(h('div', { class: 'v-kicker', text: 'VICTOIRE' }));
  const titleText = VICTORY_TITLES[winner] || String(winner).toUpperCase();
  const titleSize = titleText.length <= 16 ? '1.9rem' : (titleText.length <= 19 ? '1.6rem' : '1.4rem');
  victory.appendChild(h('div', { class: 'v-title', style: { fontSize: titleSize }, text: titleText }));
  const tipHolder = h('div', { style: { color: 'var(--text)' } });
  tutorialTip(app, tipHolder, 'victory');
  if (tipHolder.firstChild) victory.appendChild(tipHolder);

  const lovers = new Set(g.lovers || []);
  const winners = [];
  const losers = [];
  for (const player of g.players) {
    const camp = player_camp(player, lovers);
    const won = camp_won(camp, winner, player.role);
    (won ? winners : losers).push(player);
  }

  const winCard = h('div', { class: 'card' }, h('div', { class: 'eyebrow', text: 'Gagnants', style: { color: accent } }));
  if (winners.length) {
    for (const player of winners) {
      const camp = player_camp(player, lovers);
      winCard.appendChild(h('div', { class: 'pre bold', style: { color: BRIGHT[camp] || accent }, text: `${CAMP_SYMBOLS[camp] || '(?)'} ${player.pseudo} — ${roleText(player)}` }));
    }
  } else {
    winCard.appendChild(h('div', { class: 'v-line v-muted', text: 'Aucun gagnant.' }));
  }
  victory.appendChild(winCard);

  const loseCard = h('div', { class: 'card' }, h('div', { class: 'eyebrow', text: 'Perdants', style: { color: 'rgb(255, 189, 189)' } }));
  if (!losers.length) loseCard.appendChild(h('div', { class: 'v-line v-muted', text: 'Aucun perdant.' }));
  for (const campName of ['Loups-Garous', 'Solitaire', 'Couple', 'Village']) {
    const campPlayers = losers.filter((p) => player_camp(p, lovers) === campName);
    if (!campPlayers.length) continue;
    loseCard.appendChild(h('div', { class: 'eyebrow', style: { color: BRIGHT[campName] || accent }, text: camp_label(campName).toUpperCase() }));
    for (const player of campPlayers) {
      loseCard.appendChild(h('div', { class: 'pre', style: { fontSize: '.92rem', fontWeight: '600' }, text: `${CAMP_SYMBOLS[campName] || '(?)'} ${player.pseudo} — ${roleText(player)}` }));
    }
  }
  victory.appendChild(loseCard);

  victory.appendChild(h('button', {
    class: 'btn white sm', type: 'button', text: 'Voir le détail des points',
    onclick: () => showPointsDialog(points_rows_from_game(g), 'Détail des points'),
  }));

  const soiree = app.soiree;
  if (soiree) {
    const recorded = Boolean(g._statistics_recorded);
    const roundNo = Math.max(1, Math.trunc(Number(soiree.round || 1)) - (recorded ? 1 : 0));
    const card = h('div', { class: 'card' },
      h('div', { class: 'eyebrow', style: { color: 'rgb(255, 224, 153)' }, text: `MODE SOIRÉE · ${soiree.name || 'Soirée'}` }),
      h('div', { class: 'bold', text: `Classement après la partie ${roundNo}` }));
    for (const [index, row] of app.soiree_standings(soiree).entries()) {
      const rank = index + 1;
      const color = rank <= 3 ? 'rgb(255, 224, 153)' : 'rgba(255, 255, 255, .94)';
      card.appendChild(h('div', { class: 'row', style: { gap: '6px' } },
        h('span', { class: `nowrap${rank <= 3 ? ' bold' : ''}`, style: { width: '26px', flex: 'none', color }, text: `${rank}.` }),
        h('span', { class: `grow${rank <= 3 ? ' bold' : ''}`, style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, text: row.name }),
        h('span', { class: 'small nowrap', style: { color: 'rgba(255, 255, 255, .9)' }, text: `${points_short(row.points)} · ${Math.trunc(Number(row.games) || 0)} part.` })));
    }
    card.appendChild(h('hr', { class: 'divider', style: { background: 'rgba(255,255,255,.16)' } }));
    card.appendChild(h('p', { class: 'tiny', style: { color: 'rgba(255, 255, 255, .84)' }, text: 'Un invité peut rejoindre la soirée entre deux parties : il commence avec 0 point. Le classement indique le nombre de parties de chacun.' }));
    card.appendChild(h('button', { class: 'btn white sm', type: 'button', text: 'Ajouter un joueur (soirée)', onclick: () => addLatePlayer() }));
    victory.appendChild(card);
  }

  async function share() {
    const text = app.recap_text();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Récapitulatif Loup-Garou', text });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    const ok = await copyText(text);
    await app.alert(ok ? 'Récapitulatif copié dans le presse-papiers.' : 'Partage indisponible sur cet appareil.');
  }

  function addLatePlayer() {
    const current = app.soiree;
    if (!current) return;
    const input = h('input', { class: 'field', type: 'text', placeholder: 'Prénom ou pseudo', maxlength: '24', autocomplete: 'off' });
    const error = h('p', { class: 'small red-text hidden' });
    openModal({
      title: 'Ajouter un joueur',
      body: h('div', { class: 'col' },
        h('p', { class: 'small muted', text: "Il rejoint la soirée à la prochaine partie et commence avec 0 point. Le classement indique le nombre de parties jouées par chacun." }),
        input, error),
      actions: [
        {
          label: 'Ajouter à la soirée', kind: 'green', onClick: async (close) => {
            const added = input.value.trim();
            const problem = app.add_player_to_soiree(added);
            if (problem) {
              error.textContent = problem;
              error.classList.remove('hidden');
              return;
            }
            close();
            app.show('victory');
            await app.alert(`${added} rejoint la soirée. Il commence avec 0 point.`);
          },
        },
        { label: 'Annuler', kind: 'neutral' },
      ],
    });
  }

  async function finishSoiree() {
    const current = app.soiree;
    if (!current) { await app.finish_game(false); return; }
    const ok = await app.confirm({
      title: 'Terminer la soirée',
      message: 'Afficher le classement final et les titres de la soirée ?',
      confirmText: 'Terminer la soirée', cancelText: 'Annuler', danger: false,
    });
    if (!ok) return;
    const sid = current.id;
    const name = current.name || 'Soirée';
    await app.finish_game(false);
    profiles.set_setting('active_soiree', null);
    app.soiree = null;
    let rows = [];
    let badges = [];
    try {
      rows = profiles.soiree_leaderboard(sid);
      const known = new Set(rows.map((r) => r.id));
      const names = Array.isArray(current.player_names) ? current.player_names : [];
      const ids = Array.isArray(current.player_ids) ? current.player_ids : [];
      for (let i = 0; i < names.length; i++) {
        const pname = String(names[i] || '').trim();
        const pid = ids[i];
        if (pname && pid && !known.has(pid)) rows.push({ id: pid, name: pname, points: 0, games: 0, wins: 0 });
      }
      rows.sort((a, b) => (Math.trunc(Number(b.points) || 0) - Math.trunc(Number(a.points) || 0))
        || (Math.trunc(Number(b.wins) || 0) - Math.trunc(Number(a.wins) || 0))
        || (String(a.name).toLowerCase() < String(b.name).toLowerCase() ? -1 : 1));
      badges = soiree_badges.compute_badges(profiles.soiree_match_details(sid));
    } catch (e) {
      rows = []; badges = [];
    }
    app.show_soiree_summary(name, rows, badges);
  }

  victory.appendChild(h('button', { class: 'btn white sm', type: 'button', text: 'Partager le récapitulatif', onclick: share }));
  if (soiree) {
    victory.appendChild(h('button', { class: 'btn white', type: 'button', text: 'Partie suivante (soirée)', style: { fontWeight: '800' }, onclick: () => app.finish_game(true) }));
    victory.appendChild(h('button', { class: 'btn neutral sm', type: 'button', text: 'Terminer la soirée', onclick: finishSoiree }));
  } else {
    victory.appendChild(h('button', { class: 'btn white', type: 'button', text: 'Rejouer avec les mêmes joueurs', style: { fontWeight: '800' }, onclick: () => app.finish_game(true) }));
  }
  if (g.undo_stack && g.undo_stack.length) {
    victory.appendChild(h('button', { class: 'btn neutral sm', type: 'button', text: 'Annuler la dernière action', onclick: () => app.request_undo() }));
  }
  victory.appendChild(h('button', {
    class: 'btn', type: 'button', style: { background: accent, color: '#0b0f16' },
    text: 'Terminer et enregistrer la partie', onclick: () => app.finish_game(false),
  }));
}

// ===========================================================================
// Bilan de soirée
// ===========================================================================
export function renderSoireeSummary(app) {
  const data = app.soiree_summary || {};
  const name = data.name || 'Soirée';
  const rows = data.rows || [];
  const badges = data.badges || [];
  const back = ['home', 'history'].includes(data.back) ? data.back : 'home';
  const announce = Boolean(data.announce);
  if (announce) {
    try { app.audio.play_music('lobby'); } catch (e) { /* ignoré */ }
    vibrate(60);
  }
  const screen = app.frame({ title: 'Bilan de la soirée', subtitle: name, back });

  const hero = h('div', { class: 'card alt' }, h('div', { class: 'eyebrow', text: 'Soirée terminée' }));
  if (rows.length) {
    const leader = rows[0];
    hero.appendChild(h('div', { class: 'bold', style: { fontSize: '1.5rem', lineHeight: '1.15' }, text: leader.name || '?' }));
    hero.appendChild(h('p', { class: 'small muted', text: `Vainqueur de la soirée avec ${points_short(leader.points || 0)}.` }));
  } else {
    hero.appendChild(h('div', { class: 'card-title', text: 'Aucune partie enregistrée' }));
  }
  screen.appendChild(hero);

  screen.appendChild(h('div', { class: 'card-title', text: 'Classement final' }));
  const table = h('div', { class: 'card' });
  if (!rows.length) {
    table.appendChild(h('p', { class: 'small muted', text: 'Aucune partie enregistrée pour cette soirée.' }));
  }
  rows.forEach((row, index) => {
    const rank = index + 1;
    const points = Math.trunc(Number(row.points) || 0);
    const wins = Math.trunc(Number(row.wins) || 0);
    const games = Math.trunc(Number(row.games) || 0);
    table.appendChild(h('div', { class: 'row', style: { gap: '8px', padding: '5px 0' } },
      h('span', { class: `nowrap${rank <= 3 ? ' bold accent-text' : ' muted'}`, style: { width: '28px', flex: 'none' }, text: `${rank}.` }),
      h('div', { class: 'col grow', style: { gap: '0', minWidth: '0' } },
        h('span', { class: `nowrap${rank <= 3 ? ' bold' : ''}`, style: { overflow: 'hidden', textOverflow: 'ellipsis' }, text: row.name || '?' }),
        h('span', { class: 'tiny muted', text: `${games} partie${games > 1 ? 's' : ''} · ${wins} victoire${wins > 1 ? 's' : ''}` })),
      h('span', { class: 'bold accent-text nowrap', style: { flex: 'none' }, text: points_short(points) })));
    if (rank < rows.length) table.appendChild(h('hr', { class: 'divider' }));
  });
  screen.appendChild(table);
  screen.appendChild(h('p', { class: 'tiny muted', text: 'Le total additionne les points de chaque partie. Le nombre de parties est propre à chaque joueur.' }));

  screen.appendChild(h('div', { class: 'card-title', text: 'Titres de la soirée' }));
  if (!badges.length) {
    screen.appendChild(h('div', { class: 'card' },
      h('p', { class: 'small muted', text: 'Aucun titre décerné pour cette soirée.' })));
  }
  for (const badge of badges) {
    const card = h('div', { class: 'card' },
      h('div', { class: 'eyebrow', text: String(badge.title || 'Titre').toUpperCase() }),
      h('div', { class: 'bold', style: { fontSize: '1.15rem' }, text: badge.player_name || '' }),
      h('p', { class: 'small', text: badge.detail || '' }));
    if (badge.description) card.appendChild(h('p', { class: 'tiny muted', text: badge.description }));
    screen.appendChild(card);
  }
  screen.appendChild(h('div', { class: 'spacer' }));

  async function share() {
    const current = app.soiree_summary || {};
    const text = soiree_badges.share_text(current.name || 'Soirée', current.rows || [], current.badges || []);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Bilan de la soirée', text });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    const ok = await copyText(text);
    await app.alert(ok ? 'Bilan copié dans le presse-papiers.' : 'Partage indisponible sur cet appareil.');
  }

  screen.appendChild(button('Partager le bilan', '', share));
  screen.appendChild(button(back === 'history' ? "Retour à l'historique" : "Retour à l'accueil", 'soft', () => {
    const current = app.soiree_summary || {};
    const dest = current.back || 'home';
    app.show(['home', 'history'].includes(dest) ? dest : 'home');
  }));

  if (announce) {
    try { app.narrator.soiree_summary(name, rows, badges); } catch (e) { /* ignoré */ }
  }
}
