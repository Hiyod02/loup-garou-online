// Audio du jeu (version web) : musiques d'ambiance et effets sonores.
// Portage de audio.py (Kivy) vers HTMLAudioElement. En l'absence d'Audio
// (tests Node), toutes les lectures sont ignorées sans erreur.
import * as profiles from './profiles.js';

// Liste des fichiers présents dans assets/audio/ (un navigateur ne peut pas
// lister un dossier : la liste est embarquée ici, triée par nom).
export const AUDIO_FILES = [
  'Musique-jour.wav', 'Musique-suspense.mp3', 'Victoire.mp3', 'classic-click.mp3',
  'cloche.wav', 'jour_marche.wav', 'jour_soleil.wav', 'jour_village.wav', 'mort.wav',
  'nuit_brume.wav', 'nuit_loups.wav', 'nuit_lune.wav', 'nuit_orage.wav',
  'nuit_tension.wav', 'nuit_village.wav', 'soiree_accueil.wav', 'soiree_veillee.wav',
  'son_aube.wav', 'son_chouette.wav', 'son_coeur.wav', 'son_endormir.wav',
  'son_erreur.wav', 'son_fanfare.wav', 'son_flute.wav', 'son_loup.wav', 'son_nuit.wav',
  'son_ouverte.wav', 'son_potion.wav', 'son_reveil.wav', 'son_soiree.wav',
  'son_temps.wav', 'son_timer.wav', 'son_tir.wav', 'victoire_loups.wav',
  'victoire_soiree.wav', 'victoire_village.wav', 'vote.wav',
];

export const CLICK_NAMES = ['classic-click.mp3'];
export const VICTORY_SFX_NAMES = ['Victoire.mp3', 'victoire.mp3'];
export const SFX_FILE_NAMES = {
  death: 'mort.wav',
  vote: 'vote.wav',
  bell: 'cloche.wav',
  wake: 'son_reveil.wav',
  sleep: 'son_endormir.wav',
  wolf: 'son_loup.wav',
  seer: 'son_chouette.wav',
  potion: 'son_potion.wav',
  love: 'son_coeur.wav',
  shot: 'son_tir.wav',
  flute: 'son_flute.wav',
  dawn: 'son_aube.wav',
  nightfall: 'son_nuit.wav',
  tick: 'son_timer.wav',
  timeout: 'son_temps.wav',
  fanfare: 'son_fanfare.wav',
  gift: 'son_ouverte.wav',
  error: 'son_erreur.wav',
  soiree: 'son_soiree.wav',
};
export const SFX_NAMES = new Set([...Object.values(SFX_FILE_NAMES), ...CLICK_NAMES]);
export const SOUND_KEYWORDS = ['mort', 'death', 'vote', 'cloche', 'bell'];
export const NIGHT_KEYWORDS = ['nuit', 'night', 'loup', 'suspense', 'ambiance'];
export const DAY_KEYWORDS = ['jour', 'day', 'village'];
export const VICTORY_KEYWORDS = ['victoire', 'victory', 'win'];
export const LOBBY_KEYWORDS = ['soiree', 'veillee', 'accueil', 'lobby'];
export const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg'];

// Son joué quand un rôle se réveille (le narrateur parle en même temps).
export const ROLE_SFX = {
  'Voleur': 'gift',
  'Cupidon': 'love',
  'Salvateur': 'wake',
  'Voyante': 'seer',
  'Loup-Garou': 'wolf',
  'Loup-Garou Blanc': 'wolf',
  'Infect Père des Loups': 'wolf',
  'Grand Méchant Loup': 'wolf',
  'Sorcière': 'potion',
  'Chasseur': 'shot',
  'Petite Fille': 'wake',
  'Joueur de flûte': 'flute',
  'Chien-Loup': 'wolf',
  'Enfant Sauvage': 'wolf',
  'Renard': 'seer',
  'Ange': 'wake',
  'Ancien': 'wake',
  'Comédien': 'gift',
  'Corbeau': 'wake',
  'Pyromane': 'wake',
  'Gitane': 'seer',
  'Bouc Émissaire': 'wake',
  "Montreur d'Ours": 'wake',
};

const hasAudio = () => typeof Audio !== 'undefined';

function clamp01(value, fallback) {
  const n = Number.parseFloat(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

export class AudioManager {
  constructor() {
    this.root = new URL('../assets/audio/', import.meta.url).href;
    this.tracks = { night: [], day: [], victory: [], lobby: [] };
    this.cache = new Map();
    this.current_key = null;
    this.current_name = null;
    this.current_sound = null;
    this.current_mode = null;
    this.discover();
    if (profiles.get_setting('music_enabled', true)) {
      this.play_music('lobby');
    }
  }

  // ---------- découverte des fichiers ----------
  discover() {
    this.tracks = { night: [], day: [], victory: [], lobby: [] };
    const names = [...AUDIO_FILES].sort();
    for (const name of names) {
      const lowerName = name.toLowerCase();
      if (!AUDIO_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) continue;
      if (SFX_NAMES.has(name)) continue;
      const low = name.toLowerCase();
      if (SOUND_KEYWORDS.some((word) => low.includes(word))) {
        // Les effets sonores (mort, vote, cloche) ne sont pas des ambiances.
        continue;
      }
      let bucket;
      if (VICTORY_KEYWORDS.some((word) => low.includes(word))) bucket = 'victory';
      else if (NIGHT_KEYWORDS.some((word) => low.includes(word))) bucket = 'night';
      else if (DAY_KEYWORDS.some((word) => low.includes(word))) bucket = 'day';
      else if (LOBBY_KEYWORDS.some((word) => low.includes(word))) bucket = 'lobby';
      else bucket = 'night';
      this.tracks[bucket].push(name);
    }
    return this.tracks;
  }

  list_themes() {
    this.discover();
    const themes = [];
    for (const bucket of ['night', 'day', 'lobby', 'victory']) {
      for (const name of this.tracks[bucket] || []) {
        if (!themes.includes(name)) themes.push(name);
      }
    }
    return themes;
  }

  _exists(name) {
    return Boolean(name) && AUDIO_FILES.includes(name);
  }

  _url(name) {
    return new URL(name, this.root).href;
  }

  _load_sound(name) {
    if (!hasAudio() || !this._exists(name)) return null;
    if (this.cache.has(name)) return this.cache.get(name);
    let sound = null;
    try {
      sound = new Audio(this._url(name));
      sound.preload = 'auto';
    } catch (error) {
      sound = null;
    }
    this.cache.set(name, sound);
    return sound;
  }

  _first_existing(names) {
    for (const name of names) {
      if (this._exists(name)) return name;
    }
    return null;
  }

  // ---------- musique ----------
  _pick_theme(mode, advance = false) {
    if (!(mode in this.tracks)) mode = 'night';
    const choice = profiles.get_setting('music_theme', '');
    if (choice && this._exists(choice)) return choice;
    const current = this.current_name || '';
    for (const bucket of [mode, 'lobby', 'night', 'day']) {
      const names = (this.tracks[bucket] || []).filter((name) => this._exists(name));
      if (!names.length) continue;
      if (names.includes(current)) {
        if (!advance || names.length === 1) return current;
        return names[(names.indexOf(current) + 1) % names.length];
      }
      return names[Math.floor(Math.random() * names.length)];
    }
    return null;
  }

  _music_volume() {
    return clamp01(profiles.get_setting('music_volume', 0.35), 0.35);
  }

  _is_playing(sound) {
    if (!sound) return false;
    try {
      return !sound.paused && !sound.ended;
    } catch (error) {
      return false;
    }
  }

  play_music(mode = null, fresh = false) {
    if (!this._enabled('music_enabled', true)) {
      this.stop_music();
      return;
    }
    mode = mode in this.tracks ? mode : 'lobby';
    if (!fresh && this.current_mode === mode && this._is_playing(this.current_sound)) {
      try { this.current_sound.volume = this._music_volume(); } catch (error) { /* ignore */ }
      return;
    }
    const name = this._pick_theme(mode, fresh);
    if (!name) {
      this.stop_music();
      return;
    }
    const url = this._url(name);
    if (this.current_key === url && this.current_mode === mode && this._is_playing(this.current_sound)) {
      try { this.current_sound.volume = this._music_volume(); } catch (error) { /* ignore */ }
      return;
    }
    this.stop_music();
    const sound = this._load_sound(name);
    if (!sound) return;
    try {
      sound.loop = true;
      sound.volume = this._music_volume();
      const played = sound.play();
      if (played && typeof played.catch === 'function') played.catch(() => {});
      this.current_key = url;
      this.current_name = name;
      this.current_sound = sound;
      this.current_mode = mode;
    } catch (error) {
      /* lecture impossible : la partie continue sans musique */
    }
  }

  play_victory() {
    this.stop_music();
    const names = (this.tracks.victory || []).filter((name) => this._exists(name));
    if (this._enabled('music_enabled', true) && names.length) {
      const name = names[Math.floor(Math.random() * names.length)];
      const sound = this._load_sound(name);
      if (sound) {
        try {
          sound.loop = false;
          sound.currentTime = 0;
          sound.volume = this._music_volume();
          const played = sound.play();
          if (played && typeof played.catch === 'function') played.catch(() => {});
          this.current_key = this._url(name);
          this.current_name = name;
          this.current_sound = sound;
          this.current_mode = 'victory';
          return;
        } catch (error) {
          /* on retombe sur l'effet de victoire */
        }
      }
    }
    this.sfx('victory');
  }

  stop_music() {
    if (this.current_sound) {
      try {
        this.current_sound.pause();
        this.current_sound.currentTime = 0;
      } catch (error) { /* ignore */ }
    }
    this.current_key = null;
    this.current_name = null;
    this.current_sound = null;
    this.current_mode = null;
  }

  set_music_theme(name) {
    profiles.set_setting('music_theme', name || '');
    this.stop_music();
    this.play_music('lobby');
  }

  // ---------- effets ----------
  _enabled(key, defaultValue = true) {
    return Boolean(profiles.get_setting(key, defaultValue));
  }

  _sfx_volume() {
    return clamp01(profiles.get_setting('sfx_volume', 0.8), 0.8);
  }

  _sfx_name(key) {
    if (key === 'click') return this._first_existing(CLICK_NAMES);
    if (key === 'victory') {
      const name = this._first_existing(VICTORY_SFX_NAMES);
      if (name) return name;
      const victory = this.tracks.victory || [];
      return victory.length ? victory[0] : null;
    }
    if (key in SFX_FILE_NAMES) {
      const name = SFX_FILE_NAMES[key];
      return this._exists(name) ? name : null;
    }
    return null;
  }

  sfx(key) {
    if (!this._enabled('sfx_enabled', true)) return;
    const name = this._sfx_name(key);
    if (!name) return;
    const sound = this._load_sound(name);
    if (!sound) return;
    try {
      sound.pause();
      sound.currentTime = 0;
      sound.loop = false;
      sound.volume = this._sfx_volume();
      const played = sound.play();
      if (played && typeof played.catch === 'function') played.catch(() => {});
    } catch (error) {
      /* ignore */
    }
  }

  role_sfx(role) {
    this.sfx(ROLE_SFX[role] || 'wake');
  }

  // ---------- réglages ----------
  set_music_enabled(enabled) {
    profiles.set_setting('music_enabled', Boolean(enabled));
    if (enabled) this.play_music('lobby');
    else this.stop_music();
  }

  set_sfx_enabled(enabled) {
    profiles.set_setting('sfx_enabled', Boolean(enabled));
  }

  set_music_volume(value) {
    const v = clamp01(value, 0.35);
    profiles.set_setting('music_volume', v);
    if (this.current_sound) {
      try { this.current_sound.volume = v; } catch (error) { /* ignore */ }
    }
  }

  set_sfx_volume(value) {
    const v = clamp01(value, 0.8);
    profiles.set_setting('sfx_volume', v);
  }
}

export default AudioManager;
