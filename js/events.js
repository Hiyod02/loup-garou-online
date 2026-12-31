// Extension « Nouvelle Lune » : les 36 cartes Événement.
// Portage fidèle de events.py (textes officiels, types de lune, effets).
import { defaultRng } from './random.js';

export const MOON_LABELS = {
  "pleine": "Pleine Lune",
  "croissant": "Premier Croissant",
  "nouvelle": "Nouvelle Lune"
};

export const TIMING_LABELS = {
  "immediat": "Effet immédiat",
  "differe": "Effet différé",
  "permanent": "Effet permanent"
};

export const SPIRIT_CARDS = {
  1: [
    "Suis-je un simple villageois ?",
    "Un des Loups-Garous est-il le capitaine ?",
    "Un des Loups-Garous vit-il dans le lieu où nous jouons ?",
    "Un des Loups-Garous est-il fumeur ?",
  ],
  2: [
    "Un des Loups-Garous porte-t-il un jean ?",
    "Un des Loups-Garous porte-t-il un haut noir ?",
    "Les Loups-Garous en vie sont-ils tous des hommes ?",
    "Les Loups-Garous en vie sont-ils toutes des femmes ?",
  ],
  3: [
    "La Voyante a-t-elle découvert au moins un Loup-Garou ?",
    "Certains Loups-Garous sont-ils voisins ?",
    "Un Loup-Garou porte-t-il au moins un bijou visible ?",
    "Suis-je un Loup-Garou ?",
  ],
  4: [
    "Les 2 joueurs que je vais désigner sont-ils du même camp ?",
    "Un Loup-Garou au moins porte-t-il des lunettes ?",
    "La Sorcière est-elle un homme ?",
    "Le Capitaine est-il un simple villageois ?",
  ],
  5: [
    "Un des Loups-Garous est-il un homme ?",
    "Un des Loups-Garous est-il une femme ?",
    "Un des 2 voisins du joueur que je désigne est-il un Loup-Garou ?",
    "Le joueur que je désigne est-il simple villageois ?",
  ],
};

export const SPIRIT_TEXT = "Le village invoque l'esprit de la première victime des Loups-Garous. Le joueur situé à gauche du dernier éliminé devient Spirite. Les villageois se tiennent par la main. Le Spirite lit les 4 questions de la carte à voix haute, puis pose une seule des questions au premier joueur éliminé. Le défunt répond par oui ou non, sans mentir.";

export const EVENT_CARDS = [
  {
      id: "bal_du_samedi_soir",
      name: "Bal du samedi soir",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: true,
      text: "Ce soir, les jeunes du village vont danser et ne rentrent qu'à l'aube. Chacun donne son âge ; la moitié la plus jeune du village forme le clan des danseurs. Les danseurs ne participent ni aux débats, ni aux votes. Les « vieux » ne peuvent pas voter contre eux. Les « jeunes » ne peuvent ni dévorer s'ils sont Loups-Garous, ni être dévorés par les Loups-Garous.",
  },
  {
      id: "bonnes_manieres",
      name: "Bonnes manières",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: true,
      text: "Vous êtes des villageois courtois ; il est interdit de couper la parole. Chacun parle à tour de rôle sous la surveillance du meneur. Tout joueur qui ne respecte pas cette règle perd son droit de vote pour ce tour.",
  },
  {
      id: "cauchemar",
      name: "Cauchemar",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: true,
      text: "Une personne du village apparaît dans vos rêves sous les traits d'un lycanthrope assassin. Tout de suite au réveil, sans discussion, en commençant par le voisin de gauche du dernier éliminé, chaque joueur accuse un villageois. Le ou les villageois les plus cités sont éliminés. Cet événement remplace le vote du jour.",
  },
  {
      id: "chatiment",
      name: "Châtiment",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: true,
      text: "Pour lui faire payer sa disparition, le dernier éliminé désigne un joueur. Ce joueur est éliminé, sauf si au moins deux personnes témoignent de sa probité. Les témoins viennent l'embrasser sur la joue. Si personne ne vient, le condamné peut lancer un appel pour susciter les baisers.",
  },
  {
      id: "cueillette_sylvestre",
      name: "Cueillette sylvestre",
      moon: "pleine",
      timing: "immediat",
      auto: true,
      manual: true,
      text: "Toutes les joueuses partent dans la forêt cueillir des plantes indispensables à la sorcière. Elles rentrent au coucher du soleil. Elles ne participent ni aux débats, ni aux votes. On ne peut pas voter contre elles. La sorcière reçoit une potion supplémentaire (au choix) juste avant la nuit.",
  },
  {
      id: "deluge",
      name: "Déluge",
      moon: "pleine",
      timing: "immediat",
      auto: true,
      manual: true,
      text: "Un déluge transforme Thiercelieux en village lacustre. Les joueuses se réfugient dans l'église, les joueurs à l'auberge. Le vote est supprimé. La nuit suivante, les Loups-Garous dévorent obligatoirement dans le bâtiment où ils se sont réfugiés. Il peut donc y avoir 2 victimes. Cette carte ne s'applique que s'il reste au moins 6 joueurs.",
  },
  {
      id: "eclipse",
      name: "Éclipse",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: true,
      text: "Ce matin, tout Thiercelieux est mal « luné ». Les joueurs se retournent, dos au centre du cercle, et débattent sans se regarder. Le meneur retire le droit de vote aux contrevenants. Les joueurs reprennent leur position normale au moment du vote.",
  },
  {
      id: "fin_des_moissons",
      name: "Fin des moissons",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: false,
      text: "Tout le monde est un peu fatigué ; il ne se passe rien de particulier. C'est un tour normal, sauf si le meneur décide d'appliquer la variante « Fête de la moisson ».",
  },
  {
      id: "grande_mefiance",
      name: "Grande Méfiance",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: true,
      text: "Un grand vent de méfiance s'abat sur le village. Chaque joueur a 2 voix pour désigner ses 2 « amis préférés ». Les votes se font en même temps, avec les 2 mains, au top du meneur. Les joueurs qui n'ont reçu aucun vote sont éliminés. Cet événement remplace le vote du jour.",
  },
  {
      id: "jour_des_fous",
      name: "Jour des Fous",
      moon: "pleine",
      timing: "immediat",
      auto: true,
      manual: true,
      text: "Certains personnages échangent leur pouvoir : Sorcière et Voyante, Chasseur et Petite Fille, Salvateur et Ancien. Les Amoureux se détestent et votent obligatoirement l'un contre l'autre. Ce tour-là, si l'un des Amoureux meurt, l'autre reste en vie puisqu'ils ne s'aiment plus. Tout redevient normal le lendemain matin.",
  },
  {
      id: "miraculée",
      name: "Miraculée",
      moon: "pleine",
      timing: "immediat",
      auto: true,
      manual: false,
      text: "La dernière victime des Loups-Garous n'est pas vraiment éliminée. Elle s'est évanouie de peur devant les lycanthropes, qui l'ont épargnée. Elle revient immédiatement dans la partie, mais en tant que Simple Villageois.",
  },
  {
      id: "ni_moi_ni_loup",
      name: "Ni moi - ni loup",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: true,
      text: "Par superstition, les villageois ne prononcent plus les mots « loup » ou « moi ». Tout joueur qui prononce l'un de ces mots perd sa ou ses voix pour le vote à venir.",
  },
  {
      id: "pacte_avec_le_diable",
      name: "Pacte avec le Diable",
      moon: "pleine",
      timing: "immediat",
      auto: true,
      manual: true,
      text: "Après le verdict du village, le condamné peut faire un pacte avec le diable. Il n'est alors pas éliminé par ce vote. Mais s'il appartient au camp des vaincus à la fin de la partie, il est exclu de la partie suivante. C'est la dette qu'il paie au diable.",
  },
  {
      id: "pile_ou_face",
      name: "Pile ou Face",
      moon: "pleine",
      timing: "immediat",
      auto: true,
      manual: false,
      text: "Le village rend hommage à Hervé le Borgne. Après le verdict, le meneur tire à pile ou face la grâce du condamné. Pile : le village libère le condamné, qui crie « Grand merci oh ! Hervé ». Face : le condamné est éliminé et crie « Je t'abhorre oh ! Hervé ».",
  },
  {
      id: "qui_va_a_la_chasse",
      name: "Qui va à la chasse...",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: true,
      text: "Les joueurs masculins partent à la chasse dans la forêt et ne rentrent qu'à l'aube. Ils ne participent ni aux débats, ni aux votes. Les joueuses ne peuvent pas voter contre eux. Ils ne peuvent ni dévorer s'ils sont Loups-Garous, ni être dévorés par les Loups-Garous.",
  },
  {
      id: "radieux_dimanche",
      name: "Radieux dimanche",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: false,
      text: "Tout le monde profite du soleil ; il ne se passe rien de particulier. C'est un tour normal, sauf si le meneur décide d'appliquer la variante « Fascination lycanthropique ».",
  },
  {
      id: "repas_des_anciens",
      name: "Repas des anciens",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: true,
      text: "Les anciens passent la journée au banquet du village voisin et ne rentrent qu'au coucher du soleil. Chacun donne son âge ; la moitié la plus âgée du village forme le clan des anciens. Jusqu'à leur retour, ils ne participent ni aux débats, ni aux votes. Les « jeunes » ne peuvent pas voter contre eux.",
  },
  {
      id: "saint_philippe",
      name: "Saint Philippe",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: true,
      text: "En mémoire de Philippe le Boiteux, le village élit un vrai Capitaine. Si le village a déjà un Capitaine, il est destitué et un nouveau est élu. Le nouveau Capitaine prête serment : « La voie de Philippe je suivrai, et le village protégerai ».",
  },
  {
      id: "sombre_lundi",
      name: "Sombre lundi",
      moon: "pleine",
      timing: "immediat",
      auto: false,
      manual: false,
      text: "C'est une triste journée sans histoire ; il ne se passe rien de particulier. C'est un tour normal, sauf si le meneur décide d'appliquer la variante « En tout cas c'est sûrement pas lui ! ».",
  },
  {
      id: "spiritisme_1",
      name: "Spiritisme (1)",
      moon: "pleine",
      timing: "immediat",
      auto: true,
      manual: true,
      text: "Le village invoque l'esprit de la première victime des Loups-Garous. Le joueur situé à gauche du dernier éliminé devient Spirite. Les villageois se tiennent par la main. Le Spirite lit les 4 questions de la carte à voix haute, puis pose une seule des questions au premier joueur éliminé. Le défunt répond par oui ou non, sans mentir.",
      questions: [
        "Suis-je un simple villageois ?",
        "Un des Loups-Garous est-il le capitaine ?",
        "Un des Loups-Garous vit-il dans le lieu où nous jouons ?",
        "Un des Loups-Garous est-il fumeur ?",
      ],
      spirit: 1,
  },
  {
      id: "spiritisme_2",
      name: "Spiritisme (2)",
      moon: "pleine",
      timing: "immediat",
      auto: true,
      manual: true,
      text: "Le village invoque l'esprit de la première victime des Loups-Garous. Le joueur situé à gauche du dernier éliminé devient Spirite. Les villageois se tiennent par la main. Le Spirite lit les 4 questions de la carte à voix haute, puis pose une seule des questions au premier joueur éliminé. Le défunt répond par oui ou non, sans mentir.",
      questions: [
        "Un des Loups-Garous porte-t-il un jean ?",
        "Un des Loups-Garous porte-t-il un haut noir ?",
        "Les Loups-Garous en vie sont-ils tous des hommes ?",
        "Les Loups-Garous en vie sont-ils toutes des femmes ?",
      ],
      spirit: 2,
  },
  {
      id: "spiritisme_3",
      name: "Spiritisme (3)",
      moon: "pleine",
      timing: "immediat",
      auto: true,
      manual: true,
      text: "Le village invoque l'esprit de la première victime des Loups-Garous. Le joueur situé à gauche du dernier éliminé devient Spirite. Les villageois se tiennent par la main. Le Spirite lit les 4 questions de la carte à voix haute, puis pose une seule des questions au premier joueur éliminé. Le défunt répond par oui ou non, sans mentir.",
      questions: [
        "La Voyante a-t-elle découvert au moins un Loup-Garou ?",
        "Certains Loups-Garous sont-ils voisins ?",
        "Un Loup-Garou porte-t-il au moins un bijou visible ?",
        "Suis-je un Loup-Garou ?",
      ],
      spirit: 3,
  },
  {
      id: "spiritisme_4",
      name: "Spiritisme (4)",
      moon: "pleine",
      timing: "immediat",
      auto: true,
      manual: true,
      text: "Le village invoque l'esprit de la première victime des Loups-Garous. Le joueur situé à gauche du dernier éliminé devient Spirite. Les villageois se tiennent par la main. Le Spirite lit les 4 questions de la carte à voix haute, puis pose une seule des questions au premier joueur éliminé. Le défunt répond par oui ou non, sans mentir.",
      questions: [
        "Les 2 joueurs que je vais désigner sont-ils du même camp ?",
        "Un Loup-Garou au moins porte-t-il des lunettes ?",
        "La Sorcière est-elle un homme ?",
        "Le Capitaine est-il un simple villageois ?",
      ],
      spirit: 4,
  },
  {
      id: "spiritisme_5",
      name: "Spiritisme (5)",
      moon: "pleine",
      timing: "immediat",
      auto: true,
      manual: true,
      text: "Le village invoque l'esprit de la première victime des Loups-Garous. Le joueur situé à gauche du dernier éliminé devient Spirite. Les villageois se tiennent par la main. Le Spirite lit les 4 questions de la carte à voix haute, puis pose une seule des questions au premier joueur éliminé. Le défunt répond par oui ou non, sans mentir.",
      questions: [
        "Un des Loups-Garous est-il un homme ?",
        "Un des Loups-Garous est-il une femme ?",
        "Un des 2 voisins du joueur que je désigne est-il un Loup-Garou ?",
        "Le joueur que je désigne est-il simple villageois ?",
      ],
      spirit: 5,
  },
  {
      id: "enthousiasme",
      name: "Enthousiasme",
      moon: "croissant",
      timing: "differe",
      auto: true,
      manual: false,
      text: "Si le prochain joueur éliminé par le village est un Loup-Garou, le village, ravi, vote une seconde fois. Le second vote se déroule immédiatement et sans concertation pour éliminer un deuxième suspect.",
  },
  {
      id: "influences",
      name: "Influences",
      moon: "croissant",
      timing: "differe",
      auto: false,
      manual: true,
      text: "Le prochain vote se fait à tour de rôle. Le dernier éliminé choisit le premier votant. Le premier votant désigne un joueur et laisse le bras pointé. Son voisin de gauche fait de même, et ainsi de suite. Le résultat est compté comme d'habitude.",
  },
  {
      id: "le_petiot",
      name: "Le Petiot",
      moon: "croissant",
      timing: "differe",
      auto: false,
      manual: true,
      text: "Le ou la plus jeune du village devient le Petiot et part chercher de l'aide au village voisin. Il va dans une autre pièce. Il ne participe ni aux débats, ni aux votes, et ne peut pas être dévoré. On le rappelle le lendemain matin ; son vote vaut alors triple.",
  },
  {
      id: "le_spectre",
      name: "Le Spectre",
      moon: "croissant",
      timing: "differe",
      auto: true,
      manual: true,
      text: "Discrètement touché par le meneur, le prochain joueur désigné par les Loups-Garous ouvre les yeux. Les Loups-Garous gardent les yeux ouverts. Il devient Loup-Garou et désigne un des anciens Loups-Garous, qui est éliminé immédiatement. Le meneur échange les cartes avant de réveiller le village.",
  },
  {
      id: "mecontentement",
      name: "Mécontentement",
      moon: "croissant",
      timing: "differe",
      auto: true,
      manual: false,
      text: "Si le prochain joueur éliminé par le village n'est pas un Loup-Garou, le village, dépité, vote une seconde fois. Le second vote se déroule immédiatement et sans concertation pour éliminer un deuxième suspect.",
  },
  {
      id: "nuit_des_fous",
      name: "Nuit des Fous",
      moon: "croissant",
      timing: "differe",
      auto: false,
      manual: true,
      text: "La nuit suivante, les Loups-Garous deviennent Voyantes : chacun se réveille à tour de rôle pour espionner 1 joueur. Le Chasseur, la Sorcière et la Voyante deviennent Loups-Garous : ils se réveillent ensemble et éliminent 1 joueur pendant la nuit. Au matin, tout redevient normal. Ils ne changent pas de camp.",
  },
  {
      id: "retour_de_flamme",
      name: "Retour de Flamme",
      moon: "croissant",
      timing: "differe",
      auto: true,
      manual: false,
      text: "La nuit suivante, si les Loups-Garous désignent un Simple Villageois, celui-ci n'est pas éliminé et devient Loup-Garou. Le meneur échange sa carte et le prévient discrètement. Sinon, la victime survit et le premier Loup-Garou à sa gauche est foudroyé. Si les Loups-Garous ne se mettent pas d'accord, il n'y a aucune victime.",
  },
  {
      id: "bourreau",
      name: "Bourreau",
      moon: "nouvelle",
      timing: "permanent",
      auto: true,
      manual: true,
      text: "Les villageois élisent un des leurs comme Bourreau. Jusqu'à la fin de la partie, lui seul connaît l'identité des victimes du vote ; il ne montre jamais leur carte. Il est libre de communiquer cette identité. S'il est éliminé, il désigne son successeur.",
  },
  {
      id: "ensevelissement",
      name: "Ensevelissement",
      moon: "nouvelle",
      timing: "permanent",
      auto: true,
      manual: false,
      text: "Jusqu'à la fin de la partie, l'identité des victimes des Loups-Garous n'est jamais dévoilée à quiconque.",
  },
  {
      id: "mechant_bredin",
      name: "Méchant Bredin",
      moon: "nouvelle",
      timing: "permanent",
      auto: true,
      manual: true,
      text: "Le village s'endort. Le premier éliminé désigne un joueur non Loup-Garou, qui ouvre seul les yeux. Le meneur lui montre secrètement les Loups-Garous. Ce joueur devient leur allié secret : il reste villageois, ne se réveille pas avec les Loups-Garous, mais partage leur victoire s'ils gagnent.",
  },
  {
      id: "somnambulisme",
      name: "Somnambulisme",
      moon: "nouvelle",
      timing: "permanent",
      auto: true,
      manual: false,
      text: "Jusqu'à la fin de la partie, le meneur annonce à haute voix l'identité du personnage que la Voyante a découvert. On ne sait toujours pas quel joueur elle a espionné.",
  },
  {
      id: "toucher_mortel",
      name: "Toucher mortel",
      moon: "nouvelle",
      timing: "permanent",
      auto: false,
      manual: true,
      text: "Jusqu'à la fin de la partie, pour être dévorée, la victime des Loups-Garous doit obligatoirement être touchée par l'un des Loups-Garous. Sinon, il n'y a pas de victime cette nuit-là.",
  },
];

export const EVENT_BY_ID = Object.fromEntries(EVENT_CARDS.map((card) => [card.id, card]));
export const EVENT_BY_NAME = Object.fromEntries(EVENT_CARDS.map((card) => [card.name.toLowerCase(), card]));

/** Carte par identifiant (ou par nom exact, sans tenir compte de la casse). */
export function get_event(card_id) {
  if (card_id === null || card_id === undefined) return null;
  if (Object.prototype.hasOwnProperty.call(EVENT_BY_ID, card_id)) return EVENT_BY_ID[card_id];
  const key = String(card_id).toLowerCase();
  return Object.prototype.hasOwnProperty.call(EVENT_BY_NAME, key) ? EVENT_BY_NAME[key] : null;
}

/** Les 36 identifiants mélangés (pioche de la variante Nouvelle Lune). */
export function shuffled_deck(rng) {
  const r = rng || defaultRng;
  const ids = EVENT_CARDS.map((card) => card.id);
  r.shuffle(ids);
  return ids;
}

/** Identifiants des cartes que le Garde Champêtre peut annoncer. */
export function non_spirit_ids() {
  return EVENT_CARDS.filter((card) => !card.spirit).map((card) => card.id);
}

export function moon_label(card) {
  return (card && MOON_LABELS[card.moon]) || '';
}

export function timing_label(card) {
  return (card && TIMING_LABELS[card.timing]) || '';
}

export default {
  MOON_LABELS, TIMING_LABELS, SPIRIT_CARDS, SPIRIT_TEXT, EVENT_CARDS,
  EVENT_BY_ID, EVENT_BY_NAME, get_event, shuffled_deck, non_spirit_ids,
  moon_label, timing_label,
};
