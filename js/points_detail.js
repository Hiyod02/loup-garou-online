// Explication des points gagnés ou perdus par un joueur.
// Portage JavaScript fidèle de points_detail.py.
import * as bareme from './statistics.js';

export function signed(value) {
  value = Math.trunc(Number(value));
  return value > 0 ? `+${value}` : String(value);
}

function _solo_win(role, won, winner) {
  return Boolean(won && winner !== null && winner !== undefined && winner === role
    && bareme.SOLO_WINNERS.includes(role));
}

function _outcome(role, won, winner, initial, is_lover, solo_win) {
  if (initial === "Ange") {
    if (role === "Ange") {
      return won ? "Objectif réussi" : "Objectif manqué";
    }
    if (is_lover && !solo_win) {
      return won ? "Victoire du couple" : "Défaite du couple";
    }
    return won ? "Victoire" : "Objectif manqué";
  }
  if (bareme.SOLO_WINNERS.includes(role) && won && winner === role) {
    return "Objectif réussi";
  }
  if (is_lover && !solo_win) {
    return won ? "Victoire du couple" : "Défaite du couple";
  }
  return won ? "Victoire" : "Défaite";
}

export function explain_player(role, won, points, is_lover = false, winner = null,
                               initial_role = null, infected = false) {
  role = role || "Inconnu";
  let initial = initial_role || role;
  if (initial === "Servante Dévouée" && role !== initial) {
    initial = role;
  }
  won = Boolean(won);
  const solo_win = _solo_win(role, won, winner);
  let label = role;
  let [win_points, loss_points] = bareme.DEFAULT_ROLE_POINTS;

  if (initial === "Ange") {
    if (role === "Ange") {
      [win_points, loss_points] = bareme.ROLE_POINTS["Ange"];
      label = "Ange";
    } else if (is_lover && !solo_win) {
      [win_points, loss_points] = bareme.COUPLE_POINTS;
      label = bareme.COUPLE_LABEL;
    } else {
      win_points = bareme.ANGE_CONVERTED_WIN_POINTS;
      loss_points = bareme.ROLE_POINTS["Ange"][1];
      label = bareme.ANGE_FAILED_LABEL;
    }
  } else if (is_lover && !solo_win) {
    [win_points, loss_points] = bareme.COUPLE_POINTS;
    label = bareme.COUPLE_LABEL;
  } else {
    const key = bareme.bareme_key(role, initial, winner, false, won, infected);
    if (key === bareme.TRANSFORMED_WOLF_LABEL) {
      [win_points, loss_points] = bareme.TRANSFORMED_WOLF_POINTS;
      label = "Loup-Garou (transformé)";
    } else {
      [win_points, loss_points] = bareme.ROLE_POINTS[key] || bareme.DEFAULT_ROLE_POINTS;
      if (role === "Villageois" && initial === "Chien-Loup") {
        label = "Chien-Loup resté villageois";
      } else if (role === "Loup-Garou" && initial === "Voleur" && !infected) {
        label = "Loup-Garou (carte prise par le Voleur)";
      } else if (Object.prototype.hasOwnProperty.call(bareme.ROLE_POINTS, key)) {
        label = key;
      } else {
        label = `${role} (rôle inconnu)`;
      }
    }
  }

  let note;
  if (label === bareme.COUPLE_LABEL) {
    note = `Barème couple : ${signed(win_points)} si les amoureux gagnent, `
      + `${signed(loss_points)} sinon.`;
  } else if (label === "Ange") {
    note = `Barème Ange : ${signed(win_points)} si l'objectif est réussi, `
      + `${signed(loss_points)} en cas d'échec.`;
  } else if (label === bareme.ANGE_FAILED_LABEL) {
    note = `Ange devenu Villageois : ${signed(win_points)} en cas de victoire, `
      + `${signed(loss_points)} en cas de défaite.`;
  } else {
    note = `Barème ${label} : ${signed(win_points)} en cas de victoire, `
      + `${signed(loss_points)} en cas de défaite.`;
  }

  const expected = won ? win_points : loss_points;
  const amount = (points !== null && points !== undefined) ? Math.trunc(Number(points)) : expected;
  return {
    rule: label,
    win: win_points,
    loss: loss_points,
    expected,
    outcome: _outcome(role, won, winner, initial, is_lover, solo_win),
    note,
    points: amount,
  };
}
