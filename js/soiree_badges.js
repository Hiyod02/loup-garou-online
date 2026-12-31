// Bilan de fin de soirée : titres (badges) et textes du résumé.
// Portage JavaScript fidèle de soiree_badges.py.

export const WOLF_ROLES = ["Loup-Garou", "Grand Méchant Loup", "Infect Père des Loups"];
export const WOLF_TEAM = [...WOLF_ROLES, "Loup-Garou Blanc"];
export const SOLO_ROLES = ["Joueur de flûte", "Loup-Garou Blanc", "Ange", "Abominable Sectaire"];
export const WOLVES = new Set(WOLF_TEAM);

export const BADGE_INFO = {
  "survivant": ["Survivant", "Le plus de parties terminées en vie"],
  "detective": ["Meilleur détective", "Loups démasqués grâce à la Voyante et au Renard"],
  "loup_discret": ["Loup le plus discret", "Le loup resté le plus souvent en vie"],
};

const casefold = (s) => String(s).toLowerCase();

function _plural(count, singular, plural = null) {
  if (count <= 1) {
    return singular;
  }
  return plural !== null ? plural : singular + "s";
}

function _camp(role, is_lover) {
  if (is_lover) {
    return "Couple";
  }
  if (WOLF_ROLES.includes(role)) {
    return "Loups-Garous";
  }
  if (SOLO_ROLES.includes(role)) {
    return "Solitaire";
  }
  return "Village";
}

function _match_entries(match) {
  const details = (match.details && typeof match.details === "object" && !Array.isArray(match.details))
    ? match.details : {};
  const extra_players = {};
  for (const player of details.players || []) {
    if (player && typeof player === "object" && player.id) {
      extra_players[player.id] = player;
    }
  }
  const deaths = details.deaths;
  const entries = [];
  for (const row of match.players || []) {
    if (!row || typeof row !== "object" || !row.id) {
      continue;
    }
    const extra = extra_players[row.id] || {};
    const name = row.name || extra.pseudo || "Joueur";
    const role = extra.role || row.role || "";
    let alive;
    if ("alive" in extra) {
      alive = Boolean(extra.alive);
    } else if (Array.isArray(deaths)) {
      alive = !deaths.includes(name);
    } else {
      alive = null;
    }
    entries.push({
      id: row.id,
      name,
      role,
      initial_role: extra.initial_role || role,
      alive,
      won: Boolean(row.won),
      points: Math.trunc(Number(row.points || 0)),
    });
  }
  if (entries.length) {
    return entries;
  }
  for (const [pid, player] of Object.entries(extra_players)) {
    entries.push({
      id: pid,
      name: player.pseudo || "Joueur",
      role: player.role || "",
      initial_role: player.initial_role || player.role || "",
      alive: "alive" in player ? Boolean(player.alive) : null,
      won: false,
      points: 0,
    });
  }
  return entries;
}

function _investigator(entries, role_name) {
  for (const entry of entries) {
    if (entry.role === role_name) {
      return entry;
    }
  }
  for (const entry of entries) {
    if (entry.initial_role === role_name) {
      return entry;
    }
  }
  return null;
}

function _aggregate(matches) {
  const players = {};
  for (const match of matches || []) {
    if (!match || typeof match !== "object") {
      continue;
    }
    const entries = _match_entries(match);
    if (!entries.length) {
      continue;
    }
    const details = (match.details && typeof match.details === "object") ? match.details : {};
    const lovers = new Set((details.lovers || []).map((x) => String(x)));
    const winner = match.winner || "";
    for (const entry of entries) {
      if (!players[entry.id]) {
        players[entry.id] = {
          id: entry.id, name: entry.name, matches: 0, alive: 0,
          wins: 0, points: 0, village_matches: 0, village_wins: 0,
          wolves_found: 0, wolf_matches: 0, wolf_alive: 0,
          wolf_wins: 0,
        };
      }
      const record = players[entry.id];
      record.name = entry.name;
      record.matches += 1;
      if (entry.alive === true) {
        record.alive += 1;
      }
      if (entry.won) {
        record.wins += 1;
      }
      record.points += entry.points;
      const camp = _camp(entry.role, lovers.has(entry.id));
      if (camp === "Village") {
        record.village_matches += 1;
        if (entry.won) {
          record.village_wins += 1;
        }
      }
      if (WOLVES.has(entry.role)) {
        record.wolf_matches += 1;
        if (entry.alive === true) {
          record.wolf_alive += 1;
        }
        const wolf_win = (winner === "Loups-Garous" && WOLF_ROLES.includes(entry.role))
          || (winner === "Loup-Garou Blanc" && entry.role === "Loup-Garou Blanc");
        if (entry.won && wolf_win) {
          record.wolf_wins += 1;
        }
      }
    }
    for (const action of details.journal || []) {
      if (!action || typeof action !== "object") {
        continue;
      }
      const kind = action.action;
      let who = null;
      if (kind === "Voyante" && WOLVES.has(action.result)) {
        who = _investigator(entries, "Voyante");
      } else if (kind === "Renard" && action.result === "loup") {
        who = _investigator(entries, "Renard");
      } else {
        continue;
      }
      if (who !== null) {
        players[who.id].wolves_found += 1;
      }
    }
  }
  return Object.values(players);
}

// Équivalent de min(people, key=...) : compare des tuples (nombres, puis texte).
function _cmpKey(a, b) {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const x = a[i];
    const y = b[i];
    if (x === y) continue;
    if (typeof x === "string" || typeof y === "string") {
      const xs = casefold(x);
      const ys = casefold(y);
      if (xs < ys) return -1;
      if (xs > ys) return 1;
      continue;
    }
    return x < y ? -1 : 1;
  }
  return 0;
}

function _minBy(people, keyFn) {
  let best = people[0];
  let bestKey = keyFn(best);
  for (let i = 1; i < people.length; i++) {
    const candidate = people[i];
    const key = keyFn(candidate);
    if (_cmpKey(key, bestKey) < 0) {
      best = candidate;
      bestKey = key;
    }
  }
  return best;
}

function _badge(key, player, detail) {
  const [title, description] = BADGE_INFO[key];
  return {
    key, title, description,
    player_id: player.id, player_name: player.name,
    detail,
  };
}

function _pick_survivor(people) {
  const best = _minBy(people, (p) => [-p.alive, -p.wins, -p.points, p.name]);
  const alive = best.alive;
  const detail = `A terminé ${alive} ${_plural(alive, "partie")} sur ${best.matches} en vie`;
  return _badge("survivant", best, detail);
}

function _pick_detective(people) {
  const hunters = people.filter((p) => p.wolves_found > 0);
  if (hunters.length) {
    const best = _minBy(hunters, (p) => [-p.wolves_found, -p.village_wins, -p.wins, -p.points, p.name]);
    const found = best.wolves_found;
    const detail = `${found} ${_plural(found, "loup")} ${_plural(found, "démasqué", "démasqués")}`;
    return _badge("detective", best, detail);
  }
  const villagers = people.filter((p) => p.village_matches > 0);
  const pool = villagers.length ? villagers : people;
  const winners = pool.filter((p) => p.village_wins > 0);
  const candidates = winners.length ? winners : pool;
  const best = _minBy(candidates, (p) => [-p.village_wins, -p.wins, -p.points, p.name]);
  let detail;
  if (best.village_wins > 0) {
    const wins = best.village_wins;
    detail = `${wins} ${_plural(wins, "victoire")} avec le village`;
  } else if (best.village_matches > 0) {
    detail = `A défendu le village dans ${best.village_matches} ${_plural(best.village_matches, "partie")}`;
  } else {
    detail = `A joué ${best.matches} ${_plural(best.matches, "partie")}`;
  }
  return _badge("detective", best, detail);
}

function _pick_discreet_wolf(people) {
  const wolves = people.filter((p) => p.wolf_matches > 0);
  if (!wolves.length) {
    return null;
  }
  const best = _minBy(wolves, (p) => [-p.wolf_alive, -p.wolf_wins, -p.wolf_matches, p.name]);
  let detail;
  if (best.wolf_alive > 0) {
    const alive = best.wolf_alive;
    const total = best.wolf_matches;
    detail = `A survécu en loup à ${alive} ${_plural(alive, "partie")} sur ${total}`;
  } else if (best.wolf_wins > 0) {
    const wins = best.wolf_wins;
    detail = `${wins} ${_plural(wins, "victoire")} en loup`;
  } else {
    const total = best.wolf_matches;
    detail = `${total} ${_plural(total, "partie jouée", "parties jouées")} en loup`;
  }
  return _badge("loup_discret", best, detail);
}

export function compute_badges(matches) {
  const people = _aggregate(matches);
  if (!people.length) {
    return [];
  }
  const badges = [_pick_survivor(people), _pick_detective(people)];
  const wolf = _pick_discreet_wolf(people);
  if (wolf) {
    badges.push(wolf);
  }
  return badges;
}

export function announcement_text(name, rows, badges) {
  name = (name || "Soirée").trim() || "Soirée";
  if (!rows || !rows.length) {
    return `La soirée ${name} est terminée. Aucune partie enregistrée.`;
  }
  const parts = [`La soirée ${name} est terminée.`];
  const leader = rows[0];
  const points = Math.trunc(Number(leader.points || 0));
  parts.push(`${leader.name || "Le vainqueur"} remporte le classement `
    + `avec ${points} ${_plural(points, "point")}.`);
  if (rows.length > 1) {
    const second = rows[1];
    const second_points = Math.trunc(Number(second.points || 0));
    parts.push(`${second.name || "Le deuxième"} est deuxième avec `
      + `${second_points} ${_plural(second_points, "point")}.`);
  }
  if (badges && badges.length) {
    parts.push("Les titres de la soirée :");
    for (const badge of badges) {
      parts.push(`${badge.title || "Titre"} : ${badge.player_name || ""}. `
        + `${badge.detail || ""}.`);
    }
  }
  return parts.join(" ");
}

export function share_text(name, rows, badges) {
  name = (name || "Soirée").trim() || "Soirée";
  const lines = [`Bilan de la soirée — ${name}`, ""];
  if (rows && rows.length) {
    lines.push("Classement :");
    rows.forEach((row, index) => {
      const points = Math.trunc(Number(row.points || 0));
      const wins = Math.trunc(Number(row.wins || 0));
      const games = Math.trunc(Number(row.games || 0));
      lines.push(`${index + 1}. ${row.name || "?"} — ${points} ${_plural(points, "point")} `
        + `(${wins} ${_plural(wins, "victoire")} sur ${games} ${_plural(games, "partie")})`);
    });
  } else {
    lines.push("Aucune partie enregistrée.");
  }
  if (badges && badges.length) {
    lines.push("");
    lines.push("Titres :");
    for (const badge of badges) {
      lines.push(`- ${badge.title || "Titre"} : ${badge.player_name || ""} — `
        + `${badge.detail || ""}`);
    }
  }
  return lines.join("\n");
}
