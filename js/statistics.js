// Barème des points et calcul du résultat d'une partie.
// Portage JavaScript fidèle de statistics.py (version 1.0.0.8).

export const DEFAULT_ROLE_POINTS = [5, -3];
export const COUPLE_POINTS = [30, 0];
export const TRANSFORMED_WOLF_LABEL = "Loup-Garou (transformé)";
export const TRANSFORMED_WOLF_POINTS = [6, -1];
export const ANGE_CONVERTED_WIN_POINTS = 6;

export const ROLE_POINTS = {
  "Villageois": [6, -1],
  "Voleur": [5, -1],
  "Voyante": [5, -1],
  "Sorcière": [5, -1],
  "Chasseur": [5, -1],
  "Cupidon": [5, -1],
  "Salvateur": [5, -1],
  "Petite Fille": [6, -1],
  "Ancien": [6, -1],
  "Idiot du Village": [6, -1],
  "Renard": [6, -1],
  "Loup-Garou": [3, -1],
  "Grand Méchant Loup": [3, -1],
  "Infect Père des Loups": [3, -1],
  "Enfant Sauvage": [8, -1],
  "Chien-Loup": [7, -1],
  "Joueur de flûte": [3, 0],
  "Loup-Garou Blanc": [9, 0],
  "Ange": [13, -4],
  "Bouc Émissaire": [6, -1],
  "Corbeau": [5, -1],
  "Pyromane": [5, -1],
  "Montreur d'Ours": [6, -1],
  "Gitane": [5, -1],
  "Deux Sœurs": [6, -1],
  "Trois Frères": [6, -1],
  "Juge Bègue": [6, -1],
  "Chevalier à l'Épée Rouillée": [6, -1],
  "Comédien": [5, -1],
  "Servante Dévouée": [5, -1],
  "Garde Champêtre": [6, -1],
  "Villageois-Villageois": [6, -1],
  "Abominable Sectaire": [13, -4],
};

export const SOLO_WINNERS = ["Joueur de flûte", "Loup-Garou Blanc", "Ange", "Abominable Sectaire"];

export const COUPLE_LABEL = "Amoureux (couple)";
export const ANGE_LABEL = "Ange";
export const ANGE_FAILED_LABEL = "Ange (objectif manqué)";

function _solo_win(role, won, winner) {
  return Boolean(won && winner !== null && winner !== undefined && winner === role
    && SOLO_WINNERS.includes(role));
}

export function bareme_key(role, initial_role = null, winner = null, is_lover = false, won = false,
                           infected = false) {
  const initial = initial_role || role;
  if (is_lover && !_solo_win(role, won, winner)) {
    return COUPLE_LABEL;
  }
  // La Servante Dévouée qui prend un rôle suit le barème de son nouveau rôle.
  let base = initial;
  if (base === "Servante Dévouée" && role !== base) {
    base = role;
  }
  if (base === "Ange") {
    return role === "Ange" ? ANGE_LABEL : ANGE_FAILED_LABEL;
  }
  if (role === "Loup-Garou" && base !== "Loup-Garou") {
    if (base === "Voleur" && !infected) {
      return "Loup-Garou";
    }
    return TRANSFORMED_WOLF_LABEL;
  }
  if (role === "Villageois" && base === "Chien-Loup") {
    return "Chien-Loup";
  }
  return role;
}

export function points_for(role, won, is_lover = false, winner = null, initial_role = null,
                           infected = false) {
  let initial = initial_role || role;
  if (initial === "Servante Dévouée" && role !== initial) {
    initial = role;
  }
  const solo_win = _solo_win(role, won, winner);
  let win_points;
  let loss_points;
  if (initial === "Ange") {
    if (role === "Ange") {
      [win_points, loss_points] = ROLE_POINTS["Ange"];
    } else if (is_lover && !solo_win) {
      [win_points, loss_points] = COUPLE_POINTS;
    } else {
      win_points = ANGE_CONVERTED_WIN_POINTS;
      loss_points = ROLE_POINTS["Ange"][1];
    }
    return won ? win_points : loss_points;
  }
  if (is_lover && !solo_win) {
    [win_points, loss_points] = COUPLE_POINTS;
  } else {
    const key = bareme_key(role, initial, winner, false, won, infected);
    if (key === TRANSFORMED_WOLF_LABEL) {
      [win_points, loss_points] = TRANSFORMED_WOLF_POINTS;
    } else {
      [win_points, loss_points] = ROLE_POINTS[key] || DEFAULT_ROLE_POINTS;
    }
  }
  return won ? win_points : loss_points;
}

export function camp_won(camp, winner, role = null) {
  // Un rôle solitaire garde sa propre victoire même s'il est amoureux.
  if (SOLO_WINNERS.includes(role) && winner === role) {
    return true;
  }
  if (camp === "Couple") {
    return winner === "Amoureux";
  }
  if (camp === "Solitaire") {
    if (role !== null && role !== undefined) {
      return winner === role;
    }
    return SOLO_WINNERS.includes(winner);
  }
  return camp === winner;
}
