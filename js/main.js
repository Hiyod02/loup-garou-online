// Point d'entrée de la version web : démarre l'application, applique le thème,
// débloque l'audio au premier geste et garde l'écran allumé si l'option est active.
import { App } from './app.js';
import { applyTheme } from './ui.js';
import * as profiles from './profiles.js';

let wakeLock = null;

async function applyWakeLock() {
  try {
    if (!('wakeLock' in navigator)) return;
    const wanted = Boolean(profiles.get_setting('keep_screen_on', true));
    if (wanted && !wakeLock && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!wanted && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch (e) { /* API indisponible ou refusée */ }
}

function boot() {
  profiles.configure();
  applyTheme();
  const app = new App();
  window.loupGarouApp = app;

  let unlocked = false;
  document.addEventListener('pointerdown', (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (button && !button.disabled) {
      try { app.audio.sfx('click'); } catch (e) { /* ignoré */ }
    }
    if (unlocked) return;
    unlocked = true;
    try {
      if (profiles.get_setting('music_enabled', true)) {
        const sound = app.audio.current_sound;
        if (!sound || sound.paused) app.audio.play_music('lobby');
      }
    } catch (e) { /* ignoré */ }
    applyWakeLock();
  }, { capture: true, passive: true });

  document.addEventListener('lg-keep-screen', () => { applyWakeLock(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') applyWakeLock();
  });

  // Les choix de voix de synthèse arrivent parfois après le chargement.
  try {
    if (window.speechSynthesis && typeof window.speechSynthesis.getVoices === 'function') {
      window.speechSynthesis.getVoices();
    }
  } catch (e) { /* ignoré */ }

  app.show('home');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
