// Générateur aléatoire commun (Math.random par défaut, ou graine pour les tests).
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => {
    // mulberry32
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    random: next,
    randint(min, max) { return min + Math.floor(next() * (max - min + 1)); },
    randrange(n) { return Math.floor(next() * n); },
    choice(arr) { return arr[Math.floor(next() * arr.length)]; },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
  };
}

export const defaultRng = {
  random: () => Math.random(),
  randint: (min, max) => min + Math.floor(Math.random() * (max - min + 1)),
  randrange: (n) => Math.floor(Math.random() * n),
  choice: (arr) => arr[Math.floor(Math.random() * arr.length)],
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  },
};
