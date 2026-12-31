// Textes de narration et synthèse vocale du navigateur (Web Speech API).
// Portage de narration.py : les textes français sont identiques.
import * as profiles from './profiles.js';
import * as soiree_badges from './soiree_badges.js';

export const ROLE_WAKE = {
  'Voleur': 'Le voleur se réveille.',
  'Cupidon': 'Cupidon se réveille.',
  'Salvateur': 'Le salvateur se réveille.',
  'Voyante': 'La voyante se réveille.',
  'Loup-Garou': 'Les loups-garous se réveillent.',
  'Sorcière': 'La sorcière se réveille.',
  'Chasseur': 'Le chasseur se réveille.',
  'Petite Fille': 'La petite fille se réveille.',
  'Joueur de flûte': 'Le joueur de flûte se réveille.',
  'Villageois': 'Les villageois se réveillent.',
  'Ancien': "L'ancien se réveille.",
  'Idiot du Village': "L'idiot du village se réveille.",
  'Renard': 'Le renard se réveille.',
  'Loup-Garou Blanc': 'Le loup-garou blanc se réveille.',
  'Ange': "L'ange se réveille.",
  'Grand Méchant Loup': 'Le grand méchant loup se réveille.',
  'Infect Père des Loups': "L'infect père des loups se réveille.",
  'Chien-Loup': 'Le chien-loup se réveille.',
  'Enfant Sauvage': "L'enfant sauvage se réveille.",
  'Comédien': 'Le comédien se réveille.',
  'Corbeau': 'Le corbeau se réveille.',
  'Pyromane': 'Le pyromane se réveille.',
  'Gitane': 'La gitane se réveille.',
  'Bouc Émissaire': 'Le bouc émissaire se réveille.',
  "Montreur d'Ours": "Le montreur d'ours se réveille.",
  'Deux Sœurs': 'Les deux sœurs se réveillent.',
  'Trois Frères': 'Les trois frères se réveillent.',
  'Juge Bègue': 'Le juge bègue se réveille.',
  'Chevalier à l\'Épée Rouillée': "Le chevalier à l'épée rouillée se réveille.",
  'Servante Dévouée': 'La servante dévouée se réveille.',
  'Abominable Sectaire': "L'abominable sectaire se réveille.",
  'Garde Champêtre': 'Le garde champêtre se réveille.',
  'Villageois-Villageois': 'Le villageois se réveille.',
};

export const ROLE_PROMPTS = {
  'Voleur': 'Regarde les deux cartes centrales et choisis.',
  'Cupidon': 'Désigne deux joueurs à unir.',
  'Salvateur': 'Choisis un joueur à protéger.',
  'Voyante': 'Choisis un joueur à observer.',
  'Loup-Garou': 'Choisissez votre victime.',
  'Sorcière': 'Choisis si tu utilises une potion.',
  'Chasseur': 'Choisis un joueur à éliminer, ou ne tire pas.',
  'Petite Fille': 'Tu peux espionner les loups-garous.',
  'Joueur de flûte': 'Charme deux joueurs.',
  'Chien-Loup': 'Choisis ton camp pour toute la partie.',
  'Enfant Sauvage': 'Choisis ton modèle.',
  'Renard': 'Choisis le joueur central du groupe à flairer.',
  'Loup-Garou Blanc': 'Choisis un autre loup à éliminer.',
  'Infect Père des Loups': "Choisis d'infecter la victime ou non.",
  'Grand Méchant Loup': 'Choisis une seconde victime.',
  'Comédien': 'Choisis une carte de pouvoir à utiliser, ou passe.',
  'Corbeau': 'Désigne un joueur à accuser, ou passe.',
  'Pyromane': 'Désigne une maison à brûler, ou passe.',
  'Gitane': 'Choisis une carte Spiritisme, une question et un Spirite.',
};

export const ROLE_SLEEP = {
  'Voleur': 'Le voleur se rendort.',
  'Cupidon': 'Cupidon se rendort.',
  'Salvateur': 'Le salvateur se rendort.',
  'Voyante': 'La voyante se rendort.',
  'Loup-Garou': 'Les loups-garous se rendorment.',
  'Sorcière': 'La sorcière se rendort.',
  'Chasseur': 'Le chasseur se rendort.',
  'Petite Fille': 'La petite fille se rendort.',
  'Joueur de flûte': 'Le joueur de flûte se rendort.',
  'Villageois': 'Les villageois se rendorment.',
  'Ancien': "L'ancien se rendort.",
  'Idiot du Village': "L'idiot du village se rendort.",
  'Renard': 'Le renard se rendort.',
  'Loup-Garou Blanc': 'Le loup-garou blanc se rendort.',
  'Ange': "L'ange se rendort.",
  'Grand Méchant Loup': 'Le grand méchant loup se rendort.',
  'Infect Père des Loups': "L'infect père des loups se rendort.",
  'Chien-Loup': 'Le chien-loup se rendort.',
  'Enfant Sauvage': "L'enfant sauvage se rendort.",
  'Comédien': 'Le comédien se rendort.',
  'Corbeau': 'Le corbeau se rendort.',
  'Pyromane': 'Le pyromane se rendort.',
  'Gitane': 'La gitane se rendort.',
  'Bouc Émissaire': 'Le bouc émissaire se rendort.',
  "Montreur d'Ours": "Le montreur d'ours se rendort.",
  'Deux Sœurs': 'Les deux sœurs se rendorment.',
  'Trois Frères': 'Les trois frères se rendorment.',
  'Juge Bègue': 'Le juge bègue se rendort.',
  'Chevalier à l\'Épée Rouillée': "Le chevalier à l'épée rouillée se rendort.",
  'Servante Dévouée': 'La servante dévouée se rendort.',
  'Abominable Sectaire': "L'abominable sectaire se rendort.",
  'Garde Champêtre': 'Le garde champêtre se rendort.',
  'Villageois-Villageois': 'Le villageois se rendort.',
};

export class Narrator {
  constructor() {
    this.pending_queue = [];
  }

  // ---------- réglages ----------
  voice_volume() {
    let value = profiles.get_setting('narrator_volume', null);
    if (value === null || value === undefined) {
      const legacy = Number.parseFloat(profiles.get_setting('voice_volume', 1.0));
      value = (Number.isFinite(legacy) ? legacy : 1.0) * 100.0;
    }
    const n = Number.parseFloat(value);
    if (!Number.isFinite(n)) return 1.0;
    return Math.max(0.0, Math.min(1.0, n / 100.0));
  }

  speech_rate() {
    let value = Number.parseFloat(profiles.get_setting('narrator_speed', 50));
    if (!Number.isFinite(value)) value = 50.0;
    value = Math.max(0.0, Math.min(100.0, value));
    return 0.5 + value / 100.0;
  }

  _synth() {
    if (typeof window === 'undefined' || !window.speechSynthesis
        || typeof window.SpeechSynthesisUtterance === 'undefined') {
      return null;
    }
    return window.speechSynthesis;
  }

  set_voice(name) {
    try { profiles.set_setting('narrator_voice', String(name || '')); } catch (error) { /* ignoré */ }
  }

  set_rate() {
    // La vitesse est relue depuis les réglages à chaque phrase.
    return this.speech_rate();
  }

  list_voices() {
    const synth = this._synth();
    if (!synth) return [];
    try {
      return (synth.getVoices() || [])
        .filter((v) => (v.lang || '').toLowerCase().startsWith('fr'))
        .map((v) => ({ name: v.name, label: `${v.name} (${v.lang})` }));
    } catch (error) {
      return [];
    }
  }

  voice_label(name) {
    if (!name) return 'Automatique';
    return name;
  }

  stop() {
    try {
      const synth = this._synth();
      if (synth) synth.cancel();
    } catch (error) { /* ignoré */ }
  }

  _pick_voice(synth) {
    try {
      if (!synth) return null;
      const voices = synth.getVoices() || [];
      const wanted = profiles.get_setting('narrator_voice', '') || '';
      if (wanted) {
        const exact = voices.find((v) => v.name === wanted);
        if (exact) return exact;
      }
      const french = voices.filter((v) => (v.lang || '').toLowerCase().startsWith('fr'));
      if (!french.length) return null;
      return french.find((v) => (v.lang || '').toLowerCase() === 'fr-fr') || french[0];
    } catch (error) {
      return null;
    }
  }

  say(text, privateMessage = false) {
    if (privateMessage || !profiles.get_setting('voice', true)) return text;
    const synth = this._synth();
    if (!synth) return text;
    try {
      const Utterance = window.SpeechSynthesisUtterance;
      const utterance = new Utterance(String(text));
      utterance.lang = 'fr-FR';
      utterance.volume = this.voice_volume();
      utterance.rate = this.speech_rate();
      const voice = this._pick_voice(synth);
      if (voice) utterance.voice = voice;
      synth.cancel();
      synth.speak(utterance);
    } catch (error) {
      /* la voix est indisponible : le texte reste affiché à l'écran */
    }
    return text;
  }

  // ---------- textes de partie ----------
  night_start() {
    return this.say('La nuit tombe sur le village. Tout le monde ferme les yeux.');
  }

  wake(role) {
    let text = ROLE_WAKE[role] || `Le rôle ${role} se réveille.`;
    const prompt = ROLE_PROMPTS[role];
    if (prompt) text = `${text} ${prompt}`;
    return this.say(text);
  }

  sleep(role) {
    return this.say(ROLE_SLEEP[role] || `Le rôle ${role} se rendort.`);
  }

  lovers_reveal() {
    this.say('Tout le monde se réveille pour découvrir les deux amoureux.');
    return this.say('Tout le monde se rendort.');
  }

  night_end() {
    return this.say('La nuit est terminée. Le village va se réveiller.');
  }

  village_wakes() {
    return this.say('Le jour se lève sur le village.');
  }

  morning(deaths, game = null) {
    if (!deaths || !deaths.length) {
      return this.say("Cette nuit, personne n'a été éliminé.");
    }
    if (deaths.length === 1) this.say('Cette nuit, un habitant a perdu la vie.');
    else this.say('Cette nuit, plusieurs habitants ont perdu la vie.');
    if (game) {
      for (const name of deaths) {
        try {
          const role = typeof game.death_role_label === 'function'
            ? game.death_role_label(name)
            : game.player(name).role;
          if (role) this.announce_role(name, role);
          else this.say(`${name} a été éliminé.`);
        } catch (error) {
          /* joueur introuvable : on continue l'annonce */
        }
      }
    }
    return deaths;
  }

  announce_role(name, role) {
    return this.say(`${name}, qui était ${role}, a été éliminé.`);
  }

  vote_start() {
    return this.say('Le village doit maintenant désigner un suspect.');
  }

  vote_end() {
    return this.say('Le vote est terminé.');
  }

  hunter_prompt() {
    return this.say('Le chasseur peut utiliser son dernier pouvoir et éliminer un joueur.');
  }

  hunter_done() {
    return this.say("Le pouvoir du chasseur a été utilisé.");
  }

  soiree_summary(name, rows, badges) {
    return this.say(soiree_badges.announcement_text(name, rows, badges));
  }

  announce_winner(winner) {
    const phrases = {
      'Village': 'Les villageois ont triomphé. Le village est sauvé !',
      'Loups-Garous': 'Les loups-garous ont remporté la partie. Le village est tombé.',
      'Amoureux': "L'amour a triomphé. Le couple remporte la partie !",
      'Joueur de flûte': 'Le joueur de flûte a charmé tout le village. Il gagne seul !',
      'Loup-Garou Blanc': 'Le loup-garou blanc est le dernier survivant. Il gagne seul !',
      'Ange': "L'ange a été éliminé au premier tour. Il gagne seul !",
      'Abominable Sectaire': "L'abominable sectaire a éliminé tous ceux qu'il détestait. Il gagne seul !",
      'Aucun': "Il n'y a aucun survivant. Aucun camp ne remporte la victoire.",
    };
    return this.say(phrases[winner] || `Victoire du camp ${winner}.`);
  }
}

export default Narrator;
