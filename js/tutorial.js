// Tutoriel du meneur automatique.
// Portage JavaScript fidèle de tutorial.py.
import * as profiles from './profiles.js';

export const STEPS = [
  {
    key: "home", title: "Le téléphone est le meneur",
    text: "Le téléphone appelle les rôles, lance les minuteurs, annonce les morts "
      + "et calcule les points. Tu n'as qu'à suivre les écrans.",
  },
  {
    key: "setup", title: "Préparer la table",
    text: "Choisis le nombre de joueurs ou un groupe enregistré. "
      + "Le téléphone garde les rôles secrets et suit l'ordre officiel de la nuit.",
  },
  {
    key: "names", title: "Les joueurs",
    text: "Entre les pseudos des joueurs. Chaque joueur recevra son rôle en secret, "
      + "un par un, sur le téléphone.",
  },
  {
    key: "roles", title: "La composition",
    text: "Choisis les rôles à la main ou prends un modèle automatique. "
      + "Le téléphone vérifie le nombre de cartes et équilibre la partie.",
  },
  {
    key: "reveal", title: "Distribution secrète",
    text: "Passe le téléphone à chaque joueur. Lui seul regarde sa carte, "
      + "puis appuie sur « Masquer » pour passer au joueur suivant.",
  },
  {
    key: "night", title: "La nuit automatique",
    text: "Le téléphone appelle chaque rôle, affiche le minuteur et choisit au hasard "
      + "si le temps est écoulé. Les joueurs font leur choix directement sur l'écran.",
  },
  {
    key: "day", title: "Le jour et le vote",
    text: "Le téléphone annonce les éliminations de la nuit, lance le vote du village "
      + "et prévient le Chasseur quand il doit tirer.",
  },
  {
    key: "victory", title: "Fin de partie",
    text: "Le téléphone affiche les gagnants, enregistre les points et propose "
      + "la partie suivante, avec un classement cumulé en mode soirée.",
  },
];

const _BY_KEY = {};
STEPS.forEach((step, index) => { _BY_KEY[step.key] = index; });

export function enabled() {
  try {
    return Boolean(profiles.get_setting("tutorial_enabled", true));
  } catch (e) {
    return false;
  }
}

export function set_enabled(value) {
  try {
    profiles.set_setting("tutorial_enabled", Boolean(value));
  } catch (e) {
    // réglage facultatif : on ignore une erreur de stockage
  }
}

export function seen() {
  let value;
  try {
    value = profiles.get_setting("tutorial_seen", {});
  } catch (e) {
    return {};
  }
  return (value && typeof value === "object" && !Array.isArray(value)) ? value : {};
}

export function should_show(key) {
  return enabled() && key in _BY_KEY && !seen()[key];
}

export function mark_seen(key) {
  if (!(key in _BY_KEY)) {
    return;
  }
  const data = { ...seen() };
  data[key] = true;
  try {
    profiles.set_setting("tutorial_seen", data);
  } catch (e) {
    // ignoré
  }
}

export function reset() {
  try {
    profiles.set_setting("tutorial_seen", {});
  } catch (e) {
    // ignoré
  }
}

export function step_for(key) {
  if (!(key in _BY_KEY)) {
    return null;
  }
  const step = STEPS[_BY_KEY[key]];
  return {
    key, title: step.title, text: step.text,
    number: _BY_KEY[key] + 1, total: STEPS.length,
  };
}

export function count() {
  return STEPS.length;
}
