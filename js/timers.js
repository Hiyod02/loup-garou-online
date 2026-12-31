// Minuteurs de la partie : durées par rôle et minuteur de débat.
import * as profiles from './profiles.js';
import { role_slug } from './roles.js';

export const ROLE_SECONDS = {
  'Voleur': 30, 'Cupidon': 30, 'Salvateur': 25, 'Voyante': 25, 'Loup-Garou': 45,
  'Sorcière': 30, 'Joueur de flûte': 30, 'Chien-Loup': 25, 'Enfant Sauvage': 25,
  'Renard': 25, 'Infect Père des Loups': 25, 'Grand Méchant Loup': 25,
  'Loup-Garou Blanc': 25, 'Comédien': 45, 'Corbeau': 25, 'Pyromane': 25, 'Gitane': 45,
};

export function role_timer_key(role) {
  return 'timer_' + role_slug(role);
}

// Durée du minuteur d'un rôle (0 = aucun minuteur).
export function role_seconds(role) {
  const fallback = ROLE_SECONDS[role] || 0;
  let value = Number.parseInt(profiles.get_setting(role_timer_key(role), fallback), 10);
  if (!Number.isFinite(value)) value = fallback;
  return Math.max(0, Math.min(180, value));
}

export function timers_are_default() {
  return Object.entries(ROLE_SECONDS).every(([role, def]) => role_seconds(role) === def);
}

export function reset_role_seconds() {
  for (const [role, def] of Object.entries(ROLE_SECONDS)) {
    profiles.set_setting(role_timer_key(role), def);
  }
}

export const DISCUSSION_CHOICES = [0, 60, 120, 180, 300];

// Durée du minuteur de débat (0 = désactivé).
export function discussion_seconds_setting() {
  const value = Number.parseInt(profiles.get_setting('discussion_seconds', 120), 10);
  return DISCUSSION_CHOICES.includes(value) ? value : 120;
}

export function discussion_timer_label(seconds) {
  seconds = Math.trunc(Number(seconds) || 0);
  if (seconds <= 0) return 'Désactivé';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (rest) return `${minutes} min ${String(rest).padStart(2, '0')} s`;
  return `${minutes} min`;
}

export function clock_text(seconds) {
  seconds = Math.max(0, Math.trunc(seconds));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
