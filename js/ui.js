// Petites aides d'interface : création DOM, dialogues, notifications, thème.
import * as profiles from './profiles.js';

// ---------------------------------------------------------------------------
// Création d'éléments
// ---------------------------------------------------------------------------
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'html') node.innerHTML = value;
      else if (key === 'style' && typeof value === 'object') {
        for (const [prop, val] of Object.entries(value)) {
          if (prop.startsWith('--')) node.style.setProperty(prop, val);
          else node.style[prop] = val;
        }
      } else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
      else if (key === 'disabled' || key === 'checked' || key === 'selected') node[key] = !!value;
      else if (key === 'value') node.value = value;
      else node.setAttribute(key, value === true ? '' : String(value));
    }
  }
  appendChildren(node, children);
  return node;
}

function appendChildren(node, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false || child === true) continue;
    if (Array.isArray(child)) appendChildren(node, child);
    else if (child instanceof Node) node.appendChild(child);
    else node.appendChild(document.createTextNode(String(child)));
  }
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

export const $ = (sel, root = document) => root.querySelector(sel);

// ---------------------------------------------------------------------------
// Notifications éphémères
// ---------------------------------------------------------------------------
export function toast(message, ms = 2200) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const node = h('div', { class: 'toast', text: message });
  root.appendChild(node);
  setTimeout(() => {
    node.style.opacity = '0';
    node.style.transition = 'opacity .25s ease';
    setTimeout(() => node.remove(), 280);
  }, ms);
}

// ---------------------------------------------------------------------------
// Dialogues (promesses)
// ---------------------------------------------------------------------------
let openModals = 0;

export function openModal({ title = '', body = null, actions = [], onClose = null, dismissable = true }) {
  const root = document.getElementById('modal-root');
  const previousFocus = document.activeElement;
  let closed = false;
  const backdrop = h('div', { class: 'modal-backdrop' });
  const modal = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' });
  const close = (value = undefined) => {
    if (closed) return;
    closed = true;
    openModals = Math.max(0, openModals - 1);
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
    if (typeof onClose === 'function') onClose(value);
    if (previousFocus && typeof previousFocus.focus === 'function') {
      try { previousFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
  };
  const onKey = (event) => {
    if (event.key === 'Escape' && dismissable) close(undefined);
  };
  if (title) {
    const head = h('div', { class: 'modal-head' }, h('h2', { text: title }));
    if (dismissable) head.appendChild(h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Fermer', text: '✕', onclick: () => close(undefined) }));
    modal.appendChild(head);
  }
  const bodyNode = h('div', { class: 'modal-body' });
  if (typeof body === 'string') bodyNode.appendChild(h('p', { class: 'modal-msg', text: body }));
  else if (body instanceof Node) bodyNode.appendChild(body);
  modal.appendChild(bodyNode);
  if (actions.length) {
    const foot = h('div', { class: 'modal-actions' });
    for (const action of actions) {
      const btn = h('button', {
        class: `btn ${action.kind || 'soft'}`, type: 'button', text: action.label,
        onclick: () => {
          if (action.onClick) action.onClick(close);
          else close(action.value);
        },
      });
      foot.appendChild(btn);
    }
    modal.appendChild(foot);
  }
  backdrop.appendChild(modal);
  if (dismissable) {
    backdrop.addEventListener('mousedown', (event) => {
      if (event.target === backdrop) close(undefined);
    });
  }
  document.addEventListener('keydown', onKey);
  root.appendChild(backdrop);
  openModals += 1;
  const firstInput = modal.querySelector('input, select, textarea');
  if (firstInput) setTimeout(() => { try { firstInput.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 30);
  return { close, modal, body: bodyNode };
}

export function alertDialog(message, title = '') {
  return new Promise((resolve) => {
    openModal({
      title,
      body: message,
      dismissable: true,
      actions: [{ label: 'OK', kind: 'soft', onClick: (close) => { close(); resolve(true); } }],
      onClose: () => resolve(true),
    });
  });
}

export function confirmDialog({ title, message, confirmText = 'Confirmer', cancelText = 'Annuler', danger = true }) {
  return new Promise((resolve) => {
    let answered = false;
    openModal({
      title,
      body: message,
      actions: [
        { label: confirmText, kind: danger ? 'danger' : 'green', onClick: (close) => { answered = true; close(); resolve(true); } },
        { label: cancelText, kind: 'neutral', onClick: (close) => { answered = true; close(); resolve(false); } },
      ],
      onClose: () => { if (!answered) resolve(false); },
    });
  });
}

export function eliminateConfirm(name, message = null) {
  return confirmDialog({
    title: `Éliminer ${name} ?`,
    message: message || `Confirmer l'élimination de ${name} ?`,
    confirmText: 'Éliminer',
    cancelText: 'Annuler',
    danger: true,
  });
}

export function promptDialog({ title, message = '', label, placeholder = '', value = '', confirmText = 'Valider', validate = null }) {
  return new Promise((resolve) => {
    const input = h('input', { class: 'field', type: 'text', placeholder, value, autocomplete: 'off' });
    const error = h('p', { class: 'small red-text hidden' });
    const body = h('div', { class: 'col' },
      message ? h('p', { class: 'modal-msg', text: message }) : null,
      label ? h('label', { class: 'field-label', text: label }) : null,
      input, error);
    let answered = false;
    const modal = openModal({
      title,
      body,
      actions: [
        {
          label: confirmText, kind: 'green', onClick: (close) => {
            const text = input.value.trim();
            if (validate) {
              const problem = validate(text);
              if (problem) {
                error.textContent = problem;
                error.classList.remove('hidden');
                input.focus();
                return;
              }
            }
            answered = true;
            close();
            resolve(text);
          },
        },
        { label: 'Annuler', kind: 'neutral', onClick: (close) => { answered = true; close(); resolve(null); } },
      ],
      onClose: () => { if (!answered) resolve(null); },
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        const ok = modal.modal.querySelector('.modal-actions .btn.green');
        if (ok) ok.click();
      }
    });
  });
}

// ---------------------------------------------------------------------------
// Presse-papiers, téléchargement, vibration
// ---------------------------------------------------------------------------
export async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* essai suivant */ }
  try {
    const area = h('textarea', { style: { position: 'fixed', left: '-9999px', top: '0' } });
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

export function downloadFile(filename, content, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function pickFile(accept = '.json,application/json') {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, style: { display: 'none' } });
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      input.remove();
      if (!file) { resolve(null); return; }
      const reader = new FileReader();
      reader.onload = () => resolve({ name: file.name, content: String(reader.result || '') });
      reader.onerror = () => resolve(null);
      reader.readAsText(file);
    });
    document.body.appendChild(input);
    input.click();
  });
}

export function vibrate(pattern = 35) {
  try {
    if (boolSetting('vibration', true) && navigator.vibrate) navigator.vibrate(pattern);
  } catch (e) { /* ignore */ }
}

function boolSetting(key, fallback) {
  try { return !!profiles.get_setting(key, fallback); } catch (e) { return fallback; }
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------
export function parseDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtDate(iso) {
  const d = parseDate(iso);
  if (!d) return String(iso || '').slice(0, 10);
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function fmtDateTime(iso) {
  const d = parseDate(iso);
  if (!d) return String(iso || '').slice(0, 10);
  return `${d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')}`;
}

// ---------------------------------------------------------------------------
// Thème et accessibilité
// ---------------------------------------------------------------------------
export function applyTheme() {
  const root = document.documentElement;
  const dark = !!profiles.get_setting('dark_mode', false);
  const contrast = !!profiles.get_setting('high_contrast', false);
  const dyslexic = !!profiles.get_setting('dyslexic_font', false);
  let scale = Number(profiles.get_setting('text_scale', 1.0));
  if (!Number.isFinite(scale) || scale <= 0) scale = 1.0;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.contrast = contrast ? '1' : '0';
  root.dataset.dyslexic = dyslexic ? '1' : '0';
  root.style.setProperty('--text-scale', String(scale));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0b0f16' : '#eef1f6');
  document.body.classList.toggle('dark-mode', dark);
  return { dark, contrast, dyslexic, scale };
}

export function isDark() {
  return document.documentElement.dataset.theme === 'dark';
}
