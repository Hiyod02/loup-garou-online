// Composants d'interface partagés : carte de rôle, menu, points, aide-mémoire.
import { h, openModal, isDark } from './ui.js';
import {
  ROLE_INFO, ROLE_COLORS, role_has_image, role_image_path, role_camp,
  camp_label, camp_text_color, points_amount_text, role_description,
} from './roles.js';
import { NIGHT_ORDER, BASE_ROLES } from './game.js';
import * as events from './events.js';
import * as tutorial from './tutorial.js';

const PICTO_EMOJI = {
  house: '🏠', wolf: '🐺', eye: '👁️', flask: '🧪', bow: '🏹', heart: '💘',
  mask: '🎭', child: '🧒', shield: '🛡️', flute: '🎶', elder: '🧓', jester: '🃏',
  fox: '🦊', white_wolf: '🐺', angel: '👼', big_wolf: '🐺', infect: '🩸',
  dog_wolf: '🐕', wild_child: '🧒', goat: '🐐', crow: '🐦', flame: '🔥',
  bear: '🐻', cards: '🎴', sisters: '👭', brothers: '👬', judge: '⚖️',
  sword: '🗡️', theater: '🎭', broom: '🧹', sect: '🔮', lantern: '🏮',
};

export function pictoEmoji(role) {
  const info = ROLE_INFO[role] || {};
  return PICTO_EMOJI[info.picto] || '🎴';
}

function mixWithWhite(hex, amount) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(c + (255 - c) * amount);
  return `rgb(${f(r)}, ${f(g)}, ${f(b)})`;
}

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance(rgb) {
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
}

// Couleur du rôle lisible sur les surfaces claires comme sombres.
export function roleHeadingColor(role) {
  const base = ROLE_COLORS[role] || '#274f95';
  if (isDark()) return mixWithWhite(base, 0.42);
  const rgb = hexToRgb(base);
  if (!rgb) return base;
  const bgLum = relativeLuminance([238, 241, 246]);
  const contrast = (c) => {
    const L = relativeLuminance(c);
    return (Math.max(L, bgLum) + 0.05) / (Math.min(L, bgLum) + 0.05);
  };
  if (contrast(rgb) >= 4.6) return base;
  for (let t = 0.04; t <= 0.92; t += 0.04) {
    const c = rgb.map((v) => Math.round(v * (1 - t)));
    if (contrast(c) >= 4.6) return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  }
  return 'rgb(0, 0, 0)';
}

// ---------------------------------------------------------------------------
// Carte de rôle
// ---------------------------------------------------------------------------
export function roleCard(role, { compact = false, full = false } = {}) {
  const info = ROLE_INFO[role] || { camp: role_camp(role), description: '', picto: 'house' };
  const color = ROLE_COLORS[role] || '#355d82';
  const card = h('div', {
    class: `rolecard${compact ? ' compact' : ''}${full ? ' full' : ''}`,
    style: { '--rc': color },
  });
  const art = h('div', { class: 'rc-art' });
  const emoji = pictoEmoji(role);
  if (role_has_image(role)) {
    const img = h('img', { src: role_image_path(role), alt: role, loading: 'lazy' });
    img.addEventListener('error', () => {
      img.remove();
      art.appendChild(h('span', { class: 'rc-emoji', text: emoji }));
    });
    art.appendChild(img);
  } else {
    art.appendChild(h('span', { class: 'rc-emoji', text: emoji }));
  }
  if (compact) {
    card.appendChild(art);
    card.appendChild(h('div', { class: 'col grow', style: { gap: '2px' } },
      h('div', { class: 'rc-camp', text: info.camp || '' }),
      h('div', { class: 'rc-name', text: role })));
  } else {
    card.appendChild(art);
    card.appendChild(h('div', { class: 'rc-camp', text: info.camp || '' }));
    card.appendChild(h('div', { class: 'rc-name', text: role }));
    card.appendChild(h('div', { class: 'rc-desc', text: info.description || role_description(role) }));
  }
  return card;
}

// ---------------------------------------------------------------------------
// Éléments de menu et de réglage
// ---------------------------------------------------------------------------
export function menuItem({ icon, title, sub = '', color = '#274f95', filled = false, onClick }) {
  return h('button', {
    class: `menu-item${filled ? ' filled' : ''}`, type: 'button', style: { '--item-color': color },
    onclick: onClick,
  },
  h('span', { class: 'mi-icon', text: icon }),
  h('span', { class: 'mi-text' },
    h('span', { class: 'mi-title', text: title }),
    sub ? h('span', { class: 'mi-sub', text: sub }) : null),
  h('span', { class: 'mi-arrow', text: '›' }));
}

export function homeHero() {
  return h('div', { class: 'hero' },
    h('div', { class: 'moon' }),
    h('div', { class: 'village' }),
    h('div', { class: 'hero-kicker', text: 'Le téléphone meneur du jeu' }),
    h('h1', { text: 'LOUP-GAROU' }),
    h('p', { text: '33 rôles, cartes Événement et mode soirée. Le village n’a qu’à suivre l’écran.' }));
}

export function toggleRow(title, active, onToggle) {
  return h('div', { class: 'row between' },
    h('span', { class: 'grow', style: { fontWeight: '600' }, text: title }),
    h('button', {
      class: `btn xs w-auto ${active ? 'green' : 'soft'}`, type: 'button', style: { minWidth: '72px' },
      text: active ? 'Oui' : 'Non', 'aria-pressed': active ? 'true' : 'false', onclick: onToggle,
    }));
}

export function sliderBlock(title, value, onInput, fmt = (v) => `${Math.round(v)} %`) {
  const numeric = Math.max(0, Math.min(100, Number(value) || 0));
  const valueLabel = h('b', { text: fmt(numeric) });
  const input = h('input', {
    class: 'slider', type: 'range', min: '0', max: '100', step: '1', value: String(Math.round(numeric)),
    'aria-label': title,
  });
  input.addEventListener('input', () => {
    valueLabel.textContent = fmt(Number(input.value));
    onInput(Number(input.value));
  });
  return h('div', { class: 'slider-block' },
    h('div', { class: 'slider-head' }, h('span', { text: title }), valueLabel),
    input);
}

// ---------------------------------------------------------------------------
// Conseil du meneur (tutoriel), affiché une seule fois par écran
// ---------------------------------------------------------------------------
export function tutorialTip(app, container, stepKey) {
  if (!tutorial.should_show(stepKey)) return null;
  const step = tutorial.step_for(stepKey);
  if (!step) return null;
  const tip = h('div', { class: 'tip' },
    h('div', { class: 'tip-text' },
      h('div', { class: 'tip-title', text: `CONSEIL DU MENEUR ${step.number}/${step.total}` }),
      h('div', { text: step.text })),
    h('button', {
      class: 'btn xs w-auto accent', type: 'button', text: 'Compris',
      onclick: () => { tutorial.mark_seen(stepKey); tip.remove(); },
    }));
  container.appendChild(tip);
  return tip;
}

// ---------------------------------------------------------------------------
// Dialogues partagés
// ---------------------------------------------------------------------------
export function showPointsDialog(rows, title = 'Détail des points') {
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
      h('div', { class: 'small bold', style: { color: camp_text_color(camp, isDark()) }, text: `${camp_label(camp)} · ${roleText} · ${entry.outcome || ''}` }),
      h('div', { class: 'small muted', text: entry.note || '' })));
  }
  return openModal({
    title,
    body: h('div', { class: 'col' }, box),
    actions: [{ label: 'Fermer', kind: 'neutral' }],
  });
}

export function showRulesDialog(app) {
  const box = h('div', { class: 'col', style: { gap: '10px' } });
  const orderCard = h('div', { class: 'card alt' },
    h('div', { class: 'eyebrow', text: 'Ordre de la nuit' }),
    h('div', { class: 'pre', style: { fontSize: '.9rem' }, text: NIGHT_ORDER.map((r, i) => `${i + 1}. ${r}`).join('\n') }),
    h('p', { class: 'small muted', text: "Voleur, Cupidon, Chien-Loup et Enfant Sauvage n'agissent que la première nuit. Le Chasseur tire quand il meurt. La Petite Fille espionne les Loups-Garous pendant leur tour." }));
  box.appendChild(orderCard);
  const counts = app && app.game && app.game.role_counts;
  if (counts && Object.values(counts).some((v) => Number(v) > 0)) {
    const playCard = h('div', { class: 'card soft' }, h('div', { class: 'eyebrow', text: 'Rôles de cette partie' }));
    for (const [role, count] of Object.entries(counts)) {
      if (Number(count) <= 0) continue;
      playCard.appendChild(h('div', { class: 'bold', text: `${role} ×${count}` }));
    }
    box.appendChild(playCard);
  }
  box.appendChild(h('h3', { style: { fontSize: '1.05rem' }, text: 'Les 33 rôles' }));
  for (const role of BASE_ROLES) {
    const info = ROLE_INFO[role] || {};
    box.appendChild(h('div', { class: 'card tight' },
      h('div', { class: 'bold', style: { color: roleHeadingColor(role) }, text: role }),
      h('div', { class: 'tiny muted', text: `Camp : ${info.camp || 'Village'}` }),
      h('div', { class: 'small', text: info.description || '' })));
  }
  return openModal({
    title: 'Aide-mémoire des règles',
    body: h('div', { class: 'scroll-box' }, box),
    actions: [{ label: 'Fermer', kind: 'neutral' }],
  });
}

// Ligne de tableau générique : cellules = [{text, grow, num, center, bold, muted, accent, sub}]
export function tableRow(cells, { head = false } = {}) {
  return h('div', { class: `tr${head ? ' head' : ''}` },
    cells.map((cell) => {
      const cls = ['c'];
      if (cell.grow) cls.push('grow');
      if (cell.num) cls.push('num');
      if (cell.center) cls.push('center');
      if (cell.bold) cls.push('bold');
      if (cell.muted) cls.push('muted');
      if (cell.accent) cls.push('accent-text');
      if (cell.wrap) cls.push('wrap');
      const style = {};
      if (cell.width) { style.flex = `0 0 ${cell.width}px`; style.width = `${cell.width}px`; }
      return h('div', { class: cls.join(' '), style },
        cell.node || String(cell.text ?? ''),
        cell.sub ? h('span', { class: 'sub', text: cell.sub }) : null);
    }));
}

export function eventCardNode(event) {
  const card = h('div', { class: 'card soft' },
    h('div', { class: 'eyebrow', text: `Carte Événement · ${events.moon_label(event)} · ${events.timing_label(event)}` }),
    h('div', { class: 'card-title', text: event.name || '' }),
    h('p', { class: 'small', text: event.text || '' }));
  if (event.result) card.appendChild(h('p', { class: 'small bold accent-text', text: `Application : ${event.result}` }));
  if (event.manual) card.appendChild(h('p', { class: 'tiny muted', text: 'Effet social : à lire et à appliquer par le meneur.' }));
  return card;
}

export function initials(name) {
  const text = String(name || '').trim();
  if (!text) return '?';
  const parts = text.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return text.slice(0, 1).toUpperCase();
}

export function avatarNode(name, color, cls = '') {
  return h('span', { class: `avatar ${cls}`, style: { '--av': color || '#355D82' }, text: initials(name) });
}
