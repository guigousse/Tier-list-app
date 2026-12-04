import { TIER_COLORS } from './theme';

/** Default tiers of every new tier list. */
export const CLASSIC_TIERS = ['S', 'A', 'B', 'C', 'D'];

export function tierColorAt(index: number): string {
  return TIER_COLORS[index % TIER_COLORS.length];
}

export type Template = {
  key: string;
  title: string;
  emoji: string;
  items: string[];
  /** Tier labels to start with instead of the user's default preset. */
  tiers?: string[];
  /** Per item: App Store id whose icon becomes the card picture. */
  appStoreIds?: (number | undefined)[];
  /** Per item: tier index the card starts in (-1 or missing: to rank). */
  ranks?: number[];
  /** For a past daily tier list: its day (YYYY-MM-DD). */
  day?: string;
  /**
   * Per item: concept of its image in the shared AI library (English slug, as the
   * server writes them: "red-apple"), drawn once and reused by every list.
   */
  concepts?: string[];
  /** Index of the card whose image stands for the list until players have a favourite. */
  cover?: number;
  /** Grand theme the list is shown under in the gallery of public tier lists. */
  theme?: string;
  /**
   * Set on a template translated for display (lib/i18n/content.ts): the French list it
   * shows. Copies, votes and the public list's sync are always made from the source.
   */
  source?: Template;
  /** Online lists: where they are put forward, and who may vote (lib/i18n/regions.ts). */
  regions?: string[];
  voteRegions?: string[];
};

/** The French list behind a template, translated for display or not. */
export const sourceOf = (template: Template): Template => template.source ?? template;

/**
 * A public list written card by card: its name and the concept of its image in the
 * shared AI library. The cards of a public list are only ever added to, never renamed:
 * the players' copies find their cards by name (lib/publicSync.ts).
 */
function publicList(list: Omit<Template, 'items' | 'concepts'> & { cards: [string, string][] }): Template {
  const { cards, ...rest } = list;
  return { ...rest, items: cards.map(([label]) => label), concepts: cards.map(([, concept]) => concept) };
}

/** Ready-to-rank card sets: the public tier lists built into the app, also offered as templates. */
export const TEMPLATES: Template[] = [
  {
    key: 'mobile-games',
    title: 'Jeux mobiles',
    emoji: '📱',
    theme: 'jeux',
    tiers: ['Installé à vie', 'Addictif', 'Sympa', 'Vite lassé', 'Désinstallé'],
    items: [
      'Broc : jeu de brocante cosy',
      'Clash Royale',
      'Clash of Clans',
      'Brawl Stars',
      'Candy Crush Saga',
      'Subway Surfers',
      'Pokémon GO',
      'Among Us!',
      'Roblox',
      'Minecraft',
      'Geometry Dash',
      'Monument Valley',
      'Plants vs. Zombies 2',
      'Hay Day',
      'Fruit Ninja',
    ],
    appStoreIds: [
      6784023113, 1053012308, 529479190, 1229016807, 553834731, 512939461, 1094591345, 1351168404, 431946152, 479516143,
      625334537, 728293409, 597986893, 506627515, 362949845,
    ],
    // Broc starts in S.
    ranks: [0],
  },
  publicList({
    key: 'fruits',
    title: 'Fruits',
    emoji: '🍓',
    theme: 'cuisine',
    tiers: ['Divin', 'Délicieux', 'Correct', 'Bof', 'Beurk'],
    cards: [
      ['🍎 Pomme', 'red-apple'],
      ['🍌 Banane', 'banana'],
      ['🍓 Fraise', 'strawberry'],
      ['🍇 Raisin', 'grape-bunch'],
      ['🍉 Pastèque', 'watermelon'],
      ['🍍 Ananas', 'pineapple'],
      ['🥭 Mangue', 'mango'],
      ['🍒 Cerise', 'cherry'],
      ['🍑 Pêche', 'peach'],
      ['🥝 Kiwi', 'kiwi'],
    ],
  }),
  publicList({
    key: 'desserts',
    title: 'Desserts',
    emoji: '🍰',
    theme: 'cuisine',
    tiers: ['Je ressers', 'Gourmand', 'Pourquoi pas', 'Écœurant', 'Je laisse'],
    cards: [
      ['🍫 Fondant', 'chocolate-lava-cake'],
      ['🍮 Crème brûlée', 'creme-brulee'],
      ['🥧 Tarte', 'fruit-tart'],
      ['🍦 Glace', 'ice-cream-cone'],
      ['🥞 Crêpes', 'crepe'],
      ['🍪 Cookie', 'cookie'],
      ['🍨 Tiramisu', 'tiramisu'],
      ['🍫 Mousse au chocolat', 'chocolate-mousse'],
      ['🍰 Cheesecake', 'cheesecake'],
      ['🍚 Riz au lait', 'rice-pudding'],
      ['🥣 Gâteau de semoule', 'semolina-cake'],
      ['🍑 Fruits au sirop', 'canned-fruit'],
    ],
  }),
  publicList({
    key: 'animals',
    title: 'Animaux',
    emoji: '🐼',
    theme: 'nature',
    tiers: ['Coup de cœur', 'Adorable', 'Mignon', 'Bizarre', 'Effrayant'],
    cards: [
      ['🐶 Chien', 'dog'],
      ['🐱 Chat', 'black-cat'],
      ['🐼 Panda', 'panda'],
      ['🦁 Lion', 'lion'],
      ['🐧 Pingouin', 'penguin'],
      ['🦊 Renard', 'fox'],
      ['🐨 Koala', 'koala'],
      ['🐬 Dauphin', 'dolphin'],
      ['🦦 Loutre', 'otter'],
      ['🕷️ Araignée', 'spider'],
      ['🪳 Cafard', 'cockroach'],
      ['🦟 Moustique', 'mosquito'],
    ],
  }),
  publicList({
    key: 'sports',
    title: 'Sports',
    emoji: '⚽',
    theme: 'loisirs',
    tiers: ['Ma passion', 'J’adore', 'Ça se tente', 'Pas pour moi', 'Jamais'],
    cards: [
      ['⚽ Football', 'soccer-ball'],
      ['🏀 Basket', 'basketball'],
      ['🎾 Tennis', 'tennis-racket'],
      ['🏉 Rugby', 'rugby-ball'],
      ['🏊 Natation', 'swimming-goggle'],
      ['🚴 Vélo', 'bicycle'],
      ['🥊 Boxe', 'boxing-glove'],
      ['⛷️ Ski', 'ski'],
      ['🏓 Ping-pong', 'ping-pong-paddle'],
      ['⛳ Golf', 'golf-club'],
      ['🏇 Équitation', 'horseshoe'],
      ['🤺 Escrime', 'fencing-mask'],
    ],
  }),
  publicList({
    key: 'seasons',
    title: 'Saisons & fêtes',
    emoji: '🎄',
    theme: 'fetes',
    tiers: ['Le meilleur moment', 'Vivement', 'Agréable', 'Ça passe', 'À sauter'],
    cards: [
      ['🌸 Printemps', 'cherry-blossom'],
      ['☀️ Été', 'sun'],
      ['🍂 Automne', 'autumn-leaf'],
      ['❄️ Hiver', 'snowflake'],
      ['🎄 Noël', 'christma-tree'],
      ['🎃 Halloween', 'jack-o-lantern'],
      ['🎆 Nouvel an', 'firework'],
      ['🎂 Anniversaire', 'birthday-cake'],
      ['🏖️ Grandes vacances', 'beach-umbrella'],
      ['🎒 Rentrée', 'school-bag'],
      ['⏰ Changement d’heure', 'alarm-clock'],
      ['🧾 Déclaration d’impôts', 'calculator'],
    ],
  }),
  publicList({
    key: 'food',
    title: 'Plats',
    emoji: '🍕',
    theme: 'cuisine',
    tiers: ['Plat préféré', 'Régal', 'Bon', 'Moyen', 'Immangeable'],
    cards: [
      ['🍕 Pizza', 'pizza'],
      ['🍔 Burger', 'burger'],
      ['🍣 Sushi', 'sushi'],
      ['🌮 Tacos', 'taco'],
      ['🍝 Pâtes', 'spaghetti'],
      ['🧀 Raclette', 'raclette-grill'],
      ['🌯 Kebab', 'kebab'],
      ['🍛 Curry', 'curry'],
      ['🥩 Steak frites', 'steak-fry-plate'],
      ['🌭 Andouillette', 'andouillette-sausage'],
      ['🍲 Tripes', 'tripe-stew'],
      ['🥫 Raviolis en boîte', 'canned-ravioli'],
    ],
  }),
  publicList({
    key: 'vegetables',
    title: 'Légumes',
    emoji: '🥦',
    theme: 'cuisine',
    tiers: ['Je m’en ressers', 'Bon', 'Mangeable', 'Si on insiste', 'Dans l’assiette du voisin'],
    cards: [
      ['🥦 Brocoli', 'broccoli'],
      ['🥕 Carotte', 'carrot'],
      ['🍅 Tomate', 'tomato'],
      ['🥒 Concombre', 'cucumber'],
      ['🌽 Maïs', 'corn'],
      ['🥔 Pomme de terre', 'potato'],
      ['🍆 Aubergine', 'eggplant'],
      ['🍄 Champignon', 'mushroom'],
      ['🫛 Petits pois', 'pea-pod'],
      ['🥬 Chou de Bruxelles', 'brussel-sprout'],
      ['⚪ Navet', 'turnip'],
      ['🥬 Endive cuite', 'endive'],
    ],
  }),
  publicList({
    key: 'drinks',
    title: 'Boissons',
    emoji: '🧋',
    theme: 'cuisine',
    tiers: ['Tous les jours', 'Avec plaisir', 'De temps en temps', 'Par politesse', 'Jamais'],
    cards: [
      ['☕ Café', 'coffee-cup'],
      ['🍵 Thé', 'teacup'],
      ['🧋 Bubble tea', 'bubble-tea'],
      ['🥤 Soda', 'soda-cup'],
      ['🧃 Jus de fruits', 'juice-box'],
      ['🍫 Chocolat chaud', 'hot-chocolate'],
      ['💧 Eau', 'water-drop'],
      ['🍹 Smoothie', 'smoothie'],
      ['🥤 Milkshake', 'milkshake'],
      ['🌿 Tisane', 'herbal-tea'],
      ['🍅 Jus de tomate', 'tomato-juice'],
      ['☕ Café soluble', 'instant-coffee-jar'],
    ],
  }),
  publicList({
    key: 'cheeses',
    title: 'Fromages',
    emoji: '🧀',
    theme: 'cuisine',
    tiers: ['Divin', 'Excellent', 'Correct', 'Bof', 'Immangeable'],
    cards: [
      ['🧀 Comté', 'cheese-wheel'],
      ['🧀 Camembert', 'camembert-box'],
      ['🧀 Brie', 'brie-wedge'],
      ['🧀 Roquefort', 'blue-cheese-wedge'],
      ['🧀 Reblochon', 'reblochon'],
      ['🧀 Chèvre', 'goat-cheese-log'],
      ['🧀 Emmental', 'swiss-cheese'],
      ['🧀 Mozzarella', 'mozzarella-ball'],
      ['🧀 Raclette', 'raclette-cheese'],
      ['🧀 Munster', 'munster'],
      ['🧀 Cheddar en tranche', 'cheddar-square'],
      ['🧀 Râpé en sachet', 'grated-cheese-bag'],
    ],
  }),
  publicList({
    key: 'breakfast',
    title: 'Petit-déjeuner',
    emoji: '🥐',
    theme: 'cuisine',
    tiers: ['Réveil de rêve', 'Bonne journée', 'Ça cale', 'Faute de mieux', 'Je saute le petit-déj'],
    cards: [
      ['🥐 Croissant', 'croissant'],
      ['🍫 Pain au chocolat', 'pain-au-chocolat'],
      ['🥖 Tartine beurre', 'buttered-toast'],
      ['🥞 Pancakes', 'pancake'],
      ['🧇 Gaufre', 'waffle'],
      ['🥣 Céréales', 'cereal-bowl'],
      ['🍳 Œufs', 'fried-egg'],
      ['🍫 Pâte à tartiner', 'chocolate-spread'],
      ['🥛 Yaourt', 'yogurt'],
      ['🥣 Porridge', 'porridge'],
      ['🍞 Biscottes', 'rusk'],
      ['🥖 Pain rassis', 'stale-bread'],
    ],
  }),
  publicList({
    key: 'destinations',
    title: 'Destinations',
    emoji: '✈️',
    theme: 'voyages',
    tiers: ['Le rêve', 'J’y retourne', 'Pourquoi pas', 'Peu tenté', 'Jamais de la vie'],
    cards: [
      ['🇫🇷 France', 'eiffel-tower'],
      ['🇮🇹 Italie', 'colosseum'],
      ['🇪🇸 Espagne', 'flamenco-fan'],
      ['🇬🇷 Grèce', 'greek-temple'],
      ['🇯🇵 Japon', 'mount-fuji'],
      ['🇺🇸 États-Unis', 'statue-liberty'],
      ['🇨🇦 Canada', 'maple-leaf'],
      ['🇲🇦 Maroc', 'moroccan-lantern'],
      ['🇹🇭 Thaïlande', 'thai-temple'],
      ['🇮🇸 Islande', 'geyser'],
      ['🇲🇽 Mexique', 'sombrero'],
      ['🇦🇺 Australie', 'kangaroo'],
    ],
  }),
  publicList({
    key: 'boardgames',
    title: 'Jeux de société',
    emoji: '🎲',
    theme: 'jeux',
    tiers: ['Partie sur partie', 'Toujours partant', 'Une partie', 'Si on insiste', 'Au placard'],
    cards: [
      ['♟️ Échecs', 'chess-knight'],
      ['🎲 Monopoly', 'top-hat'],
      ['🃏 Uno', 'playing-card'],
      ['🔤 Scrabble', 'letter-tile'],
      ['🕵️ Cluedo', 'magnifying-glass'],
      ['🏝️ Catan', 'hexagon-tile'],
      ['🐺 Loup-garou', 'wolf'],
      ['🧱 Jenga', 'wooden-block-tower'],
      ['🕵️ Codenames', 'spy-hat'],
      ['🪿 Jeu de l’oie', 'goose'],
      ['🃏 Bataille', 'card-stack'],
      ['🎱 Loto', 'bingo-card'],
    ],
  }),
  publicList({
    key: 'movie-genres',
    title: 'Genres de films',
    emoji: '🎬',
    theme: 'culture',
    tiers: ['Chef-d’œuvre', 'Mon genre', 'Ça dépend', 'Je décroche', 'Je zappe'],
    cards: [
      ['💥 Action', 'explosion'],
      ['😂 Comédie', 'laughing-mask'],
      ['😱 Horreur', 'ghost'],
      ['💘 Romance', 'heart'],
      ['🚀 Science-fiction', 'rocket'],
      ['🧙 Fantastique', 'wizard-hat'],
      ['🕵️ Policier', 'detective-hat'],
      ['🎨 Animation', 'paint-palette'],
      ['🦸 Super-héros', 'superhero-cape'],
      ['🕰️ Film en noir et blanc', 'film-reel'],
      ['📺 Téléfilm de Noël', 'christma-tree'],
      ['🦈 Nanar', 'shark'],
    ],
  }),
  publicList({
    key: 'music-genres',
    title: 'Styles de musique',
    emoji: '🎧',
    theme: 'culture',
    tiers: ['En boucle', 'J’aime bien', 'En fond', 'Je change', 'Mes oreilles !'],
    cards: [
      ['🎸 Rock', 'electric-guitar'],
      ['🎤 Rap', 'microphone'],
      ['🎹 Classique', 'grand-piano'],
      ['🎷 Jazz', 'saxophone'],
      ['💃 Pop', 'pop-star'],
      ['🪩 Électro', 'synthesizer'],
      ['🥁 Metal', 'skull-guitar'],
      ['🌴 Reggae', 'palm-tree'],
      ['🇫🇷 Chanson française', 'accordion'],
      ['🤠 Country', 'cowboy-hat'],
      ['🛗 Musique d’ascenseur', 'elevator'],
      ['📢 Jingle de pub', 'megaphone'],
    ],
  }),
  publicList({
    key: 'instruments',
    title: 'Instruments',
    emoji: '🎸',
    theme: 'culture',
    tiers: ['Envoûtant', 'Très beau', 'Agréable', 'Un peu crispant', 'Insupportable'],
    cards: [
      ['🎸 Guitare', 'acoustic-guitar'],
      ['🎹 Piano', 'grand-piano'],
      ['🥁 Batterie', 'drum-kit'],
      ['🎻 Violon', 'violin'],
      ['🎺 Trompette', 'trumpet'],
      ['🎷 Saxophone', 'saxophone'],
      ['🪗 Accordéon', 'accordion'],
      ['🎼 Harpe', 'harp'],
      ['🎵 Ukulélé', 'ukulele'],
      ['🪈 Flûte à bec', 'recorder-flute'],
      ['📯 Vuvuzela', 'vuvuzela'],
      ['🔺 Triangle', 'musical-triangle'],
    ],
  }),
  publicList({
    key: 'transport',
    title: 'Transports',
    emoji: '🚗',
    theme: 'voyages',
    tiers: ['Le pied', 'Pratique', 'Ça dépend', 'Galère', 'Cauchemar'],
    cards: [
      ['🚗 Voiture', 'car'],
      ['🚲 Vélo', 'bicycle'],
      ['🛴 Trottinette', 'kick-scooter'],
      ['🚆 Train', 'train'],
      ['🚇 Métro', 'metro'],
      ['✈️ Avion', 'airplane'],
      ['🚢 Bateau', 'cargo-ship'],
      ['🏍️ Moto', 'motorcycle'],
      ['🚶 À pied', 'hiking-boot'],
      ['🛞 Monocycle', 'unicycle'],
      ['🫏 Âne', 'donkey'],
      ['🌙 Car de nuit', 'night-bus'],
    ],
  }),
  publicList({
    key: 'superpowers',
    title: 'Super-pouvoirs',
    emoji: '🦸',
    theme: 'imaginaire',
    tiers: ['Je signe tout de suite', 'Très utile', 'Sympa', 'Gadget', 'Malédiction'],
    cards: [
      ['🕊️ Voler', 'dove'],
      ['👻 Invisibilité', 'ghost'],
      ['⏳ Voyager dans le temps', 'hourglass'],
      ['🌀 Téléportation', 'portal'],
      ['🧠 Lire les pensées', 'brain'],
      ['💪 Super-force', 'dumbbell'],
      ['🗣️ Parler aux animaux', 'parrot'],
      ['♾️ Immortalité', 'phoenix'],
      ['🔮 Voir l’avenir', 'crystal-ball'],
      ['🐦 Parler aux pigeons', 'pigeon'],
      ['🤏 Rétrécir sans retour', 'shrinking-potion'],
      ['🤧 Éternuer des paillettes', 'glitter'],
    ],
  }),
  publicList({
    key: 'weekend',
    title: 'Activités du week-end',
    emoji: '🛋️',
    theme: 'loisirs',
    tiers: ['Week-end parfait', 'Avec plaisir', 'Si le temps le permet', 'Par obligation', 'Plutôt rester couché'],
    cards: [
      ['🛋️ Canapé & séries', 'sofa'],
      ['🥾 Randonnée', 'hiking-boot'],
      ['🎬 Cinéma', 'film-clapperboard'],
      ['🍽️ Restaurant', 'fork-and-knife'],
      ['🛍️ Shopping', 'shopping-bag'],
      ['🏖️ Plage', 'beach-umbrella'],
      ['🎮 Jeux vidéo', 'gamepad'],
      ['🎉 Soirée entre amis', 'party-popper'],
      ['😴 Grasse matinée', 'bed'],
      ['🧹 Ménage', 'broom'],
      ['🧺 Repassage', 'iron'],
      ['📦 Aider à déménager', 'cardboard-box'],
    ],
  }),
  publicList({
    key: 'school',
    title: 'Matières scolaires',
    emoji: '📚',
    theme: 'loisirs',
    tiers: ['Matière préférée', 'J’aime bien', 'Ça va', 'Pénible', 'Cauchemar'],
    cards: [
      ['➗ Maths', 'calculator'],
      ['📖 Français', 'open-book'],
      ['🌍 Géographie', 'globe'],
      ['🏛️ Histoire', 'greek-temple'],
      ['🇬🇧 Anglais', 'big-ben'],
      ['🔬 SVT', 'microscope'],
      ['⚗️ Physique-chimie', 'flask'],
      ['🎨 Arts plastiques', 'paint-palette'],
      ['⚽ Sport', 'soccer-ball'],
      ['🔔 Récréation', 'school-bell'],
      ['📝 Contrôle surprise', 'exam-paper'],
      ['⏳ Heure de colle', 'big-clock'],
    ],
  }),
];
