import React, { useState, useEffect, useRef } from 'react';
import {
  Sword, Shield, Dices, BookOpen, Save, Sparkles, Plus, Minus,
  Trash2, Check, X, Download, Upload, Settings, ChevronRight,
  Heart, Coins, Backpack, ScrollText, RotateCcw, Award, Edit3, Send,
  Mic, MicOff, Volume2, VolumeX, Users, Gift, Compass, GitBranch, BarChart3,
  Search, BookMarked, UserPlus, Zap
} from 'lucide-react';

// ============================================================
// DATABASES: XP, ABILITIES, ANCESTRIES, 12 CLASSES + SUBCLASSES
// ============================================================

const XP_TABLE = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
  85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000
];

const ABILITY_META = [
  { key: 'str', label: 'STR', name: 'Strength' },
  { key: 'dex', label: 'DEX', name: 'Dexterity' },
  { key: 'con', label: 'CON', name: 'Constitution' },
  { key: 'int', label: 'INT', name: 'Intelligence' },
  { key: 'wis', label: 'WIS', name: 'Wisdom' },
  { key: 'cha', label: 'CHA', name: 'Charisma' }
];

const ANCESTRIES = [
  { name: 'Human', desc: 'Versatile and ambitious (+1 to all stats conceptually).', speed: 30 },
  { name: 'Elf', desc: 'Keen senses, fey ancestry, and timeless grace.', speed: 30 },
  { name: 'Dwarf', desc: 'Stout, resilient, and master artisans of stone and steel.', speed: 25 },
  { name: 'Halfling', desc: 'Lucky, nimble, and brave beyond their small stature.', speed: 25 },
  { name: 'Half-Elf', desc: 'Charismatic bridge between mortal and elven realms.', speed: 30 },
  { name: 'Half-Orc', desc: 'Relentless endurance and fierce strength in battle.', speed: 30 },
  { name: 'Tiefling', desc: 'Infernal heritage granting darkvision and charisma.', speed: 30 },
  { name: 'Dragonborn', desc: 'Proud draconic kin with a deadly breath weapon.', speed: 30 },
  { name: 'Gnome', desc: 'Inventive, curious, and naturally resistant to magic.', speed: 25 }
];

const BACKGROUNDS = [
  'Acolyte', 'Charlatan', 'Criminal', 'Entertainer', 'Folk Hero',
  'Guild Artisan', 'Hermit', 'Noble', 'Outlander', 'Sage', 'Sailor', 'Soldier', 'Urchin'
];

const ALIGNMENTS = [
  'Lawful Good', 'Neutral Good', 'Chaotic Good',
  'Lawful Neutral', 'True Neutral', 'Chaotic Neutral',
  'Lawful Evil', 'Neutral Evil', 'Chaotic Evil'
];

const HAIR_COLORS = ['Black', 'Dark Brown', 'Chestnut', 'Blonde', 'Auburn', 'Red', 'Silver', 'White', 'Blue-Black'];
const HAIR_STYLES = ['Short & Neat', 'Long & Flowing', 'Braided', 'Ponytail', 'Top Knot', 'Messy / Windswept', 'Undercut', 'Curly', 'Shaved / Bald'];
const EYE_COLORS = ['Brown', 'Hazel', 'Amber', 'Green', 'Blue', 'Grey', 'Violet', 'Gold', 'Heterochromia'];
const HEIGHT_OPTIONS = [
  '5\'0"', '5\'1"', '5\'2"', '5\'3"', '5\'4"', '5\'5"', '5\'6"', '5\'7"', '5\'8"', '5\'9"', '5\'10"', '5\'11"',
  '6\'0"', '6\'1"', '6\'2"', '6\'3"', '6\'4"', '6\'5"', '6\'6"', '6\'7"', '6\'8"', '6\'9"', '6\'10"', '6\'11"',
  '7\'0"'
];
const WEIGHT_OPTIONS = ['Slender (115 lb)', 'Lean (140 lb)', 'Athletic (165 lb)', 'Sturdy (190 lb)', 'Heavy (220 lb)', 'Towering (250+ lb)'];

const ORIGIN_PRESETS = [
  { label: 'Lost Heir', text: 'Once destined for a forgotten throne, I fled when my house fell and now hide my true name while searching for allies.' },
  { label: 'Wandering Sell-Sword', text: 'I survived by steel and wit on the open road, taking only jobs that let me sleep with a clear conscience.' },
  { label: 'Disgraced Scholar', text: 'Expelled after uncovering a forbidden truth in the archives, I seek proof that will vindicate my research.' },
  { label: 'Street Survivor', text: 'Raised in the back alleys where coin buys silence, I trust actions far more than noble promises.' },
  { label: 'Oathbound Guardian', text: 'Sworn to protect the innocent after failing someone dear to me, I never abandon a companion in peril.' },
  { label: 'Cursed Relic Bearer', text: 'I carry a scarred heirloom that whispers warnings before danger strikes—and everyone who has sought to claim it has vanished.' },
  { label: 'Royal Spy', text: 'Trained to smile in gilded halls while listening behind closed doors, I owe a secret debt to a master whose true face I have never seen.' },
  { label: 'Haunted Survivor', text: 'I was the only one left standing when my hometown burned. Now I hunt the signs of the shadow responsible, even in my dreams.' },
  { label: 'Amnesiac Drifter', text: 'I woke on the side of a cold road with a folded map, a strange key, and no memory of who I was—only the instinct to survive.' },
  { label: 'Secret Rebel', text: 'Outwardly I keep my head down, but in quiet taverns I pass coded letters for a resistance fighting a corrupt power.' },
  { label: 'Pact-Bound Debtor', text: 'Someone powerful saved my life years ago. They have not yet called in the favor, and I dread the day they finally ask.' },
  { label: 'Forbidden Healer', text: 'I learned remedies the authorities outlawed. People curse my name in the daylight, yet knock softly at my door when hope runs out.' },
  { label: 'Arena Champion', text: 'I bought my freedom from the fighting pits with blood and crowd-pleasing flair, and now refuse to ever kneel in chains again.' }
];

const CLASSES_DB = {
  Barbarian: {
    hitDie: 12,
    primary: 'STR',
    saves: 'STR, CON',
    role: 'Frontline Bruiser & Tank',
    proficiencies: 'Light & Medium Armor, Shields, Simple & Martial Weapons',
    features: 'Rage, Unarmored Defense, Reckless Attack',
    desc: 'A fierce warrior of primitive background who can enter a battle rage to absorb damage and deal devastating strikes.',
    subclasses: [
      { name: 'Path of the Berserker', desc: 'Channel untamed fury into frenzied attacks.' },
      { name: 'Path of the Totem Warrior', desc: 'Draw spiritual strength from animal totems like Bear, Eagle, or Wolf.' },
      { name: 'Path of the Zealot', desc: 'Fueled by divine wrath, extraordinarily hard to kill.' },
      { name: 'Path of the Ancestral Guardian', desc: 'Call upon spectral ancestors to protect allies.' }
    ]
  },
  Bard: {
    hitDie: 8,
    primary: 'CHA',
    saves: 'DEX, CHA',
    role: 'Support, Face & Utility Caster',
    proficiencies: 'Light Armor, Simple Weapons, Hand Crossbows, Longswords, Rapiers',
    features: 'Bardic Inspiration, Spellcasting, Jack of All Trades',
    desc: 'An inspiring magician whose power echoes the music of creation, bolstering allies and bending minds.',
    subclasses: [
      { name: 'College of Lore', desc: 'Master of secrets, extra skills, and stolen spells.' },
      { name: 'College of Valor', desc: 'Battle-hardened skald with medium armor and martial prowess.' },
      { name: 'College of Eloquence', desc: 'Unmatched orator whose words sway kings and foes.' },
      { name: 'College of Glamour', desc: 'Fey-touched performer who commands awe and charm.' }
    ]
  },
  Cleric: {
    hitDie: 8,
    primary: 'WIS',
    saves: 'WIS, CHA',
    role: 'Healer, Support & Divine Striker',
    proficiencies: 'Light & Medium Armor, Shields, Simple Weapons',
    features: 'Spellcasting, Channel Divinity, Turn Undead',
    desc: 'A priestly champion who wields divine magic in service of a higher power, healing wounds and smiting evil.',
    subclasses: [
      { name: 'Life Domain', desc: 'Supreme healer restoring massive hit points to the party.' },
      { name: 'Light Domain', desc: 'Radiant blaster wielding fire and blinding daylight.' },
      { name: 'War Domain', desc: 'Heavy-armored battle priest making bonus weapon attacks.' },
      { name: 'Grave Domain', desc: 'Guardian of life and death who prevents critical hits.' },
      { name: 'Tempest Domain', desc: 'Storm caller dealing thunder and lightning devastation.' }
    ]
  },
  Druid: {
    hitDie: 8,
    primary: 'WIS',
    saves: 'INT, WIS',
    role: 'Shapeshifter, Controller & Healer',
    proficiencies: 'Light & Medium Armor (non-metal), Shields, Simple Nature Weapons',
    features: 'Spellcasting, Wild Shape, Druidic',
    desc: 'A priest of the Old Faith wielding the powers of nature—moonlight, plant growth, fire, and animal forms.',
    subclasses: [
      { name: 'Circle of the Moon', desc: 'Fierce combat shapeshifter transforming into mighty beasts.' },
      { name: 'Circle of the Land', desc: 'Pure nature spellcaster recovering spells on short rests.' },
      { name: 'Circle of Spores', desc: 'Wields necrotic fungi and animates fallen foes.' },
      { name: 'Circle of Stars', desc: 'Channels constellations for healing, blasting, or concentration.' }
    ]
  },
  Fighter: {
    hitDie: 10,
    primary: 'STR / DEX',
    saves: 'STR, CON',
    role: 'Martial Master & Tactician',
    proficiencies: 'All Armor, Shields, Simple & Martial Weapons',
    features: 'Fighting Style, Second Wind, Action Surge',
    desc: 'A master of martial combat, skilled with a variety of weapons and armor, adaptable to any battlefield.',
    subclasses: [
      { name: 'Echo Knight', desc: 'Summon a magical shadowy echo of yourself to teleport and strike from afar.' },
      { name: 'Battle Master', desc: 'Tactical genius using Combat Maneuvers and Superiority Dice.' },
      { name: 'Champion', desc: 'Relentless athlete scoring critical hits on 19–20.' },
      { name: 'Eldritch Knight', desc: 'Blends steel and abjuration/evocation wizard spells.' },
      { name: 'Samurai', desc: 'Unwavering duelist gaining advantage and temporary HP.' }
    ]
  },
  Monk: {
    hitDie: 8,
    primary: 'DEX / WIS',
    saves: 'STR, DEX',
    role: 'Mobile Skirmisher & Striker',
    proficiencies: 'Simple Weapons, Shortswords',
    features: 'Martial Arts, Ki, Unarmored Defense, Flurry of Blows',
    desc: 'A master of martial arts harnessing the power of the body in pursuit of physical and spiritual perfection.',
    subclasses: [
      { name: 'Way of the Open Hand', desc: 'Knock foes prone, push them away, or disrupt reactions.' },
      { name: 'Way of Shadow', desc: 'Silent ninja teleporting between dim light and darkness.' },
      { name: 'Way of Mercy', desc: 'Masked wanderer balancing lethal strikes with swift healing.' },
      { name: 'Way of the Astral Self', desc: 'Manifest spectral arms forged of pure ki energy.' }
    ]
  },
  Paladin: {
    hitDie: 10,
    primary: 'STR / CHA',
    saves: 'WIS, CHA',
    role: 'Holy Tank & Burst Striker',
    proficiencies: 'All Armor, Shields, Simple & Martial Weapons',
    features: 'Divine Sense, Lay on Hands, Divine Smite, Aura of Protection',
    desc: 'A holy warrior bound to a sacred oath, combining heavy armor, healing touch, and radiant smites.',
    subclasses: [
      { name: 'Oath of Devotion', desc: 'Classic knight of honor, truth, and radiant protection.' },
      { name: 'Oath of Vengeance', desc: 'Relentless hunter punishing the wicked at all costs.' },
      { name: 'Oath of the Ancients', desc: 'Fey-inspired guardian resisting enemy spell damage.' },
      { name: 'Oath of Conquest', desc: 'Iron-fisted champion wielding fear and dominion.' }
    ]
  },
  Ranger: {
    hitDie: 10,
    primary: 'DEX / WIS',
    saves: 'STR, DEX',
    role: 'Tracker, Archer & Scout',
    proficiencies: 'Light & Medium Armor, Shields, Simple & Martial Weapons',
    features: 'Favored Enemy, Natural Explorer, Fighting Style, Spellcasting',
    desc: 'A warrior of the wilderness who uses martial prowess and nature magic to combat threats on civilization’s edges.',
    subclasses: [
      { name: 'Gloom Stalker', desc: 'Invisible in darkness, deadly on the first turn of ambush.' },
      { name: 'Hunter', desc: 'Specialized slayer of hordes, giants, and colossi.' },
      { name: 'Beast Master', desc: 'Fights side-by-side with a loyal animal companion.' },
      { name: 'Fey Wanderer', desc: 'Charismatic explorer touched by the Feywild.' }
    ]
  },
  Rogue: {
    hitDie: 8,
    primary: 'DEX',
    saves: 'DEX, INT',
    role: 'Stealth Striker & Skill Expert',
    proficiencies: 'Light Armor, Simple Weapons, Hand Crossbows, Longswords, Rapiers',
    features: 'Expertise, Sneak Attack, Cunning Action',
    desc: 'A scoundrel who uses stealth and trickery to overcome obstacles and exploit enemies’ weaknesses.',
    subclasses: [
      { name: 'Assassin', desc: 'Master of disguise delivering guaranteed critical ambushes.' },
      { name: 'Thief', desc: 'Acrobatic burglar using items and climbing with lightning speed.' },
      { name: 'Arcane Trickster', desc: 'Enhances agility and larceny with illusion and enchantment magic.' },
      { name: 'Soulknife', desc: 'Manifests psychic blades that leave no physical wound.' }
    ]
  },
  Sorcerer: {
    hitDie: 6,
    primary: 'CHA',
    saves: 'CON, CHA',
    role: 'Blaster & Metamagic Caster',
    proficiencies: 'Daggers, Darts, Slings, Quarterstaffs, Light Crossbows',
    features: 'Spellcasting, Sorcerous Origin, Font of Magic, Metamagic',
    desc: 'A spellcaster who draws on inherent magic from a gift or bloodline, twisting spells with Metamagic.',
    subclasses: [
      { name: 'Draconic Bloodline', desc: 'Scales grant extra armor, HP, and elemental power.' },
      { name: 'Wild Magic', desc: 'Unpredictable surges of chaotic arcane energy.' },
      { name: 'Divine Soul', desc: 'Access both the Sorcerer and full Cleric spell lists.' },
      { name: 'Shadow Magic', desc: 'Born of darkness, able to summon a hound of ill omen.' }
    ]
  },
  Warlock: {
    hitDie: 8,
    primary: 'CHA',
    saves: 'WIS, CHA',
    role: 'Pact Blaster & Versatile Striker',
    proficiencies: 'Light Armor, Simple Weapons',
    features: 'Pact Magic, Eldritch Invocations, Eldritch Blast',
    desc: 'A wielder of magic derived from a bargain with an extraplanar entity, recovering pact slots on short rests.',
    subclasses: [
      { name: 'The Hexblade', desc: 'Fights in melee using Charisma and cursed sentient steel.' },
      { name: 'The Fiend', desc: 'Draws destructive hellfire and resilience from demonic patrons.' },
      { name: 'The Great Old One', desc: 'Telepathic mystic touching unknowable cosmic entities.' },
      { name: 'The Archfey', desc: 'Beguiling trickster weaving charm and misty escape.' }
    ]
  },
  Wizard: {
    hitDie: 6,
    primary: 'INT',
    saves: 'INT, WIS',
    role: 'Arcane Controller & Scholar',
    proficiencies: 'Daggers, Darts, Slings, Quarterstaffs, Light Crossbows',
    features: 'Spellcasting, Arcane Recovery, Spellbook',
    desc: 'A scholarly magic-user capable of manipulating the structures of reality through rigorous study.',
    subclasses: [
      { name: 'Bladesinging', desc: 'Graceful sword-mage blending steel and arcane defense.' },
      { name: 'School of Evocation', desc: 'Sculpts explosive spells safely around allies.' },
      { name: 'School of Divination', desc: 'Manipulates fate with Portent d20 dice.' },
      { name: 'School of Abjuration', desc: 'Projects a regenerative arcane ward to absorb damage.' }
    ]
  }
};

// ============================================================
// WORLD PACKS & CHAPTERS
// ============================================================

const WORLD_PACKS = {
  lotr: {
    id: 'lotr',
    name: 'Middle-earth (LotR)',
    book: 'The Fellowship of the Ring',
    books: [
      'The Hobbit',
      'The Fellowship of the Ring',
      'The Two Towers',
      'The Return of the King'
    ],
    era: 'Third Age 3018',
    magic: 'Subtle & Rare',
    guide: 'Gandalf & Aragorn',
    tone: 'Mythic, heroic, perilous; subtle ancient magic, shadow corruption, loyal fellowship.',
    starter: 'Rain drums against the leaded windows of the Prancing Pony in Bree. In the corner, a hooded ranger named Strider watches the door closely, waiting for Gandalf’s travelers—and you.'
  },
  got: {
    id: 'got',
    name: 'Westeros (GoT)',
    book: 'A Game of Thrones',
    books: [
      'A Game of Thrones',
      'A Clash of Kings',
      'A Storm of Swords',
      'A Feast for Crows',
      'A Dance with Dragons'
    ],
    era: '298 AC',
    magic: 'Very Low / Gritty',
    guide: 'Eddard Stark & Tyrion Lannister',
    tone: 'Political intrigue, lethal combat, scarce healing, honor versus survival.',
    starter: 'Cold wind sweeps over Winterfell’s grey courtyard as King Robert’s crimson banner approaches the Kingsroad. Lord Eddard Stark summons you quietly to his solar before nightfall.'
  },
  hp: {
    id: 'hp',
    name: 'Wizarding World (HP)',
    book: "Harry Potter and the Philosopher's Stone",
    books: [
      "Harry Potter and the Philosopher's Stone",
      'Harry Potter and the Chamber of Secrets',
      'Harry Potter and the Prisoner of Azkaban',
      'Harry Potter and the Goblet of Fire',
      'Harry Potter and the Order of the Phoenix',
      'Harry Potter and the Half-Blood Prince',
      'Harry Potter and the Deathly Hallows'
    ],
    era: '1991',
    magic: 'High / Wondrous',
    guide: 'Rubeus Hagrid & Albus Dumbledore',
    tone: 'Wondrous mystery, enchanted castles, strict house rivalries, lurking dark magic.',
    gearMask: 'Reskin heavy armor as enchanted robes or protective cloaks, and melee weapons as dueling wands, enchanted staffs, or subtle magical artifacts while keeping all exact D&D stats (AC, damage, masteries).',
    starter: 'Torches flicker along the Great Hall of Hogwarts as the Sorting Hat rests upon its stool. Somewhere high above in the forbidden third-floor corridor, a heavy lock clicks shut.'
  },
  kk: {
    id: 'kk',
    name: 'Kingdom Keepers',
    book: 'Disney After Dark',
    books: [
      'Disney After Dark',
      'Disney at Dawn',
      'Disney in Shadow',
      'Power Play',
      'Shell Game',
      'Dark Passage',
      'The Insider'
    ],
    era: 'Modern Day',
    magic: 'Hidden / DHI Tech',
    guide: 'Finn Whitman & Wayne Kresky',
    tone: 'Fast-paced modern mystery inside Disney parks after hours; animatronics, Overtakers, and hologram tech.',
    gearMask: 'Keep all D&D stats (AC, damage, masteries) identical, but describe armor as padded security jackets/tactical vests and medieval weapons as modern park equivalents (e.g., flashlight baton, prop blade, fire axe, slingshot/compound bow, first-aid kit).',
    starter: 'The Magic Kingdom gates clang shut at midnight. Beneath the glowing lights of Main Street U.S.A., a holographic shimmer pulls you into the park alongside Finn Whitman—just as the silhouettes of the Overtakers stir near the castle.'
  },
  hg: {
    id: 'hg',
    name: 'The Hunger Games',
    book: 'The Hunger Games',
    books: [
      'The Hunger Games',
      'Catching Fire',
      'Mockingjay',
      'The Ballad of Songbirds and Snakes'
    ],
    era: 'Post-Apocalyptic Panem',
    magic: 'None / Sci-Fi Tech',
    guide: 'Haymitch Abernathy & Katniss Everdeen',
    tone: 'Gritty survival, arena tactics, Capitol intrigue, scarce supplies, high-stakes alliances.',
    gearMask: 'Keep all D&D stats (AC, damage, masteries) identical, but describe armor as arena flak jackets/tactical gear, bows as compound bows, potions as sponsor medicine/med-kits, and heavy weapons as arena survival axes/spears.',
    starter: 'The District 12 crowd falls dead silent beneath the scorching summer sky as Effie Trinket approaches the glass reaping bowl. Behind you, Haymitch Abernathy mutters a quiet warning about staying alive.'
  },
  custom: {
    id: 'custom',
    name: 'Custom Book World',
    book: 'Your Chosen Novel',
    books: [],
    era: 'Custom Era',
    magic: 'Customizable',
    guide: 'Canonical Main Character',
    tone: 'Follow the exact canon plot of the user’s chosen book, letting main characters guide the hero.',
    starter: 'You step across the threshold into your chosen novel. The opening chapter begins right before you—what do you do first?'
  }
};

const BOOK_OVERRIDES = {
  'The Hobbit': {
    guide: 'Gandalf & Thorin Oakenshield',
    starter: 'Lantern light glows warmly inside Bag End as Bilbo Baggins nervously sets out tea for an unexpected crowd of Dwarves. Gandalf taps his pipe against the mantle while Thorin Oakenshield unfurls an ancient map of the Lonely Mountain before you.'
  }
};

const getBookMeta = (worldId, bookTitle) => {
  const pack = WORLD_PACKS[worldId] || WORLD_PACKS.lotr;
  const ov = BOOK_OVERRIDES[bookTitle] || {};
  return {
    guide: ov.guide || pack.guide,
    starter: ov.starter || pack.starter
  };
};

const WORLD_THEMES = {
  lotr: { glow: 'from-emerald-500/20 via-amber-500/10 to-transparent', accent: 'text-emerald-300', bar: 'bg-emerald-500' },
  got: { glow: 'from-red-600/20 via-slate-500/10 to-transparent', accent: 'text-red-300', bar: 'bg-red-500' },
  hp: { glow: 'from-indigo-500/25 via-amber-500/10 to-transparent', accent: 'text-indigo-300', bar: 'bg-indigo-400' },
  kk: { glow: 'from-sky-500/20 via-cyan-500/10 to-transparent', accent: 'text-sky-300', bar: 'bg-sky-400' },
  hg: { glow: 'from-orange-600/25 via-amber-500/10 to-transparent', accent: 'text-orange-300', bar: 'bg-orange-500' },
  custom: { glow: 'from-amber-500/20 via-orange-500/10 to-transparent', accent: 'text-amber-300', bar: 'bg-amber-400' }
};

const BOOK_CHAPTERS = {
  lotr: [
    'Ch. 1: The Shire & Bag End',
    'Ch. 2: Bree & The Prancing Pony',
    'Ch. 3: Weathertop',
    'Ch. 4: Council of Elrond',
    'Ch. 5: Mines of Moria',
    'Ch. 6: Lothlórien',
    'Ch. 7: Amon Hen'
  ],
  got: [
    'Ch. 1: Winterfell & The King’s Arrival',
    'Ch. 2: The Kingsroad South',
    'Ch. 3: King’s Landing Intrigue',
    'Ch. 4: The Crossroads Inn',
    'Ch. 5: Whispering Wood',
    'Ch. 6: Fire & Blood'
  ],
  hp: [
    'Ch. 1: Diagon Alley & Sorting',
    'Ch. 2: First Lessons & Potions',
    'Ch. 3: Halloween Troll',
    'Ch. 4: The Mirror of Erised',
    'Ch. 5: The Forbidden Forest',
    'Ch. 6: Through the Trapdoor'
  ],
  kk: [
    'Ch. 1: Midnight Entry',
    'Ch. 2: Main Street Shadows',
    'Ch. 3: Adventureland Ambush',
    'Ch. 4: The Underground Tunnels',
    'Ch. 5: Confrontation at the Castle'
  ],
  hg: [
    'Ch. 1: The Reaping',
    'Ch. 2: The Tribute Train & Training',
    'Ch. 3: The Bloodbath',
    'Ch. 4: Surviving the Arena',
    'Ch. 5: The Final Showdown'
  ],
  custom: [
    'Ch. 1: The Inciting Incident',
    'Ch. 2: Crossing the Threshold',
    'Ch. 3: Rising Danger',
    'Ch. 4: The Turning Point',
    'Ch. 5: The Climax'
  ]
};

// ============================================================
// EQUIPMENT, BESTIARY, SKILLS, SPELLS, LOOT, GENERATORS
// ============================================================

const GEAR_CATALOG = [
  { id: 'longsword', name: 'Longsword', category: 'Weapon', weightKg: 1.4, cost: 15, acBonus: 0, dmg: '1d8 slashing', mastery: 'Sap (Disadv on foe’s next attack)' },
  { id: 'rapier', name: 'Rapier', category: 'Weapon', weightKg: 0.9, cost: 25, acBonus: 0, dmg: '1d8 piercing', mastery: 'Vex (Adv on your next attack vs target)' },
  { id: 'greatsword', name: 'Greatsword', category: 'Weapon', weightKg: 2.7, cost: 50, acBonus: 0, dmg: '2d6 slashing', mastery: 'Graze (Deal ability mod dmg on miss)' },
  { id: 'shortsword', name: 'Shortsword', category: 'Weapon', weightKg: 0.9, cost: 10, acBonus: 0, dmg: '1d6 piercing', mastery: 'Vex (Adv on your next attack vs target)' },
  { id: 'battleaxe', name: 'Battleaxe', category: 'Weapon', weightKg: 1.8, cost: 10, acBonus: 0, dmg: '1d8 slashing', mastery: 'Topple (CON save or knocked prone)' },
  { id: 'warhammer', name: 'Warhammer', category: 'Weapon', weightKg: 0.9, cost: 15, acBonus: 0, dmg: '1d8 bludgeoning', mastery: 'Push (Push Large or smaller foe 10 ft)' },
  { id: 'halberd', name: 'Halberd (2H Reach)', category: 'Weapon', weightKg: 2.7, cost: 20, acBonus: 0, dmg: '1d10 slashing', mastery: 'Cleave (Hit adjacent foe on hit)' },
  { id: 'glaive', name: 'Glaive (2H Reach)', category: 'Weapon', weightKg: 2.7, cost: 20, acBonus: 0, dmg: '1d10 slashing', mastery: 'Graze (Deal ability mod dmg on miss)' },
  { id: 'pike', name: 'Pike (2H Reach)', category: 'Weapon', weightKg: 8.2, cost: 5, acBonus: 0, dmg: '1d10 piercing', mastery: 'Push (Push Large or smaller foe 10 ft)' },
  { id: 'lance', name: 'Lance (2H Reach)', category: 'Weapon', weightKg: 2.7, cost: 10, acBonus: 0, dmg: '1d12 piercing', mastery: 'Topple (CON save or knocked prone)' },
  { id: 'mace', name: 'Mace', category: 'Weapon', weightKg: 1.8, cost: 5, acBonus: 0, dmg: '1d6 bludgeoning', mastery: 'Sap (Disadv on foe’s next attack)' },
  { id: 'handaxe', name: 'Handaxe', category: 'Weapon', weightKg: 0.9, cost: 5, acBonus: 0, dmg: '1d6 slashing', mastery: 'Vex (Adv on your next attack vs target)' },
  { id: 'longbow', name: 'Longbow', category: 'Weapon', weightKg: 0.9, cost: 50, acBonus: 0, dmg: '1d8 piercing', mastery: 'Slow (Reduce foe’s speed by 10 ft)' },
  { id: 'light_crossbow', name: 'Light Crossbow', category: 'Weapon', weightKg: 2.3, cost: 25, acBonus: 0, dmg: '1d8 piercing', mastery: 'Slow (Reduce foe’s speed by 10 ft)' },
  { id: 'dagger', name: 'Dagger', category: 'Weapon', weightKg: 0.5, cost: 2, acBonus: 0, dmg: '1d4 piercing', mastery: 'Nick (Extra off-hand light attack)' },
  { id: 'staff', name: 'Quarterstaff', category: 'Weapon', weightKg: 1.8, cost: 1, acBonus: 0, dmg: '1d6 bludgeoning', mastery: 'Topple (CON save or knocked prone)' },
  { id: 'leather', name: 'Leather Armor', category: 'Armor', weightKg: 4.5, cost: 10, baseAc: 11, dexCap: 10 },
  { id: 'studded', name: 'Studded Leather', category: 'Armor', weightKg: 5.9, cost: 45, baseAc: 12, dexCap: 10 },
  { id: 'chain_shirt', name: 'Chain Shirt', category: 'Armor', weightKg: 9.1, cost: 50, baseAc: 13, dexCap: 2 },
  { id: 'scale_mail', name: 'Scale Mail', category: 'Armor', weightKg: 20.4, cost: 50, baseAc: 14, dexCap: 2 },
  { id: 'chain', name: 'Chain Mail', category: 'Armor', weightKg: 25.0, cost: 75, baseAc: 16, dexCap: 0 },
  { id: 'breastplate', name: 'Breastplate', category: 'Armor', weightKg: 9.1, cost: 400, baseAc: 14, dexCap: 2 },
  { id: 'halfplate', name: 'Half Plate', category: 'Armor', weightKg: 18.0, cost: 750, baseAc: 15, dexCap: 2 },
  { id: 'shield', name: 'Steel Shield', category: 'Shield', weightKg: 2.7, cost: 10, acBonus: 2 },
  { id: 'potion', name: 'Healing Potion', category: 'Consumable', weightKg: 0.25, cost: 50, effect: 'Heal 2d4+2 HP' },
  { id: 'pack', name: 'Explorer’s Pack', category: 'Gear', weightKg: 26.8, cost: 10, effect: 'Bedroll, rope, torches, rations' },
  { id: 'mithril', name: 'Mithril Shirt (LotR)', category: 'Armor', weightKg: 2.0, cost: 500, baseAc: 13, dexCap: 10 },
  { id: 'lembas', name: 'Lembas Bread (LotR)', category: 'Consumable', weightKg: 0.2, cost: 25, effect: 'Full day of nourishment' },
  { id: 'valyrian', name: 'Valyrian Blade (GoT)', category: 'Weapon', weightKg: 1.1, cost: 1000, dmg: '1d8+2 slashing', mastery: 'Sap (Disadv on foe’s next attack)' },
  { id: 'wand', name: 'Holly & Phoenix Wand (HP)', category: 'Gear', weightKg: 0.1, cost: 50, effect: 'Arcane spellcasting focus' }
];

const CLASS_STARTER_PACKS = {
  fighter: { label: 'Fighter Kit', ids: ['longsword', 'chain', 'shield', 'potion', 'pack'] },
  rogue: { label: 'Rogue Kit', ids: ['rapier', 'dagger', 'leather', 'potion', 'pack'] },
  wizard: { label: 'Wizard Kit', ids: ['staff', 'dagger', 'wand', 'potion', 'pack'] },
  ranger: { label: 'Ranger Kit', ids: ['longbow', 'shortsword', 'studded', 'potion', 'pack'] },
  polearm: { label: 'Polearm Kit', ids: ['halberd', 'leather', 'potion', 'pack'] },
  lotr: { label: 'Middle-earth Kit', ids: ['longsword', 'leather', 'lembas', 'pack'] },
  got: { label: 'Westeros Kit', ids: ['battleaxe', 'chain_shirt', 'potion', 'pack'] }
};

const BESTIARY = [
  { name: 'Orc Marauder', ac: 13, hp: 15, atk: '+5 (1d12+3)', note: 'Aggressive bonus-action dash toward foes.' },
  { name: 'Cave Troll', ac: 15, hp: 84, atk: '+7 (2d6+4)', note: 'Multiattack: bite and two claws.' },
  { name: 'Nazgûl (Ringwraith)', ac: 18, hp: 112, atk: '+8 (1d8+4 + necrotic)', note: 'Aura of Dread; resists non-magical steel.' },
  { name: 'White Walker', ac: 16, hp: 78, atk: '+7 (1d8+4 + cold)', note: 'Shatters ordinary iron; vulnerable to Valyrian steel.' },
  { name: 'Dementor', ac: 14, hp: 52, atk: '+6 (psychic drain)', note: 'Chills air; weak to radiant Patronus light.' },
  { name: 'Young Dragon', ac: 18, hp: 178, atk: '+10 (2d10+6)', note: 'Breath weapon on recharge 5–6.' }
];
const FEATS_DB = [
  // Player's Handbook (PHB)
  { id: 'actor', name: 'Actor', bonus: '+1 CHA; Adv on Deception/Performance impersonating' },
  { id: 'alert', name: 'Alert', origin: true, bonus: '+5 Initiative, cannot be surprised, unseen foes lack Adv' },
  { id: 'athlete', name: 'Athlete', bonus: '+1 STR or DEX; stand from prone cheaply, climb fast' },
  { id: 'charger', name: 'Charger', bonus: 'Dash + bonus action melee attack (+5 dmg) or shove' },
  { id: 'crossbow_expert', name: 'Crossbow Expert', bonus: 'Ignore loading, no close-range disadv, bonus hand crossbow shot' },
  { id: 'defensive_duelist', name: 'Defensive Duelist', bonus: 'Reaction to add Prof bonus to AC with finesse weapon' },
  { id: 'dual_wielder', name: 'Dual Wielder', bonus: '+1 AC dual-wielding; use non-light weapons; draw both' },
  { id: 'dungeon_delver', name: 'Dungeon Delver', bonus: 'Adv on trap detection/saves; half trap damage' },
  { id: 'durable', name: 'Durable', bonus: '+1 CON; minimum Hit Die roll equals 2× CON mod' },
  { id: 'elemental_adept', name: 'Elemental Adept', bonus: 'Spells ignore chosen elemental resistance; treat 1s as 2s' },
  { id: 'grappler', name: 'Grappler', bonus: 'Adv attacking grappled foes; can pin to restrain both' },
  { id: 'great_weapon_master', name: 'Great Weapon Master', bonus: 'Bonus attack on crit/kill; -5 hit / +10 heavy melee dmg' },
  { id: 'healer', name: 'Healer', origin: true, bonus: 'Healer’s kit restores 1d6+4+level HP per short rest' },
  { id: 'heavily_armored', name: 'Heavily Armored', bonus: '+1 STR; gain Heavy Armor proficiency' },
  { id: 'heavy_armor_master', name: 'Heavy Armor Master', bonus: '+1 STR; reduce nonmagical B/P/S dmg by 3 in heavy armor' },
  { id: 'inspiring_leader', name: 'Inspiring Leader', bonus: '10-min speech grants allies level + CHA temp HP' },
  { id: 'keen_mind', name: 'Keen Mind', bonus: '+1 INT; know north/time; recall anything from past month' },
  { id: 'lightly_armored', name: 'Lightly Armored', bonus: '+1 STR or DEX; gain Light Armor proficiency' },
  { id: 'linguist', name: 'Linguist', bonus: '+1 INT; learn 3 languages; create hidden ciphers' },
  { id: 'lucky', name: 'Lucky', origin: true, bonus: '3 luck points per long rest to reroll d20s' },
  { id: 'mage_slayer', name: 'Mage Slayer', bonus: 'Reaction attack vs caster; disadv on their conc. saves' },
  { id: 'magic_initiate', name: 'Magic Initiate', origin: true, bonus: 'Learn 2 cantrips & 1 1st-level spell (1/long rest)' },
  { id: 'martial_adept', name: 'Martial Adept', bonus: 'Learn 2 Battle Master maneuvers & 1 d6 Superiority Die' },
  { id: 'medium_armor_master', name: 'Medium Armor Master', bonus: 'No Stealth disadv; max +3 DEX to AC in medium armor' },
  { id: 'mobile', name: 'Mobile', bonus: '+10 ft speed; Dash ignores difficult terrain; no OA on target' },
  { id: 'moderately_armored', name: 'Moderately Armored', bonus: '+1 STR or DEX; gain Medium Armor & Shield proficiency' },
  { id: 'mounted_combatant', name: 'Mounted Combatant', bonus: 'Adv vs unmounted smaller foes; redirect hits from mount' },
  { id: 'observant', name: 'Observant', bonus: '+1 INT or WIS; read lips; +5 Passive Perception/Investigation' },
  { id: 'polearm_master', name: 'Polearm Master', bonus: 'Bonus butt-end 1d4 attack; OA when foes enter reach' },
  { id: 'resilient', name: 'Resilient', bonus: '+1 chosen stat; gain saving throw proficiency in it' },
  { id: 'ritual_caster', name: 'Ritual Caster', bonus: 'Learn 2 1st-level rituals & copy more into ritual book' },
  { id: 'savage_attacker', name: 'Savage Attacker', origin: true, bonus: '1/turn reroll melee weapon damage dice & use either' },
  { id: 'sentinel', name: 'Sentinel', bonus: 'Opportunity attacks drop speed to 0; ignore Disengage' },
  { id: 'sharpshooter', name: 'Sharpshooter', bonus: 'Ignore cover & long range; -5 hit / +10 ranged dmg' },
  { id: 'shield_master', name: 'Shield Master', bonus: 'Bonus shove with shield; add shield AC to DEX saves' },
  { id: 'skilled', name: 'Skilled', origin: true, bonus: 'Gain proficiency in any 3 skills or tools' },
  { id: 'skulker', name: 'Skulker', bonus: 'Hide lightly obscured; missed ranged shots stay hidden' },
  { id: 'spell_sniper', name: 'Spell Sniper', bonus: 'Double spell range; ignore cover; learn 1 attack cantrip' },
  { id: 'tavern_brawler', name: 'Tavern Brawler', origin: true, bonus: '+1 STR/CON; 1d4 unarmed; bonus grapple on hit' },
  { id: 'tough', name: 'Tough', origin: true, bonus: '+2 Max HP per character level' },
  { id: 'war_caster', name: 'War Caster', bonus: 'Adv on CON conc. saves; cast spells as OA & with full hands' },
  { id: 'weapon_master', name: 'Weapon Master', bonus: '+1 STR or DEX; gain proficiency in 4 weapons' },

  // Xanathar's Guide to Everything (Racial Feats)
  { id: 'bountiful_luck', name: 'Bountiful Luck (Halfling)', bonus: 'Reaction to let nearby ally reroll a natural 1' },
  { id: 'dragon_fear', name: 'Dragon Fear (Dragonborn)', bonus: '+1 STR/CON/CHA; breath weapon can frighten foes' },
  { id: 'dragon_hide', name: 'Dragon Hide (Dragonborn)', bonus: '+1 STR/CON/CHA; 13+DEX natural armor & 1d4 claws' },
  { id: 'drow_high_magic', name: 'Drow High Magic (Elf)', bonus: 'Detect Magic at will; Levitate & Dispel Magic 1/day' },
  { id: 'dwarven_fortitude', name: 'Dwarven Fortitude (Dwarf)', bonus: '+1 CON; spend a Hit Die when taking Dodge action' },
  { id: 'elven_accuracy', name: 'Elven Accuracy (Elf/Half-Elf)', bonus: '+1 DEX/INT/WIS/CHA; reroll 1 die on Advantage' },
  { id: 'fade_away', name: 'Fade Away (Gnome)', bonus: '+1 DEX or INT; reaction to turn invisible on damage' },
  { id: 'fey_teleportation', name: 'Fey Teleportation (High Elf)', bonus: '+1 INT or CHA; Sylvan; Misty Step 1/short rest' },
  { id: 'flames_of_phlegethos', name: 'Flames of Phlegethos (Tiefling)', bonus: '+1 INT or CHA; reroll fire 1s; flame cloak on cast' },
  { id: 'infernal_constitution', name: 'Infernal Constitution (Tiefling)', bonus: '+1 CON; resist cold/poison; Adv vs poisoned' },
  { id: 'orcish_fury', name: 'Orcish Fury (Half-Orc)', bonus: '+1 STR or CON; extra weapon die 1/rest; reaction strike' },
  { id: 'prodigy', name: 'Prodigy (Human/Half)', bonus: '1 skill, 1 tool, 1 language, and 1 Expertise' },
  { id: 'second_chance', name: 'Second Chance (Halfling)', bonus: '+1 DEX/CON/CHA; force attacker to reroll hit 1/rest' },
  { id: 'squat_nimbleness', name: 'Squat Nimbleness (Small/Dwarf)', bonus: '+1 STR or DEX; +5 ft speed; Adv escaping grapples' },
  { id: 'wood_elf_magic', name: 'Wood Elf Magic (Wood Elf)', bonus: 'Learn 1 Druid cantrip, Longstrider & Pass Without Trace' },

  // Tasha's Cauldron of Everything (TCoE)
  { id: 'artificer_initiate', name: 'Artificer Initiate', bonus: 'Learn 1 Artificer cantrip, 1st-level spell & tool prof' },
  { id: 'chef', name: 'Chef', bonus: '+1 CON or WIS; cook short-rest healing & temp HP treats' },
  { id: 'crusher', name: 'Crusher', bonus: '+1 STR or CON; push 5 ft on bludgeoning; crit grants Adv' },
  { id: 'eldritch_adept', name: 'Eldritch Adept', bonus: 'Learn 1 Warlock Eldritch Invocation' },
  { id: 'fey_touched', name: 'Fey Touched', bonus: '+1 INT/WIS/CHA; Misty Step + 1 divination/enchantment spell' },
  { id: 'fighting_initiate', name: 'Fighting Initiate', bonus: 'Learn 1 Fighter Fighting Style option' },
  { id: 'gunner', name: 'Gunner', bonus: '+1 DEX; firearms prof, ignore loading & close-range disadv' },
  { id: 'metamagic_adept', name: 'Metamagic Adept', bonus: 'Learn 2 Sorcerer Metamagics & gain 2 Sorcery Points' },
  { id: 'piercer', name: 'Piercer', bonus: '+1 STR or DEX; reroll 1 piercing die; +1 die on crit' },
  { id: 'poisoner', name: 'Poisoner', bonus: 'Ignore poison resistance; brew potent bonus-action poisons' },
  { id: 'shadow_touched', name: 'Shadow Touched', bonus: '+1 INT/WIS/CHA; Invisibility + 1 illusion/necromancy spell' },
  { id: 'skill_expert', name: 'Skill Expert', bonus: '+1 any stat; 1 skill prof & 1 Expertise' },
  { id: 'slasher', name: 'Slasher', bonus: '+1 STR or DEX; slow 10 ft on slash; crit imposes Disadv' },
  { id: 'telekinetic', name: 'Telekinetic', bonus: '+1 INT/WIS/CHA; invisible Mage Hand; bonus 5 ft shove' },
  { id: 'telepathic', name: 'Telepathic', bonus: '+1 INT/WIS/CHA; 60 ft telepathy; Detect Thoughts 1/day' },

  // Fizban's, Bigby's, Strixhaven & Supplement Feats
  { id: 'gift_chromatic_dragon', name: 'Gift of the Chromatic Dragon', bonus: 'Infuse weapon +1d4 element; reaction resist element' },
  { id: 'gift_gem_dragon', name: 'Gift of the Gem Dragon', bonus: '+1 INT/WIS/CHA; telekinetic 2d8 pushback reaction' },
  { id: 'gift_metallic_dragon', name: 'Gift of the Metallic Dragon', bonus: 'Cure Wounds 1/day; protective wings AC reaction' },
  { id: 'strixhaven_initiate', name: 'Strixhaven Initiate', bonus: '2 cantrips & 1 1st-level spell from chosen college' },
  { id: 'strike_of_the_giants', name: 'Strike of the Giants', bonus: 'Empower weapon hits with giant elemental energy' },
  { id: 'ember_of_fire_giant', name: 'Ember of the Fire Giant', bonus: '+1 STR/CON/WIS; fire resist; searing fire burst' },
  { id: 'vigor_of_hill_giant', name: 'Vigor of the Hill Giant', bonus: '+1 STR/CON/WIS; bonus HP from potions; resist prone' },
  { id: 'aberrant_dragonmark', name: 'Aberrant Dragonmark', bonus: '+1 CON; 1 Sorcerer cantrip & 1st-level spell (short rest)' },
  { id: 'revenant_blade', name: 'Revenant Blade', bonus: '+1 STR or DEX; +1 AC & finesse with double-bladed scimitar' },
  { id: 'svirfneblin_magic', name: 'Svirfneblin Magic (Deep Gnome)', bonus: 'Nondetection at will; Blindness, Blur, Disguise Self' }
];

const BACKGROUND_PERKS = {
  Acolyte: 'Shelter of the Faithful • +Religion & Insight edge',
  Charlatan: 'False Identity • +Deception & Sleight of Hand edge',
  Criminal: 'Criminal Contact • +Stealth & Thieves’ Tools edge',
  Entertainer: 'By Popular Demand • +Performance & Acrobatics edge',
  'Folk Hero': 'Rustic Hospitality • +Animal Handling & Survival edge',
  'Guild Artisan': 'Guild Membership • +Persuasion & Insight edge',
  Hermit: 'Discovery • +Medicine & Religion edge',
  Noble: 'Position of Privilege • +History & Persuasion edge',
  Outlander: 'Wanderer • +Athletics & Survival edge',
  Sage: 'Researcher • +Arcana & History edge',
  Sailor: 'Ship’s Passage • +Athletics & Perception edge',
  Soldier: 'Military Rank • +Athletics & Intimidation edge',
  Urchin: 'City Secrets • +Sleight of Hand & Stealth edge'
};

// 2024 D&D 5.5e: Free Origin Feat automatically granted by each Background
const BACKGROUND_ORIGIN_FEATS = {
  Acolyte: 'magic_initiate',
  Charlatan: 'skilled',
  Criminal: 'alert',
  Entertainer: 'skilled',
  'Folk Hero': 'tough',
  'Guild Artisan': 'skilled',
  Hermit: 'healer',
  Noble: 'skilled',
  Outlander: 'tough',
  Sage: 'magic_initiate',
  Sailor: 'tavern_brawler',
  Soldier: 'savage_attacker',
  Urchin: 'lucky'
};

const TAVERN_PREFIX = ['The Gilded', 'The Weeping', 'The Broken', 'The Sleeping', 'The Silver', 'The Crimson', 'The Wandering'];
const TAVERN_SUFFIX = ['Stag', 'Lantern', 'Griffin', 'Goblet', 'Oak', 'Anvil', 'Hound', 'Dragon'];
const DUNGEON_PREFIX = ['Crypts of', 'Obsidian Vault of', 'Sunken Halls of', 'Whispering Catacombs of', 'Ashen Spire of'];
const DUNGEON_SUFFIX = ['the Fallen King', 'Shadows', 'Ironwood', 'the First Age', 'Embers', 'Oathbreakers'];

const LOOT_ITEMS = [
  { name: 'Ruby Signet Ring', category: 'Gear', weightKg: 0.05, cost: 60, effect: 'Valuable trinket' },
  { name: 'Elven Cloak', category: 'Gear', weightKg: 0.5, cost: 120, effect: 'Advantage on Stealth' },
  { name: 'Silvered Dagger', category: 'Weapon', weightKg: 0.5, cost: 100, dmg: '1d4+1 piercing' },
  { name: 'Greater Healing Potion', category: 'Consumable', weightKg: 0.25, cost: 150, effect: 'Heal 4d4+4 HP' },
  { name: 'Scroll of Misty Step', category: 'Consumable', weightKg: 0.05, cost: 75, effect: 'Single-use teleport' }
];

// ============================================================
// PRESTIGE SHRINE (100 BASE + CLASS + SUBCLASS + RACE)
// ============================================================

const STORAGE_KEY = 'phoenix_dnd_active_v1';
const SAVES_KEY = 'phoenix_dnd_saves_v1';
const PRESTIGE_KEY = 'phoenix_dnd_prestige_v1';
const CUSTOM_BOOKS_KEY = 'phoenix_dnd_custom_books_v1';
const ROSTER_KEY = 'phoenix_dnd_roster_v1';
const SETTINGS_KEY = 'phoenix_dnd_settings_v1';

const DEFAULT_PRESTIGE = {
  points: 0,
  runsCompleted: 0,
  totalEarned: 0,
  upgrades: {}
};

const PRESTIGE_CATEGORIES = ['All', 'Stats', 'Vitality', 'Fortune', 'Combat', 'Lore', 'Relics', 'Class', 'Subclass', 'Race'];

const BASE_PRESTIGE_SHOP = [
  { id: 'stat_str', category: 'Stats', name: 'Brawn of the Ox', desc: '+1 starting STR per rank', baseCost: 12, max: 4 },
  { id: 'stat_dex', category: 'Stats', name: 'Grace of the Lynx', desc: '+1 starting DEX per rank', baseCost: 12, max: 4 },
  { id: 'stat_con', category: 'Stats', name: 'Stamina of Stone', desc: '+1 starting CON per rank', baseCost: 12, max: 4 },
  { id: 'stat_int', category: 'Stats', name: 'Keen Archive Mind', desc: '+1 starting INT per rank', baseCost: 12, max: 4 },
  { id: 'stat_wis', category: 'Stats', name: 'Watcher’s Instinct', desc: '+1 starting WIS per rank', baseCost: 12, max: 4 },
  { id: 'stat_cha', category: 'Stats', name: 'Silver Tongue', desc: '+1 starting CHA per rank', baseCost: 12, max: 4 },
  ...Array.from({ length: 16 }, (_, i) => ({
    id: `vit_${i + 1}`,
    category: 'Vitality',
    name: [
      'Phoenix Spark', 'Iron Lungs', 'Thick Hide', 'Second Heartbeat',
      'Scarred Resilience', 'Battle-Hardened Core', 'Quiet Recovery', 'Ember Blood',
      'Unbroken Spine', 'Traveler’s Grit', 'Deep Reserves', 'Warded Pulse',
      'Oak-Root Constitution', 'Winter Endurance', 'Triage Mastery', 'Ashen Rebirth'
    ][i],
    desc: `+${i < 10 ? 2 : 3} starting Max HP`,
    baseCost: 3 + Math.floor(i / 2),
    max: 3,
    hpGain: i < 10 ? 2 : 3
  })),
  ...Array.from({ length: 16 }, (_, i) => ({
    id: `for_${i + 1}`,
    category: 'Fortune',
    name: [
      'Inherited Purse', 'Merchant’s Favor', 'Hidden Coin Pouch', 'Noble Stipend',
      'Roadside Stash', 'Appraiser’s Eye', 'Guild Rebate', 'Tavern Tab Credit',
      'Silver Signet', 'Toll-Free Passage', 'Black-Market Contact', 'Royal Voucher',
      'Salvager’s Knack', 'Gemstone Cache', 'Patron’s Allowance', 'Gilded Bloodline'
    ][i],
    desc: `+${15 + (i % 4) * 5} starting Gold`,
    baseCost: 2 + Math.floor(i / 2),
    max: 5,
    goldGain: 15 + (i % 4) * 5
  })),
  ...Array.from({ length: 20 }, (_, i) => ({
    id: `com_${i + 1}`,
    category: 'Combat',
    name: [
      'Sharpened Edge', 'Steady Draw', 'Footwork Drill', 'Shield Wall Habit',
      'Quick Sheathe', 'Ambush Readiness', 'Parry Timing', 'Flanking Sense',
      'Grapple Leverage', 'Low-Light Aim', 'Riposte Reflex', 'Spear Reach',
      'Unarmed Conditioning', 'Armor Fitting', 'Tactical Spacing', 'Guard Break',
      'Measured Breathing', 'Duelist’s Poise', 'Counter-Strike', 'Veteran’s Tempo'
    ][i],
    desc: '+1 to niche combat / initiative bonus (flavor & DM edge)',
    baseCost: 4 + Math.floor(i / 3),
    max: 3
  })),
  ...Array.from({ length: 22 }, (_, i) => ({
    id: `lor_${i + 1}`,
    category: 'Lore',
    name: [
      'Cartographer’s Notes', 'Old Tongue Glossary', 'Herbology Pocketbook', 'Star-Chart Reading',
      'Lockpick Tension', 'Campfire Cookery', 'Weather Lore', 'Beast Track Index',
      'Rumor Network', 'Cipher Sketchbook', 'Noble Heraldry', 'Streetwise Intuition',
      'Dungeon Acoustics', 'Trapwire Sense', 'Knot-Tying Mastery', 'Animal Calm',
      'Forge Identification', 'Ancient Runes Primer', 'Maritime Bearings', 'Healer’s Poultice',
      'Diplomatic Etiquette', 'Chronicle Memory'
    ][i],
    desc: 'Grants starting utility edge & +5% XP gain flavor',
    baseCost: 3 + Math.floor(i / 4),
    max: 3
  })),
  ...Array.from({ length: 20 }, (_, i) => ({
    id: `rel_${i + 1}`,
    category: 'Relics',
    name: [
      'Spare Healing Vial', 'Traveler’s Cloak', 'Fine Whetstone', 'Silvered Dagger',
      'Brass Compass', 'Warm Wool Bedroll', 'Masterwork Bowstring', 'Chalk & Pitons',
      'Amulet of Calm', 'Elven Rope Coil', 'Smoked Rations Pack', 'Steel Buckler',
      'Ink & Quill Set', 'Signal Whistle', 'Oil & Flint Box', 'Reinforced Boots',
      'Signet Ring', 'Lembas Morsel', 'Mithril Weave Scrap', 'Valyrian Charm'
    ][i],
    desc: i >= 17 ? 'Unlocks rare starting heirloom gear' : 'Adds useful starting kit item',
    baseCost: i >= 17 ? 18 : 4 + Math.floor(i / 3),
    max: 1
  }))
];

const CLASS_PRESTIGE_UPGRADES = Object.entries(CLASSES_DB).flatMap(([clsName, info]) => {
  const templates = [
    { suffix: 'Training', desc: `${clsName}: +1 starting HP & drilled fundamentals`, baseCost: 4, max: 3, hpGain: 1 },
    { suffix: 'Discipline', desc: `${clsName}: +1 niche bonus to ${info.primary} checks`, baseCost: 6, max: 2 },
    { suffix: 'Saving Grace', desc: `${clsName}: Edge on ${info.saves} saving throws`, baseCost: 7, max: 2 },
    { suffix: 'Signature Edge', desc: `${clsName}: Enhance core feature (${info.features.split(',')[0]})`, baseCost: 8, max: 2 },
    { suffix: 'Quartermaster', desc: `${clsName}: +10 starting Gold for class kit`, baseCost: 3, max: 3, goldGain: 10 }
  ];
  return templates.map((t, i) => ({
    id: `cls_${clsName.toLowerCase()}_${i + 1}`,
    category: 'Class',
    targetClass: clsName,
    name: `${clsName} ${t.suffix}`,
    desc: t.desc,
    baseCost: t.baseCost,
    max: t.max,
    hpGain: t.hpGain || 0,
    goldGain: t.goldGain || 0
  }));
});

const SUBCLASS_PRESTIGE_UPGRADES = Object.entries(CLASSES_DB).flatMap(([clsName, info]) =>
  (info.subclasses || []).flatMap((sub) => [
    {
      id: `sub_${sub.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_1`,
      category: 'Subclass',
      targetClass: clsName,
      targetSubclass: sub.name,
      name: `${sub.name}: Initiate`,
      desc: `${clsName} • Minor talent boost for ${sub.name}`,
      baseCost: 7,
      max: 2
    },
    {
      id: `sub_${sub.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_2`,
      category: 'Subclass',
      targetClass: clsName,
      targetSubclass: sub.name,
      name: `${sub.name}: Mastery`,
      desc: `${clsName} • +2 HP & refined ${sub.name} synergy`,
      baseCost: 11,
      max: 1,
      hpGain: 2
    }
  ])
);

const RACE_PRESTIGE_UPGRADES = ANCESTRIES.flatMap((anc) => [
  {
    id: `rac_${anc.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_1`,
    category: 'Race',
    targetRace: anc.name,
    name: `${anc.name} Heritage`,
    desc: `${anc.name}: +1 starting HP & ancestral resilience`,
    baseCost: 4,
    max: 3,
    hpGain: 1
  },
  {
    id: `rac_${anc.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_2`,
    category: 'Race',
    targetRace: anc.name,
    name: `${anc.name} Lore`,
    desc: `${anc.name}: +10 starting Gold & cultural favor`,
    baseCost: 4,
    max: 3,
    goldGain: 10
  },
  {
    id: `rac_${anc.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_3`,
    category: 'Race',
    targetRace: anc.name,
    name: `${anc.name} Stride`,
    desc: `${anc.name}: Minor edge on travel, initiative, & stealth`,
    baseCost: 6,
    max: 2
  }
]);

const PRESTIGE_SHOP = [
  ...BASE_PRESTIGE_SHOP,
  ...CLASS_PRESTIGE_UPGRADES,
  ...SUBCLASS_PRESTIGE_UPGRADES,
  ...RACE_PRESTIGE_UPGRADES
];

// ============================================================
// HELPERS
// ============================================================

const calcMod = (score) => Math.floor(((score || 10) - 10) / 2);
const formatMod = (mod) => (mod >= 0 ? `+${mod}` : `${mod}`);
const getProfBonus = (level) => Math.ceil((level || 1) / 4) + 1;
const rollDie = (sides) => Math.floor(Math.random() * sides) + 1;
const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Lightweight safe Markdown renderer for story bubbles (**bold** & *italics*)
const renderStoryText = (text = '') => {
  const parts = String(text).split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx} className="font-bold text-amber-300">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={idx} className="italic text-slate-300">{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

const getFeatStatBonuses = (featIds = []) => {
  const bonuses = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  featIds.forEach((id) => {
    const keys = FEAT_STAT_BONUSES[id] || [];
    keys.forEach((k) => { bonuses[k] += 1; });
  });
  return bonuses;
};

const FEAT_STAT_BONUSES = {
  actor: ['cha'],
  athlete: ['str', 'dex'],
  durable: ['con'],
  heavily_armored: ['str'],
  heavy_armor_master: ['str'],
  keen_mind: ['int'],
  lightly_armored: ['str', 'dex'],
  linguist: ['int'],
  moderately_armored: ['str', 'dex'],
  observant: ['int', 'wis'],
  resilient: ['str', 'dex', 'con', 'int', 'wis', 'cha'],
  tavern_brawler: ['str', 'con'],
  weapon_master: ['str', 'dex'],
  dragon_fear: ['str', 'con', 'cha'],
  dragon_hide: ['str', 'con', 'cha'],
  dwarven_fortitude: ['con'],
  elven_accuracy: ['dex', 'int', 'wis', 'cha'],
  fade_away: ['dex', 'int'],
  fey_teleportation: ['int', 'cha'],
  flames_of_phlegethos: ['int', 'cha'],
  infernal_constitution: ['con'],
  orcish_fury: ['str', 'con'],
  second_chance: ['dex', 'con', 'cha'],
  squat_nimbleness: ['str', 'dex'],
  chef: ['con', 'wis'],
  crusher: ['str', 'con'],
  fey_touched: ['int', 'wis', 'cha'],
  gunner: ['dex'],
  piercer: ['str', 'dex'],
  shadow_touched: ['int', 'wis', 'cha'],
  skill_expert: ['str', 'dex', 'con', 'int', 'wis', 'cha'],
  slasher: ['str', 'dex'],
  telekinetic: ['int', 'wis', 'cha'],
  telepathic: ['int', 'wis', 'cha'],
  gift_gem_dragon: ['int', 'wis', 'cha'],
  ember_of_fire_giant: ['str', 'con', 'wis'],
  vigor_of_hill_giant: ['str', 'con', 'wis'],
  aberrant_dragonmark: ['con'],
  revenant_blade: ['str', 'dex']
};

const stripHiddenTags = (text = '') =>
  String(text)
    .replace(/\[(HP|XP|GOLD|PET_HP):\s*[+-]?\d+\]/gi, '')
    .replace(/\[(BATTLE_START|BATTLE_END|SHOP_OPEN|SHOP_CLOSE|PET_REMOVE)\]/gi, '')
    .replace(/\[(PET_ADD|COMP_JOIN|COMP_LEAVE|COMP_GEAR_ADD|COMP_GEAR_REMOVE|COMP_GOLD|ITEM_ADD|LOCATION|MOVE):[^\]]+\]/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

// Tough grants +2 Max HP per character level (retroactive when taken later)
const getToughHpBonus = (level = 1, featIds = []) =>
  featIds.includes('tough') ? level * 2 : 0;

// 2024 D&D 5.5e Pet / Familiar / Class Companion Stat Blocks
const PET_STATS_DB = {
  Wolf: { hp: 11, ac: 13, speed: '40 ft', stats: { str: 12, dex: 15, con: 12, int: 3, wis: 12, cha: 6 }, atk: 'Bite +4 (2d4+2 piercing)', traits: 'Keen Hearing & Smell, Pack Tactics' },
  Owl: { hp: 1, ac: 11, speed: '5 ft, fly 60 ft', stats: { str: 3, dex: 13, con: 8, int: 2, wis: 12, cha: 7 }, atk: 'Talons +3 (1 slashing)', traits: 'Flyby, Keen Hearing & Sight, Darkvision 120 ft' },
  Raven: { hp: 1, ac: 12, speed: '10 ft, fly 50 ft', stats: { str: 2, dex: 14, con: 8, int: 2, wis: 12, cha: 6 }, atk: 'Beak +4 (1 piercing)', traits: 'Mimicry (simple sounds & voices)' },
  Cat: { hp: 2, ac: 12, speed: '40 ft, climb 30 ft', stats: { str: 3, dex: 15, con: 10, int: 3, wis: 12, cha: 7 }, atk: 'Claws +0 (1 slashing)', traits: 'Keen Smell, Darkvision 60 ft' },
  Hound: { hp: 12, ac: 12, speed: '40 ft', stats: { str: 13, dex: 14, con: 12, int: 3, wis: 12, cha: 7 }, atk: 'Bite +4 (1d6+2 piercing)', traits: 'Keen Hearing & Smell, Pack Tactics' },
  Fox: { hp: 2, ac: 13, speed: '30 ft, burrow 5 ft', stats: { str: 2, dex: 16, con: 11, int: 3, wis: 12, cha: 6 }, atk: 'Bite +5 (1 piercing)', traits: 'Keen Hearing, Darkvision 60 ft' },
  Imp: { hp: 10, ac: 13, speed: '20 ft, fly 40 ft', stats: { str: 6, dex: 17, con: 13, int: 11, wis: 12, cha: 14 }, atk: 'Sting +5 (1d4+3 + 3d6 poison)', traits: 'Magic Resistance, Devil’s Sight, Invisibility (Warlock)' },
  Pseudodragon: { hp: 7, ac: 13, speed: '15 ft, fly 60 ft', stats: { str: 6, dex: 15, con: 13, int: 10, wis: 12, cha: 10 }, atk: 'Sting +4 (1d4+2 piercing)', traits: 'Keen Senses, Magic Resistance, Limited Telepathy' },
  Sprite: { hp: 2, ac: 15, speed: '10 ft, fly 40 ft', stats: { str: 3, dex: 18, con: 10, int: 14, wis: 13, cha: 11 }, atk: 'Longsword +2 (1 slashing)', traits: 'Heart Sight, Invisibility (Warlock)' },
  'Beast of the Land': { hp: 20, ac: 13, speed: '40 ft, climb 40 ft', stats: { str: 14, dex: 14, con: 15, int: 8, wis: 14, cha: 11 }, atk: 'Maul (1d8+2 + Prof)', traits: 'Primal Bond, Charge (Ranger Companion)' }
};

// 2024 D&D 5.5e Fighting Styles
const FIGHTING_STYLES = [
  { name: 'Defense', desc: '+1 bonus to AC while wearing armor.' },
  { name: 'Dueling', desc: '+2 bonus to damage rolls when wielding a single melee weapon in one hand.' },
  { name: 'Great Weapon Fighting', desc: 'Reroll 1s and 2s on damage dice for two-handed or versatile melee weapons.' },
  { name: 'Archery', desc: '+2 bonus to attack rolls made with ranged weapons.' },
  { name: 'Protection', desc: 'Use Reaction with a shield to impose Disadvantage on an attack against an adjacent ally.' },
  { name: 'Two-Weapon Fighting', desc: 'Add your ability modifier to the damage of your off-hand attack.' },
  { name: 'Blind Fighting', desc: 'Gain 10 ft Blindsight to perceive invisible or obscured foes.' },
  { name: 'Interception', desc: 'Use Reaction to reduce damage dealt to an adjacent ally by 1d10 + Prof bonus.' }
];

// Detailed Class Features by Level (tap-to-expand reminders)
const CLASS_FEATURES_DETAILED = {
  Fighter: [
    { lvl: 1, name: 'Fighting Style', desc: 'Choose a combat specialization (e.g., Defense, Dueling, Great Weapon Fighting) granting a permanent martial bonus.' },
    { lvl: 1, name: 'Second Wind', desc: 'Bonus Action: Regain 1d10 + Fighter level HP. Regain uses on Short/Long Rest (2 uses at Lv.1, 3 at Lv.4).' },
    { lvl: 1, name: 'Weapon Mastery', desc: 'Use mastery properties (Sap, Vex, Cleave, Graze, Push, Topple, Slow, Nick) with your trained weapons.' },
    { lvl: 2, name: 'Action Surge', desc: 'Once per Short/Long Rest, take one additional Action on your turn.' },
    { lvl: 2, name: 'Tactical Mind', desc: 'Expend a use of Second Wind to add 1d10 to a failed ability check.' },
    { lvl: 5, name: 'Extra Attack', desc: 'Attack twice, instead of once, whenever you take the Attack action on your turn.' }
  ],
  Barbarian: [
    { lvl: 1, name: 'Rage', desc: 'Bonus Action: Advantage on STR checks/saves, bonus melee damage, and Resistance to Bludgeoning/Piercing/Slashing damage.' },
    { lvl: 1, name: 'Unarmored Defense', desc: 'While not wearing armor, your AC equals 10 + DEX mod + CON mod.' },
    { lvl: 2, name: 'Reckless Attack', desc: 'Gain Advantage on STR melee attacks this turn, but attacks against you have Advantage.' }
  ],
  Rogue: [
    { lvl: 1, name: 'Expertise', desc: 'Double your proficiency bonus for two chosen skills.' },
    { lvl: 1, name: 'Sneak Attack', desc: 'Deal extra d6 damage once per turn when you have Advantage or an ally is adjacent to the target.' },
    { lvl: 2, name: 'Cunning Action', desc: 'Use a Bonus Action to Dash, Disengage, or Hide.' }
  ],
  Wizard: [
    { lvl: 1, name: 'Spellcasting', desc: 'Prepare and cast arcane spells from your spellbook using Intelligence.' },
    { lvl: 1, name: 'Arcane Recovery', desc: 'Once per day during a Short Rest, recover expended spell slots totaling up to half your Wizard level.' }
  ],
  Paladin: [
    { lvl: 1, name: 'Lay on Hands', desc: 'Pool of HP equal to 5 × Paladin level to heal wounds or cure poison.' },
    { lvl: 2, name: 'Divine Smite', desc: 'On a melee hit, expend a spell slot to deal extra radiant damage (2d8 + 1d8 per slot level above 1st).' },
    { lvl: 2, name: 'Fighting Style', desc: 'Choose a permanent martial fighting style specialization.' }
  ],
  Ranger: [
    { lvl: 1, name: 'Favored Enemy', desc: 'You always have Hunter’s Mark prepared and can cast it free a number of times per Long Rest.' },
    { lvl: 2, name: 'Fighting Style', desc: 'Choose a permanent martial fighting style specialization.' }
  ]
};

// Detailed Subclass Features by Level
const SUBCLASS_FEATURES_DETAILED = {
  'Echo Knight': [
    { lvl: 3, name: 'Manifest Echo', desc: 'Bonus Action: Magically summon a shadowy, translucent image of yourself within 15 ft (AC 14 + Prof, 1 HP). Move it up to 30 ft for free, attack from its space, or teleport to swap places with it (15 ft of movement).' },
    { lvl: 3, name: 'Unleash Incarnation', desc: 'Whenever you take the Attack action, you can make one additional melee attack from your Echo’s position (CON mod uses per Long Rest).' },
    { lvl: 7, name: 'Echo Avatar', desc: 'Transfer your consciousness into your Echo for up to 10 minutes, seeing and hearing through its senses up to 1,000 ft away.' }
  ],
  'Battle Master': [
    { lvl: 3, name: 'Combat Superiority', desc: 'Gain 4 d8 Superiority Dice to fuel tactical maneuvers (Trip Attack, Riposte, Precision Attack, etc.) on Short/Long Rest.' }
  ],
  Champion: [
    { lvl: 3, name: 'Improved Critical', desc: 'Your weapon attacks score a critical hit on a roll of 19 or 20.' },
    { lvl: 3, name: 'Remarkable Athlete', desc: 'Advantage on Initiative rolls and Athletics checks; bonus movement after scoring a crit.' }
  ]
};

// 2024 D&D 5.5e Lv.1 Spellcasting Config & Spell Lists
const SPELLCASTING_CONFIG = {
  Bard: { cantrips: 2, spells: 4, prepared: false },
  Cleric: { cantrips: 3, spells: 4, prepared: true },
  Druid: { cantrips: 2, spells: 4, prepared: true },
  Paladin: { cantrips: 0, spells: 2, prepared: true },
  Ranger: { cantrips: 0, spells: 2, prepared: true },
  Sorcerer: { cantrips: 4, spells: 2, prepared: false },
  Warlock: { cantrips: 2, spells: 2, prepared: false },
  Wizard: { cantrips: 3, spells: 4, prepared: true }
};

const SPELLS_55E_DB = {
  Bard: {
    cantrips: ['Vicious Mockery', 'Mage Hand', 'Minor Illusion', 'Prestidigitation', 'Message', 'Light'],
    spells: ['Healing Word', 'Cure Wounds', 'Dissonant Whispers', 'Faerie Fire', 'Thunderwave', 'Charm Person', 'Sleep', 'Silvery Barbs']
  },
  Cleric: {
    cantrips: ['Sacred Flame', 'Guidance', 'Toll the Dead', 'Light', 'Thaumaturgy', 'Spare the Dying'],
    spells: ['Healing Word', 'Cure Wounds', 'Bless', 'Guiding Bolt', 'Shield of Faith', 'Sanctuary', 'Command', 'Detect Magic']
  },
  Druid: {
    cantrips: ['Druidcraft', 'Produce Flame', 'Shillelagh', 'Guidance', 'Thorn Whip', 'Poison Spray'],
    spells: ['Goodberry', 'Cure Wounds', 'Healing Word', 'Entangle', 'Faerie Fire', 'Thunderwave', 'Speak with Animals', 'Ice Knife']
  },
  Paladin: {
    cantrips: [],
    spells: ['Bless', 'Cure Wounds', 'Shield of Faith', 'Divine Favor', 'Command', 'Heroism', 'Searing Smite', 'Thunderous Smite']
  },
  Ranger: {
    cantrips: [],
    spells: ["Hunter's Mark", 'Cure Wounds', 'Goodberry', 'Ensnaring Strike', 'Fog Cloud', 'Entangle', 'Longstrider', 'Speak with Animals']
  },
  Sorcerer: {
    cantrips: ['Fire Bolt', 'Sorcerous Burst', 'Mind Sliver', 'Mage Hand', 'Prestidigitation', 'Shocking Grasp'],
    spells: ['Shield', 'Magic Missile', 'Chromatic Orb', 'Burning Hands', 'Mage Armor', 'Sleep', 'Thunderwave', 'Chaos Bolt']
  },
  Warlock: {
    cantrips: ['Eldritch Blast', 'Mage Hand', 'Minor Illusion', 'Toll the Dead', 'Prestidigitation', 'Chill Touch'],
    spells: ['Hex', 'Armor of Agathys', 'Hellish Rebuke', 'Arms of Hadar', 'Charm Person', 'Protection from Evil and Good']
  },
  Wizard: {
    cantrips: ['Fire Bolt', 'Mage Hand', 'Prestidigitation', 'Ray of Frost', 'Toll the Dead', 'Minor Illusion'],
    spells: ['Shield', 'Mage Armor', 'Magic Missile', 'Sleep', 'Find Familiar', 'Detect Magic', 'Burning Hands', 'Thunderwave']
  }
};

const DIVINE_ORDERS = [
  { name: 'Protector', desc: 'Gain proficiency with Martial weapons and Heavy armor.' },
  { name: 'Thaumaturge', desc: 'Learn 1 extra Cleric cantrip & add WIS mod to Arcana/Religion checks.' }
];

const PRIMAL_ORDERS = [
  { name: 'Magician', desc: 'Learn 1 extra Druid cantrip & add WIS mod to Arcana/Nature checks.' },
  { name: 'Warden', desc: 'Gain proficiency with Martial weapons and Medium armor.' }
];

const ELDRITCH_INVOCATIONS_LV1 = [
  { name: 'Pact of the Blade', desc: 'Conjure a bonded melee weapon using Charisma for attacks & damage.' },
  { name: 'Pact of the Chain', desc: 'Learn Find Familiar with special forms (Imp, Pseudodragon, Sprite).' },
  { name: 'Pact of the Tome', desc: 'Gain a Book of Shadows with 3 cantrips and 2 ritual spells.' },
  { name: 'Armor of Shadows', desc: 'Cast Mage Armor on yourself at will without a spell slot.' },
  { name: 'Eldritch Mind', desc: 'Advantage on CON saving throws to maintain concentration.' }
];

const SPELL_DESCS = {
  // Cantrips
  'Vicious Mockery': 'Psychic • 60 ft • WIS save or 1d6 psychic dmg & Disadvantage on next attack.',
  'Mage Hand': 'Conjuration • 30 ft • Summon a spectral floating hand to manipulate small objects.',
  'Minor Illusion': 'Illusion • 30 ft • Create a sound or small image for 1 minute.',
  Prestidigitation: 'Transmutation • 10 ft • Perform minor magical tricks, sparks, or cleaning.',
  Message: 'Transmutation • 120 ft • Whisper a short secret message to one creature.',
  Light: 'Evocation • Touch • Cause an object to shed bright light (20 ft) for 1 hour.',
  'Sacred Flame': 'Evocation • 60 ft • DEX save or 1d8 radiant damage; ignores cover.',
  Guidance: 'Divination • Touch • Add 1d4 to one ability check of a chosen skill.',
  'Toll the Dead': 'Necromancy • 60 ft • WIS save or 1d8 necrotic (1d12 if target is damaged).',
  Thaumaturgy: 'Transmutation • 30 ft • Create booming voice, tremors, flickering flames, or slamming doors.',
  'Spare the Dying': 'Necromancy • 15 ft • Stabilize a creature at 0 HP.',
  Druidcraft: 'Transmutation • 30 ft • Predict weather, bloom flowers, or make harmless sensory effects.',
  'Produce Flame': 'Conjuration • 60 ft • Hold a small flame in hand; hurl for 1d8 fire damage.',
  Shillelagh: 'Transmutation • Bonus Action • Empower a club/staff to use WIS & deal 1d8 force/bludgeoning.',
  'Thorn Whip': 'Transmutation • 30 ft • 1d6 piercing & pull a Large or smaller foe 10 ft closer.',
  'Poison Spray': 'Necromancy • 30 ft • Spell attack for 1d12 poison damage.',
  'Fire Bolt': 'Evocation • 120 ft • Ranged spell attack for 1d10 fire damage.',
  'Sorcerous Burst': 'Evocation • 120 ft • Ranged spell attack for 1d8 chosen elemental dmg; explodes on 8.',
  'Mind Sliver': 'Enchantment • 60 ft • INT save or 1d6 psychic dmg & -1d4 to next save.',
  'Shocking Grasp': 'Evocation • Touch • Spell attack for 1d8 lightning dmg; target cannot take opportunity attacks.',
  'Eldritch Blast': 'Evocation • 120 ft • Ranged spell attack for 1d10 force damage.',
  'Chill Touch': 'Necromancy • Touch • Spell attack for 1d10 necrotic dmg; blocks healing until your next turn.',
  'Ray of Frost': 'Evocation • 60 ft • Ranged spell attack for 1d8 cold dmg & reduce speed by 10 ft.',
  // 1st-Level Spells
  'Healing Word': 'Bonus Action • 60 ft • Heal a creature for 2d4 + spellcasting modifier HP.',
  'Cure Wounds': 'Action • Touch • Heal a creature for 2d8 + spellcasting modifier HP.',
  'Dissonant Whispers': 'Enchantment • 60 ft • WIS save or 3d6 psychic dmg & flee using reaction.',
  'Faerie Fire': 'Evocation • 60 ft • Outline foes in light; attacks against them have Advantage.',
  Thunderwave: 'Evocation • 15-ft cube • CON save or 2d8 thunder dmg & pushed 10 ft away.',
  'Charm Person': 'Enchantment • 30 ft • WIS save or target regards you as a friendly acquaintance.',
  Sleep: 'Enchantment • 60 ft • WIS save or creatures fall Incapacitated, then Unconscious.',
  'Silvery Barbs': 'Reaction • 60 ft • Force a creature to reroll a d20 & grant Advantage to an ally.',
  Bless: 'Concentration • 30 ft • Up to 3 allies add +1d4 to attack rolls and saving throws.',
  'Guiding Bolt': 'Evocation • 120 ft • Spell attack for 4d6 radiant dmg; next attack has Advantage.',
  'Shield of Faith': 'Bonus Action • 60 ft • Grant +2 AC to a creature while concentrating.',
  Sanctuary: 'Bonus Action • 30 ft • Attackers must pass WIS save to target the warded ally.',
  Command: 'Enchantment • 60 ft • WIS save or target obeys a one-word command on its turn.',
  'Detect Magic': 'Ritual • 30 ft • Sense magical auras and schools of magic.',
  Goodberry: 'Conjuration • Touch • Create 10 berries; each restores 1 HP & nourishes for a day.',
  Entangle: 'Concentration • 90 ft • Grasping plants create difficult terrain & Restrain foes.',
  'Speak with Animals': 'Ritual • Self • Understand and communicate with beasts for 10 minutes.',
  'Ice Knife': 'Conjuration • 60 ft • 1d10 piercing; explodes for 2d6 cold dmg in 5-ft radius.',
  'Divine Favor': 'Bonus Action • Self • Weapon attacks deal an extra 1d4 radiant damage.',
  Heroism: 'Concentration • Touch • Immune to Frightened & gain spellcasting mod temp HP each turn.',
  'Searing Smite': 'Bonus Action • Self • Melee hit deals +1d6 fire dmg & ignites the target.',
  'Thunderous Smite': 'Bonus Action • Self • Melee hit deals +2d6 thunder dmg & pushes 10 ft / prone.',
  "Hunter's Mark": 'Bonus Action • 90 ft • Deal extra 1d6 force dmg on hits & Advantage tracking quarry.',
  'Ensnaring Strike': 'Bonus Action • Self • Next weapon hit snares target in vines (1d6 piercing/turn).',
  'Fog Cloud': 'Concentration • 120 ft • Create a 20-ft radius heavily obscured fog bank.',
  Longstrider: 'Transmutation • Touch • Increase a creature’s speed by 10 ft for 1 hour.',
  Shield: 'Reaction • Self • +5 AC until the start of your next turn; blocks Magic Missile.',
  'Magic Missile': 'Evocation • 120 ft • 3 glowing darts that auto-hit for 1d4+1 force dmg each.',
  'Chromatic Orb': 'Evocation • 90 ft • 3d8 chosen elemental dmg; can leap to another target on doubles.',
  'Burning Hands': 'Evocation • 15-ft cone • DEX save or 3d6 fire damage (half on success).',
  'Mage Armor': 'Abjuration • Touch • Base AC becomes 13 + DEX mod for 8 hours (no armor).',
  'Chaos Bolt': 'Evocation • 120 ft • 2d8 + 1d6 chaotic elemental dmg; leaps on matching d8s.',
  Hex: 'Bonus Action • 90 ft • +1d6 necrotic dmg on hits & Disadvantage on one ability check.',
  'Armor of Agathys': 'Abjuration • Self • Gain 5 temp HP; melee attackers take 5 cold damage.',
  'Hellish Rebuke': 'Reaction • 60 ft • When hit, foe makes DEX save or takes 2d10 fire damage.',
  'Arms of Hadar': 'Conjuration • 10-ft radius • STR save or 2d6 necrotic dmg & lose reactions.',
  'Protection from Evil and Good': 'Concentration • Touch • Fiends/undead/etc. have Disadvantage attacking target.',
  'Find Familiar': 'Ritual • 10 ft • Summon a loyal spirit animal familiar (Owl, Raven, Cat, etc.).'
};

// 2024 D&D 5.5e: Levels that grant an Ability Score Improvement (ASI) or Feat
const isAsiLevel = (charClass, level) => {
  if ([4, 8, 12, 16, 19].includes(level)) return true;
  if (charClass === 'Fighter' && [6, 14].includes(level)) return true;
  if (charClass === 'Rogue' && level === 10) return true;
  return false;
};

const getClassLevelsMap = (character) => {
  if (character?.classLevels && Object.keys(character.classLevels).length > 0) {
    return character.classLevels;
  }
  return { [character?.charClass || 'Fighter']: character?.level || 1 };
};

const formatClassLevels = (character) =>
  Object.entries(getClassLevelsMap(character))
    .filter(([, lvl]) => lvl > 0)
    .map(([cls, lvl]) => `${cls} ${lvl}`)
    .join(' / ');

const COMPANION_ITEM_DESCS = {
  "Wizard's Staff": 'Gnarled oak focus channeling light, wards, and arcane blasts (+1 Spell Focus).',
  'Glamdring (Elven Sword)': 'Ancient Elven longsword (1d8 slashing) that glows pale blue when Orcs are near.',
  'Pipe & Longbottom Leaf': 'Carved wooden pipe and fine Shire leaf; calming comfort during short rests.',
  'Narya (Ring of Fire)': 'Hidden Elven ring that kindles hope and courage in weary allies.',
  'Scrolls & Lore Notes': 'Folded maps, ancient runes, and cryptic prophecies of Middle-earth.',
  "Ranger's Longsword": 'Well-balanced Dúnedain steel (1d8/1d10 slashing), maintained to a razor edge.',
  'Hunting Bow & Quiver': 'Seasoned yew bow (1d8 piercing) with twenty fletched arrows.',
  'Athelas (Kingsfoil) Herbs': 'Rare healing leaf; restores vigor and slows shadow-poison.',
  'Ring of Barahir': 'Silver heirloom ring shaped as twin serpents; mark of the royal line.',
  'Leather Armor & Bedroll': 'Rain-stained ranger leathers (AC 11+DEX) and weathered camp gear.'
};

const SKILL_DESCS = {
  Acrobatics: 'DEX • Balance, tumbling, dodging obstacles, and nimble escapes.',
  'Animal Handling': 'WIS • Calming, guiding, or reading the intent of beasts and mounts.',
  Arcana: 'INT • Lore about spells, magic items, runes, and arcane traditions.',
  Athletics: 'STR • Climbing, jumping, swimming, grappling, and brute-force feats.',
  Deception: 'CHA • Concealing truth through lies, misdirection, or disguises.',
  History: 'INT • Recall of ancient events, legends, kingdoms, and past wars.',
  Insight: 'WIS • Reading body language, tone, and hidden motives in others.',
  Intimidation: 'CHA • Influencing others through overt threats or commanding presence.',
  Investigation: 'INT • Searching for hidden clues, mechanisms, and deducing facts.',
  Medicine: 'WIS • Stabilizing the dying, diagnosing wounds, and herbal remedies.',
  Nature: 'INT • Knowledge of terrain, plants, animals, and natural weather.',
  Perception: 'WIS • Spotting, hearing, or noticing hidden threats and details.',
  Performance: 'CHA • Entertaining through music, storytelling, acting, or oratory.',
  Persuasion: 'CHA • Influencing others through diplomacy, tact, and sincerity.',
  Religion: 'INT • Knowledge of deities, rites, prayers, and sacred symbols.',
  'Sleight of Hand': 'DEX • Manual trickery, palming small items, and picking pockets.',
  Stealth: 'DEX • Moving silently, blending into shadows, and avoiding notice.',
  Survival: 'WIS • Tracking foes, foraging, navigating wilds, and avoiding hazards.'
};

const COMPANION_PROFILES = {
  Gandalf: {
    role: 'Istari Wizard • Mentor',
    hp: 68, maxHp: 68, ac: 12, gold: 40,
    stats: { str: 10, dex: 12, con: 14, int: 18, wis: 17, cha: 16 },
    skills: ['Arcana', 'History', 'Insight', 'Persuasion'],
    feats: ['War Caster', 'Alert', 'Magic Initiate'],
    appearance: 'Tall elder draped in travel-worn grey robes, a pointed blue-grey hat, long silver beard, and piercing, knowing eyes.',
    background: 'A wandering Maia sent to guide the Free Peoples against the growing shadow of Mordor. Wise, patient, and secretly fierce.',
    gear: ["Wizard's Staff", 'Glamdring (Elven Sword)', 'Pipe & Longbottom Leaf', 'Narya (Ring of Fire)', 'Scrolls & Lore Notes']
  },
  Aragorn: {
    role: 'Dúnedain Ranger • Guide',
    hp: 56, maxHp: 56, ac: 16, gold: 25,
    stats: { str: 16, dex: 16, con: 15, int: 13, wis: 16, cha: 14 },
    skills: ['Survival', 'Perception', 'Athletics', 'Medicine'],
    feats: ['Alert', 'Durable', 'Sentinel'],
    appearance: 'Weather-beaten ranger with dark tousled hair, grey eyes, stubbled jaw, and a heavy rain-stained green travelling cloak.',
    background: 'Known as Strider in Bree, he is secretly the heir of Isildur—a peerless tracker, healer, and swordsman sworn to guard the Shire-folk.',
    gear: ["Ranger's Longsword", 'Hunting Bow & Quiver', 'Athelas (Kingsfoil) Herbs', 'Ring of Barahir', 'Leather Armor & Bedroll']
  },
  'Eddard Stark': {
    role: 'Lord of Winterfell • Warden',
    hp: 48, maxHp: 48, ac: 17, gold: 120,
    stats: { str: 16, dex: 12, con: 15, int: 12, wis: 14, cha: 14 },
    skills: ['Athletics', 'History', 'Insight', 'Intimidation'],
    feats: ['Tough', 'Great Weapon Master'],
    appearance: 'Broad-shouldered Northerner with a long, solemn face, dark beard threaded with grey, and a heavy wolf-pelt cloak.',
    background: 'Honorable lord of the North who carries the weight of old oaths, justice, and the cold realities of Westerosi politics.',
    gear: ['Ice (Valyrian Greatsword)', 'Heavy Plate & Fur Cloak', 'Signet of House Stark', 'Warhorse & Travel Pack']
  },
  'Tyrion Lannister': {
    role: 'Scholar & Strategist',
    hp: 26, maxHp: 26, ac: 12, gold: 250,
    stats: { str: 8, dex: 12, con: 12, int: 18, wis: 14, cha: 17 },
    skills: ['Persuasion', 'Deception', 'History', 'Investigation'],
    feats: ['Lucky', 'Keen Mind'],
    appearance: 'Sharp-eyed dwarf with mismatched green and black eyes, tumbling sandy-blond hair, and richly tailored crimson-and-gold doublets.',
    background: 'Clever outcast of Casterly Rock who arms himself with wit, history books, and gold rather than steel.',
    gear: ['Coin Purse (Rich)', 'Rare History Tomes', 'Silver-Inlaid Dagger', 'Flask of Arbor Gold']
  },
  'Rubeus Hagrid': {
    role: 'Keeper of Keys • Giant-kin',
    hp: 76, maxHp: 76, ac: 13, gold: 15,
    stats: { str: 19, dex: 9, con: 18, int: 10, wis: 13, cha: 12 },
    skills: ['Animal Handling', 'Athletics', 'Survival', 'Nature'],
    feats: ['Tough', 'Tavern Brawler'],
    appearance: 'Towering half-giant with a wild mane of tangled black hair, beetle-black eyes, and a massive moleskin overcoat.',
    background: 'Warm-hearted Hogwarts gamekeeper with immense strength and an unmatched love for dangerous magical creatures.',
    gear: ['Flowery Pink Umbrella', 'Lantern & Keyring', 'Rock Cakes (Very Hard)', 'Moleskin Overcoat Pockets']
  },
  'Albus Dumbledore': {
    role: 'Headmaster • Archmage',
    hp: 62, maxHp: 62, ac: 13, gold: 80,
    stats: { str: 9, dex: 12, con: 13, int: 20, wis: 18, cha: 17 },
    skills: ['Arcana', 'Insight', 'History', 'Persuasion'],
    feats: ['War Caster', 'Observant', 'Lucky'],
    appearance: 'Tall, thin wizard with silver hair tucked into his belt, half-moon spectacles, and deep twinkling blue eyes.',
    background: 'Brilliant and enigmatic defender of Hogwarts, carrying decades of arcane secrets and quiet compassion.',
    gear: ['Elder Wand', 'Half-Moon Spectacles', 'Silver Pocket Watch', 'Sherbet Lemons']
  },
  'Finn Whitman': {
    role: 'DHI Leader • Scout',
    hp: 30, maxHp: 30, ac: 13, gold: 20,
    stats: { str: 11, dex: 15, con: 13, int: 12, wis: 13, cha: 14 },
    skills: ['Acrobatics', 'Stealth', 'Perception', 'Persuasion'],
    feats: ['Alert', 'Mobile'],
    appearance: 'Athletic teenager in casual park clothes and sneakers, always checking over his shoulder for moving shadows.',
    background: 'A Disney Host Interactive hologram recruited to stop the Overtakers from taking over the parks after midnight.',
    gear: ['DHI Wristband / Comm', 'High-Beam Flashlight', 'Park Maintenance Map', 'Backpack & Water']
  },
  'Wayne Kresky': {
    role: 'Veteran Imagineer • Mentor',
    hp: 34, maxHp: 34, ac: 11, gold: 60,
    stats: { str: 9, dex: 10, con: 12, int: 17, wis: 16, cha: 13 },
    skills: ['History', 'Investigation', 'Insight', 'Sleight of Hand'],
    feats: ['Observant', 'Keen Mind'],
    appearance: 'Older man with sharp watchful eyes, neat grey hair, and a classic cardigan carrying a worn leather notebook.',
    background: 'The brilliant elder Imagineer who knows every secret tunnel, passage, and blueprint hidden beneath Disney parks.',
    gear: ['Master Keycard Ring', 'Blueprint Notebook', 'Vintage Watch', 'Flashlight']
  },
  'Haymitch Abernathy': {
    role: 'District 12 Mentor',
    hp: 40, maxHp: 40, ac: 13, gold: 75,
    stats: { str: 13, dex: 13, con: 14, int: 14, wis: 15, cha: 14 },
    skills: ['Deception', 'Insight', 'Survival', 'Intimidation'],
    feats: ['Lucky', 'Tavern Brawler'],
    appearance: 'Stocky, scruffy former victor with grey-streaked curly hair, tired eyes, and a perpetually skeptical smirk.',
    background: 'The only living victor of the 50th Hunger Games from District 12. Cynical on the surface, fiercely clever when survival is on the line.',
    gear: ['Metal Hip Flask', 'Sponsor Comms Token', 'Knife', 'Travel Satchel']
  },
  'Katniss Everdeen': {
    role: 'Hunter • Archer',
    hp: 42, maxHp: 42, ac: 15, gold: 10,
    stats: { str: 12, dex: 17, con: 14, int: 11, wis: 15, cha: 11 },
    skills: ['Survival', 'Perception', 'Stealth', 'Nature'],
    feats: ['Sharpshooter', 'Alert'],
    appearance: 'Lean, determined teenager with dark hair in a single braid down her back, grey eyes, and a dark hunting jacket.',
    background: 'Self-reliant provider from District 12 whose instincts with a bow and deep loyalty make her a formidable survivor.',
    gear: ['Recurve Bow & Arrows', 'Hunting Knife', 'Mockingjay Pin', 'Leather Game Bag', 'Snare Wire']
  }
};

const getRichCompanion = (c) => {
  const base = typeof c === 'string' ? { id: `comp-${c}`, name: c } : c;
  const profile = COMPANION_PROFILES[base.name];
  if (!profile) {
    return {
      ...base,
      role: base.role || 'Canonical Companion',
      hp: base.hp ?? 28,
      maxHp: base.maxHp ?? 28,
      ac: base.ac ?? 14,
      gold: base.gold ?? 15,
      stats: base.stats || { str: 12, dex: 12, con: 12, int: 10, wis: 12, cha: 10 },
      skills: base.skills || ['Perception', 'Survival'],
      feats: base.feats || ['Alert'],
      appearance: base.appearance || 'Travel-worn ally whose details are revealed as the story unfolds.',
      background: base.background || 'A trusted companion traveling at your side.',
      gear: base.gear || []
    };
  }
  return {
    ...profile,
    ...base,
    role: base.role || profile.role,
    hp: base.hp === 28 && profile.hp !== 28 ? profile.hp : (base.hp ?? profile.hp),
    maxHp: base.maxHp === 28 && profile.maxHp !== 28 ? profile.maxHp : (base.maxHp ?? profile.maxHp),
    ac: base.ac === 14 && profile.ac !== 14 ? profile.ac : (base.ac ?? profile.ac),
    gold: base.gold ?? profile.gold,
    stats: base.stats || profile.stats,
    skills: base.skills || profile.skills,
    feats: base.feats || profile.feats,
    appearance: base.appearance || profile.appearance,
    background: base.background || profile.background,
    gear: (base.gear && base.gear.length > 0) ? base.gear : profile.gear
  };
};

const createNewCampaign = (worldId = 'lotr', customTitle = '') => {
  const pack = WORLD_PACKS[worldId] || WORLD_PACKS.lotr;
  const guideNames = pack.guide.split('&').map(s => s.trim());
  return {
    id: `camp-${Date.now()}`,
    worldId,
    customBookTitle: customTitle,
    title: customTitle || pack.book,
    chapterIndex: 0,
    quests: [`Follow ${guideNames[0]} through Chapter 1`],
    companions: guideNames.map((n, i) => getRichCompanion({ id: `comp-${i}`, name: n })),
    npcs: guideNames.map((n, i) => ({ id: `npc-${i}`, name: n, trust: 2, note: 'Canonical guide' })),
    history: [`Adventure begun in ${customTitle || pack.book} (Chapter 1).`],
    checkpoints: [{ id: 'cp-0', chapter: 'Ch. 1', label: 'Opening Scene', msgCount: 1 }],
    stats: { nat20s: 0, nat1s: 0, rolls: 0, lootFound: 0, damageDealt: 0 },
    travel: { rations: 5, water: 5, exhaustion: 0 },
    character: {
      name: 'Aria Ashford',
      ancestry: 'Human',
      charClass: 'Fighter',
      subclass: null,
      level: 1,
      xp: 0,
      hp: 12,
      maxHp: 12,
      gold: 50,
      stats: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
      inventory: [
        { ...GEAR_CATALOG[0], qty: 1, equipped: true },
        { ...GEAR_CATALOG[6], qty: 1, equipped: true },
        { ...GEAR_CATALOG[10], qty: 2, equipped: false }
      ],
      notes: ''
    },
    messages: [],
    rollHistory: [],
    updatedAt: new Date().toISOString()
  };
};

// ============================================================
// MAIN APP COMPONENT
// ============================================================

export default function App() {
  const [screen, setScreen] = useState('title'); // 'title' | 'builder' | 'game'
  const [activeTab, setActiveTab] = useState('story'); // 'story' | 'sheet' | 'gear' | 'dice' | 'saves'
  const [toast, setToast] = useState(null);

  const [campaign, setCampaign] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : createNewCampaign('lotr');
    } catch {
      return createNewCampaign('lotr');
    }
  });

  const [saves, setSaves] = useState(() => {
    try {
      const saved = localStorage.getItem(SAVES_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [prestige, setPrestige] = useState(() => {
    try {
      const saved = localStorage.getItem(PRESTIGE_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_PRESTIGE;
    } catch {
      return DEFAULT_PRESTIGE;
    }
  });

  const [customBooks, setCustomBooks] = useState(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_BOOKS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [roster, setRoster] = useState(() => {
    try {
      const saved = localStorage.getItem(ROSTER_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [showRosterModal, setShowRosterModal] = useState(false);
  const [selectedRosterHero, setSelectedRosterHero] = useState(null);
  const [pendingStoryForRoster, setPendingStoryForRoster] = useState(false);
  const [reusingHeroId, setReusingHeroId] = useState(null);

  // UI & Feature States
  const [newQuestText, setNewQuestText] = useState('');
  const [newNpcName, setNewNpcName] = useState('');
  const [newNpcNote, setNewNpcNote] = useState('');
  const [showBestiary, setShowBestiary] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);
  const [audioCtxRef, setAudioCtxRef] = useState(null);
  const [initName, setInitName] = useState('');
  const [initRoll, setInitRoll] = useState('');
  const [combatants, setCombatants] = useState([]);
  const [activeTurnIdx, setActiveTurnIdx] = useState(0);
  const [spellSlots, setSpellSlots] = useState({ 1: { used: 0, max: 4 }, 2: { used: 0, max: 3 }, 3: { used: 0, max: 2 } });
  const [deathSaves, setDeathSaves] = useState({ success: 0, fail: 0 });
  const [conditions, setConditions] = useState([]);
  const [readTheme, setReadTheme] = useState('dark');
  const [skillRanks, setSkillRanks] = useState({});
  const [selectedFeats, setSelectedFeats] = useState([]);
  const [factions, setFactions] = useState([{ name: 'Main Guide Faction', rep: 1 }, { name: 'Shadow / Rivals', rep: -1 }]);
  const [mapPins, setMapPins] = useState(['Starting Tavern / Keep']);
  const [newPin, setNewPin] = useState('');
  const [currentLocation, setCurrentLocation] = useState({
    name: 'Opening Location',
    desc: 'Where your journey in this chapter begins. As you travel, the AI DM will update your current location and short synopsis here automatically.'
  });
  const [discoveredLocations, setDiscoveredLocations] = useState([
    {
      name: 'Opening Location',
      desc: 'Where your journey in this chapter begins.'
    }
  ]);
  const [selectedLocationIdx, setSelectedLocationIdx] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [ttsMode, setTtsMode] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}').ttsMode || 'device'; } catch { return 'device'; }
  }); // 'device' | 'gemini'
  const [geminiVoice, setGeminiVoice] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}').geminiVoice || 'Charon'; } catch { return 'Charon'; }
  });
  const [deviceVoices, setDeviceVoices] = useState([]);
  const [selectedDeviceVoice, setSelectedDeviceVoice] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}').selectedDeviceVoice || ''; } catch { return ''; }
  });
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Co-op (Spouse / Player 2), Tone, Tactical, Search & Rules
  const [activeSpeaker, setActiveSpeaker] = useState('p1'); // 'p1' | 'p2'
  const [p2Name, setP2Name] = useState('Player 2');
  const [p2Class, setP2Class] = useState('Ranger');
  const [p2Enabled, setP2Enabled] = useState(false);
  const [dialogueTone, setDialogueTone] = useState('Heroic');
  const [narrationStyle, setNarrationStyle] = useState('Classic');
  const [tempHp, setTempHp] = useState(0);
  const [coverBonus, setCoverBonus] = useState(0);
  const [concentrating, setConcentrating] = useState(false);
  const [storySearch, setStorySearch] = useState('');
  const [visibleMsgCount, setVisibleMsgCount] = useState(40);
  const [showRules, setShowRules] = useState(false);
  const [showFocusMode, setShowFocusMode] = useState(false);
  const [sheetSubTab, setSheetSubTab] = useState('overview'); // 'overview' | 'achievements'
  const [gearSubTab, setGearSubTab] = useState('loadout'); // 'loadout' | 'inventory' | 'catalog'
  const [selectedGearId, setSelectedGearId] = useState(null);
  const [builderPreviewItemId, setBuilderPreviewItemId] = useState(null);
  const [storySubTab, setStorySubTab] = useState('play'); // 'play' | 'chronicle'
  const [newHistoryEntry, setNewHistoryEntry] = useState('');
  // Pass 3: Auto-Triggered Lorebook (Story Cards) & Pet / Familiar Slot
  const [loreCards, setLoreCards] = useState([]);
  const [newLoreKey, setNewLoreKey] = useState('');
  const [newLoreText, setNewLoreText] = useState('');
  const [pet, setPet] = useState({ name: '', type: '', hp: 0, maxHp: 0, note: '' });
  const [compSubTab, setCompSubTab] = useState('party'); // 'party' | 'pet'
  // Dynamic World & Tactical Battle Map State
  const [inBattle, setInBattle] = useState(false);
  const [mapMode, setMapMode] = useState('world'); // 'world' | 'battle'
  const [selectedTokenId, setSelectedTokenId] = useState('hero');
  const [turnMoveUsed, setTurnMoveUsed] = useState(0);
  const [shopOpen, setShopOpen] = useState(false);
  const [selectedCompanionId, setSelectedCompanionId] = useState(null);
  const [selectedCompItem, setSelectedCompItem] = useState(null);
  const [selectedCompTrait, setSelectedCompTrait] = useState(null); // { type: 'skill'|'feat', name }
  const MAP_SIZE = 12; // 12x12 scrollable arena (60 ft x 60 ft)
  const [mapTokens, setMapTokens] = useState([
    { id: 'hero', label: 'H', name: 'Hero', type: 'hero', x: 2, y: 8 },
    { id: 'ally1', label: 'A', name: 'Guide', type: 'ally', x: 3, y: 8 },
    { id: 'foe1', label: 'E1', name: 'Foe 1', type: 'enemy', x: 6, y: 3 },
    { id: 'foe2', label: 'E2', name: 'Foe 2', type: 'enemy', x: 3, y: 2 },
    { id: 'rock1', label: '🪨', name: 'Cover/Obstacle', type: 'terrain', x: 4, y: 5 }
  ]);
  const [achCategory, setAchCategory] = useState('All');
  const [expandedAchId, setExpandedAchId] = useState(null);
  const [lastAutoSaved, setLastAutoSaved] = useState(null);
  const [settingsSubTab, setSettingsSubTab] = useState('general'); // 'general' | 'saves'
  const [fontScale, setFontScale] = useState(14);
  const [autoSaveInterval, setAutoSaveInterval] = useState(5);
  // 5e Point Buy Constants & Character Builder State
  const POINT_BUY_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
  const MAX_POINT_BUY = 27;
  const [builder, setBuilder] = useState({
    name: '',
    worldId: 'lotr',
    selectedBook: WORLD_PACKS.lotr.books[1],
    customBookTitle: '',
    ancestry: 'Human',
    charClass: 'Fighter',
    background: 'Outlander',
    alignment: 'Neutral Good',
    appearance: '',
    hairColor: 'Dark Brown',
    hairStyle: 'Short & Neat',
    eyeColor: 'Hazel',
    height: '5\'9"',
    weight: 'Athletic (165 lb)',
    backstory: '',
    hiddenOrigin: 'Story Traveler',
    stats: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
    bonusPlus2: 'str',
    bonusPlus1: 'con',
    starterItemIds: ['longsword', 'leather', 'potion', 'pack'],
    selectedFeats: [],
    cantrips: [],
    spells: [],
    divineOrder: '',
    primalOrder: '',
    rogueExpertise: [],
    invocation: ''
  });
  const [showPrepareSpellsModal, setShowPrepareSpellsModal] = useState(false);
  const [rewardPopup, setRewardPopup] = useState(null);
  const [selectedRewardItem, setSelectedRewardItem] = useState(null);
  const [partyCommands, setPartyCommands] = useState({});
  const [battleModalMinimized, setBattleModalMinimized] = useState(false);
  const [partyRows, setPartyRows] = useState({ hero: 'front' });
  const [lastPartyCommands, setLastPartyCommands] = useState(null);
  const [reactionPolicies, setReactionPolicies] = useState({
    hero: 'Opportunity Attack'
  });
  const [combatSubMenu, setCombatSubMenu] = useState({});
  const builderPointsSpent = Object.values(builder.stats || {}).reduce(
    (sum, v) => sum + (POINT_BUY_COST[v] ?? 0),
    0
  );

  // Missing Core UI & Modal States
  const [inputText, setInputText] = useState('');
  const [inputMode, setInputMode] = useState('do'); // 'do' | 'say' | 'story'
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [provider, setProvider] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}').provider || 'builtin'; } catch { return 'builtin'; }
  });
  const [apiKey, setApiKey] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}').apiKey || ''; } catch { return ''; }
  });
  const [showSettings, setShowSettings] = useState(false);
  const [showPrestigeModal, setShowPrestigeModal] = useState(false);
  const [prestigeCat, setPrestigeCat] = useState('All');
  const [showLevelUpModal, setShowLevelUpModal] = useState(false);
  const [levelUpHpMode, setLevelUpHpMode] = useState('avg');
  const [levelUpClass, setLevelUpClass] = useState('');
  const [levelUpSubclass, setLevelUpSubclass] = useState('');
  const [levelUpChoiceMode, setLevelUpChoiceMode] = useState('asi'); // 'asi' | 'feat'
  const [levelUpAsi1, setLevelUpAsi1] = useState('str');
  const [levelUpAsi2, setLevelUpAsi2] = useState('con');
  const [levelUpFeatId, setLevelUpFeatId] = useState('');
  const [levelUpFeatStat, setLevelUpFeatStat] = useState('');
  const [levelUpNewCantrip, setLevelUpNewCantrip] = useState('');
  const [levelUpNewSpell, setLevelUpNewSpell] = useState('');
  const [showQuickEditModal, setShowQuickEditModal] = useState(false);
  const [quickEditState, setQuickEditState] = useState(null);
  const [diceMode, setDiceMode] = useState('normal');
  const [diceMod, setDiceMod] = useState(0);
  const [isRolling, setIsRolling] = useState(false);
  const [lastRoll, setLastRoll] = useState(null);
  const [diceOverlay, setDiceOverlay] = useState(null);
  const [detectedRoll, setDetectedRoll] = useState(null);
  const chatEndRef = useRef(null);

  // Automatic Crash-Recovery Auto-Save to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(campaign));
      localStorage.setItem(PRESTIGE_KEY, JSON.stringify(prestige));
      localStorage.setItem(SAVES_KEY, JSON.stringify(saves));
      localStorage.setItem(CUSTOM_BOOKS_KEY, JSON.stringify(customBooks));
      localStorage.setItem(ROSTER_KEY, JSON.stringify(roster));
      setLastAutoSaved(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [campaign, prestige, saves, customBooks, roster]);

  // Auto-save AI & Voice Settings privately to device localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        provider,
        apiKey,
        ttsMode,
        geminiVoice,
        selectedDeviceVoice
      }));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [provider, apiKey, ttsMode, geminiVoice, selectedDeviceVoice]);

  // Auto-scroll to the most recent message when switching back to the Story tab
  useEffect(() => {
    if (screen === 'game' && activeTab === 'story' && storySubTab === 'play') {
      requestAnimationFrame(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
      });
    }
  }, [screen, activeTab, storySubTab, campaign.messages.length]);

  // Populate browser / iPhone SpeechSynthesis voices
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || [];
      setDeviceVoices(list);
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  useEffect(() => {
    if (!campaign?.character?.rosterId) return;
    setRoster(prev =>
      prev.map(entry =>
        entry.id === campaign.character.rosterId
          ? {
              ...entry,
              name: campaign.character.name,
              level: campaign.character.level,
              character: campaign.character,
              activeCampaign: campaign,
              inProgress: true,
              updatedAt: new Date().toISOString()
            }
          : entry
      )
    );
  }, [campaign]);

  // Derived Character & World Variables
  const char = campaign.character;
  const classInfo = CLASSES_DB[char.charClass] || CLASSES_DB.Fighter;
  const profBonus = getProfBonus(char.level);
  const currentPack = WORLD_PACKS[campaign.worldId] || WORLD_PACKS.lotr;
  const worldTheme = WORLD_THEMES[campaign.worldId] || WORLD_THEMES.lotr;
  const chapters = BOOK_CHAPTERS[campaign.worldId] || BOOK_CHAPTERS.lotr;
  const currentChapter = chapters[Math.min(campaign.chapterIndex || 0, chapters.length - 1)] || chapters[0];
  const companions = campaign.companions || [];

  const heroBaseSpeed = (ANCESTRIES.find(a => a.name === char.ancestry)?.speed || 30) + ((char.feats || []).includes('mobile') ? 10 : 0);
  const moveRemainingFt = Math.max(0, heroBaseSpeed - turnMoveUsed);

  const tryMoveHeroTo = (targetX, targetY) => {
    const cx = Math.max(0, Math.min(MAP_SIZE - 1, targetX));
    const cy = Math.max(0, Math.min(MAP_SIZE - 1, targetY));
    const blocked = mapTokens.find(t => t.id !== 'hero' && t.x === cx && t.y === cy);
    if (blocked) {
      showToast(`Square blocked by ${blocked.name}!`);
      return false;
    }
    const heroTok = mapTokens.find(t => t.id === 'hero');
    if (!heroTok) return false;
    const distFt = Math.max(Math.abs(cx - heroTok.x), Math.abs(cy - heroTok.y)) * 5;
    if (distFt === 0) return false;
    if (distFt > moveRemainingFt) {
      showToast(`Not enough movement! Need ${distFt} ft (${moveRemainingFt} ft left).`);
      return false;
    }
    setMapTokens(prev => prev.map(t => (t.id === 'hero' ? { ...t, x: cx, y: cy } : t)));
    setTurnMoveUsed(u => u + distFt);
    showToast(`Moved ${char.name} ${distFt} ft (${moveRemainingFt - distFt} ft left).`);
    return true;
  };

  const autoMoveHeroFromText = (text) => {
    if (!inBattle) return;
    const lower = text.toLowerCase();
    let dx = 0;
    let dy = 0;
    if (lower.includes('north') || lower.includes('up') || lower.includes('forward')) dy = -1;
    else if (lower.includes('south') || lower.includes('down') || lower.includes('back') || lower.includes('retreat')) dy = 1;
    if (lower.includes('east') || lower.includes('right')) dx = 1;
    else if (lower.includes('west') || lower.includes('left')) dx = -1;
    if (dx === 0 && dy === 0) return;

    const ftMatch = lower.match(/(\d+)\s*f(?:ee)?t/);
    const steps = ftMatch ? Math.max(1, Math.round(Number(ftMatch[1]) / 5)) : 1;
    const heroTok = mapTokens.find(t => t.id === 'hero');
    if (heroTok) {
      tryMoveHeroTo(heroTok.x + dx * steps, heroTok.y + dy * steps);
    }
  };

  const totalWeightKg = Number(
    (char.inventory || []).reduce((sum, item) => sum + (item.weightKg || 0) * (item.qty || 1), 0).toFixed(2)
  );
  const carryCapKg = Number(((char.stats?.str || 10) * 6.8).toFixed(1));
  const isOverencumbered = totalWeightKg > carryCapKg;

  const nextLevelXp = XP_TABLE[char.level] || 999999;
  const canLevelUp = char.level < 20 && char.xp >= nextLevelXp;

  // Core UI Helpers & Game Actions
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const calculateAC = () => {
    const dexMod = calcMod(char.stats?.dex || 10);
    const equippedArmor = (char.inventory || []).find(i => i.equipped && i.category === 'Armor');
    const equippedShield = (char.inventory || []).find(i => i.equipped && i.category === 'Shield');
    let ac = equippedArmor
      ? equippedArmor.baseAc + Math.min(dexMod, equippedArmor.dexCap ?? 10)
      : 10 + dexMod;
    if (equippedShield) ac += equippedShield.acBonus || 2;
    if (equippedArmor && char.fightingStyle === 'Defense') ac += 1;
    return ac + (coverBonus || 0);
  };

  const adjustHp = (delta) => {
    setCampaign(prev => ({
      ...prev,
      character: {
        ...prev.character,
        hp: Math.max(0, Math.min(prev.character.maxHp, prev.character.hp + delta))
      }
    }));
  };

  const shortRest = () => {
    const heal = Math.max(1, rollDie(classInfo.hitDie) + calcMod(char.stats.con));
    adjustHp(heal);
    setCampaign(prev => ({
      ...prev,
      history: [`Took a short rest (+${heal} HP).`, ...(prev.history || [])]
    }));
    showToast(`Short Rest: recovered +${heal} HP!`);
  };

  const longRest = () => {
    setCampaign(prev => ({
      ...prev,
      character: { ...prev.character, hp: prev.character.maxHp },
      history: ['Took a long rest (full HP restored).', ...(prev.history || [])]
    }));
    setSpellSlots(prev => {
      const next = {};
      Object.entries(prev).forEach(([lvl, s]) => { next[lvl] = { ...s, used: 0 }; });
      return next;
    });
    setDeathSaves({ success: 0, fail: 0 });
    showToast('Long Rest: HP & spell slots restored!');
  };

  const addXp = (amount) => {
    setCampaign(prev => ({
      ...prev,
      character: { ...prev.character, xp: prev.character.xp + amount }
    }));
    showToast(`+${amount} XP gained!`);
  };

  const advanceChapter = () => {
    const maxIdx = Math.max(0, chapters.length - 1);
    const nextIdx = Math.min((campaign.chapterIndex || 0) + 1, maxIdx);
    const nextCh = chapters[nextIdx];
    setCampaign(prev => ({
      ...prev,
      chapterIndex: nextIdx,
      history: [`Advanced to ${nextCh}.`, ...(prev.history || [])]
    }));
    showToast(`Advanced to ${nextCh}!`);
  };

  // ============================================================
  // 100 PROGRESSIVE ACHIEVEMENTS SYSTEM
  // ============================================================
  const achStats = {
    damage: campaign.stats?.damageDealt || 0,
    rolls: campaign.stats?.rolls || 0,
    nat20s: campaign.stats?.nat20s || 0,
    nat1s: campaign.stats?.nat1s || 0,
    loot: campaign.stats?.lootFound || 0,
    gold: char.gold || 0,
    xp: char.xp || 0,
    level: char.level || 1,
    chapter: (campaign.chapterIndex || 0) + 1,
    invCount: (char.inventory || []).length,
    equippedCount: (char.inventory || []).filter(i => i.equipped).length,
    featsCount: (char.feats || []).length,
    questsCount: (campaign.quests || []).length,
    messagesCount: (campaign.messages || []).length,
    savesCount: (saves || []).length,
    runs: prestige.runsCompleted || 0,
    ppEarned: prestige.totalEarned || 0,
    ppSpent: Object.values(prestige.upgrades || {}).reduce((s, r) => s + r, 0)
  };

  const ACHIEVEMENT_CATEGORIES = ['All', 'Combat', 'Dice', 'Exploration', 'Wealth', 'Leveling', 'Prestige', 'Gear', 'Roleplay'];

  const buildProgressiveAch = (id, category, title, unit, current, tiers) => {
    const completedTiers = tiers.filter(t => current >= t).length;
    const isMax = completedTiers >= tiers.length;
    const nextTarget = isMax ? tiers[tiers.length - 1] : tiers[completedTiers];
    const prevTarget = completedTiers > 0 ? tiers[completedTiers - 1] : 0;
    const progressPct = isMax
      ? 100
      : Math.max(0, Math.min(100, Math.round(((current - prevTarget) / Math.max(1, nextTarget - prevTarget)) * 100)));
    return {
      id,
      category,
      title,
      desc: isMax
        ? `Mastered all ${tiers.length} tiers (${tiers[tiers.length - 1]} ${unit})`
        : `Reach ${nextTarget} ${unit} (Tier ${completedTiers + 1}/${tiers.length})`,
      current,
      nextTarget,
      tier: completedTiers,
      maxTier: tiers.length,
      progressPct,
      unlocked: completedTiers > 0,
      isMax,
      tiers
    };
  };

  const achievements = [
    // Combat (14)
    buildProgressiveAch('dmg_dealt', 'Combat', 'Damage Dealer', 'dmg', achStats.damage, [50, 150, 500, 1500, 5000]),
    buildProgressiveAch('dmg_burst', 'Combat', 'Heavy Hitter', 'dmg', achStats.damage, [25, 100, 300, 1000]),
    buildProgressiveAch('dmg_legend', 'Combat', 'Slayer of Realms', 'dmg', achStats.damage, [250, 750, 2500, 10000]),
    ...['Orc Hunter', 'Troll Crusher', 'Wraith Banisher', 'Walker Bane', 'Dementor Repeller', 'Dragon Challenger', 'Duelist', 'Shield Bearer', 'Ambusher', 'Frontliner', 'Tactician'].map((name, idx) =>
      buildProgressiveAch(`com_${idx}`, 'Combat', name, 'rolls', achStats.rolls, [5 + idx * 2, 15 + idx * 5, 40 + idx * 10])
    ),
    // Dice (14)
    buildProgressiveAch('dice_rolls', 'Dice', 'Dice Roller', 'rolls', achStats.rolls, [10, 25, 50, 100, 250, 500]),
    buildProgressiveAch('nat_20s', 'Dice', 'Blessed by Fate (Nat 20)', 'nat 20s', achStats.nat20s, [1, 3, 5, 10, 25, 50]),
    buildProgressiveAch('nat_1s', 'Dice', 'Cursed Luck (Nat 1)', 'nat 1s', achStats.nat1s, [1, 3, 5, 10, 20]),
    ...['Lucky Streak', 'Steady Hand', 'High Roller', 'Check Master', 'Saving Grace', 'Initiative Ace', 'Skill Savant', 'Advantage Seeker', 'Critical Mind', 'Fate Weaver', 'Bone Shaker'].map((name, idx) =>
      buildProgressiveAch(`dice_${idx}`, 'Dice', name, 'rolls', achStats.rolls, [3 + idx * 3, 12 + idx * 6, 30 + idx * 10])
    ),
    // Exploration (12)
    buildProgressiveAch('ch_progress', 'Exploration', 'Chapter Explorer', 'chapters', achStats.chapter, [2, 3, 5, 7]),
    buildProgressiveAch('story_turns', 'Exploration', 'Chronicler', 'turns', achStats.messagesCount, [5, 15, 30, 60, 100]),
    buildProgressiveAch('quests_done', 'Exploration', 'Quest Seeker', 'quests', achStats.questsCount, [1, 3, 5, 10]),
    ...['Trailblazer', 'Shire Walker', 'Kingsroad Rider', 'Castle Delver', 'Shadow Scout', 'Lore Hunter', 'Map Maker', 'Night Watch', 'Tavern Hopper'].map((name, idx) =>
      buildProgressiveAch(`exp_${idx}`, 'Exploration', name, 'turns', achStats.messagesCount, [2 + idx * 2, 10 + idx * 3, 25 + idx * 5])
    ),
    // Wealth (12)
    buildProgressiveAch('gold_hoard', 'Wealth', 'Gold Hoarder', 'gp', achStats.gold, [100, 250, 500, 1000, 2500, 5000]),
    buildProgressiveAch('loot_hunter', 'Wealth', 'Loot Hunter', 'loot', achStats.loot, [1, 3, 5, 10, 25]),
    ...['Coin Purse', 'Merchant Friend', 'Treasure Seeker', 'Dragon Hoard', 'Noble Stipend', 'Guild Patron', 'Gem Collector', 'Salvager', 'Big Spender', 'Royal Banker'].map((name, idx) =>
      buildProgressiveAch(`wlth_${idx}`, 'Wealth', name, 'gp', achStats.gold, [60 + idx * 25, 200 + idx * 50, 600 + idx * 150])
    ),
    // Leveling (12)
    buildProgressiveAch('hero_level', 'Leveling', 'Ascendant Hero', 'level', achStats.level, [2, 3, 5, 8, 12, 16, 20]),
    buildProgressiveAch('xp_climb', 'Leveling', 'Experience Climber', 'XP', achStats.xp, [300, 900, 2700, 6500, 14000, 34000]),
    buildProgressiveAch('feat_master', 'Leveling', 'Feat Collector', 'feats', achStats.featsCount, [1, 2, 3, 5]),
    ...['Apprentice', 'Journeyman', 'Veteran', 'Champion', 'Paragon', 'Legend', 'Mythic Soul', 'Master of Craft', 'Subclass Unlocked'].map((name, idx) =>
      buildProgressiveAch(`lvl_${idx}`, 'Leveling', name, 'XP', achStats.xp, [150 + idx * 300, 900 + idx * 800, 3000 + idx * 1500])
    ),
    // Prestige (12)
    buildProgressiveAch('prestige_runs', 'Prestige', 'Phoenix Ascendant', 'runs', achStats.runs, [1, 2, 3, 5, 10]),
    buildProgressiveAch('pp_earned', 'Prestige', 'Phoenix Points Earned', 'PP', achStats.ppEarned, [5, 15, 35, 75, 150]),
    buildProgressiveAch('pp_spent', 'Prestige', 'Shrine Devotee', 'ranks', achStats.ppSpent, [1, 5, 15, 30, 50]),
    ...['Reborn', 'Eternal Flame', 'Cross-Book Traveler', 'Shrine Scholar', 'Timeless Hero', 'Echo of Lives', 'Legacy Builder', 'Ascended Spirit', 'Book Conqueror'].map((name, idx) =>
      buildProgressiveAch(`pre_${idx}`, 'Prestige', name, 'PP', achStats.ppEarned, [2 + idx * 3, 10 + idx * 8, 30 + idx * 15])
    ),
    // Gear (12)
    buildProgressiveAch('inv_size', 'Gear', 'Pack Rat', 'items', achStats.invCount, [4, 8, 12, 20, 30]),
    buildProgressiveAch('eq_count', 'Gear', 'Armed & Ready', 'equipped', achStats.equippedCount, [2, 3, 4, 6]),
    ...['Collector', 'Quartermaster', 'Armorer', 'Weaponsmith', 'Relic Seeker', 'Potion Brewer', 'Light Load', 'Heavy Lifter', 'Fine Steel', 'Heirloom Keeper'].map((name, idx) =>
      buildProgressiveAch(`gear_${idx}`, 'Gear', name, 'items', achStats.invCount, [2 + idx, 6 + idx * 2, 12 + idx * 2])
    ),
    // Roleplay & Saves (12)
    buildProgressiveAch('save_count', 'Roleplay', 'Keeper of Timelines', 'saves', achStats.savesCount, [1, 3, 5, 10]),
    buildProgressiveAch('rp_msgs', 'Roleplay', 'Silver-Tongued', 'turns', achStats.messagesCount, [3, 10, 25, 50, 100]),
    ...['Storyteller', 'Canon Guardian', 'Companion Bond', 'Party Leader', 'World Hopper', 'Diplomat', 'Oathkeeper', 'Scholar', 'Dreamer', 'Hero of Tales'].map((name, idx) =>
      buildProgressiveAch(`rp_${idx}`, 'Roleplay', name, 'turns', achStats.messagesCount, [1 + idx * 2, 8 + idx * 3, 20 + idx * 4])
    )
  ];

  const unlockedAchCount = achievements.filter(a => a.unlocked).length;
  const filteredAchievements = achievements.filter(a =>
    achCategory === 'All' ? true : a.category === achCategory
  );
  const builderPointsRemaining = MAX_POINT_BUY - builderPointsSpent;
  // 2024 D&D 5.5e Rule: Background grants 1 free Origin Feat automatically (locked).
  // Humans get 2 selectable bonus Origin Feats here on top of their Background feat.
  const maxStartingFeats = builder.ancestry === 'Human' ? 2 : 1;
  const prestigeBonusGold = PRESTIGE_SHOP.reduce(
    (sum, u) => sum + (u.goldGain || 0) * (prestige.upgrades?.[u.id] || 0),
    0
  );
  const startingGpBudget = 100 + prestigeBonusGold;
  const builderGearCost = (builder.starterItemIds || []).reduce((sum, id) => {
    const it = GEAR_CATALOG.find(x => x.id === id);
    return sum + (it?.cost || 0);
  }, 0);
  const builderGpRemaining = startingGpBudget - builderGearCost;
  const adjustBuilderStat = (key, delta) => {
    setBuilder(b => {
      const curr = b.stats[key] ?? 8;
      const next = curr + delta;
      if (next < 8 || next > 15) return b;
      const nextStats = { ...b.stats, [key]: next };
      const spent = Object.values(nextStats).reduce((s, v) => s + (POINT_BUY_COST[v] ?? 0), 0);
      if (spent > MAX_POINT_BUY) return b;
      return { ...b, stats: nextStats };
    });
  };
  const rollBuilderStats = () => {
    // 5e Standard Array preset (uses all 27 points fairly)
    setBuilder(b => ({
      ...b,
      stats: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }
    }));
    showToast('Applied 5e Standard Array (27/27 pts)');
  };
  const applyStarterPack = (packKey) => {
    const pack = CLASS_STARTER_PACKS[packKey];
    if (pack) setBuilder(b => ({ ...b, starterItemIds: pack.ids }));
  };
  const toggleBuilderItem = (id) => {
    setBuilderPreviewItemId(id);
    setBuilder(b => {
      const exists = b.starterItemIds.includes(id);
      if (!exists) {
        const item = GEAR_CATALOG.find(x => x.id === id);
        if (item && builderGearCost + (item.cost || 0) > startingGpBudget) {
          showToast(`Not enough GP! Need ${item.cost} gp (${builderGpRemaining} gp left).`);
          return b;
        }
      }
      return {
        ...b,
        starterItemIds: exists ? b.starterItemIds.filter(x => x !== id) : [...b.starterItemIds, id]
      };
    });
  };

  const toggleBuilderFeat = (featId) => {
    const feat = FEATS_DB.find(f => f.id === featId);
    const bgFeatId = BACKGROUND_ORIGIN_FEATS[builder.background];
    setBuilder(b => {
      if (featId === bgFeatId) {
        showToast('This Origin Feat is already granted free by your Background.');
        return b;
      }
      const list = b.selectedFeats || [];
      const exists = list.includes(featId);
      if (exists) {
        return { ...b, selectedFeats: list.filter(x => x !== featId) };
      }
      if (!feat?.origin) {
        showToast('5.5e rule: Only Origin Feats are available at Lv.1 (General Feats unlock at Lv.4+).');
        return b;
      }
      if (list.length >= maxStartingFeats) {
        showToast(`5.5e rule: max ${maxStartingFeats} bonus Origin Feat${maxStartingFeats > 1 ? 's' : ''} allowed on top of your Background feat.`);
        return b;
      }
      return { ...b, selectedFeats: [...list, featId] };
    });
  };

  const handleCreateCharacter = (e) => {
    e.preventDefault();
    const pack = WORLD_PACKS[builder.worldId] || WORLD_PACKS.lotr;
    const title = builder.worldId === 'custom' && builder.customBookTitle.trim()
      ? builder.customBookTitle.trim()
      : (builder.selectedBook || pack.book);
    const bookMeta = getBookMeta(builder.worldId, title);
    const guideNames = bookMeta.guide.split('&').map(s => s.trim());
    const draftClass = CLASSES_DB[builder.charClass] || CLASSES_DB.Fighter;

    const getBonus = (k) => (builder.bonusPlus2 === k ? 2 : 0) + (builder.bonusPlus1 === k ? 1 : 0);
    const bgFeatId = BACKGROUND_ORIGIN_FEATS[builder.background];
    const allBuilderFeatIds = Array.from(new Set([...(bgFeatId ? [bgFeatId] : []), ...(builder.selectedFeats || [])]));
    const featStatBonuses = getFeatStatBonuses(allBuilderFeatIds);
    const conBonus = (prestige.upgrades?.stat_con || 0);
    const stats = {
      str: (builder.stats.str || 10) + getBonus('str') + (prestige.upgrades?.stat_str || 0) + featStatBonuses.str,
      dex: (builder.stats.dex || 10) + getBonus('dex') + (prestige.upgrades?.stat_dex || 0) + featStatBonuses.dex,
      con: (builder.stats.con || 10) + getBonus('con') + conBonus + featStatBonuses.con,
      int: (builder.stats.int || 10) + getBonus('int') + (prestige.upgrades?.stat_int || 0) + featStatBonuses.int,
      wis: (builder.stats.wis || 10) + getBonus('wis') + (prestige.upgrades?.stat_wis || 0) + featStatBonuses.wis,
      cha: (builder.stats.cha || 10) + getBonus('cha') + (prestige.upgrades?.stat_cha || 0) + featStatBonuses.cha
    };

    const bonusHp = PRESTIGE_SHOP.reduce((sum, u) => sum + (u.hpGain || 0) * (prestige.upgrades?.[u.id] || 0), 0);
    const toughBonus = allBuilderFeatIds.includes('tough') ? 2 : 0;
    const bonusGold = PRESTIGE_SHOP.reduce((sum, u) => sum + (u.goldGain || 0) * (prestige.upgrades?.[u.id] || 0), 0);
    const maxHp = Math.max(1, draftClass.hitDie + calcMod(stats.con) + bonusHp + toughBonus);

    const starterInventory = builder.starterItemIds
      .map(id => GEAR_CATALOG.find(item => item.id === id))
      .filter(Boolean)
      .map(item => ({
        ...item,
        qty: 1,
        equipped: item.category === 'Weapon' || item.category === 'Armor' || item.category === 'Shield'
      }));

    const fullAppearance = [
      `${builder.hairColor} hair (${builder.hairStyle})`,
      `${builder.eyeColor} eyes`,
      `${builder.height}`,
      `${builder.weight}`,
      builder.appearance?.trim()
    ].filter(Boolean).join(', ');

    const newCamp = {
      id: `camp-${Date.now()}`,
      worldId: builder.worldId,
      customBookTitle: builder.customBookTitle || '',
      title,
      chapterIndex: 0,
      quests: [`Follow ${guideNames[0]} through Chapter 1`],
      companions: guideNames.map((n, i) => ({ id: `comp-${i}`, name: n, hp: 28, maxHp: 28, ac: 14 })),
      npcs: guideNames.map((n, i) => ({ id: `npc-${i}`, name: n, trust: 2, note: 'Canonical guide' })),
      history: [`Adventure begun in ${title} (Chapter 1) as ${builder.name.trim() || 'Adventurer'}.`],
      checkpoints: [{ id: 'cp-0', chapter: 'Ch. 1', label: 'Opening Scene', msgCount: 1 }],
      stats: { nat20s: 0, nat1s: 0, rolls: 0, lootFound: 0, damageDealt: 0 },
      travel: { rations: 5, water: 5, exhaustion: 0 },
      character: {
        rosterId: reusingHeroId || `hero-${Date.now()}`,
        name: builder.name.trim() || 'Aria Ashford',
        ancestry: builder.ancestry,
        charClass: builder.charClass,
        subclass: null,
        background: builder.background,
        alignment: builder.alignment,
        appearance: fullAppearance,
        backstory: builder.backstory,
        hiddenOrigin: 'Story Traveler',
        feats: allBuilderFeatIds,
        fightingStyle: ['Fighter', 'Paladin', 'Ranger'].includes(builder.charClass) ? (builder.fightingStyle || '') : '',
        cantrips: builder.cantrips || [],
        spells: builder.spells || [],
        divineOrder: builder.charClass === 'Cleric' ? (builder.divineOrder || '') : '',
        primalOrder: builder.charClass === 'Druid' ? (builder.primalOrder || '') : '',
        rogueExpertise: builder.charClass === 'Rogue' ? (builder.rogueExpertise || []) : [],
        invocation: builder.charClass === 'Warlock' ? (builder.invocation || '') : '',
        level: 1,
        xp: 0,
        hp: maxHp,
        maxHp,
        gold: 50 + bonusGold,
        stats,
        inventory: starterInventory,
        notes: ''
      },
      messages: [],
      rollHistory: [],
      updatedAt: new Date().toISOString()
    };

    const rosterEntry = {
      id: newCamp.character.rosterId,
      name: newCamp.character.name,
      ancestry: newCamp.character.ancestry,
      charClass: newCamp.character.charClass,
      level: newCamp.character.level,
      character: newCamp.character,
      activeCampaign: newCamp,
      inProgress: true,
      updatedAt: new Date().toISOString()
    };

    if (reusingHeroId) {
      setRoster(prev => prev.map(r => (r.id === reusingHeroId ? rosterEntry : r)));
      setReusingHeroId(null);
    } else {
      setRoster(prev => [rosterEntry, ...prev]);
    }
    setCampaign(newCamp);
    setSelectedFeats(builder.selectedFeats || []);
    setScreen('game');
    setActiveTab('story');
    showToast(`Saved ${newCamp.character.name} to Roster & began ${title}!`);
  };

  const openReuseHeroBuilder = (entry) => {
    const ch = entry.character || {};
    setReusingHeroId(entry.id);
    setBuilder(prev => ({
      ...prev,
      name: ch.name || entry.name || '',
      ancestry: ch.ancestry || entry.ancestry || 'Human',
      charClass: ch.charClass || entry.charClass || 'Fighter',
      background: ch.background || prev.background,
      alignment: ch.alignment || prev.alignment,
      appearance: ch.appearance || '',
      backstory: ch.backstory || '',
      fightingStyle: ch.fightingStyle || '',
      selectedFeats: (ch.feats || []).slice(0, (ch.ancestry || entry.ancestry) === 'Human' ? 2 : 1)
    }));
    setShowRosterModal(false);
    setSelectedRosterHero(null);
    setScreen('builder');
    showToast(`Choose a new Series, Book & Gear for ${entry.name}.`);
  };

  const handleStartNewAdventure = () => {
    if (roster.length === 0) {
      setScreen('builder');
      return;
    }
    setPendingStoryForRoster(true);
    setShowRosterModal(true);
  };

  const launchHeroContinue = (entry) => {
    if (entry.activeCampaign) {
      setCampaign(entry.activeCampaign);
      setSelectedFeats(entry.activeCampaign.character?.feats || []);
    }
    setShowRosterModal(false);
    setSelectedRosterHero(null);
    setScreen('game');
    setActiveTab('story');
    showToast(`Continuing ${entry.name}'s campaign!`);
  };

  const launchHeroFreshForfeit = (entry) => {
    const worldId = builder.worldId || 'lotr';
    const pack = WORLD_PACKS[worldId] || WORLD_PACKS.lotr;
    const chosenBook = worldId === 'custom'
      ? (builder.customBookTitle || '').trim() || pack.book
      : (builder.selectedBook || pack.book);
    const freshCamp = createNewCampaign(worldId, chosenBook);
    freshCamp.character = {
      ...entry.character,
      rosterId: entry.id,
      hp: entry.character.maxHp
    };
    setRoster(prev =>
      prev.map(r => (r.id === entry.id ? { ...r, activeCampaign: freshCamp, inProgress: true } : r))
    );
    setCampaign(freshCamp);
    setShowRosterModal(false);
    setSelectedRosterHero(null);
    setScreen('game');
    setActiveTab('story');
    showToast(`Started over with ${entry.name} in ${chosenBook} (Prestige forfeited).`);
  };

  const deleteRosterHero = (id) => {
    setRoster(prev => prev.filter(r => r.id !== id));
    showToast('Character removed from roster.');
  };

  const performRoll = (sides, label, bonus = 0, mode = 'normal') => {
    if (navigator.vibrate) navigator.vibrate(25);
    setIsRolling(true);
    const r1 = rollDie(sides);
    const r2 = mode === 'normal' ? r1 : rollDie(sides);
    const chosen = mode === 'adv' ? Math.max(r1, r2) : mode === 'dis' ? Math.min(r1, r2) : r1;
    const total = chosen + bonus;
    const rollObj = { label, sides, r1: rollDie(sides), r2, chosen, bonus, total, rolling: true };
    setDiceOverlay(rollObj);

    // Realistic deceleration schedule (ms delays between each face change)
    // Starts brisk, speeds up on the bounce, then gradually slows as it settles
    const stepDelays = [55, 45, 40, 45, 55, 70, 90, 115, 150, 195];
    let stepIdx = 0;

    const scheduleNextTick = () => {
      if (stepIdx < stepDelays.length) {
        const delay = stepDelays[stepIdx++];
        setTimeout(() => {
          setDiceOverlay(prev => (prev && prev.rolling ? { ...prev, r1: rollDie(sides) } : prev));
          scheduleNextTick();
        }, delay);
      } else {
        const finalRoll = { label, sides, r1, r2, chosen, bonus, total, rolling: false };
        setDiceOverlay(finalRoll);
        setLastRoll(finalRoll);
        setIsRolling(false);
        setCampaign(prev => ({
          ...prev,
          stats: {
            ...prev.stats,
            rolls: (prev.stats?.rolls || 0) + 1,
            nat20s: (prev.stats?.nat20s || 0) + (sides === 20 && chosen === 20 ? 1 : 0),
            nat1s: (prev.stats?.nat1s || 0) + (sides === 20 && chosen === 1 ? 1 : 0)
          }
        }));
      }
    };

    scheduleNextTick();
  };

  const rollLoot = () => {
    const item = pickRandom(LOOT_ITEMS);
    const goldGain = rollDie(20) + 10;
    addItemToInventory({ ...item, id: `loot-${Date.now()}` });
    setCampaign(prev => ({
      ...prev,
      character: { ...prev.character, gold: prev.character.gold + goldGain },
      stats: { ...prev.stats, lootFound: (prev.stats?.lootFound || 0) + 1 }
    }));
    showToast(`Looted ${item.name} + ${goldGain} gp!`);
  };

  const toggleAmbient = () => setAmbientOn(on => !on);

  const playPcmBase64 = async (base64Data, sampleRate = 24000) => {
    const binary = atob(base64Data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const pcm16 = new Int16Array(bytes.buffer);
    const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate });
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    const buffer = ctx.createBuffer(1, pcm16.length, sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < pcm16.length; i++) channel[i] = pcm16[i] / 32768;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    setIsSpeaking(true);
    source.onended = () => {
      setIsSpeaking(false);
      ctx.close().catch(() => {});
    };
    source.start();
  };

  const readAloud = async (rawText) => {
    const clean = (rawText || '').replace(/\[[^\]]+\]/g, '').replace(/[*#_`]/g, '').trim();
    if (!clean) return;
    if (window.speechSynthesis) window.speechSynthesis.cancel();

    // Only call Gemini TTS when the user explicitly selects it as the Voice Engine
    const useGeminiVoice = ttsMode === 'gemini' && apiKey.trim();
    if (useGeminiVoice) {
      try {
        setIsSpeaking(true);
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey.trim()}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: clean }] }],
              generationConfig: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: geminiVoice } }
                }
              }
            })
          }
        );
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        const audioData = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (audioData) {
          await playPcmBase64(audioData, 24000);
          return;
        }
        throw new Error('No audio returned');
      } catch (err) {
        setIsSpeaking(false);
        showToast(`Gemini voice failed (${err.message})—using device voice.`);
      }
    }

    if (!window.speechSynthesis) {
      showToast('Text-to-speech not supported in this browser.');
      return;
    }
    const u = new SpeechSynthesisUtterance(clean);
    const chosen = deviceVoices.find(v => v.name === selectedDeviceVoice);
    if (chosen) u.voice = chosen;
    u.rate = 0.96;
    u.onstart = () => setIsSpeaking(true);
    u.onend = () => setIsSpeaking(false);
    window.speechSynthesis.speak(u);
  };

  const speakText = (text) => {
    if (!ttsEnabled) return;
    readAloud(text);
  };
  const toggleVoiceInput = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { showToast('Voice input not supported in this browser.'); return; }
    if (isListening) { setIsListening(false); return; }
    const rec = new SR();
    rec.lang = 'en-US';
    rec.onstart = () => setIsListening(true);
    rec.onend = () => setIsListening(false);
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      if (transcript) setInputText(prev => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.start();
  };
  const generateSceneSnapshot = () => {
    setCampaign(prev => ({
      ...prev,
      messages: [
        ...prev.messages,
        { id: `vis-${Date.now()}`, role: 'assistant', text: `**[Scene Visual — ${currentChapter}]**\n*Atmospheric lantern light flickers across ${campaign.title}. ${char.name} stands ready alongside ${currentPack.guide}.*` }
      ]
    }));
  };
  const undoLastTurn = () => {
    setCampaign(prev => ({
      ...prev,
      messages: prev.messages.length > 1 ? prev.messages.slice(0, -1) : prev.messages
    }));
    showToast('Last turn undone.');
  };

  const saveEditedMessage = (msgId) => {
    if (!editingText.trim()) return;
    setCampaign(prev => ({
      ...prev,
      messages: prev.messages.map(m => (m.id === msgId ? { ...m, text: editingText.trim() } : m))
    }));
    setEditingMsgId(null);
    setEditingText('');
    showToast('Message updated.');
  };

  const rewindToMessage = (msgId) => {
    setCampaign(prev => {
      const idx = prev.messages.findIndex(m => m.id === msgId);
      if (idx < 0) return prev;
      return { ...prev, messages: prev.messages.slice(0, idx + 1) };
    });
    showToast('Rewound story to this turn.');
  };

  const retryLastTurn = () => {
    const msgs = campaign.messages || [];
    const lastUserIdx = [...msgs].reverse().findIndex(m => m.role === 'user');
    if (lastUserIdx < 0) return;
    const realIdx = msgs.length - 1 - lastUserIdx;
    const lastUserText = msgs[realIdx].text;
    setCampaign(prev => ({ ...prev, messages: prev.messages.slice(0, realIdx) }));
    sendStoryMessage(lastUserText);
  };
  const openQuickEdit = () => {
    setQuickEditState({
      name: char.name || '',
      level: char.level || 1,
      xp: char.xp || 0,
      hp: char.hp || 0,
      gold: char.gold || 0
    });
    setShowQuickEditModal(true);
  };
  const saveQuickEdit = (e) => {
    e.preventDefault();
    const newLevel = Math.max(1, Math.min(20, Number(quickEditState.level) || char.level));
    const minXpForLevel = XP_TABLE[newLevel - 1] || 0;
    const rawXp = Math.max(0, Number(quickEditState.xp) ?? char.xp);
    const syncedXp = newLevel > char.level && rawXp < minXpForLevel ? minXpForLevel : rawXp;
    setCampaign(prev => ({
      ...prev,
      character: {
        ...prev.character,
        name: quickEditState.name || prev.character.name,
        level: newLevel,
        xp: syncedXp,
        hp: Math.max(0, Number(quickEditState.hp) || prev.character.hp),
        gold: Math.max(0, Number(quickEditState.gold) || prev.character.gold)
      }
    }));
    setShowQuickEditModal(false);
    showToast('Hero updated!');
  };

  const openLevelUpScreen = () => {
    const startCls = char.charClass || 'Fighter';
    setLevelUpClass(startCls);
    setLevelUpSubclass(CLASSES_DB[startCls]?.subclasses?.[0]?.name || '');
    setLevelUpChoiceMode('asi');
    setLevelUpAsi1('str');
    setLevelUpAsi2('con');
    setLevelUpFeatId('');
    setLevelUpFeatStat('');
    setLevelUpNewCantrip('');
    setLevelUpNewSpell('');
    setShowLevelUpModal(true);
  };
  const confirmLevelUp = (e) => {
    e.preventDefault();
    const targetClass = levelUpClass || char.charClass || 'Fighter';
    const targetClassInfo = CLASSES_DB[targetClass] || CLASSES_DB.Fighter;
    const prevClassLevels = getClassLevelsMap(char);
    const nextClassLevel = (prevClassLevels[targetClass] || 0) + 1;
    const nextClassLevels = { ...prevClassLevels, [targetClass]: nextClassLevel };
    const nextLevel = Object.values(nextClassLevels).reduce((sum, l) => sum + l, 0);

    const grantsAsi = isAsiLevel(targetClass, nextClassLevel);
    const prevSubclasses = { ...(char.subclasses || {}) };
    if (char.subclass && !prevSubclasses[char.charClass]) {
      prevSubclasses[char.charClass] = char.subclass;
    }
    const grantsSubclass = nextClassLevel === 3 && !prevSubclasses[targetClass];

    // 1. Compute updated stats & feats
    const nextStats = { ...(char.stats || {}) };
    const existingFeats = char.feats || [];
    let nextFeats = [...existingFeats];
    let pickedFeatName = '';

    if (grantsAsi) {
      if (levelUpChoiceMode === 'asi') {
        if (levelUpAsi1) nextStats[levelUpAsi1] = Math.min(20, (nextStats[levelUpAsi1] || 10) + 1);
        if (levelUpAsi2) nextStats[levelUpAsi2] = Math.min(20, (nextStats[levelUpAsi2] || 10) + 1);
      } else if (levelUpChoiceMode === 'feat' && levelUpFeatId) {
        if (!nextFeats.includes(levelUpFeatId)) {
          nextFeats = [...nextFeats, levelUpFeatId];
        }
        const featChoices = FEAT_STAT_BONUSES[levelUpFeatId] || [];
        if (featChoices.length > 0) {
          const chosenStat = featChoices.includes(levelUpFeatStat) ? levelUpFeatStat : featChoices[0];
          nextStats[chosenStat] = Math.min(20, (nextStats[chosenStat] || 10) + 1);
        }
        pickedFeatName = FEATS_DB.find(f => f.id === levelUpFeatId)?.name || levelUpFeatId;
      }
    }

    // 2. Retroactive CON modifier HP bonus for previous levels
    const prevConMod = calcMod(char.stats?.con || 10);
    const nextConMod = calcMod(nextStats.con || 10);
    const retroConHp = Math.max(0, (nextConMod - prevConMod) * char.level);

    // 3. Retroactive Tough HP bonus (total level * 2)
    const prevTough = getToughHpBonus(char.level, existingFeats);
    const nextTough = getToughHpBonus(nextLevel, nextFeats);
    const toughBonus = nextTough - prevTough;

    // 4. Hit die for the chosen class + new CON mod + retroactive bonuses
    const baseGain = levelUpHpMode === 'roll'
      ? Math.max(1, rollDie(targetClassInfo.hitDie) + nextConMod)
      : Math.max(1, Math.floor(targetClassInfo.hitDie / 2) + 1 + nextConMod);
    const hpGain = baseGain + retroConHp + toughBonus;

    if (grantsSubclass && levelUpSubclass) {
      prevSubclasses[targetClass] = levelUpSubclass;
    }

    const nextCantrips = levelUpNewCantrip && !(char.cantrips || []).includes(levelUpNewCantrip)
      ? [...(char.cantrips || []), levelUpNewCantrip]
      : (char.cantrips || []);
    const nextSpells = levelUpNewSpell && !(char.spells || []).includes(levelUpNewSpell)
      ? [...(char.spells || []), levelUpNewSpell]
      : (char.spells || []);

    const logNote = [
      `Leveled up to Lv.${nextLevel} (${targetClass} ${nextClassLevel}, +${hpGain} HP)`,
      grantsSubclass && levelUpSubclass ? `${targetClass} Subclass: ${levelUpSubclass}` : '',
      grantsAsi && levelUpChoiceMode === 'asi' ? `ASI: +1 ${levelUpAsi1.toUpperCase()} / +1 ${levelUpAsi2.toUpperCase()}` : '',
      grantsAsi && levelUpChoiceMode === 'feat' && pickedFeatName ? `Feat: ${pickedFeatName}` : '',
      levelUpNewCantrip ? `Cantrip: ${levelUpNewCantrip}` : '',
      levelUpNewSpell ? `Spell: ${levelUpNewSpell}` : ''
    ].filter(Boolean).join(' • ');

    setCampaign(prev => ({
      ...prev,
      history: [logNote, ...(prev.history || [])],
      character: {
        ...prev.character,
        level: nextLevel,
        classLevels: nextClassLevels,
        subclasses: prevSubclasses,
        maxHp: prev.character.maxHp + hpGain,
        hp: prev.character.hp + hpGain,
        stats: nextStats,
        feats: nextFeats,
        cantrips: nextCantrips,
        spells: nextSpells,
        subclass: targetClass === prev.character.charClass && grantsSubclass ? levelUpSubclass : prev.character.subclass
      }
    }));
    setShowLevelUpModal(false);
    showToast(`${logNote}!`);
  };

  const calcPrestigeReward = () =>
    Math.max(1, (char.level - 1) * 5 + Math.floor(char.xp / 200) + Math.floor(char.gold / 50));

  const buyPrestigeUpgrade = (upg) => {
    const rank = prestige.upgrades[upg.id] || 0;
    const cost = upg.baseCost * (rank + 1);
    if (rank >= upg.max || prestige.points < cost) return;
    setPrestige(prev => ({
      ...prev,
      points: prev.points - cost,
      upgrades: { ...prev.upgrades, [upg.id]: rank + 1 }
    }));
    showToast(`Upgraded ${upg.name}!`);
  };

  const triggerPrestige = (openBuilder = false) => {
    const reward = calcPrestigeReward();
    setPrestige(prev => ({
      ...prev,
      points: prev.points + reward,
      totalEarned: prev.totalEarned + reward,
      runsCompleted: prev.runsCompleted + 1
    }));
    setShowPrestigeModal(false);
    showToast(`Ascended! Earned +${reward} Phoenix Points.`);
    if (openBuilder) setScreen('builder');
  };

  const sendRollToStory = (roll) => {
    const text = `[Dice Roll: ${roll.label}] Rolled **${roll.total}** (die: ${roll.chosen}${roll.bonus !== 0 ? ` ${formatMod(roll.bonus)}` : ''})`;
    setActiveTab('story');
    sendStoryMessage(text);
  };

  const rollDiceExpr = (expr = '1d8') => {
    const m = String(expr).match(/(\d+)d(\d+)(?:\s*\+\s*(\d+))?/i);
    if (!m) return rollDie(8);
    const count = Number(m[1]) || 1;
    const sides = Number(m[2]) || 8;
    const flat = Number(m[3]) || 0;
    let total = flat;
    for (let i = 0; i < count; i++) total += rollDie(sides);
    return total;
  };

  const getTokenDistFt = (tok) => {
    const heroTok = mapTokens.find(t => t.id === 'hero') || { x: 2, y: 8 };
    if (!tok) return 0;
    return Math.max(Math.abs(tok.x - heroTok.x), Math.abs(tok.y - heroTok.y)) * 5;
  };

  // Auto-calculate D&D 5e/5.5e skill modifier from character sheet
  const getSkillMod = (skillName, actor) => {
    const s = actor?.stats || char.stats || {};
    const lvl = actor?.level || char.level || 1;
    const pb = getProfBonus(lvl);
    const skillAbility = {
      Athletics: 'str',
      Acrobatics: 'dex', 'Sleight of Hand': 'dex', Stealth: 'dex',
      Arcana: 'int', History: 'int', Investigation: 'int', Nature: 'int', Religion: 'int',
      'Animal Handling': 'wis', Insight: 'wis', Medicine: 'wis', Perception: 'wis', Survival: 'wis',
      Deception: 'cha', Intimidation: 'cha', Performance: 'cha', Persuasion: 'cha'
    };
    const abKey = skillAbility[skillName] || 'wis';
    const base = calcMod(s[abKey] || 10);
    const isExp = (actor?.rogueExpertise || char.rogueExpertise || []).includes(skillName);
    const isProf = isExp || (actor?.skills || []).includes(skillName) || (skillRanks[skillName] || 0) > 0;
    return base + (isExp ? pb * 2 : isProf ? pb : 0);
  };

  const getWeaponRangeType = (weapon) => {
    if (!weapon) return 'melee';
    const n = (weapon.name || '').toLowerCase();
    if (n.includes('bow') || n.includes('crossbow')) return 'ranged';
    if (n.includes('halberd') || n.includes('glaive') || n.includes('pike') || n.includes('lance') || n.includes('whip')) return 'reach';
    return 'melee';
  };

  const executeWizardryRound = () => {
    const enemyTokens = mapTokens.filter(t => t.type === 'enemy');
    const equippedWeapon = (char.inventory || []).find(i => i.equipped && i.category === 'Weapon');
    const weaponName = equippedWeapon?.name || 'Unarmed Strike';
    const weaponDmgExpr = equippedWeapon?.dmg || '1d8';
    const weaponMastery = equippedWeapon?.mastery ? equippedWeapon.mastery.split(' ')[0] : '';
    const weaponRange = getWeaponRangeType(equippedWeapon);
    const heroFeats = char.feats || selectedFeats || [];

    const hasEnemyFront = enemyTokens.some(f => (f.row || 'front') === 'front');
    const hasHeroFront = (partyRows.hero || 'front') === 'front' || (companions || []).some(c => (partyRows[c.id] || 'front') === 'front');

    const richComps = (companions || []).map(getRichCompanion);
    const partyMembers = [
      { id: 'hero', name: char.name, isHero: true, stats: char.stats, feats: heroFeats, fightingStyle: char.fightingStyle || '' },
      ...richComps.map(c => ({ id: c.id, name: c.name, isHero: false, stats: c.stats, feats: c.feats || [], skills: c.skills || [], fightingStyle: '' }))
    ];

    // Save for Repeat Last Turn shortcut
    setLastPartyCommands(JSON.parse(JSON.stringify(partyCommands)));

    // Sort by Initiative (DEX + Alert +5)
    const withInit = partyMembers.map(m => {
      const dexMod = calcMod(m.stats?.dex || 10);
      const alertBonus = (m.feats || []).some(f => String(f).toLowerCase().includes('alert')) ? 5 : 0;
      const initRoll = rollDie(20) + dexMod + alertBonus;
      return { ...m, initRoll };
    }).sort((a, b) => b.initRoll - a.initRoll);

    // Apply row shifts
    const nextRows = { ...partyRows };
    const lines = withInit.map(member => {
      const row = partyRows[member.id] || (member.isHero ? 'front' : 'front');
      const fallbackAction = member.isHero ? `Weapon: ${weaponName}` : 'Attack';
      const cmd = partyCommands[member.id] || { action: fallbackAction, target: enemyTokens[0]?.name || 'Foe 1', shift: 'Hold', stance: 'Normal' };
      const stance = cmd.stance || 'Normal';
      const reaction = reactionPolicies[member.id] || 'Opportunity Attack';

      if (cmd.shift === 'Shift') {
        nextRows[member.id] = row === 'front' ? 'back' : 'front';
      }
      const shiftTag = cmd.shift === 'Shift' ? ` [Shift ${row.toUpperCase()}→${nextRows[member.id].toUpperCase()}]` : ` [${row.toUpperCase()} Row]`;

      const strMod = calcMod(member.stats?.str || 10);
      const dexMod = calcMod(member.stats?.dex || 10);
      const atkMod = Math.max(strMod, dexMod);
      const pb = member.isHero ? profBonus : 2;
      let hitBonus = atkMod + pb;
      let dmgBonus = atkMod;
      const modNotes = [];

      if (member.isHero && weaponRange === 'ranged' && member.fightingStyle === 'Archery') {
        hitBonus += 2;
        modNotes.push('Archery +2 Hit');
      }
      if (member.isHero && weaponRange === 'melee' && member.fightingStyle === 'Dueling') {
        dmgBonus += 2;
        modNotes.push('Dueling +2 Dmg');
      }
      if (stance === 'GWM / SS (-5/+10)') {
        hitBonus -= 5;
        dmgBonus += 10;
        modNotes.push('GWM/SS -5/+10');
      }
      const hasAdv = stance === 'Reckless Attack';
      const hasDis = member.isHero && weaponRange === 'ranged' && row === 'front' && hasEnemyFront;
      const rollD20 = () => {
        if (hasAdv && !hasDis) return Math.max(rollDie(20), rollDie(20));
        if (hasDis && !hasAdv) return Math.min(rollDie(20), rollDie(20));
        return rollDie(20);
      };

      const advNote = hasAdv && !hasDis ? ' [ADV]' : hasDis && !hasAdv ? ' [DIS]' : '';
      const coverNote = row === 'back' && hasHeroFront ? ' [Half Cover +2 AC]' : '';
      const targetTok = enemyTokens.find(f => f.name === cmd.target);
      const targetRow = targetTok?.row || 'front';
      const enemyCover = targetRow === 'back' && hasEnemyFront && weaponRange !== 'ranged' ? ' (Target Half Cover)' : '';

      // Handle Tactical Skill Actions (18 D&D Skills)
      if (cmd.action.startsWith('Skill: ')) {
        const parts = cmd.action.replace('Skill: ', '').split('|');
        const actionLabel = parts[0].trim();
        const skillName = (parts[1] || 'Athletics').trim();
        const skMod = getSkillMod(skillName, member);
        const d = rollDie(20);
        return `Init ${member.initRoll} | ${member.name}${shiftTag}${coverNote}: ${actionLabel} (${skillName} ${d}${formatMod(skMod)} = ${d + skMod}) vs ${cmd.target} | React: ${reaction}`;
      }
      if (cmd.action === 'Dodge') return `Init ${member.initRoll} | ${member.name}${shiftTag}: Dodge (incoming attacks DIS) | React: ${reaction}`;
      if (cmd.action === 'Defend') return `Init ${member.initRoll} | ${member.name}${shiftTag}: Defend / Dodge | React: ${reaction}`;
      if (cmd.action === 'Heal') return `Init ${member.initRoll} | ${member.name}${shiftTag}: First Aid / Aid (+${rollDie(4) + 2} HP) | React: ${reaction}`;
      if (cmd.action === 'Second Wind') {
        const heal = rollDie(10) + (char.level || 1);
        adjustHp(heal);
        return `Init ${member.initRoll} | ${member.name}${shiftTag}: Second Wind (+${heal} HP, Bonus Action) | React: ${reaction}`;
      }
      if (cmd.action.startsWith('Spell: ')) {
        const spellName = cmd.action.replace('Spell: ', '');
        const d = rollD20();
        const spellHit = d + pb + Math.max(calcMod(member.stats?.int || 10), calcMod(member.stats?.wis || 10), calcMod(member.stats?.cha || 10));
        return `Init ${member.initRoll} | ${member.name}${shiftTag}${coverNote}: Casts ${spellName} on ${cmd.target} — Roll ${spellHit}${advNote} | React: ${reaction}`;
      }

      const d = rollD20();
      const totalHit = d + hitBonus;
      const isCrit = d === 20;
      const rawDmg = rollDiceExpr(weaponDmgExpr) + (isCrit ? rollDiceExpr(weaponDmgExpr) : 0);
      const totalDmg = Math.max(1, rawDmg + dmgBonus);
      const notesStr = modNotes.length ? ` [${modNotes.join(', ')}]` : '';
      return `Init ${member.initRoll} | ${member.name}${shiftTag}${coverNote}: ${member.isHero ? weaponName : cmd.action} on ${cmd.target}${enemyCover} — To Hit ${totalHit} (d20:${d}${formatMod(hitBonus)})${isCrit ? ' CRIT!' : ''}${advNote}, Dmg ${totalDmg}${notesStr}${member.isHero && weaponMastery ? ` (Mastery: ${weaponMastery})` : ''} | React: ${reaction}`;
    });

    setPartyRows(nextRows);
    sendStoryMessage(`[Wizardry 5.5e Combat Round — 4-Row Phase Resolution]\n${lines.join('\n')}\nEnd-of-Round: Resolve ongoing auras, Concentration CON saves (if hit), and Death Saves if any ally is at 0 HP. Resolve the ENTIRE round in ONE dramatic reply without asking for more rolls.`);
  };

  // ============================================================
  // AI DUNGEON MASTER LOOP
  // ============================================================

  const buildSystemPrompt = () => {
    const gearNames = char.inventory.map(i => `${i.name}${i.equipped ? ` (equipped${i.slot ? ` in ${i.slot}` : ''})` : ''}`).join(', ');
    const compNames = companions.map(c => (typeof c === 'object' ? `${c.name} (${c.hp}/${c.maxHp} HP)` : c)).join(', ');
    const heroTok = mapTokens.find(t => t.id === 'hero') || { x: 1, y: 4 };
    const mapSummary = mapTokens
      .filter(t => t.id !== 'hero')
      .map(t => {
        const distFt = Math.max(Math.abs(t.x - heroTok.x), Math.abs(t.y - heroTok.y)) * 5;
        return `${t.name} at (${t.x + 1},${t.y + 1}) [${distFt} ft from ${char.name}]`;
      })
      .join('; ');
    const activeFeatNames = (char.feats || selectedFeats || [])
      .map(id => {
        const f = FEATS_DB.find(x => x.id === id);
        return f ? `${f.name} (${f.bonus})` : id;
      })
      .join(', ');
    const recentText = (campaign.messages || []).slice(-3).map(m => m.text).join(' ').toLowerCase();
    const triggeredLore = loreCards.filter(card => card.keyword && recentText.includes(card.keyword.toLowerCase()));
    const loreBlock = triggeredLore.length > 0
      ? `\nTRIGGERED LOREBOOK CARDS (KEEP CONSISTENT):\n${triggeredLore.map(c => `- ${c.keyword}: ${c.text}`).join('\n')}`
      : '';
    const petLine = pet.name
      ? `\nActive Pet/Familiar/Companion: ${pet.name} (${pet.type}, HP ${pet.hp}/${pet.maxHp})${pet.note ? ` — ${pet.note}` : ''}.`
      : '';
    return `You are the Dungeon Master for Phoenix D&D, faithfully running the canonical novel "${campaign.title}" using the **2024 D&D 5.5e ruleset** across the board.
STRICT 5.5E RULESET:
- Apply 2024 D&D 5.5e rules strictly: Weapon Masteries (Sap, Vex, Graze, Topple, Push, Cleave, Nick, Slow), Origin Feats at Lv.1 (General Feats unlock at Lv.4+), updated Exhaustion (-2 per level), and Short/Long Rest recovery.
STRICT CANON RULES:
- Stay tightly anchored to the original novel's plot, characters, locations, and tone.
- Current Chapter: ${currentChapter}. If the player strays far off-plot, have the canonical guide gently steer them back toward the chapter's main event.
- Do NOT invent contradictory facts, resurrect dead characters, or ignore the Chronicle below.
- FAITHFUL BOOK ADAPTATION: Even if the player has never read "${campaign.title}", clearly introduce the key canonical characters, setting, and major plot events of the current chapter so they get a genuine understanding of the book as they play.
Active Companions: ${compNames || currentPack.guide}.
${p2Enabled ? `Co-op Player 2 (Spouse/Ally): ${p2Name} (${p2Class}) is actively traveling with ${char.name}! Address both players.` : ''}
Active Quests: ${(campaign.quests || []).join('; ') || 'Follow the canonical plot'}.
Tone: ${currentPack.tone} | Player Dialogue Tone: ${dialogueTone}.
DM Narration Style: ${narrationStyle} (${narrationStyle === 'Cinematic' ? 'vivid sensory drama, movie-like pacing' : narrationStyle === 'Literary' ? 'rich prose, evocative novel-like descriptions' : narrationStyle === 'Concise' ? 'punchy, fast-moving 1-2 short paragraphs' : 'balanced classic tabletop D&D storytelling'}).
LOCKED CHRONICLE HISTORY (ANTI-HALLUCINATION ANCHOR):
${(campaign.history || []).slice(0, 6).map(h => `- ${h}`).join('\n')}
LOCKED PLAYER STATE:
- Hero: ${char.name}, Level ${char.level} ${char.ancestry} ${char.charClass}${char.subclass ? ` (${char.subclass})` : ''}
- Background: ${char.background || 'Adventurer'} (${BACKGROUND_PERKS[char.background] || 'Custom perk'}) | Alignment: ${char.alignment || 'Neutral'}
- Fighting Style: ${char.fightingStyle ? `${char.fightingStyle} (${FIGHTING_STYLES.find(f => f.name === char.fightingStyle)?.desc || ''})` : 'None'}
- Active Perks/Feats: ${activeFeatNames || 'None'}
- SECRET HIDDEN ORIGIN: ${char.hiddenOrigin || 'Story Traveler'} (Keep this strictly SECRET from NPCs and characters in the story! They do not know the hero came from outside the book.)
${char.appearance ? `- Appearance: ${char.appearance}\n` : ''}${char.backstory ? `- Backstory/Origin: ${char.backstory}\n` : ''}- HP: ${char.hp}/${char.maxHp}${tempHp > 0 ? ` (+${tempHp} Temp HP)` : ''} | AC: ${calculateAC()} | Gold: ${char.gold} gp | XP: ${char.xp}
- Equipped & Carried Gear: ${gearNames || 'None'}
- Tactical Map (${mapMode === 'battle' ? 'Zoomed Battle Grid, 5ft/sq' : 'World Overview'}): ${char.name} at (${heroTok.x + 1},${heroTok.y + 1}); ${mapSummary}
${currentPack.gearMask ? `WORLD-FITTING GEAR MASKING RULE:\n- ${currentPack.gearMask}\n` : ''}Keep responses vivid, concise (2-3 paragraphs), and end with a clear prompt or dice check request.${petLine}${loreBlock}
PACING (TOKEN-SAVER): Resolve minor actions smoothly in one punchy beat instead of dragging out small back-and-forths, and offer 2-3 clear choices when appropriate.
TACTICAL BATTLE & INITIATIVE RULES (5.5e):
- When a fight starts, ambushes, or is initiated, include [BATTLE_START] in your reply.
- When you receive a [Wizardry Combat Round] message, NEVER ask "Who do you attack?", "Roll to hit", or "Roll damage". Resolve ALL party actions and enemy counterattacks immediately in ONE vivid reply.
- When combat starts, ALWAYS roll Initiative for every enemy and ally/NPC, ask the player to roll Initiative (1d20 + DEX mod, +5 if they have the Alert feat), and announce the full turn order.
- Move enemies and allies/NPCs each turn on the 12x12 tabletop grid using [MOVE: id=x,y] (x,y from 1 to 12; ids: ally1, foe1, foe2).
- When combat concludes, include [BATTLE_END].
COMPANION BALANCE & TRADE RULES:
- Companions have extra plot-armor HP so they aren't easily killed early, but they MUST act in support/flanking roles at the player's level—NEVER overshadow or one-shot encounters.
- If a canonical character (e.g., Bilbo Baggins, Thorin, Balin, Kili, Fili, etc.) joins the traveling party in the story, emit [COMP_JOIN: FullName | ShortRole] (e.g., [COMP_JOIN: Bilbo Baggins | Burglar • Hobbit]) so the Companions tab updates automatically.
- If a companion leaves, separates, or falls in the story, emit [COMP_LEAVE: FullName] to remove them from the active party.
- If the player gives or trades an item/gold with a companion, include [COMP_GEAR_ADD: CompanionName | ItemName], [COMP_GEAR_REMOVE: CompanionName | ItemName], or [COMP_GOLD: CompanionName | +/-amount].
- LOCATION TRACKING: Whenever the party arrives at a new town, building, landmark, or area, emit [LOCATION: LocationName | Short 1-2 sentence description] so the World Map updates automatically.
AUTO-SHEET SYNC RULES:
- Whenever the player takes damage, heals, earns XP, or gains/spends gold, include the exact tags: [HP: -6] (or +6), [XP: +100], [GOLD: +25] (or -10) so the app updates their character sheet automatically.
- PETS, FAMILIARS & CLASS COMPANIONS: If the player buys, tames, or summons a pet/familiar/animal companion (e.g., Find Familiar, Ranger Beast Master, Warlock Pact of the Chain), emit [PET_ADD: Name | Type] (e.g., [PET_ADD: Fang | Wolf] or [PET_ADD: Pip | Imp]). To damage/heal it emit [PET_HP: -4] or [PET_HP: +4]. To dismiss/lose it emit [PET_REMOVE].
UNIQUENESS + CANON RULE: Every playthrough must feel unique and reactive to ${char.name}'s class (${char.charClass}), ancestry (${char.ancestry}), backstory, and past choices—introduce fresh encounters, personal dialogue, and dynamic side-moments while still keeping the novel's core canonical plot, locations, and major outcomes faithful.`;
  };

  const sendStoryMessage = async (overrideText) => {
    const rawText = (overrideText ?? inputText).trim();
    if (!rawText || isSending) return;
    autoMoveHeroFromText(rawText);
    const speakerPrefix = p2Enabled ? (activeSpeaker === 'p2' ? `[${p2Name}]: ` : `[${char.name}]: `) : '';
    const modeFormatted = rawText.startsWith('[Dice Roll')
      ? rawText
      : inputMode === 'say'
        ? `says: "${rawText}"`
        : inputMode === 'story'
          ? `[Story] ${rawText}`
          : rawText;
    const text = rawText.startsWith('[Dice Roll') ? rawText : `${speakerPrefix}${modeFormatted}`;
    const userMsg = { id: `u-${Date.now()}`, role: 'user', text };
    const updatedMsgs = [...campaign.messages, userMsg];
    setCampaign(prev => ({ ...prev, messages: updatedMsgs, updatedAt: new Date().toISOString() }));
    if (overrideText === undefined) setInputText('');
    setIsSending(true);

    try {
      let reply = '';
      if (provider === 'deepseek' && apiKey.trim()) {
        const res = await fetch('https://api.deepseek.com/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey.trim()}` },
          body: JSON.stringify({
            model: 'deepseek-chat',
            max_tokens: 1024,
            messages: [
              { role: 'system', content: buildSystemPrompt() },
              ...updatedMsgs.slice(-5).map(m => ({ role: m.role, content: m.text }))
            ]
          })
        });
        const data = await res.json();
        reply = data.choices?.[0]?.message?.content || 'The mists swirl silently... (Check DeepSeek API key).';
      } else if (provider === 'grok' && apiKey.trim()) {
        const res = await fetch('https://api.x.ai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey.trim()}` },
          body: JSON.stringify({
            model: 'grok-3-mini',
            max_tokens: 1024,
            messages: [
              { role: 'system', content: buildSystemPrompt() },
              ...updatedMsgs.slice(-5).map(m => ({ role: m.role, content: m.text }))
            ]
          })
        });
        const data = await res.json();
        if (!res.ok) {
          reply = `Grok API Error (${res.status}): ${data?.error?.message || 'Check your xAI API key.'}`;
        } else {
          reply = data.choices?.[0]?.message?.content || 'Grok pauses in thought... (Empty response).';
        }
      } else if (provider === 'gemini' && apiKey.trim()) {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey.trim()}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
            generationConfig: { maxOutputTokens: 1024, temperature: 0.9 },
            contents: updatedMsgs.slice(-5).map(m => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: m.text }]
            }))
          })
        });
        const data = await res.json();
        if (!res.ok) {
          reply = `Gemini API Error (${res.status}): ${data?.error?.message || 'Check your API key.'}`;
        } else {
          reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'The DM pauses in thought... (Empty response from Gemini).';
        }
      } else if (provider === 'gemma' && apiKey.trim()) {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemma-4-26b-a4b-it:generateContent?key=${apiKey.trim()}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            generationConfig: { maxOutputTokens: 1024, temperature: 0.9 },
            contents: [
              { role: 'user', parts: [{ text: `SYSTEM INSTRUCTIONS:\n${buildSystemPrompt()}` }] },
              ...updatedMsgs.slice(-5).map(m => ({
                role: m.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: m.text }]
              }))
            ]
          })
        });
        const data = await res.json();
        if (!res.ok) {
          reply = `Gemma API Error (${res.status}): ${data?.error?.message || 'Check your Google AI Studio API key.'}`;
        } else {
          reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Gemma pauses in thought... (Empty response).';
        }
      } else {
        await new Promise(r => setTimeout(r, 400));
        const leadName = typeof companions[0] === 'object' ? companions[0].name : currentPack.guide.split('&')[0].trim();
        reply = `*The world of **${campaign.title}** responds to your action.*\n\n"${text}" — ${leadName} studies you closely as shadows lengthen across the room. "Stay sharp, ${char.name}. Ahead lies our next trial."\n\n**What do you do next?** *(Roll a **d20 Perception** or **Persuasion** check, or add your Gemini/DeepSeek API key in Settings for live AI storytelling!)*`;
      }

      setCampaign(prev => ({
        ...prev,
        messages: [...prev.messages, { id: `a-${Date.now()}`, role: 'assistant', text: reply }],
        updatedAt: new Date().toISOString()
      }));

      // Auto-parse AI battle triggers & NPC/enemy tabletop moves
      if (reply.includes('[BATTLE_START]')) {
        setInBattle(true);
        setBattleModalMinimized(false);
        setMapMode('battle');
        setTurnMoveUsed(0);
      } else if (reply.includes('[BATTLE_END]')) {
        setInBattle(false);
        setBattleModalMinimized(false);
        setMapMode('world');
        setTurnMoveUsed(0);
      }
      if (reply.includes('[SHOP_OPEN]')) {
        setShopOpen(true);
        showToast('A merchant is now available in the Gear tab!');
      } else if (reply.includes('[SHOP_CLOSE]')) {
        setShopOpen(false);
      }
      const hpTag = reply.match(/\[HP:\s*([+-]?\d+)\]/i);
      const xpTag = reply.match(/\[XP:\s*([+-]?\d+)\]/i);
      const goldTag = reply.match(/\[GOLD:\s*([+-]?\d+)\]/i);
      if (hpTag || xpTag || goldTag) {
        const hpDelta = hpTag ? Number(hpTag[1]) : 0;
        const xpDelta = xpTag ? Number(xpTag[1]) : 0;
        const goldDelta = goldTag ? Number(goldTag[1]) : 0;
        setCampaign(prev => ({
          ...prev,
          character: {
            ...prev.character,
            hp: Math.max(0, Math.min(prev.character.maxHp, (prev.character.hp || 0) + hpDelta)),
            xp: Math.max(0, (prev.character.xp || 0) + xpDelta),
            gold: Math.max(0, (prev.character.gold || 0) + goldDelta)
          }
        }));
        const parts = [];
        if (hpDelta) parts.push(`HP ${hpDelta > 0 ? '+' : ''}${hpDelta}`);
        if (xpDelta) parts.push(`XP ${xpDelta > 0 ? '+' : ''}${xpDelta}`);
        if (goldDelta) parts.push(`Gold ${goldDelta > 0 ? '+' : ''}${goldDelta} gp`);
        if (parts.length) showToast(`Auto-updated: ${parts.join(', ')}`);
      }
      const itemAddMatches = [...reply.matchAll(/\[ITEM_ADD:\s*([^|\]]+?)(?:\s*\|\s*([^|\]]+?))?(?:\s*\|\s*([^\]]+?))?\s*\]/gi)];
      if (xpTag || goldTag || itemAddMatches.length > 0) {
        const xpGain = xpTag ? Number(xpTag[1]) : 0;
        const goldGain = goldTag ? Number(goldTag[1]) : 0;
        const items = itemAddMatches.map(([, rawName, rawCat, rawDesc], idx) => ({
          id: `rew-${Date.now()}-${idx}`,
          name: rawName.trim(),
          category: (rawCat || 'Gear').trim(),
          effect: (rawDesc || 'Discovered during the adventure.').trim(),
          weightKg: 0.5,
          cost: 0
        }));
        if (xpGain > 0 || goldGain > 0 || items.length > 0) {
          setRewardPopup({ xp: xpGain, gold: goldGain, items });
          setSelectedRewardItem(items[0] || null);
        }
      }
      const petAddMatch = reply.match(/\[PET_ADD:\s*([^|\]]+?)\s*\|\s*([^\]]+?)\s*\]/i);
      const petHpMatch = reply.match(/\[PET_HP:\s*([+-]?\d+)\]/i);
      if (petAddMatch) {
        const pName = petAddMatch[1].trim();
        const pType = petAddMatch[2].trim();
        const matchedKey = Object.keys(PET_STATS_DB).find(k => k.toLowerCase() === pType.toLowerCase()) || 'Wolf';
        const base = PET_STATS_DB[matchedKey];
        setPet({ name: pName, type: matchedKey, hp: base.hp, maxHp: base.hp, note: '' });
        showToast(`Acquired ${pName} (${matchedKey})! Check Companions → Pet / Familiar.`);
      } else if (petHpMatch) {
        const d = Number(petHpMatch[1]);
        setPet(prev => prev.name ? { ...prev, hp: Math.max(0, Math.min(prev.maxHp, prev.hp + d)) } : prev);
      } else if (reply.includes('[PET_REMOVE]')) {
        setPet({ name: '', type: '', hp: 0, maxHp: 0, note: '' });
        setCompSubTab('party');
        showToast('Pet / Familiar dismissed.');
      }
      const addGearMatches = [...reply.matchAll(/\[COMP_GEAR_ADD:\s*([^|\]]+?)\s*\|\s*([^\]]+?)\s*\]/g)];
      const remGearMatches = [...reply.matchAll(/\[COMP_GEAR_REMOVE:\s*([^|\]]+?)\s*\|\s*([^\]]+?)\s*\]/g)];
      const goldMatches = [...reply.matchAll(/\[COMP_GOLD:\s*([^|\]]+?)\s*\|\s*([+-]?\d+)\s*\]/g)];
      const compJoinMatches = [...reply.matchAll(/\[COMP_JOIN:\s*([^|\]]+?)(?:\s*\|\s*([^\]]+?))?\s*\]/gi)];
      const compLeaveMatches = [...reply.matchAll(/\[COMP_LEAVE:\s*([^\]]+?)\s*\]/gi)];
      if (compJoinMatches.length || compLeaveMatches.length) {
        setCampaign(prev => {
          let nextComps = [...(prev.companions || [])];
          compJoinMatches.forEach(([, rawName, rawRole]) => {
            const name = rawName.trim();
            if (!name) return;
            const exists = nextComps.some(c => (typeof c === 'string' ? c : c.name).toLowerCase() === name.toLowerCase());
            if (!exists) {
              nextComps.push(getRichCompanion({
                id: `comp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name,
                role: rawRole ? rawRole.trim() : 'Canonical Companion'
              }));
              showToast(`${name} joined your party!`);
            }
          });
          compLeaveMatches.forEach(([, rawName]) => {
            const name = rawName.trim().toLowerCase();
            if (!name) return;
            const before = nextComps.length;
            nextComps = nextComps.filter(c => (typeof c === 'string' ? c : c.name).toLowerCase() !== name);
            if (nextComps.length < before) {
              showToast(`${rawName.trim()} left your party.`);
            }
          });
          return { ...prev, companions: nextComps };
        });
      }
      if (addGearMatches.length || remGearMatches.length || goldMatches.length) {
        setCampaign(prev => ({
          ...prev,
          companions: (prev.companions || []).map(raw => {
            let c = getRichCompanion(raw);
            addGearMatches.forEach(([, name, item]) => {
              if (c.name.toLowerCase() === name.trim().toLowerCase() && !c.gear.includes(item.trim())) {
                c = { ...c, gear: [...c.gear, item.trim()] };
              }
            });
            remGearMatches.forEach(([, name, item]) => {
              if (c.name.toLowerCase() === name.trim().toLowerCase()) {
                c = { ...c, gear: c.gear.filter(g => g.toLowerCase() !== item.trim().toLowerCase()) };
              }
            });
            goldMatches.forEach(([, name, amt]) => {
              if (c.name.toLowerCase() === name.trim().toLowerCase()) {
                c = { ...c, gold: Math.max(0, (c.gold || 0) + Number(amt)) };
              }
            });
            return c;
          })
        }));
      }
      const moveMatches = [...reply.matchAll(/\[MOVE:\s*([a-zA-Z0-9_]+)\s*=\s*(\d+)\s*,\s*(\d+)\s*\]/g)];
      if (moveMatches.length > 0) {
        setMapTokens(prev => {
          const next = [...prev];
          moveMatches.forEach(([, id, xs, ys]) => {
            const x = Math.max(0, Math.min(MAP_SIZE - 1, Number(xs) - 1));
            const y = Math.max(0, Math.min(MAP_SIZE - 1, Number(ys) - 1));
            const idx = next.findIndex(t => t.id === id);
            if (idx >= 0) next[idx] = { ...next[idx], x, y };
          });
          return next;
        });
      }
      const locMatch = reply.match(/\[LOCATION:\s*([^|\]]+?)(?:\s*\|\s*([^\]]+?))?\s*\]/i);
      if (locMatch) {
        const locName = locMatch[1].trim();
        const locDesc = (locMatch[2] || `A notable location visited during ${currentChapter}.`).trim();
        if (locName) {
          setCurrentLocation({ name: locName, desc: locDesc });
          setDiscoveredLocations(prev => {
            const existsIdx = prev.findIndex(l => l.name.toLowerCase() === locName.toLowerCase());
            if (existsIdx >= 0) {
              setSelectedLocationIdx(existsIdx);
              return prev.map((l, i) => (i === existsIdx ? { name: locName, desc: locDesc } : l));
            }
            const next = [...prev, { name: locName, desc: locDesc }];
            setSelectedLocationIdx(next.length - 1);
            return next;
          });
          showToast(`Arrived at ${locName}`);
        }
      } else {
        // Fallback: auto-detect well-known book locations in the DM's prose
        const knownLocs = [
          { re: /green dragon(?:\s+inn)?/i, name: 'The Green Dragon Inn', desc: 'A cozy tavern in Bywater where hobbits gather for ale, song, and hearthfire.' },
          { re: /bag end/i, name: 'Bag End', desc: 'Bilbo Baggins’s comfortable hobbit-hole overlooking the green hills of the Shire.' },
          { re: /bywater/i, name: 'Bywater', desc: 'A quiet village in the Shire south of Hobbiton.' },
          { re: /prancing pony/i, name: 'The Prancing Pony', desc: 'A bustling inn in Bree frequented by rangers, travelers, and rumors.' },
          { re: /rivendell/i, name: 'Rivendell', desc: 'The hidden elven refuge of Elrond, nestled in a steep valley.' },
          { re: /weathertop/i, name: 'Weathertop', desc: 'The wind-swept ruins of Amon Sûl watching over the East Road.' },
          { re: /winterfell/i, name: 'Winterfell', desc: 'The ancient stone stronghold of House Stark in the North.' },
          { re: /hogwarts|great hall/i, name: 'Hogwarts', desc: 'The enchanted castle of witchcraft and wizardry.' },
          { re: /diagon alley/i, name: 'Diagon Alley', desc: 'The hidden cobblestone shopping street of the wizarding world.' }
        ];
        const hit = knownLocs.find(k => k.re.test(reply));
        if (hit) {
          setCurrentLocation({ name: hit.name, desc: hit.desc });
          setDiscoveredLocations(prev => {
            const existsIdx = prev.findIndex(l => l.name.toLowerCase() === hit.name.toLowerCase());
            if (existsIdx >= 0) return prev;
            const next = [...prev, { name: hit.name, desc: hit.desc }];
            setSelectedLocationIdx(next.length - 1);
            return next;
          });
        }
      }

      speakText(reply);
    } catch {
      setCampaign(prev => ({
        ...prev,
        messages: [...prev.messages, { id: `e-${Date.now()}`, role: 'assistant', text: 'Connection error reaching the AI DM. Check your API key or switch back to Built-in mode.' }]
      }));
    } finally {
      setIsSending(false);
    }
  };

  // Fires an invisible internal prompt so the AI starts the exact selected book cleanly
  const startCanonOpening = async () => {
    if (isSending) return;
    const internalPrompt = `Begin a brand-new, unique, canon-faithful Chapter 1 opening scene for "${campaign.title}" featuring the exact canonical characters and setting for this book, tailored to ${char.name} (${char.ancestry} ${char.charClass}). Briefly set the stage so even a first-time reader understands where the story begins.`;
    setIsSending(true);
    try {
      let reply = '';
      if (provider === 'deepseek' && apiKey.trim()) {
        const res = await fetch('https://api.deepseek.com/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey.trim()}` },
          body: JSON.stringify({
            model: 'deepseek-chat',
            max_tokens: 1024,
            messages: [
              { role: 'system', content: buildSystemPrompt() },
              { role: 'user', content: internalPrompt }
            ]
          })
        });
        const data = await res.json();
        reply = data.choices?.[0]?.message?.content || 'The mists swirl silently... (Check DeepSeek API key).';
      } else if (provider === 'grok' && apiKey.trim()) {
        const res = await fetch('https://api.x.ai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey.trim()}` },
          body: JSON.stringify({
            model: 'grok-3-mini',
            max_tokens: 1024,
            messages: [
              { role: 'system', content: buildSystemPrompt() },
              { role: 'user', content: internalPrompt }
            ]
          })
        });
        const data = await res.json();
        reply = res.ok
          ? (data.choices?.[0]?.message?.content || 'Grok pauses in thought... (Empty response).')
          : `Grok API Error (${res.status}): ${data?.error?.message || 'Check your xAI API key.'}`;
      } else if (provider === 'gemini' && apiKey.trim()) {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey.trim()}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
            generationConfig: { maxOutputTokens: 1024, temperature: 0.9 },
            contents: [{ role: 'user', parts: [{ text: internalPrompt }] }]
          })
        });
        const data = await res.json();
        reply = res.ok
          ? (data.candidates?.[0]?.content?.parts?.[0]?.text || 'The DM pauses in thought... (Empty response from Gemini).')
          : `Gemini API Error (${res.status}): ${data?.error?.message || 'Check your API key.'}`;
      } else if (provider === 'gemma' && apiKey.trim()) {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemma-4-26b-a4b-it:generateContent?key=${apiKey.trim()}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            generationConfig: { maxOutputTokens: 1024, temperature: 0.9 },
            contents: [
              { role: 'user', parts: [{ text: `SYSTEM INSTRUCTIONS:\n${buildSystemPrompt()}` }] },
              { role: 'user', parts: [{ text: internalPrompt }] }
            ]
          })
        });
        const data = await res.json();
        reply = res.ok
          ? (data.candidates?.[0]?.content?.parts?.[0]?.text || 'Gemma pauses in thought... (Empty response).')
          : `Gemma API Error (${res.status}): ${data?.error?.message || 'Check your Google AI Studio API key.'}`;
      } else {
        await new Promise(r => setTimeout(r, 350));
        const meta = getBookMeta(campaign.worldId, campaign.title);
        reply = `**[${campaign.title} — Chapter 1]**\n${meta.starter}`;
      }

      setCampaign(prev => ({
        ...prev,
        messages: [{ id: `a-${Date.now()}`, role: 'assistant', text: reply }],
        updatedAt: new Date().toISOString()
      }));
      speakText(reply);
    } catch {
      setCampaign(prev => ({
        ...prev,
        messages: [{ id: `e-${Date.now()}`, role: 'assistant', text: 'Connection error reaching the AI DM. Check your API key or switch back to Built-in mode.' }]
      }));
    } finally {
      setIsSending(false);
    }
  };

  const toggleEquip = (id) => {
    setCampaign(prev => ({
      ...prev,
      character: {
        ...prev.character,
        inventory: prev.character.inventory.map(i => i.id === id ? { ...i, equipped: !i.equipped } : i)
      }
    }));
  };

  const removeItem = (id) => {
    setCampaign(prev => ({
      ...prev,
      character: { ...prev.character, inventory: prev.character.inventory.filter(i => i.id !== id) }
    }));
  };

  const addItemToInventory = (item) => {
    if (!item) return;
    setCampaign(prev => {
      const inv = prev.character.inventory || [];
      const existingIdx = inv.findIndex(i => i.id === item.id || i.name === item.name);
      if (existingIdx >= 0) {
        const nextInv = [...inv];
        nextInv[existingIdx] = { ...nextInv[existingIdx], qty: (nextInv[existingIdx].qty || 1) + 1 };
        return { ...prev, character: { ...prev.character, inventory: nextInv } };
      }
      return {
        ...prev,
        character: {
          ...prev.character,
          inventory: [...inv, { ...item, id: item.id || `item-${Date.now()}`, qty: 1, equipped: false }]
        }
      };
    });
    showToast(`Added ${item.name} to bag!`);
  };

  const saveSnapshot = () => {
    const snap = {
      id: `save-${Date.now()}`,
      label: `${char.name} (Lv.${char.level} ${char.charClass}) — ${campaign.title}`,
      savedAt: new Date().toLocaleString(),
      data: JSON.parse(JSON.stringify(campaign))
    };
    setSaves(prev => [snap, ...prev]);
    showToast('Campaign snapshot saved!');
  };

  const loadSnapshot = (snap) => {
    setCampaign(JSON.parse(JSON.stringify(snap.data)));
    setScreen('game');
    setActiveTab('story');
    showToast('Save loaded!');
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(campaign, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phoenix-dnd-${char.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportMarkdown = () => {
    const md = `# ${campaign.title}\n**Hero:** ${char.name} (Lv.${char.level} ${char.ancestry} ${char.charClass})\n\n` +
      campaign.messages.map(m => (m.role === 'user' ? `> ${m.text}` : m.text)).join('\n\n---\n\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phoenix-dnd-${char.name.toLowerCase().replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported story as Markdown eBook!');
  };

  const importJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        setCampaign(parsed);
        showToast('Campaign imported!');
      } catch {
        showToast('Invalid JSON file.');
      }
    };
    reader.readAsText(file);
  };

  // ============================================================
  // RENDER: TITLE SCREEN
  // ============================================================

  if (screen === 'title') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(245,158,11,0.22),_transparent_58%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom,_rgba(239,68,68,0.12),_transparent_50%)] pointer-events-none" />
        <div className="relative z-10 w-full max-w-md text-center space-y-6">
          <div className="inline-flex items-center justify-center w-28 h-28 rounded-full bg-gradient-to-br from-amber-500/20 via-orange-600/20 to-red-700/20 border border-amber-500/40 shadow-2xl shadow-amber-500/25">
            <svg viewBox="0 0 120 120" className="w-24 h-24 drop-shadow-[0_0_16px_rgba(245,158,11,0.65)]" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Rising Phoenix Emblem">
              <defs>
                <linearGradient id="phoenixFire" x1="60" y1="10" x2="60" y2="110" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="40%" stopColor="#f59e0b" />
                  <stop offset="78%" stopColor="#ea580c" />
                  <stop offset="100%" stopColor="#dc2626" />
                </linearGradient>
              </defs>
              {/* Outer Wings */}
              <path d="M60 56C44 40 24 30 12 36C20 48 28 58 40 62C26 60 16 66 12 74C24 76 38 74 48 66L60 72L72 66C82 74 96 76 108 74C104 66 94 60 80 62C92 58 100 48 108 36C96 30 76 40 60 56Z" fill="url(#phoenixFire)" />
              {/* Inner Wing Feathers */}
              <path d="M60 44C49 32 36 22 26 24C34 36 42 46 52 50L60 58L68 50C78 46 86 36 94 24C84 22 71 32 60 44Z" fill="#fde047" opacity="0.85" />
              {/* Body & Rising Head */}
              <path d="M60 16C54 22 52 30 56 38C50 48 52 66 60 86C68 66 70 48 64 38C68 30 66 22 60 16Z" fill="url(#phoenixFire)" />
              {/* Crest */}
              <path d="M60 10L56 19L60 16L64 19L60 10Z" fill="#fef08a" />
              {/* Tail Plumes */}
              <path d="M60 78C56 90 48 98 40 106C50 102 56 96 60 88C64 96 70 102 80 106C72 98 64 90 60 78Z" fill="url(#phoenixFire)" />
              <path d="M60 82L57 109L60 104L63 109L60 82Z" fill="#fde047" opacity="0.9" />
            </svg>
          </div>
          <div className="space-y-2">
            <h1 className="text-4xl font-black tracking-tight text-amber-400">Phoenix D&amp;D</h1>
            <p className="text-sm text-slate-400">
              AI Dungeon Master • Canonical Books • Roguelike Prestige
            </p>
          </div>
          <div className="space-y-3 pt-4">
            <button
              onClick={handleStartNewAdventure}
              className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-base shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition"
            >
              <Sword className="w-5 h-5" /> Start New Adventure
            </button>
            <button
              onClick={() => setScreen('builder')}
              className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-amber-300 font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <UserPlus className="w-4 h-4" /> Create New Character
            </button>
            {roster.length > 0 && (
              <button
                onClick={() => { setPendingStoryForRoster(false); setShowRosterModal(true); }}
                className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 transition"
              >
                <Users className="w-4 h-4 text-amber-400" /> Hero Roster ({roster.length} Saved)
              </button>
            )}
            <button
              onClick={() => setScreen('game')}
              className="w-full py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold text-base flex items-center justify-center gap-2 transition"
            >
              <BookOpen className="w-5 h-5 text-amber-400" /> Continue: {char.name} (Lv.{char.level})
            </button>
          </div>
        </div>

        {/* Hero Roster Modal (accessible from Title Screen) */}
        {showRosterModal && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 text-left">
            <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 w-full max-w-md max-h-[85vh] flex flex-col space-y-3">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-black text-amber-400">Hero Roster</h3>
                  <p className="text-[11px] text-slate-400">
                    {pendingStoryForRoster ? 'Select a saved hero for your adventure' : 'Saved characters sync live across stories'}
                  </p>
                </div>
                <button onClick={() => { setShowRosterModal(false); setSelectedRosterHero(null); }}><X className="w-5 h-5" /></button>
              </div>

              {selectedRosterHero ? (
                <div className="p-3 rounded-2xl bg-slate-950 border border-amber-500/50 space-y-3 text-xs">
                  <div>
                    <div className="font-black text-amber-300 text-sm">{selectedRosterHero.name}</div>
                    <div className="text-slate-400">
                      Lv.{selectedRosterHero.level} {selectedRosterHero.ancestry} {selectedRosterHero.charClass}
                    </div>
                  </div>
                  <p className="text-slate-300">
                    This character has an unfinished campaign ({selectedRosterHero.activeCampaign?.title || 'Active Story'}). What would you like to do?
                  </p>
                  <div className="space-y-2">
                    <button
                      onClick={() => launchHeroContinue(selectedRosterHero)}
                      className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black"
                    >
                      Continue Current Campaign
                    </button>
                    <button
                      onClick={() => openReuseHeroBuilder(selectedRosterHero)}
                      className="w-full py-2.5 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-300 font-bold"
                    >
                      Start Over in New Book (Forfeit Prestige)
                    </button>
                    <button
                      onClick={() => setSelectedRosterHero(null)}
                      className="w-full py-2 rounded-xl bg-slate-800 text-slate-300"
                    >
                      Back to Roster
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-2">
                  {roster.map(entry => (
                    <div key={entry.id} className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-100 truncate">{entry.name}</div>
                        <div className="text-[11px] text-slate-400">
                          Lv.{entry.level} {entry.ancestry} {entry.charClass}
                          {entry.inProgress && <span className="ml-1.5 text-amber-400 font-semibold">• In Progress</span>}
                        </div>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          onClick={() => entry.inProgress ? setSelectedRosterHero(entry) : launchHeroContinue(entry)}
                          className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold"
                        >
                          Select
                        </button>
                        <button
                          onClick={() => deleteRosterHero(entry.id)}
                          className="p-1.5 rounded-xl bg-slate-900 border border-slate-800 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={() => { setShowRosterModal(false); setReusingHeroId(null); setScreen('builder'); }}
                    className="w-full py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-amber-300 font-bold text-xs flex items-center justify-center gap-1"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Create Another Character
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================
  // RENDER: CHARACTER BUILDER
  // ============================================================

  if (screen === 'builder') {
    const draftClass = CLASSES_DB[builder.charClass] || CLASSES_DB.Fighter;
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-4 pb-20">
        <div className="max-w-lg mx-auto space-y-5">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-black text-amber-400">Character Builder</h1>
            <button
              onClick={() => setScreen('title')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs text-slate-300"
            >
              Back
            </button>
          </div>

          <form onSubmit={handleCreateCharacter} className="space-y-4">
            {/* 1. World / Story Selection */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-amber-400">
                1. Choose Your Series &amp; Book
              </label>
              <div className="grid grid-cols-2 gap-2">
                {Object.values(WORLD_PACKS).map(wp => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => setBuilder(b => ({
                      ...b,
                      worldId: wp.id,
                      selectedBook: wp.books?.[0] || wp.book
                    }))}
                    className={`p-2.5 rounded-xl border text-left text-xs transition ${
                      builder.worldId === wp.id
                        ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="font-bold">{wp.name}</div>
                    <div className="text-[10px] opacity-75 truncate">{wp.book}</div>
                  </button>
                ))}
              </div>
              {builder.worldId !== 'custom' && WORLD_PACKS[builder.worldId]?.books?.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[10px] text-slate-400 block">Select Book in Series:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {WORLD_PACKS[builder.worldId].books.map((bk, idx) => (
                      <button
                        key={bk}
                        type="button"
                        onClick={() => setBuilder(b => ({ ...b, selectedBook: bk }))}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition ${
                          builder.selectedBook === bk
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        #{idx + 1}: {bk}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {builder.worldId === 'custom' && (
                <input
                  value={builder.customBookTitle}
                  onChange={e => setBuilder(b => ({ ...b, customBookTitle: e.target.value }))}
                  placeholder="Enter book title (e.g., Percy Jackson, Dune)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                />
              )}
            </div>

            {/* 2. Identity, Race & Class */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-amber-400">
                2. Identity, Ancestry &amp; Class
              </label>
              <input
                value={builder.name}
                disabled={Boolean(reusingHeroId)}
                onChange={e => setBuilder(b => ({ ...b, name: e.target.value }))}
                placeholder="Character Name (e.g., Tav, Aria Ashford)"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Ancestry / Race</span>
                  <select
                    value={builder.ancestry}
                    disabled={Boolean(reusingHeroId)}
                    onChange={e => setBuilder(b => ({ ...b, ancestry: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {ANCESTRIES.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Class (Lv.1 Start)</span>
                  <select
                    value={builder.charClass}
                    onChange={e => setBuilder(b => ({
                      ...b,
                      charClass: e.target.value,
                      fightingStyle: '',
                      cantrips: [],
                      spells: [],
                      divineOrder: '',
                      primalOrder: '',
                      rogueExpertise: [],
                      invocation: ''
                    }))}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    {Object.keys(CLASSES_DB).map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 space-y-1">
                <div className="font-bold text-amber-300">{builder.charClass} • {draftClass.role} (d{draftClass.hitDie} Hit Die)</div>
                <div className="text-slate-400">{draftClass.desc}</div>
              </div>
              {['Fighter', 'Paladin', 'Ranger'].includes(builder.charClass) && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
                    Starting Fighting Style (Locks at Lv.1)
                  </span>
                  <select
                    value={builder.fightingStyle || ''}
                    onChange={e => setBuilder(b => ({ ...b, fightingStyle: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
                  >
                    <option value="">-- Choose Fighting Style --</option>
                    {FIGHTING_STYLES.map(fs => (
                      <option key={fs.name} value={fs.name}>{fs.name} — {fs.desc}</option>
                    ))}
                  </select>
                </div>
              )}
              {builder.charClass === 'Cleric' && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
                    Cleric Divine Order (Lv.1)
                  </span>
                  <select
                    value={builder.divineOrder || ''}
                    onChange={e => setBuilder(b => ({ ...b, divineOrder: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
                  >
                    <option value="">-- Choose Divine Order --</option>
                    {DIVINE_ORDERS.map(o => (
                      <option key={o.name} value={o.name}>{o.name} — {o.desc}</option>
                    ))}
                  </select>
                </div>
              )}
              {builder.charClass === 'Druid' && (
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/40 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 block">
                    Druid Primal Order (Lv.1)
                  </span>
                  <select
                    value={builder.primalOrder || ''}
                    onChange={e => setBuilder(b => ({ ...b, primalOrder: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
                  >
                    <option value="">-- Choose Primal Order --</option>
                    {PRIMAL_ORDERS.map(o => (
                      <option key={o.name} value={o.name}>{o.name} — {o.desc}</option>
                    ))}
                  </select>
                </div>
              )}
              {builder.charClass === 'Warlock' && (
                <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/40 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300 block">
                    Eldritch Invocation (Lv.1)
                  </span>
                  <select
                    value={builder.invocation || ''}
                    onChange={e => setBuilder(b => ({ ...b, invocation: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
                  >
                    <option value="">-- Choose Invocation --</option>
                    {ELDRITCH_INVOCATIONS_LV1.map(inv => (
                      <option key={inv.name} value={inv.name}>{inv.name} — {inv.desc}</option>
                    ))}
                  </select>
                </div>
              )}
              {builder.charClass === 'Rogue' && (
                <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/40 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300 block">
                    Rogue Expertise (Pick 2 Skills) • {(builder.rogueExpertise || []).length}/2
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.keys(SKILL_DESCS).map(sk => {
                      const picked = (builder.rogueExpertise || []).includes(sk);
                      return (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => setBuilder(b => {
                            const curr = b.rogueExpertise || [];
                            if (curr.includes(sk)) return { ...b, rogueExpertise: curr.filter(x => x !== sk) };
                            if (curr.length >= 2) return b;
                            return { ...b, rogueExpertise: [...curr, sk] };
                          })}
                          className={`px-2 py-1 rounded-lg border text-[10px] font-semibold ${
                            picked ? 'bg-sky-500 text-slate-950 border-sky-400' : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          {sk}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {SPELLCASTING_CONFIG[builder.charClass] && (() => {
                const cfg = SPELLCASTING_CONFIG[builder.charClass];
                const db = SPELLS_55E_DB[builder.charClass] || { cantrips: [], spells: [] };
                return (
                  <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/40 space-y-2">
                    {cfg.cantrips > 0 && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 block">
                          Cantrips ({(builder.cantrips || []).length}/{cfg.cantrips})
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {db.cantrips.map(c => {
                            const picked = (builder.cantrips || []).includes(c);
                            return (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setBuilder(b => {
                                  const curr = b.cantrips || [];
                                  if (curr.includes(c)) return { ...b, cantrips: curr.filter(x => x !== c) };
                                  if (curr.length >= cfg.cantrips) return b;
                                  return { ...b, cantrips: [...curr, c] };
                                })}
                                className={`px-2 py-1 rounded-lg border text-[10px] font-semibold ${
                                  picked ? 'bg-indigo-500 text-white border-indigo-400' : 'bg-slate-950 border-slate-800 text-slate-300'
                                }`}
                              >
                                {c}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {cfg.spells > 0 && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 block">
                          1st-Level Spells ({(builder.spells || []).length}/{cfg.spells})
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {db.spells.map(sp => {
                            const picked = (builder.spells || []).includes(sp);
                            return (
                              <button
                                key={sp}
                                type="button"
                                onClick={() => setBuilder(b => {
                                  const curr = b.spells || [];
                                  if (curr.includes(sp)) return { ...b, spells: curr.filter(x => x !== sp) };
                                  if (curr.length >= cfg.spells) return b;
                                  return { ...b, spells: [...curr, sp] };
                                })}
                                className={`px-2 py-1 rounded-lg border text-[10px] font-semibold ${
                                  picked ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-950 border-slate-800 text-slate-300'
                                }`}
                              >
                                {sp}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* 3. BG3-Style Origin, Background & Appearance */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-amber-400">
                3. Origin, Background &amp; Appearance (BG3 Style)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Background</span>
                  <select
                    value={builder.background}
                    onChange={e => {
                      const nextBg = e.target.value;
                      const freeFeat = BACKGROUND_ORIGIN_FEATS[nextBg];
                      setBuilder(b => ({
                        ...b,
                        background: nextBg,
                        selectedFeats: (b.selectedFeats || []).filter(id => id !== freeFeat)
                      }));
                    }}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    {BACKGROUNDS.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Alignment</span>
                  <select
                    value={builder.alignment}
                    onChange={e => setBuilder(b => ({ ...b, alignment: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    {ALIGNMENTS.map(al => <option key={al} value={al}>{al}</option>)}
                  </select>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 space-y-1">
                <div>
                  <strong className="text-amber-300">{builder.background}:</strong>{' '}
                  {BACKGROUND_PERKS[builder.background] || 'Custom background perk & story hook.'}
                </div>
                {(() => {
                  const f = FEATS_DB.find(x => x.id === BACKGROUND_ORIGIN_FEATS[builder.background]);
                  return f ? (
                    <div className="text-emerald-300">
                      <strong>Free 5.5e Origin Feat:</strong> {f.name} — <span className="opacity-85">{f.bonus}</span> (No selection needed!)
                    </div>
                  ) : null;
                })()}
              </div>
              <input
                value={builder.appearance}
                onChange={e => setBuilder(b => ({ ...b, appearance: e.target.value }))}
                placeholder="Extra details (scars, cloak, tattoos, vibe)"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Hair Color</span>
                  <select
                    value={builder.hairColor}
                    onChange={e => setBuilder(b => ({ ...b, hairColor: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    {HAIR_COLORS.map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Hairstyle</span>
                  <select
                    value={builder.hairStyle}
                    onChange={e => setBuilder(b => ({ ...b, hairStyle: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    {HAIR_STYLES.map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Eye Color</span>
                  <select
                    value={builder.eyeColor}
                    onChange={e => setBuilder(b => ({ ...b, eyeColor: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    {EYE_COLORS.map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Height</span>
                  <select
                    value={builder.height}
                    onChange={e => setBuilder(b => ({ ...b, height: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    {HEIGHT_OPTIONS.map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block mb-1">Weight / Build</span>
                <select
                  value={builder.weight}
                  onChange={e => setBuilder(b => ({ ...b, weight: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                >
                  {WEIGHT_OPTIONS.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
              <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-[11px] text-purple-200">
                <strong className="text-purple-300">Hidden Origin:</strong> Story Traveler <span className="opacity-80">(Secret from people in the story)</span>
              </div>
              <div className="space-y-1.5">
                <span className="text-[10px] text-slate-400 block">Backstory Examples (Tap to fill):</span>
                <div className="flex flex-wrap gap-1.5">
                  {ORIGIN_PRESETS.map(p => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setBuilder(b => ({ ...b, backstory: p.text }))}
                      className="px-2 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[10px] font-semibold text-amber-300"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={2}
                value={builder.backstory}
                onChange={e => setBuilder(b => ({ ...b, backstory: e.target.value }))}
                placeholder="Origin / Backstory (The AI DM weaves this into the story!)"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs resize-none"
              />
            </div>

            {/* 4. Ability Scores (5e 27-Point Buy +2/+1) */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-amber-400">
                  4. Ability Scores (27-Point Buy)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={rollBuilderStats}
                    className="px-2 py-0.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-amber-300"
                  >
                    Standard Array
                  </button>
                  <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${builderPointsRemaining === 0 ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300' : 'bg-amber-500/20 border-amber-500 text-amber-300'}`}>
                    {builderPointsRemaining} / {MAX_POINT_BUY} pts
                  </span>
                </div>
              </div>
              {(() => {
                const bgFeatId = BACKGROUND_ORIGIN_FEATS[builder.background];
                const allFeats = Array.from(new Set([...(bgFeatId ? [bgFeatId] : []), ...(builder.selectedFeats || [])]));
                const featBonuses = getFeatStatBonuses(allFeats);
                const conPlus = (builder.bonusPlus2 === 'con' ? 2 : 0) + (builder.bonusPlus1 === 'con' ? 1 : 0);
                const totalCon = (builder.stats.con || 10) + conPlus + (prestige.upgrades?.stat_con || 0) + featBonuses.con;
                const bonusHp = PRESTIGE_SHOP.reduce((sum, u) => sum + (u.hpGain || 0) * (prestige.upgrades?.[u.id] || 0), 0);
                const toughHp = allFeats.includes('tough') ? 2 : 0;
                const estHp = Math.max(1, draftClass.hitDie + calcMod(totalCon) + bonusHp + toughHp);
                return (
                  <div className="px-3 py-2 rounded-xl bg-slate-950 border border-rose-500/30 flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-semibold">Est. Lv.1 Max HP</span>
                    <span className="font-black text-rose-400">
                      {estHp} HP
                      {toughHp > 0 && <span className="ml-1.5 text-[10px] font-bold text-emerald-400">(+2 Tough)</span>}
                      {bonusHp > 0 && <span className="ml-1.5 text-[10px] font-bold text-amber-300">(+{bonusHp} Prestige)</span>}
                    </span>
                  </div>
                );
              })()}
              <div className="grid grid-cols-2 gap-2">
                {ABILITY_META.map(ab => {
                  const baseVal = builder.stats[ab.key] ?? 8;
                  const bonus = (builder.bonusPlus2 === ab.key ? 2 : 0) + (builder.bonusPlus1 === ab.key ? 1 : 0);
                  const bgFeatId = BACKGROUND_ORIGIN_FEATS[builder.background];
                  const activeFeatIds = Array.from(new Set([...(bgFeatId ? [bgFeatId] : []), ...(builder.selectedFeats || [])]));
                  const featBonus = getFeatStatBonuses(activeFeatIds)[ab.key] || 0;
                  const total = baseVal + bonus + (prestige.upgrades?.[`stat_${ab.key}`] || 0) + featBonus;
                  return (
                    <div key={ab.key} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-bold text-slate-400">
                          {ab.label}
                          {featBonus > 0 && <span className="ml-1 text-emerald-400">(+{featBonus} feat)</span>}
                        </div>
                        <div className="text-sm font-black text-amber-400">
                          {total} <span className="text-[10px] text-slate-400 font-semibold">({formatMod(calcMod(total))})</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => adjustBuilderStat(ab.key, -1)}
                          className="w-6 h-6 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-slate-200 font-bold text-xs"
                        >
                          -
                        </button>
                        <span className="w-5 text-center text-xs font-bold">{baseVal}</span>
                        <button
                          type="button"
                          onClick={() => adjustBuilderStat(ab.key, 1)}
                          className="w-6 h-6 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-slate-200 font-bold text-xs"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">+2 Background Bonus</span>
                  <select
                    value={builder.bonusPlus2}
                    onChange={e => {
                      const next = e.target.value;
                      setBuilder(b => ({
                        ...b,
                        bonusPlus2: next,
                        bonusPlus1: b.bonusPlus1 === next
                          ? (ABILITY_META.find(ab => ab.key !== next)?.key || 'con')
                          : b.bonusPlus1
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    {ABILITY_META.map(ab => (
                      <option key={ab.key} value={ab.key} disabled={builder.bonusPlus1 === ab.key}>
                        {ab.label} ({ab.name}){builder.bonusPlus1 === ab.key ? ' — used by +1' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">+1 Background Bonus</span>
                  <select
                    value={builder.bonusPlus1}
                    onChange={e => {
                      const next = e.target.value;
                      setBuilder(b => ({
                        ...b,
                        bonusPlus1: next,
                        bonusPlus2: b.bonusPlus2 === next
                          ? (ABILITY_META.find(ab => ab.key !== next)?.key || 'str')
                          : b.bonusPlus2
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    {ABILITY_META.map(ab => (
                      <option key={ab.key} value={ab.key} disabled={builder.bonusPlus2 === ab.key}>
                        {ab.label} ({ab.name}){builder.bonusPlus2 === ab.key ? ' — used by +2' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-amber-400">
                  5. Starting Gear &amp; Packs (GP Budget)
                </label>
                <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${builderGpRemaining < 0 ? 'bg-rose-500/20 border-rose-500 text-rose-300' : 'bg-amber-500/20 border-amber-500 text-amber-300'}`}>
                  {builderGpRemaining} / {startingGpBudget} gp left
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(CLASS_STARTER_PACKS).map(([key, pack]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyStarterPack(key)}
                    className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-amber-300"
                  >
                    {pack.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
                {GEAR_CATALOG.map(item => {
                  const selected = builder.starterItemIds.includes(item.id);
                  const tooExpensive = !selected && item.cost > builderGpRemaining;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleBuilderItem(item.id)}
                      className={`p-2 rounded-xl border text-left text-[11px] transition ${
                        selected
                          ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                          : tooExpensive
                          ? 'bg-slate-950/50 border-slate-800/60 text-slate-600'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      <div className="font-bold truncate">{selected ? '✓ ' : ''}{item.name}</div>
                      <div className="text-[10px] opacity-75">
                        {item.cost} gp • {item.weightKg} kg{item.mastery ? ` • ${item.mastery.split(' ')[0]}` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="text-[11px] text-slate-400 flex justify-between">
                <span>Selected: <strong className="text-amber-300">{builder.starterItemIds.length} items</strong></span>
                {prestigeBonusGold > 0 && <span className="text-emerald-400 font-semibold">Includes +{prestigeBonusGold} gp Prestige bonus</span>}
              </div>
              {(() => {
                const previewItem = GEAR_CATALOG.find(x => x.id === builderPreviewItemId);
                if (!previewItem) return null;
                return (
                  <div className="p-3 rounded-xl bg-slate-950 border border-amber-500/40 space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-black text-amber-300">{previewItem.name}</div>
                      <button
                        type="button"
                        onClick={() => setBuilderPreviewItemId(null)}
                        className="text-slate-500 hover:text-slate-300"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-slate-300">
                      <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">{previewItem.category}</span>
                      {previewItem.dmg && <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-rose-200">DMG: <strong>{previewItem.dmg}</strong></span>}
                      {previewItem.baseAc && <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-sky-200">Base AC: <strong>{previewItem.baseAc}</strong>{previewItem.dexCap !== undefined && previewItem.dexCap < 10 ? ` (+DEX max ${previewItem.dexCap})` : ' (+DEX)'}</span>}
                      {previewItem.acBonus > 0 && <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-sky-200">AC Bonus: <strong>+{previewItem.acBonus}</strong></span>}
                      <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">{previewItem.weightKg} kg</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-amber-300">{previewItem.cost} gp</span>
                    </div>
                    {previewItem.mastery && (
                      <div className="text-amber-200"><strong>Mastery:</strong> {previewItem.mastery}</div>
                    )}
                    {previewItem.effect && (
                      <div className="text-emerald-300"><strong>Effect:</strong> {previewItem.effect}</div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* 6. Perks, Feats & Talents */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-amber-400">
                  6. Starting Origin Feats (5.5e Rule)
                </label>
                <span className="text-[10px] font-bold text-slate-300">
                  {(builder.selectedFeats || []).filter(id => id !== BACKGROUND_ORIGIN_FEATS[builder.background]).length} / {maxStartingFeats} Bonus Origin Feat{maxStartingFeats > 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-[10px] text-slate-400">
                Your Background grants <strong>{FEATS_DB.find(f => f.id === BACKGROUND_ORIGIN_FEATS[builder.background])?.name || '1 Origin Feat'}</strong> automatically (locked).
                {' '}Pick up to <strong>{maxStartingFeats}</strong> additional Origin Feat{maxStartingFeats > 1 ? 's' : ''} below. General Feats unlock at Lv.4+.
              </p>
              <div className="grid grid-cols-1 gap-1.5 max-h-60 overflow-y-auto pr-1">
                {FEATS_DB.map(feat => {
                  const bgFeatId = BACKGROUND_ORIGIN_FEATS[builder.background];
                  const isFromBackground = feat.id === bgFeatId;
                  const extraSelected = (builder.selectedFeats || []).filter(id => id !== bgFeatId);
                  const selected = isFromBackground || extraSelected.includes(feat.id);
                  const isOrigin = Boolean(feat.origin);
                  const locked = isFromBackground || (!selected && (!isOrigin || extraSelected.length >= maxStartingFeats));
                  return (
                    <button
                      key={feat.id}
                      type="button"
                      disabled={locked}
                      onClick={() => !isFromBackground && toggleBuilderFeat(feat.id)}
                      className={`p-2.5 rounded-xl border text-left text-xs transition ${
                        isFromBackground
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200 cursor-default'
                          : selected
                          ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                          : locked
                          ? 'bg-slate-950/60 border-slate-800/60 text-slate-600 cursor-not-allowed'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{selected ? '✓ ' : isOrigin ? '+ ' : '🔒 '}{feat.name}</span>
                        <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${
                          isFromBackground
                            ? 'bg-emerald-500/30 text-emerald-200'
                            : isOrigin
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-900 text-slate-500'
                        }`}>
                          {isFromBackground ? 'Background (Locked)' : isOrigin ? 'Origin (Lv.1)' : 'Lv.4+'}
                        </span>
                      </div>
                      <div className="text-[10px] opacity-80">{feat.bonus}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Build Summary Preview */}
            <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                Complete Character Summary Preview
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                <div><strong className="text-slate-300">Name:</strong> {builder.name.trim() || 'Aria Ashford'}</div>
                <div><strong className="text-slate-300">Story:</strong> {builder.worldId === 'custom' && builder.customBookTitle.trim() ? builder.customBookTitle.trim() : (builder.selectedBook || WORLD_PACKS[builder.worldId]?.book || 'Middle-earth')}</div>
                <div><strong className="text-slate-300">Class:</strong> Lv.1 {builder.charClass}</div>
                <div><strong className="text-slate-300">Alignment:</strong> {builder.alignment}</div>
              </div>

              <div>
                <strong className="text-slate-300">Appearance:</strong>{' '}
                {builder.hairColor} hair ({builder.hairStyle}), {builder.eyeColor} eyes, {builder.height}, {builder.weight}
                {builder.appearance?.trim() ? `, ${builder.appearance.trim()}` : ''}
              </div>

              <div>
                <strong className="text-purple-300">Hidden Origin:</strong> Story Traveler <span className="text-slate-500">(Secret from NPCs)</span>
              </div>

              {builder.backstory?.trim() && (
                <div className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300">
                  <strong className="text-amber-300">Backstory:</strong> {builder.backstory.trim()}
                </div>
              )}

              <div>
                <strong className="text-slate-300">Ancestry ({builder.ancestry}):</strong> {ANCESTRIES.find(a => a.name === builder.ancestry)?.desc}
              </div>
              <div>
                <strong className="text-slate-300">Background ({builder.background}):</strong> {BACKGROUND_PERKS[builder.background]}
              </div>
              <div>
                <strong className="text-slate-300">Class Features:</strong> {draftClass.features}
              </div>

              {(builder.fightingStyle || builder.divineOrder || builder.primalOrder || builder.invocation || (builder.rogueExpertise || []).length > 0 || (builder.cantrips || []).length > 0 || (builder.spells || []).length > 0) && (
                <div className="p-2.5 rounded-xl bg-slate-950 border border-indigo-500/30 space-y-1 text-[11px]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                    Lv.1 Class Choices &amp; Spellcasting
                  </div>
                  {builder.fightingStyle && <div><strong className="text-amber-300">Fighting Style:</strong> {builder.fightingStyle}</div>}
                  {builder.divineOrder && <div><strong className="text-amber-300">Divine Order:</strong> {builder.divineOrder}</div>}
                  {builder.primalOrder && <div><strong className="text-emerald-300">Primal Order:</strong> {builder.primalOrder}</div>}
                  {builder.invocation && <div><strong className="text-purple-300">Eldritch Invocation:</strong> {builder.invocation}</div>}
                  {(builder.rogueExpertise || []).length > 0 && (
                    <div><strong className="text-sky-300">Rogue Expertise:</strong> {builder.rogueExpertise.join(', ')}</div>
                  )}
                  {(builder.cantrips || []).length > 0 && (
                    <div><strong className="text-indigo-300">Cantrips:</strong> {builder.cantrips.join(', ')}</div>
                  )}
                  {(builder.spells || []).length > 0 && (
                    <div><strong className="text-amber-300">1st-Level Spells:</strong> {builder.spells.join(', ')}</div>
                  )}
                </div>
              )}

              <div>
                <strong className="text-slate-300">Ability Scores (incl. Prestige):</strong>
                <div className="grid grid-cols-3 gap-1.5 mt-1">
                  {ABILITY_META.map(ab => {
                    const bonus = (builder.bonusPlus2 === ab.key ? 2 : 0) + (builder.bonusPlus1 === ab.key ? 1 : 0);
                    const bgFeatId = BACKGROUND_ORIGIN_FEATS[builder.background];
                    const activeFeatIds = Array.from(new Set([...(bgFeatId ? [bgFeatId] : []), ...(builder.selectedFeats || [])]));
                    const featBonus = getFeatStatBonuses(activeFeatIds)[ab.key] || 0;
                    const total = (builder.stats[ab.key] || 10) + bonus + (prestige.upgrades?.[`stat_${ab.key}`] || 0) + featBonus;
                    return (
                      <div key={ab.key} className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-center text-[11px]">
                        <span className="text-slate-400">{ab.label}</span>{' '}
                        <strong className="text-amber-300">{total}</strong>{' '}
                        <span className="text-slate-500">({formatMod(calcMod(total))})</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <strong className="text-slate-300">Selected Feat / Talent:</strong>{' '}
                {(() => {
                  const bgFeatId = BACKGROUND_ORIGIN_FEATS[builder.background];
                  const combined = Array.from(new Set([...(bgFeatId ? [bgFeatId] : []), ...(builder.selectedFeats || [])]));
                  if (combined.length === 0) return <span className="text-slate-500">None selected</span>;
                  return (
                    <span className="text-amber-300 font-semibold">
                      {combined
                        .map(id => {
                          const f = FEATS_DB.find(x => x.id === id);
                          return f ? `${f.name}${id === bgFeatId ? ' (Free from Background)' : ''}` : id;
                        })
                        .join(', ')}
                    </span>
                  );
                })()}
              </div>

              <div>
                <strong className="text-slate-300">Starting Equipment ({builder.starterItemIds.length} items • {builderGearCost} gp):</strong>{' '}
                {builder.starterItemIds.length === 0 ? (
                  <span className="text-slate-500">None selected</span>
                ) : (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {builder.starterItemIds.map(id => {
                      const item = GEAR_CATALOG.find(x => x.id === id);
                      return item ? (
                        <span key={id} className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[10px] text-slate-200">
                          {item.name} ({item.cost} gp)
                        </span>
                      ) : null;
                    })}
                  </div>
                )}
              </div>

              <div className="pt-1 border-t border-slate-800 flex flex-wrap justify-between gap-2">
                <div>
                  <strong className="text-slate-300">Prestige Bonus:</strong>{' '}
                  +{PRESTIGE_SHOP.reduce((sum, u) => sum + (u.hpGain || 0) * (prestige.upgrades?.[u.id] || 0), 0)} HP,{' '}
                  +{prestigeBonusGold} gp
                </div>
                <div>
                  <strong className="text-slate-300">Est. Max HP:</strong>{' '}
                  <span className="text-amber-300 font-bold">
                    {(() => {
                      const bgFeatId = BACKGROUND_ORIGIN_FEATS[builder.background];
                      const allFeats = Array.from(new Set([...(bgFeatId ? [bgFeatId] : []), ...(builder.selectedFeats || [])]));
                      const featBonuses = getFeatStatBonuses(allFeats);
                      const conPlus = (builder.bonusPlus2 === 'con' ? 2 : 0) + (builder.bonusPlus1 === 'con' ? 1 : 0);
                      const totalCon = (builder.stats.con || 10) + conPlus + (prestige.upgrades?.stat_con || 0) + featBonuses.con;
                      const bonusHp = PRESTIGE_SHOP.reduce((sum, u) => sum + (u.hpGain || 0) * (prestige.upgrades?.[u.id] || 0), 0);
                      const toughHp = allFeats.includes('tough') ? 2 : 0;
                      return Math.max(1, draftClass.hitDie + calcMod(totalCon) + bonusHp + toughHp);
                    })()}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base shadow-lg shadow-amber-500/20"
            >
              Begin Level 1 Adventure
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ============================================================
  // RENDER: MAIN GAME SHELL (5 TABS)
  // ============================================================

  const filteredMessages = storySearch.trim()
    ? campaign.messages.filter(m => m.text.toLowerCase().includes(storySearch.toLowerCase()))
    : campaign.messages;
  const hiddenMsgCount = storySearch.trim() ? 0 : Math.max(0, filteredMessages.length - visibleMsgCount);
  const displayedMessages = storySearch.trim()
    ? filteredMessages
    : filteredMessages.slice(-visibleMsgCount);

  const filteredPrestige = PRESTIGE_SHOP.filter(u =>
    prestigeCat === 'All' ? true : u.category === prestigeCat
  );

  return (
    <div className={`h-screen overflow-hidden flex flex-col ${readTheme === 'parchment' ? 'bg-amber-50 text-slate-900' : 'bg-slate-950 text-slate-100'}`}>
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-amber-500 text-slate-950 font-bold text-xs shadow-lg">
          {toast}
        </div>
      )}

      {/* Header */}
      {!showFocusMode && (
        <header className={`shrink-0 z-30 bg-slate-950/90 backdrop-blur border-b border-slate-800 bg-gradient-to-r ${worldTheme.glow} px-3 py-2.5 flex items-center justify-between`}>
          <div className="min-w-0">
            <div className={`text-sm font-black truncate ${worldTheme.accent}`}>Phoenix D&amp;D</div>
            <div className="text-[11px] text-slate-400 truncate">{campaign.title} • {currentChapter}</div>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={toggleAmbient} className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300" title="Ambient Sound">
              {ambientOn ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button onClick={() => setShowRules(true)} className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300" title="Quick Rules">
              <BookMarked className="w-4 h-4" />
            </button>
            <button onClick={() => setShowSettings(true)} className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300" title="AI Settings">
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto pb-24 max-w-2xl w-full mx-auto p-3 space-y-3">
        {/* ================= STORY TAB ================= */}
        {activeTab === 'story' && (
          <div className="space-y-3">
            {/* Sticky Story Sub-Tabs + Live Story Controls */}
            <div className={`sticky -top-3 z-20 -mx-3 -mt-3 px-3 pt-3 pb-2.5 space-y-2.5 backdrop-blur border-b ${readTheme === 'parchment' ? 'bg-amber-50/95 border-amber-200' : 'bg-slate-950/95 border-slate-800/80'}`}>
            {/* Story Sub-Tabs */}
            <div className="flex gap-1.5 bg-slate-900/90 p-1 rounded-2xl border border-slate-800">
              <button
                onClick={() => setStorySubTab('play')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                  storySubTab === 'play' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Live Story
              </button>
              <button
                onClick={() => setStorySubTab('chronicle')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                  storySubTab === 'chronicle' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Chronicle ({(campaign.history || []).length})
              </button>
              <button
                onClick={() => setStorySubTab('map')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                  storySubTab === 'map' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {inBattle ? '⚔️ Battle Map' : 'Map'}
              </button>
            </div>

            {storySubTab === 'play' && (
              <>
            {/* Search & Utility Strip */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                <input
                  value={storySearch}
                  onChange={e => setStorySearch(e.target.value)}
                  placeholder="Search story..."
                  className="w-full pl-8 pr-2 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                />
              </div>
              <button onClick={generateSceneSnapshot} className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px]">Visual</button>
              <button onClick={undoLastTurn} className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px]">Undo</button>
            </div>

            {/* Co-op & Tone Strip */}
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <button
                onClick={() => setP2Enabled(p => !p)}
                className={`px-2.5 py-1 rounded-lg border flex items-center gap-1 ${p2Enabled ? 'bg-amber-500/20 border-amber-500 text-amber-300' : 'bg-slate-900 border-slate-800 text-slate-400'}`}
              >
                <UserPlus className="w-3 h-3" /> {p2Enabled ? 'Co-op ON' : 'Add Player 2'}
              </button>
              {p2Enabled && (
                <>
                  <button onClick={() => setActiveSpeaker('p1')} className={`px-2 py-1 rounded-lg ${activeSpeaker === 'p1' ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-slate-900 border border-slate-800'}`}>
                    {char.name}
                  </button>
                  <button onClick={() => setActiveSpeaker('p2')} className={`px-2 py-1 rounded-lg ${activeSpeaker === 'p2' ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-slate-900 border border-slate-800'}`}>
                    {p2Name}
                  </button>
                  {roster.length > 0 && (
                    <select
                      value={p2Name}
                      onChange={e => {
                        const found = roster.find(r => r.name === e.target.value);
                        if (found) {
                          setP2Name(found.name);
                          setP2Class(found.charClass);
                        }
                      }}
                      className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-emerald-300"
                    >
                      <option value="">Select P2 Hero...</option>
                      {roster.map(r => (
                        <option key={r.id} value={r.name}>{r.name} (Lv.{r.level} {r.charClass})</option>
                      ))}
                    </select>
                  )}
                </>
              )}
              <select
                value={dialogueTone}
                onChange={e => setDialogueTone(e.target.value)}
                className="ml-auto px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px]"
              >
                {['Heroic', 'Sarcastic', 'Merciful', 'Ruthless'].map(t => (
                  <option key={t} value={t}>{t} Tone</option>
                ))}
              </select>
              <select
                value={narrationStyle}
                onChange={e => setNarrationStyle(e.target.value)}
                className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px]"
              >
                {['Classic', 'Cinematic', 'Literary', 'Concise'].map(s => (
                  <option key={s} value={s}>{s} Style</option>
                ))}
              </select>
            </div>
              </>
            )}
            </div>

            {storySubTab === 'play' && (
              <>
            {/* Messages */}
            <div className="space-y-3">
              {campaign.messages.length === 0 && (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-slate-900 border border-amber-500/50 text-center space-y-3">
                  <div className="text-sm font-black text-amber-300">
                    Ready to enter {campaign.title}?
                  </div>
                  <p className="text-xs text-slate-300">
                    Tap below to have your AI Dungeon Master generate a unique, canon-faithful Chapter 1 opening for <strong>{char.name}</strong>.
                  </p>
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={startCanonOpening}
                    className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4" /> I'm Ready to Begin
                  </button>
                </div>
              )}
              {hiddenMsgCount > 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleMsgCount(c => c + 40)}
                  className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-amber-300"
                >
                  Load Earlier Messages ({hiddenMsgCount} hidden)
                </button>
              )}
              {displayedMessages.map(m => (
                <div
                  key={m.id}
                  className={`p-3 rounded-2xl text-sm whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-amber-500/15 border border-amber-500/30 ml-6'
                      : 'bg-slate-900 border border-slate-800 mr-2'
                  }`}
                >
                  {editingMsgId === m.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={editingText}
                        onChange={e => setEditingText(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-amber-500/50 text-xs text-slate-100"
                      />
                      <div className="flex gap-1.5 justify-end">
                        <button
                          type="button"
                          onClick={() => saveEditedMessage(m.id)}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold text-[10px]"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => { setEditingMsgId(null); setEditingText(''); }}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-[10px]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>{renderStoryText(stripHiddenTags(m.text))}</div>
                  )}
                  <div className="mt-2 pt-1.5 border-t border-slate-800/80 flex flex-wrap justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => { setEditingMsgId(m.id); setEditingText(m.text); }}
                      className="px-2 py-0.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => rewindToMessage(m.id)}
                      className="px-2 py-0.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300"
                    >
                      Rewind
                    </button>
                    {m.role === 'assistant' && (
                      <>
                        <button
                          type="button"
                          onClick={retryLastTurn}
                          className="px-2 py-0.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-emerald-300"
                        >
                          Retry
                        </button>
                        <button
                          type="button"
                          onClick={() => readAloud(m.text)}
                          className="px-2 py-0.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-amber-300 flex items-center gap-1"
                        >
                          <Volume2 className="w-3 h-3" /> {isSpeaking ? 'Speaking...' : 'Read'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {isSending && <div className="text-xs text-slate-400 italic px-2">The Dungeon Master is weaving the tale...</div>}
              <div ref={chatEndRef} />
            </div>

            {/* Interactive Roll Prompt */}
            {detectedRoll && (
              <button
                onClick={() => performRoll(20, detectedRoll.label, detectedRoll.mod)}
                className="w-full py-2.5 rounded-xl bg-amber-500/20 border border-amber-500 text-amber-300 font-bold text-xs flex items-center justify-center gap-2"
              >
                <Dices className="w-4 h-4" /> Roll {detectedRoll.label} (1d20{formatMod(detectedRoll.mod)})
              </button>
            )}

            {/* Wizardry-Style Party Combat Panel */}
            {inBattle && battleModalMinimized && (
              <div className="p-3 rounded-2xl bg-slate-900 border border-rose-500/50 flex items-center justify-between gap-2 text-xs">
                <span className="font-black text-rose-400 uppercase text-[11px]">⚔️ Battle In Progress</span>
                <button
                  type="button"
                  onClick={() => setBattleModalMinimized(false)}
                  className="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-[11px]"
                >
                  Open Battle Screen
                </button>
              </div>
            )}
            {/* Do / Say / Story Input Mode Pills */}
            <div className="flex gap-1.5 pt-1">
              {[
                { id: 'do', label: 'Do' },
                { id: 'say', label: 'Say' },
                { id: 'story', label: 'Story' }
              ].map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setInputMode(mode.id)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition ${
                    inputMode === mode.id
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {/* Input */}
            <div className="flex gap-2 pt-1">
              <button onClick={toggleVoiceInput} className={`p-2.5 rounded-xl border ${isListening ? 'bg-red-500/20 border-red-500 text-red-300' : 'bg-slate-900 border-slate-800 text-slate-300'}`}>
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <button
                onClick={() => performRoll(20, 'Story d20 Check', 0, diceMode)}
                className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300"
                title="Quick d20 Roll"
              >
                <Dices className="w-4 h-4" />
              </button>
              <input
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendStoryMessage()}
                placeholder="What do you do next?"
                className="flex-1 px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm"
              />
              <button
                onClick={() => sendStoryMessage()}
                className="px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
              </>
            )}

            {storySubTab === 'chronicle' && (
              <div className="space-y-3">
                <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-4 space-y-2">
                  <div className="text-xs font-black text-amber-400 uppercase">Journey Synopsis (So Far)</div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    <strong>{char.name}</strong> (Lv.{char.level} {char.ancestry} {char.charClass}) is currently in{' '}
                    <strong>{currentChapter}</strong> of <em>{campaign.title}</em> alongside {currentPack.guide}.{' '}
                    {(campaign.history || []).length > 0
                      ? `Key recorded events: ${(campaign.history || []).slice(0, 3).join(' • ')}.`
                      : 'The journey has just begun.'}
                  </p>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <div className="text-xs font-black text-amber-400 uppercase">Canonical Chapter Path</div>
                  <div className="space-y-1.5">
                    {chapters.map((ch, idx) => (
                      <div
                        key={ch}
                        className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${
                          idx === (campaign.chapterIndex || 0)
                            ? 'bg-amber-500/15 border-amber-500 text-amber-200 font-bold'
                            : idx < (campaign.chapterIndex || 0)
                            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-950 border-slate-800 text-slate-500'
                        }`}
                      >
                        <span>{idx < (campaign.chapterIndex || 0) ? '✓ ' : idx === (campaign.chapterIndex || 0) ? '▸ ' : '○ '}{ch}</span>
                        {idx === (campaign.chapterIndex || 0) && <span className="text-[10px] uppercase">Current</span>}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Auto-Triggered Story Cards (Lorebook) */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div>
                    <div className="text-xs font-black text-amber-400 uppercase">Lorebook Story Cards ({loreCards.length})</div>
                    <p className="text-[11px] text-slate-400">Auto-injected into the AI prompt only when their keyword appears in the story.</p>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <input
                      value={newLoreKey}
                      onChange={e => setNewLoreKey(e.target.value)}
                      placeholder="Keyword (e.g., Bree, Strider, Voldemort)"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        value={newLoreText}
                        onChange={e => setNewLoreText(e.target.value)}
                        placeholder="Short lore fact for the AI to remember..."
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newLoreKey.trim() || !newLoreText.trim()) return;
                          setLoreCards(prev => [{ id: `lc-${Date.now()}`, keyword: newLoreKey.trim(), text: newLoreText.trim() }, ...prev]);
                          setNewLoreKey('');
                          setNewLoreText('');
                          showToast('Lore card saved!');
                        }}
                        className="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs shrink-0"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {loreCards.map(card => (
                      <div key={card.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 flex items-start justify-between gap-2">
                        <div>
                          <span className="font-bold text-amber-300">{card.keyword}:</span> {card.text}
                        </div>
                        <button
                          type="button"
                          onClick={() => setLoreCards(prev => prev.filter(c => c.id !== card.id))}
                          className="text-slate-600 hover:text-rose-400 shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {storySubTab === 'map' && (
              <div className="space-y-3">
                {/* Mode Toggle */}
                <div className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-2xl p-2.5">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMapMode('world')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                        mapMode === 'world' ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 border border-slate-800 text-slate-400'
                      }`}
                    >
                      World Overview
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapMode('battle')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                        mapMode === 'battle' ? 'bg-rose-500 text-white' : 'bg-slate-950 border border-slate-800 text-slate-400'
                      }`}
                    >
                      12×12 Battle Grid
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTurnMoveUsed(0)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-[10px] font-bold text-emerald-300"
                  >
                    Reset Move ({moveRemainingFt} ft)
                  </button>
                </div>

                {mapMode === 'world' ? (
                  <div className="space-y-3 text-xs">
                    {/* Current Location Card */}
                    <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                          Current Location
                        </span>
                        <span className="text-[10px] text-slate-400">{currentChapter}</span>
                      </div>
                      <div className="text-base font-black text-slate-100">
                        {currentLocation.name}
                      </div>
                      <p className="text-slate-300 leading-relaxed">
                        {currentLocation.desc}
                      </p>
                    </div>

                    {/* Interactive Journey Trail */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="font-black text-amber-400 uppercase text-[11px]">
                          Journey Trail ({discoveredLocations.length} Discovered)
                        </div>
                        <span className="text-[10px] text-slate-500">Tap a stop</span>
                      </div>
                      <div className="flex items-center gap-1 overflow-x-auto pb-2">
                        {discoveredLocations.map((loc, idx) => {
                          const isCurrent = loc.name === currentLocation.name;
                          const isSelected = selectedLocationIdx === idx;
                          return (
                            <React.Fragment key={`${loc.name}-${idx}`}>
                              <button
                                type="button"
                                onClick={() => setSelectedLocationIdx(idx)}
                                className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold whitespace-nowrap shrink-0 transition ${
                                  isSelected
                                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                                    : isCurrent
                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                                }`}
                              >
                                {isCurrent ? '📍 ' : '• '}
                                {loc.name}
                              </button>
                              {idx < discoveredLocations.length - 1 && (
                                <span className="text-slate-600 font-bold shrink-0">→</span>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </div>
                      {discoveredLocations[selectedLocationIdx] && (
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300">
                          <strong className="text-amber-300">
                            {discoveredLocations[selectedLocationIdx].name}:
                          </strong>{' '}
                          {discoveredLocations[selectedLocationIdx].desc}
                        </div>
                      )}
                    </div>

                    {/* Custom Pins */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                      <div className="font-bold text-slate-300 text-[11px] uppercase">Custom Pins</div>
                      <div className="flex flex-wrap gap-1.5">
                        {mapPins.map((pin, idx) => (
                          <span key={`${pin}-${idx}`} className="px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 font-semibold flex items-center gap-1.5">
                            📌 {pin}
                            <button
                              type="button"
                              onClick={() => setMapPins(prev => prev.filter((_, i) => i !== idx))}
                              className="text-slate-500 hover:text-rose-400"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={newPin}
                          onChange={e => setNewPin(e.target.value)}
                          placeholder="Add landmark or note..."
                          className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newPin.trim()) return;
                            setMapPins(prev => [...prev, newPin.trim()]);
                            setNewPin('');
                          }}
                          className="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
                        >
                          Pin
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300 font-semibold">
                        Tap any square to move <strong>{char.name}</strong> (5 ft/sq)
                      </span>
                      <span className={`font-bold ${inBattle ? 'text-rose-400' : 'text-slate-400'}`}>
                        {inBattle ? 'In Combat' : 'Exploration'}
                      </span>
                    </div>
                    <div className="overflow-x-auto pb-1">
                      <div
                        className="grid gap-0.5 mx-auto"
                        style={{ gridTemplateColumns: `repeat(${MAP_SIZE}, minmax(26px, 1fr))`, minWidth: '320px' }}
                      >
                        {Array.from({ length: MAP_SIZE * MAP_SIZE }, (_, idx) => {
                          const x = idx % MAP_SIZE;
                          const y = Math.floor(idx / MAP_SIZE);
                          const tok = mapTokens.find(t => t.x === x && t.y === y && (inBattle || t.type !== 'enemy'));
                          return (
                            <button
                              key={`${x}-${y}`}
                              type="button"
                              onClick={() => tryMoveHeroTo(x, y)}
                              className={`aspect-square rounded flex items-center justify-center text-[10px] font-black border transition ${
                                tok?.type === 'hero'
                                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                                  : tok?.type === 'ally'
                                  ? 'bg-sky-500/80 text-white border-sky-300'
                                  : tok?.type === 'enemy'
                                  ? 'bg-rose-600/80 text-white border-rose-400'
                                  : tok?.type === 'terrain'
                                  ? 'bg-slate-700 border-slate-600'
                                  : 'bg-slate-950 border-slate-800/80 hover:border-amber-500/50'
                              }`}
                              title={tok ? `${tok.name} (${x + 1},${y + 1})` : `Square (${x + 1},${y + 1})`}
                            >
                              {tok ? tok.label : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[10px] text-slate-400 pt-1">
                      <span><strong className="text-amber-400">H</strong> = You</span>
                      <span><strong className="text-sky-400">A</strong> = Ally</span>
                      {inBattle && <span><strong className="text-rose-400">E1/E2</strong> = Foes</span>}
                      <span>🪨 = Cover</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= GEAR & EQUIPMENT TAB ================= */}
        {activeTab === 'gear' && (() => {
          const inv = char.inventory || [];
          const equippedArmor = inv.find(i => i.equipped && i.category === 'Armor');
          const equippedWeapon = inv.find(i => i.equipped && i.category === 'Weapon');
          const equippedShield = inv.find(i => i.equipped && i.category === 'Shield');
          const equippedCloak = inv.find(i => i.equipped && (i.slot === 'cloak' || i.name?.toLowerCase().includes('cloak')));
          const equippedRing = inv.find(i => i.equipped && (i.slot === 'ring' || i.name?.toLowerCase().includes('ring')));
          const equippedAmulet = inv.find(i => i.equipped && (i.slot === 'amulet' || i.name?.toLowerCase().includes('amulet') || i.name?.toLowerCase().includes('wand')));
          const selectedItem = inv.find(i => i.id === selectedGearId) || GEAR_CATALOG.find(i => i.id === selectedGearId) || null;

          const SlotSvg = ({ type }) => {
            const cls = 'w-7 h-7 text-amber-400 shrink-0';
            if (type === 'weapon') return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.5 17.5L3 6V3h3l11.5 11.5" /><path d="M13 19l6-6" /><path d="M16 16l4 4" /><path d="M19 21l2-2" />
              </svg>
            );
            if (type === 'armor') return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L4 5v6c0 5 3.5 9.5 8 11 4.5-1.5 8-6 8-11V5l-8-3z" /><path d="M9 11l3 3 3-3" />
              </svg>
            );
            if (type === 'shield') return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" /><path d="M12 3v18" />
              </svg>
            );
            if (type === 'cloak') return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 3h6l4 18H5L9 3z" /><path d="M9 3c1.5 2 4.5 2 6 0" />
              </svg>
            );
            if (type === 'ring') return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="14" r="6" /><path d="M9 6l3-3 3 3-3 2-3-2z" />
              </svg>
            );
            return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2l3 6-3 14-3-14 3-6z" /><circle cx="12" cy="11" r="2" />
              </svg>
            );
          };

          const SlotCard = ({ label, item, type }) => {
            const isSelected = item && selectedGearId === item.id;
            return (
              <button
                type="button"
                onClick={() => item ? setSelectedGearId(item.id) : setGearSubTab('inventory')}
                className={`w-full p-3 rounded-2xl border text-left transition flex items-center gap-3 ${
                  isSelected
                    ? 'bg-amber-500/20 border-amber-400 shadow-lg shadow-amber-500/10'
                    : item
                    ? 'bg-slate-900 border-slate-700 hover:border-amber-500/50'
                    : 'bg-slate-950/70 border-dashed border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${item ? 'bg-amber-500/10 border border-amber-500/30' : 'bg-slate-900 border border-slate-800 opacity-50'}`}>
                  <SlotSvg type={type} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</div>
                  <div className={`text-xs font-bold leading-snug break-words ${item ? 'text-slate-100' : 'text-slate-500 italic'}`}>
                    {item ? item.name : 'Empty Slot — Tap to equip'}
                  </div>
                </div>
              </button>
            );
          };

          return (
            <div className="space-y-3">
              {/* Gear Sub-Tabs */}
              <div className="flex gap-1.5 bg-slate-900/90 p-1 rounded-2xl border border-slate-800">
                {[
                  { id: 'loadout', label: 'Loadout' },
                  { id: 'inventory', label: `Bag (${inv.length})` },
                  { id: 'catalog', label: shopOpen ? 'Merchant (Open)' : 'Merchant' }
                ].map(st => (
                  <button
                    key={st.id}
                    onClick={() => setGearSubTab(st.id)}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                      gearSubTab === st.id ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {/* Encumbrance Strip */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-slate-400 font-semibold">Weight Carried</span>
                <span className={`font-black ${isOverencumbered ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {totalWeightKg} / {carryCapKg} kg
                </span>
              </div>

              {gearSubTab === 'loadout' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <SlotCard label="Main Hand" item={equippedWeapon} type="weapon" />
                  <SlotCard label="Off Hand / Shield" item={equippedShield} type="shield" />
                  <SlotCard label="Chest / Armor" item={equippedArmor} type="armor" />
                  <SlotCard label="Cloak / Back" item={equippedCloak} type="cloak" />
                  <SlotCard label="Ring" item={equippedRing} type="ring" />
                  <SlotCard label="Amulet / Focus" item={equippedAmulet} type="amulet" />
                </div>
              )}

              {gearSubTab === 'inventory' && (
                <div className="space-y-2">
                  {inv.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-500">
                      Your bag is empty. Browse the Catalog to add gear!
                    </div>
                  ) : inv.map(item => (
                    <div
                      key={item.id}
                      onClick={() => setSelectedGearId(item.id)}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer transition ${
                        selectedGearId === item.id ? 'bg-amber-500/15 border-amber-400' : 'bg-slate-900 border-slate-800'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-100 break-words">
                          {item.equipped && <span className="text-emerald-400 mr-1">●</span>}
                          {item.name} {item.qty > 1 ? `×${item.qty}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-400">{item.category} • {item.weightKg || 0} kg</div>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          onClick={(e) => { e.stopPropagation(); toggleEquip(item.id); }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${item.equipped ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-200'}`}
                        >
                          {item.equipped ? 'Unequip' : 'Equip'}
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); removeItem(item.id); }}
                          className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {gearSubTab === 'catalog' && (
                !shopOpen ? (
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-2">
                    <div className="text-sm font-black text-slate-200">No Merchant Nearby</div>
                    <p className="text-xs text-slate-400">
                      Shops and traveling merchants only open when the AI Dungeon Master allows one in town or on the road.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-center justify-between">
                      <span><strong>Merchant Stock</strong> (Limited Selection)</span>
                      <span className="font-black text-amber-300">{char.gold} gp</span>
                    </div>
                    {GEAR_CATALOG.slice(0, 6).map(item => {
                      const canAfford = char.gold >= (item.cost || 0);
                      return (
                        <div
                          key={item.id}
                          onClick={() => setSelectedGearId(item.id)}
                          className={`p-3 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer transition ${
                            selectedGearId === item.id ? 'bg-amber-500/15 border-amber-400' : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-slate-100 break-words">{item.name}</div>
                            <div className="text-[11px] text-slate-400">{item.category} • {item.weightKg} kg • {item.cost} gp</div>
                          </div>
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!canAfford) return;
                              setCampaign(prev => ({
                                ...prev,
                                character: { ...prev.character, gold: prev.character.gold - (item.cost || 0) }
                              }));
                              addItemToInventory(item);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs shrink-0"
                          >
                            Buy ({item.cost} gp)
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )
              )}

              {/* Selected Equipment Details Panel */}
              {selectedItem && (
                <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">{selectedItem.category} Details</div>
                      <h4 className="text-sm font-black text-slate-100">{selectedItem.name}</h4>
                    </div>
                    <button onClick={() => setSelectedGearId(null)} className="p-1 text-slate-400 hover:text-slate-200">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-300">
                    {selectedItem.dmg && <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800">DMG: <strong>{selectedItem.dmg}</strong></span>}
                    {selectedItem.mastery && <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300">Mastery: <strong>{selectedItem.mastery}</strong></span>}
                    {selectedItem.baseAc && <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800">Base AC: <strong>{selectedItem.baseAc}</strong></span>}
                    {selectedItem.acBonus > 0 && <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800">AC Bonus: <strong>+{selectedItem.acBonus}</strong></span>}
                    <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800">Weight: <strong>{selectedItem.weightKg || 0} kg</strong></span>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800">Value: <strong>{selectedItem.cost || 0} gp</strong></span>
                  </div>
                  {selectedItem.effect && (
                    <p className="text-xs text-slate-300">{selectedItem.effect}</p>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* ================= MAP TAB ================= */}
        {activeTab === 'map' && (() => {
          const richCompanions = companions.map(getRichCompanion);
          const activeComp = richCompanions.find(c => c.id === selectedCompanionId) || richCompanions[0] || null;
          const petStats = pet.name ? (PET_STATS_DB[pet.type] || PET_STATS_DB.Wolf) : null;
          return (
            <div className="space-y-3">
              {/* Party vs Pet/Familiar Sub-Tabs */}
              <div className="flex gap-1.5 bg-slate-900/90 p-1 rounded-2xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setCompSubTab('party')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                    compSubTab === 'party' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Party ({richCompanions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCompSubTab('pet')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                    compSubTab === 'pet' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {pet.name ? `Pet: ${pet.name}` : 'Pet / Familiar'}
                </button>
              </div>

              {compSubTab === 'party' && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-400">
                    <Users className="w-4 h-4" /> Party Companions ({richCompanions.length})
                  </div>
                  <span className="text-[10px] text-slate-400">Managed by AI DM</span>
                </div>

                {richCompanions.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    You are currently traveling alone. Companions introduced by the AI DM will appear here.
                  </p>
                ) : (
                  <>
                    {/* Companion Sub-Tabs */}
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {richCompanions.map(comp => {
                        const isSel = activeComp?.id === comp.id;
                        return (
                          <button
                            key={comp.id}
                            type="button"
                            onClick={() => setSelectedCompanionId(comp.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition ${
                              isSel ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 border border-slate-800 text-slate-300'
                            }`}
                          >
                            {comp.name}
                          </button>
                        );
                      })}
                    </div>

                    {activeComp && (
                      <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-base font-black text-amber-300">{activeComp.name}</div>
                            <div className="text-[11px] text-slate-400">{activeComp.role}</div>
                          </div>
                          <div className="flex flex-wrap justify-end gap-1 text-[11px] font-bold">
                            <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300">
                              HP {activeComp.hp}/{activeComp.maxHp}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-300">
                              AC {activeComp.ac}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300">
                              {activeComp.gold} gp
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Appearance</div>
                          <p className="text-slate-300 leading-relaxed">{activeComp.appearance}</p>
                        </div>

                        <div className="space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Background</div>
                          <p className="text-slate-300 leading-relaxed">{activeComp.background}</p>
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ability Scores</div>
                          <div className="grid grid-cols-6 gap-1 text-center">
                            {ABILITY_META.map(ab => {
                              const sc = activeComp.stats?.[ab.key] || 10;
                              return (
                                <div key={ab.key} className="p-1.5 rounded-lg bg-slate-900 border border-slate-800">
                                  <div className="text-[9px] text-slate-400 font-bold">{ab.label}</div>
                                  <div className="text-xs font-black text-amber-300">{sc}</div>
                                  <div className="text-[9px] text-slate-400">{formatMod(calcMod(sc))}</div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Skills (Tap)</div>
                            <div className="flex flex-wrap gap-1">
                              {(activeComp.skills || []).map(sk => {
                                const isSel = selectedCompTrait?.type === 'skill' && selectedCompTrait?.name === sk;
                                return (
                                  <button
                                    key={sk}
                                    type="button"
                                    onClick={() => setSelectedCompTrait(isSel ? null : { type: 'skill', name: sk })}
                                    className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold transition ${
                                      isSel
                                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                                        : 'bg-slate-900 border-slate-800 text-emerald-300 hover:border-emerald-500/40'
                                    }`}
                                  >
                                    {sk}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Feats (Tap)</div>
                            <div className="flex flex-wrap gap-1">
                              {(activeComp.feats || []).map(ft => {
                                const isSel = selectedCompTrait?.type === 'feat' && selectedCompTrait?.name === ft;
                                return (
                                  <button
                                    key={ft}
                                    type="button"
                                    onClick={() => setSelectedCompTrait(isSel ? null : { type: 'feat', name: ft })}
                                    className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold transition ${
                                      isSel
                                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                                        : 'bg-slate-900 border-slate-800 text-amber-300 hover:border-amber-500/40'
                                    }`}
                                  >
                                    {ft}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {selectedCompTrait && (
                          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-[11px] text-slate-300">
                            {selectedCompTrait.type === 'skill' ? (
                              <>
                                <strong className="text-emerald-300">{selectedCompTrait.name} (Skill):</strong>{' '}
                                {SKILL_DESCS[selectedCompTrait.name] || 'Specialized companion proficiency used for checks in the story.'}
                              </>
                            ) : (
                              <>
                                <strong className="text-amber-300">{selectedCompTrait.name} (Feat):</strong>{' '}
                                {FEATS_DB.find(f => f.name.toLowerCase() === selectedCompTrait.name.toLowerCase())?.bonus ||
                                  'Signature companion talent granting a special combat or story edge.'}
                              </>
                            )}
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Equipment &amp; Carrying (Tap to inspect)</div>
                          {(activeComp.gear || []).length === 0 ? (
                            <p className="text-slate-500 italic">No notable gear listed yet.</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {activeComp.gear.map((g, i) => {
                                const isSel = selectedCompItem === g;
                                return (
                                  <button
                                    key={i}
                                    type="button"
                                    onClick={() => setSelectedCompItem(isSel ? null : g)}
                                    className={`px-2 py-1 rounded-lg border text-[11px] transition ${
                                      isSel
                                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                                        : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-amber-500/40'
                                    }`}
                                  >
                                    {g}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                          {selectedCompItem && activeComp.gear.includes(selectedCompItem) && (
                            <div className="p-2.5 rounded-xl bg-slate-900 border border-amber-500/40 text-[11px] text-slate-300">
                              <strong className="text-amber-300">{selectedCompItem}:</strong>{' '}
                              {COMPANION_ITEM_DESCS[selectedCompItem] || 'Signature companion gear maintained for the journey.'}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
              )}

              {/* Dedicated Pet / Familiar Mini Character Sheet */}
              {compSubTab === 'pet' && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
                  {!pet.name ? (
                    <div className="py-6 text-center space-y-2">
                      <div className="text-sm font-black text-slate-200">No Pet or Familiar Yet</div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Pets, familiars, and class companions (like a Ranger’s beast or Warlock’s imp) are unlocked naturally when you buy, tame, or summon one in the story.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-base font-black text-amber-300">{pet.name}</div>
                          <div className="text-[11px] text-slate-400">{pet.type} • Speed {petStats.speed}</div>
                        </div>
                        <div className="flex gap-1 text-[11px] font-bold">
                          <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300">
                            HP {pet.hp}/{pet.maxHp}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-300">
                            AC {petStats.ac}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-6 gap-1 text-center">
                        {ABILITY_META.map(ab => {
                          const sc = petStats.stats?.[ab.key] || 10;
                          return (
                            <div key={ab.key} className="p-1.5 rounded-lg bg-slate-950 border border-slate-800">
                              <div className="text-[9px] text-slate-400 font-bold">{ab.label}</div>
                              <div className="text-xs font-black text-amber-300">{sc}</div>
                              <div className="text-[9px] text-slate-400">{formatMod(calcMod(sc))}</div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                        <div><strong className="text-emerald-300">Attack:</strong> {petStats.atk}</div>
                        <div><strong className="text-amber-300">Traits:</strong> {petStats.traits}</div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* ================= SETTINGS & SAVES TAB ================= */}
        {activeTab === 'saves' && (
          <div className="space-y-3">
            {/* Settings Sub-Tabs */}
            <div className="flex gap-1.5 bg-slate-900/90 p-1 rounded-2xl border border-slate-800">
              <button
                onClick={() => setSettingsSubTab('general')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                  settingsSubTab === 'general' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                General
              </button>
              <button
                onClick={() => setSettingsSubTab('saves')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                  settingsSubTab === 'saves' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Saves ({saves.length})
              </button>
            </div>

            {settingsSubTab === 'general' && (
              <div className="space-y-3">
                {/* Display & Sliders */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
                  <div className="text-xs font-black text-amber-400 uppercase">Display &amp; Accessibility</div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-semibold">Story Text Size</span>
                      <span className="text-amber-400 font-bold">{fontScale}px</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={20}
                      value={fontScale}
                      onChange={e => setFontScale(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-semibold">Auto-Save Interval</span>
                      <span className="text-amber-400 font-bold">{autoSaveInterval}s</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={60}
                      value={autoSaveInterval}
                      onChange={e => setAutoSaveInterval(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-slate-300 font-semibold">Reading Theme</span>
                    <div className="flex gap-1.5">
                      {['dark', 'parchment'].map(t => (
                        <button
                          key={t}
                          onClick={() => setReadTheme(t)}
                          className={`px-3 py-1 rounded-lg font-bold capitalize ${
                            readTheme === t ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 border border-slate-800 text-slate-400'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Audio & Gameplay Toggles */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
                  <div className="text-xs font-black text-amber-400 uppercase">Audio &amp; Gameplay</div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300 font-semibold">Ambient Soundscape</span>
                    <button
                      onClick={toggleAmbient}
                      className={`px-3 py-1 rounded-lg font-bold ${ambientOn ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 border border-slate-800 text-slate-400'}`}
                    >
                      {ambientOn ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300 font-semibold">DM Voice Narration (TTS)</span>
                    <button
                      onClick={() => setTtsEnabled(v => !v)}
                      className={`px-3 py-1 rounded-lg font-bold ${ttsEnabled ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 border border-slate-800 text-slate-400'}`}
                    >
                      {ttsEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="space-y-1.5 pt-1">
                    <span className="text-slate-400 text-[11px] block">Voice Engine</span>
                    <select
                      value={ttsMode}
                      onChange={e => setTtsMode(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                    >
                      <option value="device">Device Voice Picker (Free / Offline)</option>
                      <option value="gemini">Gemini Natural AI Voice (Uses Gemini API Key)</option>
                    </select>
                  </div>
                  {ttsMode === 'gemini' ? (
                    <div className="space-y-1.5">
                      <span className="text-slate-400 text-[11px] block">Gemini Narrator Voice</span>
                      <select
                        value={geminiVoice}
                        onChange={e => setGeminiVoice(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                      >
                        <option value="Charon">Charon (Deep Storyteller)</option>
                        <option value="Kore">Kore (Warm &amp; Clear)</option>
                        <option value="Puck">Puck (Lively &amp; Expressive)</option>
                        <option value="Fenrir">Fenrir (Bold &amp; Gritty)</option>
                        <option value="Aoede">Aoede (Smooth &amp; Melodic)</option>
                      </select>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <span className="text-slate-400 text-[11px] block">Device Voice</span>
                      <select
                        value={selectedDeviceVoice}
                        onChange={e => setSelectedDeviceVoice(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                      >
                        {deviceVoices.length === 0 ? (
                          <option value="">Default System Voice</option>
                        ) : (
                          deviceVoices.map(v => (
                            <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
                          ))
                        )}
                      </select>
                    </div>
                  )}
                </div>

                {/* AI DM Provider */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
                  <div className="text-xs font-black text-amber-400 uppercase">AI Dungeon Master</div>
                  <select
                    value={provider}
                    onChange={e => {
                      const next = e.target.value;
                      setProvider(next);
                      if (next === 'gemini') setTtsMode('gemini');
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    <option value="builtin">Built-in Offline DM</option>
                    <option value="gemini">Google Gemini API</option>
                    <option value="gemma">Google Gemma 4 26B (Free Tier)</option>
                    <option value="grok">xAI Grok API (grok-3-mini)</option>
                    <option value="deepseek">DeepSeek API</option>
                  </select>
                  {provider !== 'builtin' && (
                    <input
                      type="password"
                      value={apiKey}
                      onChange={e => setApiKey(e.target.value)}
                      placeholder={`Enter ${provider} API key`}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                    />
                  )}
                </div>

                {/* Mistake / Undo */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
                  <div className="text-xs font-black text-amber-400 uppercase">Character Mistakes</div>
                  <button
                    type="button"
                    onClick={openQuickEdit}
                    className="w-full py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 font-semibold"
                  >
                    Quick Edit Hero Stats / HP / Gold
                  </button>
                  <button
                    type="button"
                    disabled={(char.feats || []).length === 0}
                    onClick={() => {
                      const lastId = (char.feats || [])[(char.feats || []).length - 1];
                      const lastFeat = FEATS_DB.find(f => f.id === lastId);
                      setCampaign(prev => ({
                        ...prev,
                        character: {
                          ...prev.character,
                          feats: (prev.character.feats || []).slice(0, -1)
                        }
                      }));
                      showToast(`Removed last feat: ${lastFeat?.name || lastId}`);
                    }}
                    className="w-full py-2.5 rounded-xl bg-slate-950 border border-rose-500/40 text-rose-300 disabled:opacity-40 font-semibold"
                  >
                    Undo Last Feat Selection
                  </button>
                </div>
              </div>
            )}

            {settingsSubTab === 'saves' && (
              <div className="space-y-3">
                <div className="px-3 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center justify-between">
                  <span className="font-bold flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" /> Auto-Save Active (Crash Protection)
                  </span>
                  <span className="text-[11px] opacity-85">{lastAutoSaved ? `Saved ${lastAutoSaved}` : 'Synced'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={saveSnapshot} className="py-3 rounded-2xl bg-amber-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1">
                    <Save className="w-4 h-4" /> Save Snapshot
                  </button>
                  <button onClick={exportMarkdown} className="py-3 rounded-2xl bg-slate-900 border border-slate-700 text-xs font-semibold">
                    Export eBook (.md)
                  </button>
                  <button onClick={exportJson} className="py-2.5 rounded-2xl bg-slate-900 border border-slate-700 text-xs font-semibold flex items-center justify-center gap-1">
                    <Download className="w-3.5 h-3.5" /> Export JSON
                  </button>
                  <label className="py-2.5 rounded-2xl bg-slate-900 border border-slate-700 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Import JSON
                    <input type="file" accept=".json" onChange={importJson} className="hidden" />
                  </label>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2">
                  <div className="text-xs font-bold text-amber-400 uppercase">Saved Snapshots ({saves.length})</div>
                  {saves.length === 0 ? (
                    <p className="text-xs text-slate-500">No snapshots yet.</p>
                  ) : saves.map(s => (
                    <div key={s.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                      <div>
                        <div className="font-bold">{s.label}</div>
                        <div className="text-[11px] text-slate-500">{s.savedAt}</div>
                      </div>
                      <button onClick={() => loadSnapshot(s)} className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold">Load</button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-slate-950/95 backdrop-blur border-t border-slate-800">
        <div className="max-w-2xl mx-auto grid grid-cols-5 items-end px-1">
          {[
            { id: 'sheet', label: 'Character', icon: Shield },
            { id: 'gear', label: 'Gear', icon: Backpack },
            { id: 'story', label: 'Story', icon: BookOpen, center: true },
            { id: 'map', label: 'Companions', icon: Users },
            { id: 'saves', label: 'Settings', icon: Settings }
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            if (tab.center) {
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`-mt-3 mb-1 mx-auto w-14 h-14 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 text-[10px] font-black shadow-lg transition ${
                    active
                      ? 'bg-amber-500 border-amber-300 text-slate-950 shadow-amber-500/30'
                      : 'bg-slate-900 border-amber-500/50 text-amber-400 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-6 h-6" />
                  {tab.label}
                </button>
              );
            }
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-semibold ${active ? 'text-amber-400' : 'text-slate-500'}`}
              >
                <Icon className="w-5 h-5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Dice Overlay */}
      {diceOverlay && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-6" onClick={() => !diceOverlay.rolling && setDiceOverlay(null)}>
          <style>{`
            @keyframes tumble3d {
              0% { transform: perspective(400px) rotateX(0deg) rotateY(0deg) rotateZ(0deg) scale(0.85); }
              25% { transform: perspective(400px) rotateX(180deg) rotateY(90deg) rotateZ(45deg) scale(1.1); }
              50% { transform: perspective(400px) rotateX(360deg) rotateY(220deg) rotateZ(180deg) scale(0.95); }
              75% { transform: perspective(400px) rotateX(540deg) rotateY(300deg) rotateZ(270deg) scale(1.08); }
              100% { transform: perspective(400px) rotateX(720deg) rotateY(360deg) rotateZ(360deg) scale(1); }
            }
          `}</style>
          <div
            className={`bg-slate-900 rounded-3xl p-6 text-center w-64 space-y-3 border-2 transition ${
              !diceOverlay.rolling && diceOverlay.sides === 20 && diceOverlay.chosen === 20
                ? 'border-emerald-400 shadow-[0_0_30px_rgba(52,211,153,0.45)]'
                : !diceOverlay.rolling && diceOverlay.sides === 20 && diceOverlay.chosen === 1
                ? 'border-rose-500 shadow-[0_0_30px_rgba(244,63,94,0.45)]'
                : 'border-amber-500/60'
            }`}
            onClick={e => e.stopPropagation()}
          >
            <div className="text-xs font-bold uppercase text-amber-400">
              {diceOverlay.label} <span className="text-slate-500">(d{diceOverlay.sides})</span>
            </div>
            <div className="relative flex items-center justify-center py-2">
              <svg
                viewBox="0 0 100 100"
                style={diceOverlay.rolling ? { animation: 'tumble3d 0.7s ease-in-out infinite' } : undefined}
                className={`w-28 h-28 drop-shadow-lg ${
                  diceOverlay.rolling
                    ? 'text-amber-400/50'
                    : diceOverlay.sides === 20 && diceOverlay.chosen === 20
                    ? 'text-emerald-500/35'
                    : diceOverlay.sides === 20 && diceOverlay.chosen === 1
                    ? 'text-rose-500/35'
                    : 'text-amber-500/25'
                }`}
                fill="currentColor"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinejoin="round"
              >
                {diceOverlay.sides === 4 && (
                  <>
                    <polygon points="50,8 92,86 8,86" fillOpacity="0.35" />
                    <line x1="50" y1="8" x2="50" y2="62" strokeOpacity="0.55" />
                    <line x1="8" y1="86" x2="50" y2="62" strokeOpacity="0.55" />
                    <line x1="92" y1="86" x2="50" y2="62" strokeOpacity="0.55" />
                  </>
                )}
                {diceOverlay.sides === 6 && (
                  <>
                    <rect x="14" y="14" width="72" height="72" rx="14" fillOpacity="0.35" />
                    <rect x="24" y="24" width="52" height="52" rx="8" fill="none" strokeOpacity="0.5" />
                  </>
                )}
                {diceOverlay.sides === 8 && (
                  <>
                    <polygon points="50,4 92,50 50,96 8,50" fillOpacity="0.35" />
                    <line x1="8" y1="50" x2="92" y2="50" strokeOpacity="0.55" />
                    <line x1="50" y1="4" x2="50" y2="96" strokeOpacity="0.35" />
                  </>
                )}
                {diceOverlay.sides === 10 && (
                  <>
                    <polygon points="50,4 88,36 74,90 50,96 26,90 12,36" fillOpacity="0.35" />
                    <polygon points="50,14 74,40 50,78 26,40" fill="none" strokeOpacity="0.55" />
                  </>
                )}
                {diceOverlay.sides === 12 && (
                  <>
                    <polygon points="50,4 94,36 78,90 22,90 6,36" fillOpacity="0.35" />
                    <polygon points="50,24 72,40 64,68 36,68 28,40" fill="none" strokeOpacity="0.6" />
                  </>
                )}
                {![4, 6, 8, 10, 12].includes(diceOverlay.sides) && (
                  <>
                    <polygon points="50,4 93,28 93,72 50,96 7,72 7,28" fillOpacity="0.35" />
                    <polygon points="50,18 80,35 80,65 50,82 20,65 20,35" fill="none" strokeOpacity="0.6" />
                  </>
                )}
              </svg>
              <div
                className={`absolute text-5xl font-black ${
                  diceOverlay.sides === 4 ? 'translate-y-2' : ''
                } ${
                  diceOverlay.rolling
                    ? 'animate-pulse text-slate-100'
                    : diceOverlay.sides === 20 && diceOverlay.chosen === 20
                    ? 'text-emerald-300'
                    : diceOverlay.sides === 20 && diceOverlay.chosen === 1
                    ? 'text-rose-400'
                    : 'text-amber-400'
                }`}
              >
                {diceOverlay.rolling ? diceOverlay.r1 : diceOverlay.total}
              </div>
            </div>
            {!diceOverlay.rolling && diceOverlay.sides === 20 && (diceOverlay.chosen === 20 || diceOverlay.chosen === 1) && (
              <div className={`text-xs font-black uppercase tracking-widest ${diceOverlay.chosen === 20 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {diceOverlay.chosen === 20 ? 'Critical Success! (Nat 20)' : 'Critical Fail! (Nat 1)'}
              </div>
            )}
            {!diceOverlay.rolling && (
              <div className="flex gap-2">
                <button onClick={() => { sendRollToStory(diceOverlay); setDiceOverlay(null); }} className="flex-1 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">
                  Send to Story
                </button>
                <button onClick={() => setDiceOverlay(null)} className="px-3 py-2 rounded-xl bg-slate-800 text-xs">Close</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 w-full max-w-sm space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-amber-400">AI DM Settings</h3>
              <button onClick={() => setShowSettings(false)}><X className="w-4 h-4" /></button>
            </div>
            <select value={provider} onChange={e => setProvider(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm">
              <option value="builtin">Built-in Offline DM</option>
              <option value="gemini">Google Gemini API</option>
              <option value="gemma">Google Gemma 4 26B (Free Tier)</option>
              <option value="grok">xAI Grok API (grok-3-mini)</option>
              <option value="deepseek">DeepSeek API</option>
            </select>
            {provider !== 'builtin' && (
              <input
                type="password"
                value={apiKey}
                onChange={e => setApiKey(e.target.value)}
                placeholder={`Enter ${provider} API key`}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm"
              />
            )}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="text-[11px] font-bold uppercase text-slate-400">Character Mistakes</div>
              <button
                type="button"
                disabled={(char.feats || []).length === 0}
                onClick={() => {
                  const lastId = (char.feats || [])[(char.feats || []).length - 1];
                  const lastFeat = FEATS_DB.find(f => f.id === lastId);
                  setCampaign(prev => ({
                    ...prev,
                    character: {
                      ...prev.character,
                      feats: (prev.character.feats || []).slice(0, -1)
                    }
                  }));
                  showToast(`Removed last feat: ${lastFeat?.name || lastId}`);
                }}
                className="w-full py-2 rounded-xl bg-slate-950 border border-rose-500/40 text-rose-300 disabled:opacity-40 text-xs font-semibold"
              >
                Undo Last Feat Selection
              </button>
            </div>
            <button onClick={() => setShowSettings(false)} className="w-full py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm">Done</button>
          </div>
        </div>
      )}

      {/* Quick Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 w-full max-w-sm space-y-2 text-xs">
            <div className="flex justify-between items-center pb-1">
              <h3 className="font-bold text-amber-400 text-sm">Quick Rules Lookup</h3>
              <button onClick={() => setShowRules(false)}><X className="w-4 h-4" /></button>
            </div>
            <p><strong>Cover:</strong> Half (+2 AC), Three-Quarters (+5 AC).</p>
            <p><strong>Grappling:</strong> Athletics vs Athletics/Acrobatics.</p>
            <p><strong>Falling:</strong> 1d6 bludgeoning per 10 ft (max 20d6).</p>
            <p><strong>Rests:</strong> Short (spend Hit Dice), Long (full HP &amp; slots).</p>
          </div>
        </div>
      )}

      {/* Prestige Modal */}
      {showPrestigeModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 w-full max-w-md max-h-[85vh] flex flex-col space-y-3">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-black text-amber-400">Phoenix Prestige Shrine</h3>
                <p className="text-xs text-slate-400">{prestige.points} PP available • Current run worth +{calcPrestigeReward()} PP</p>
              </div>
              <button onClick={() => setShowPrestigeModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <button onClick={() => triggerPrestige(true)} className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs">
              Ascend &amp; Start Next Book (+{calcPrestigeReward()} PP)
            </button>
            <div className="flex gap-1 overflow-x-auto pb-1">
              {PRESTIGE_CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setPrestigeCat(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${prestigeCat === cat ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 border border-slate-800 text-slate-400'}`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5">
              {filteredPrestige.slice(0, 60).map(upg => {
                const rank = prestige.upgrades[upg.id] || 0;
                const cost = upg.baseCost * (rank + 1);
                return (
                  <div key={upg.id} className="p-2 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs gap-2">
                    <div className="min-w-0">
                      <div className="font-bold truncate">{upg.name} ({rank}/{upg.max})</div>
                      <div className="text-[11px] text-slate-500 truncate">{upg.desc}</div>
                    </div>
                    <button
                      disabled={rank >= upg.max || prestige.points < cost}
                      onClick={() => buyPrestigeUpgrade(upg)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold shrink-0"
                    >
                      {rank >= upg.max ? 'MAX' : `${cost} PP`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Level Up Modal */}
      {showLevelUpModal && (() => {
        const prevClassLevels = getClassLevelsMap(char);
        const targetClass = levelUpClass || char.charClass || 'Fighter';
        const targetClassInfo = CLASSES_DB[targetClass] || CLASSES_DB.Fighter;
        const nextClassLevel = (prevClassLevels[targetClass] || 0) + 1;
        const nextLevel = char.level + 1;
        const prevSubclasses = { ...(char.subclasses || {}) };
        if (char.subclass && !prevSubclasses[char.charClass]) {
          prevSubclasses[char.charClass] = char.subclass;
        }
        const grantsSubclass = nextClassLevel === 3 && !prevSubclasses[targetClass];
        const grantsAsi = isAsiLevel(targetClass, nextClassLevel);
        const existingFeats = char.feats || [];
        const availableFeats = FEATS_DB.filter(f => !existingFeats.includes(f.id));
        const selectedFeatObj = FEATS_DB.find(f => f.id === levelUpFeatId);
        const conMod = calcMod(char.stats?.con || 10);
        const avgBase = Math.max(1, Math.floor(targetClassInfo.hitDie / 2) + 1 + conMod);
        const willGetTough = grantsAsi && levelUpChoiceMode === 'feat' && levelUpFeatId === 'tough' && !existingFeats.includes('tough');
        const toughPreview = willGetTough ? nextLevel * 2 : (existingFeats.includes('tough') ? 2 : 0);

        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <form onSubmit={confirmLevelUp} className="bg-slate-900 border border-amber-500 rounded-2xl p-4 w-full max-w-md max-h-[90vh] overflow-y-auto space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-black text-amber-400 text-lg">Level Up to Total Lv.{nextLevel}!</h3>
                  <p className="text-[11px] text-slate-400">{char.name} • {formatClassLevels(char)}</p>
                </div>
                <button type="button" onClick={() => setShowLevelUpModal(false)} className="text-slate-400 hover:text-slate-200">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* 0. Multiclass / Class Selection */}
              <div className="p-3 rounded-xl bg-slate-950 border border-amber-500/40 space-y-2">
                <div className="font-bold text-amber-300 uppercase text-[10px]">1. Choose Class to Level Up (Multiclass)</div>
                <select
                  value={levelUpClass}
                  onChange={e => {
                    const cls = e.target.value;
                    setLevelUpClass(cls);
                    setLevelUpSubclass(CLASSES_DB[cls]?.subclasses?.[0]?.name || '');
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs"
                >
                  {Object.keys(CLASSES_DB).map(c => (
                    <option key={c} value={c}>{c} (Lv.{prevClassLevels[c] || 0} → {(prevClassLevels[c] || 0) + 1})</option>
                  ))}
                </select>
                <div className="text-[11px] text-slate-400">
                  Taking <strong>{targetClass} Lv.{nextClassLevel}</strong> (d{targetClassInfo.hitDie} Hit Die) • Total Character Level: <strong>{nextLevel}</strong>
                </div>
              </div>

              {/* 2. Hit Points */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="font-bold text-amber-300 uppercase text-[10px]">2. Hit Points Gain ({targetClass} d{targetClassInfo.hitDie})</div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setLevelUpHpMode('avg')}
                    className={`flex-1 py-2 rounded-xl font-bold ${levelUpHpMode === 'avg' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-800 text-slate-300'}`}
                  >
                    Take Average (+{avgBase})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLevelUpHpMode('roll')}
                    className={`flex-1 py-2 rounded-xl font-bold ${levelUpHpMode === 'roll' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-800 text-slate-300'}`}
                  >
                    Roll d{targetClassInfo.hitDie}
                  </button>
                </div>
                {toughPreview > 0 && (
                  <div className="text-[11px] text-emerald-300 font-semibold">
                    + Tough Feat Bonus: +{toughPreview} HP {willGetTough ? `(Retroactive for all ${nextLevel} levels!)` : '(+2/level)'}
                  </div>
                )}
              </div>

              {/* 3. Subclass (Class Level 3) */}
              {grantsSubclass && (
                <div className="p-3 rounded-xl bg-slate-950 border border-amber-500/40 space-y-2">
                  <div className="font-bold text-amber-300 uppercase text-[10px]">3. Choose {targetClass} Subclass (Lv.3)</div>
                  <select
                    value={levelUpSubclass}
                    onChange={e => setLevelUpSubclass(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs"
                  >
                    {(targetClassInfo.subclasses || []).map(s => (
                      <option key={s.name} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                  {(() => {
                    const sub = (targetClassInfo.subclasses || []).find(s => s.name === levelUpSubclass);
                    return sub ? <p className="text-[11px] text-slate-400">{sub.desc}</p> : null;
                  })()}
                </div>
              )}

              {/* 4. ASI or Feat (Class Lv.4, 8, 12, 16, 19 + Fighter 6/14, Rogue 10) */}
              {grantsAsi && (
                <div className="p-3 rounded-xl bg-slate-950 border border-amber-500/40 space-y-2.5">
                  <div className="font-bold text-amber-300 uppercase text-[10px]">
                    {grantsSubclass ? '4.' : '3.'} Ability Score Improvement or Feat ({targetClass} Lv.{nextClassLevel})
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setLevelUpChoiceMode('asi')}
                      className={`flex-1 py-2 rounded-xl font-bold ${levelUpChoiceMode === 'asi' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-800 text-slate-300'}`}
                    >
                      +2 Ability Scores (ASI)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLevelUpChoiceMode('feat')}
                      className={`flex-1 py-2 rounded-xl font-bold ${levelUpChoiceMode === 'feat' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-800 text-slate-300'}`}
                    >
                      New Feat (Lv.4+)
                    </button>
                  </div>

                  {levelUpChoiceMode === 'asi' ? (
                    <div className="space-y-2">
                      <p className="text-[10px] text-slate-400">
                        Tip: Pick the <strong>same stat</strong> in both boxes for <strong>+2</strong>, or two different stats for <strong>+1 / +1</strong>.
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-[10px] text-slate-400 block mb-1">+1 to First Stat</span>
                          <select
                            value={levelUpAsi1}
                            onChange={e => setLevelUpAsi1(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs"
                          >
                            {ABILITY_META.map(ab => (
                              <option key={ab.key} value={ab.key}>
                                {ab.label} ({char.stats?.[ab.key] || 10} → {Math.min(20, (char.stats?.[ab.key] || 10) + 1)})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block mb-1">+1 to Second Stat</span>
                          <select
                            value={levelUpAsi2}
                            onChange={e => setLevelUpAsi2(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs"
                          >
                            {ABILITY_META.map(ab => (
                              <option key={ab.key} value={ab.key}>
                                {ab.label} ({char.stats?.[ab.key] || 10} → {Math.min(20, (char.stats?.[ab.key] || 10) + 1)})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <select
                        value={levelUpFeatId}
                        onChange={e => {
                          const id = e.target.value;
                          setLevelUpFeatId(id);
                          const opts = FEAT_STAT_BONUSES[id] || [];
                          setLevelUpFeatStat(opts[0] || '');
                        }}
                        required
                        className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs"
                      >
                        <option value="">-- Choose a Feat --</option>
                        {availableFeats.map(f => (
                          <option key={f.id} value={f.id}>{f.name}</option>
                        ))}
                      </select>
                      {selectedFeatObj && (
                        <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-300 space-y-2">
                          <div><strong className="text-amber-300">{selectedFeatObj.name}:</strong> {selectedFeatObj.bonus}</div>
                          {(FEAT_STAT_BONUSES[levelUpFeatId] || []).length > 0 && (
                            <div className="space-y-1">
                              <span className="text-[10px] text-emerald-300 font-bold block">Choose +1 Ability Score Bonus:</span>
                              <div className="flex gap-1.5">
                                {(FEAT_STAT_BONUSES[levelUpFeatId] || []).map(st => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => setLevelUpFeatStat(st)}
                                    className={`px-2.5 py-1 rounded-lg font-bold uppercase text-[10px] border ${
                                      (levelUpFeatStat || FEAT_STAT_BONUSES[levelUpFeatId][0]) === st
                                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                        : 'bg-slate-950 border-slate-700 text-slate-300'
                                    }`}
                                  >
                                    +1 {st}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Spellcaster: Learn New Cantrip / Spell on Level Up */}
              {SPELLCASTING_CONFIG[targetClass] && (() => {
                const db = SPELLS_55E_DB[targetClass] || { cantrips: [], spells: [] };
                const unlearnedCantrips = (db.cantrips || []).filter(c => !(char.cantrips || []).includes(c));
                const unlearnedSpells = (db.spells || []).filter(s => !(char.spells || []).includes(s));
                if (unlearnedCantrips.length === 0 && unlearnedSpells.length === 0) return null;
                return (
                  <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/40 space-y-2">
                    <div className="font-bold text-indigo-300 uppercase text-[10px]">
                      Spellcasting: Learn New Cantrip / Spell (Optional)
                    </div>
                    {unlearnedCantrips.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[10px] text-slate-400 block">Add Cantrip</span>
                        <select
                          value={levelUpNewCantrip}
                          onChange={e => setLevelUpNewCantrip(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs"
                        >
                          <option value="">-- None --</option>
                          {unlearnedCantrips.map(c => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    {unlearnedSpells.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[10px] text-slate-400 block">Add 1st-Level Spell</span>
                        <select
                          value={levelUpNewSpell}
                          onChange={e => setLevelUpNewSpell(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs"
                        >
                          <option value="">-- None --</option>
                          {unlearnedSpells.map(sp => (
                            <option key={sp} value={sp}>{sp}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                );
              })()}

              <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm">
                Confirm {targetClass} Lv.{nextClassLevel} (Total Lv.{nextLevel})
              </button>
            </form>
          </div>
        );
      })()}

      {/* Quick Edit Modal */}
      {showQuickEditModal && quickEditState && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={saveQuickEdit} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 w-full max-w-sm space-y-3 text-xs">
            <h3 className="font-bold text-amber-400 text-sm">Quick Edit Hero</h3>
            <input value={quickEditState.name} onChange={e => setQuickEditState(s => ({ ...s, name: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800" />
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">Level</span>
                <input type="number" min={1} max={20} value={quickEditState.level} onChange={e => {
                  const lvl = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                  setQuickEditState(s => ({ ...s, level: lvl, xp: XP_TABLE[lvl - 1] || 0 }));
                }} className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-800" />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">XP</span>
                <input type="number" min={0} value={quickEditState.xp} onChange={e => setQuickEditState(s => ({ ...s, xp: e.target.value }))} className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-800" />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">HP</span>
                <input type="number" min={0} value={quickEditState.hp} onChange={e => setQuickEditState(s => ({ ...s, hp: e.target.value }))} className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-800" />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">Gold</span>
                <input type="number" min={0} value={quickEditState.gold} onChange={e => setQuickEditState(s => ({ ...s, gold: e.target.value }))} className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-800" />
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {[100, 300, 1000].map(amt => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    addXp(amt);
                    setQuickEditState(s => ({ ...s, xp: (Number(s.xp) || 0) + amt }));
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-[10px]"
                >
                  +{amt} XP
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="submit" className="flex-1 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold">Save</button>
              <button type="button" onClick={() => setShowQuickEditModal(false)} className="px-3 py-2 rounded-xl bg-slate-800">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Long Rest Prepare Spells Modal */}
      {showPrepareSpellsModal && SPELLCASTING_CONFIG[char.charClass] && (() => {
        const cfg = SPELLCASTING_CONFIG[char.charClass];
        const db = SPELLS_55E_DB[char.charClass] || { cantrips: [], spells: [] };
        const currSpells = char.spells || [];
        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-indigo-500/50 rounded-2xl p-4 w-full max-w-md space-y-3 text-xs">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-black text-indigo-300">Prepare Spells ({char.charClass})</h3>
                  <p className="text-[11px] text-slate-400">
                    Swap prepared 1st-level spells ({currSpells.length}/{cfg.spells})
                  </p>
                </div>
                <button onClick={() => setShowPrepareSpellsModal(false)}><X className="w-5 h-5" /></button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {db.spells.map(sp => {
                  const picked = currSpells.includes(sp);
                  return (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => {
                        setCampaign(prev => {
                          const list = prev.character.spells || [];
                          if (list.includes(sp)) {
                            return { ...prev, character: { ...prev.character, spells: list.filter(x => x !== sp) } };
                          }
                          if (list.length >= cfg.spells) return prev;
                          return { ...prev, character: { ...prev.character, spells: [...list, sp] } };
                        });
                      }}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                        picked ? 'bg-indigo-500 text-white border-indigo-400' : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}
                    >
                      {picked ? '✓ ' : ''}{sp}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setShowPrepareSpellsModal(false)}
                className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black"
              >
                Done
              </button>
            </div>
          </div>
        );
      })()}

      {/* Hero Roster Modal */}
      {showRosterModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 w-full max-w-md max-h-[85vh] flex flex-col space-y-3">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-black text-amber-400">Hero Roster</h3>
                <p className="text-[11px] text-slate-400">
                  {pendingStoryForRoster ? 'Select a saved hero for your adventure' : 'Saved characters sync live across stories'}
                </p>
              </div>
              <button onClick={() => { setShowRosterModal(false); setSelectedRosterHero(null); }}><X className="w-5 h-5" /></button>
            </div>

            {selectedRosterHero ? (
              <div className="p-3 rounded-2xl bg-slate-950 border border-amber-500/50 space-y-3 text-xs">
                <div>
                  <div className="font-black text-amber-300 text-sm">{selectedRosterHero.name}</div>
                  <div className="text-slate-400">
                    Lv.{selectedRosterHero.level} {selectedRosterHero.ancestry} {selectedRosterHero.charClass}
                  </div>
                </div>
                <p className="text-slate-300">
                  This character has an unfinished campaign ({selectedRosterHero.activeCampaign?.title || 'Active Story'}). What would you like to do?
                </p>
                <div className="space-y-2">
                  <button
                    onClick={() => launchHeroContinue(selectedRosterHero)}
                    className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black"
                  >
                    Continue Current Campaign
                  </button>
                  <button
                    onClick={() => openReuseHeroBuilder(selectedRosterHero)}
                    className="w-full py-2.5 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-300 font-bold"
                  >
                    Start Over in New Book (Forfeit Prestige)
                  </button>
                  <button
                    onClick={() => setSelectedRosterHero(null)}
                    className="w-full py-2 rounded-xl bg-slate-800 text-slate-300"
                  >
                    Back to Roster
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-2">
                {roster.map(entry => (
                  <div key={entry.id} className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-100 truncate">{entry.name}</div>
                      <div className="text-[11px] text-slate-400">
                        Lv.{entry.level} {entry.ancestry} {entry.charClass}
                        {entry.inProgress && <span className="ml-1.5 text-amber-400 font-semibold">• In Progress</span>}
                      </div>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        onClick={() => entry.inProgress ? setSelectedRosterHero(entry) : launchHeroContinue(entry)}
                        className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold"
                      >
                        Select
                      </button>
                      <button
                        onClick={() => deleteRosterHero(entry.id)}
                        className="p-1.5 rounded-xl bg-slate-900 border border-slate-800 text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  onClick={() => { setShowRosterModal(false); setReusingHeroId(null); setScreen('builder'); }}
                  className="w-full py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-amber-300 font-bold text-xs flex items-center justify-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Create Another Character
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full-Screen JRPG / Wizardry Battle Encounter Modal */}
      {inBattle && !battleModalMinimized && (() => {
        const foes = mapTokens.filter(t => t.type === 'enemy');
        const equippedWeapon = (char.inventory || []).find(i => i.equipped && i.category === 'Weapon');
        const weaponRange = getWeaponRangeType(equippedWeapon);
        const heroSpells = [...(char.cantrips || []), ...(char.spells || [])];
        const latestAiMsg = [...(campaign.messages || [])].reverse().find(m => m.role === 'assistant');
        const partyList = [
          { id: 'hero', name: char.name, hp: char.hp, maxHp: char.maxHp, isHero: true, stats: char.stats },
          ...(companions || []).map(getRichCompanion).map(c => ({ id: c.id, name: c.name, hp: c.hp, maxHp: c.maxHp, isHero: false, stats: c.stats, skills: c.skills }))
        ];
        const hasEnemyFront = foes.some(f => (f.row || 'front') === 'front');
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-sm flex flex-col justify-between p-4">
            <style>{`
              @keyframes battleFlashIn {
                0% { opacity: 0; transform: scale(1.06); }
                30% { opacity: 1; transform: scale(0.99); }
                100% { opacity: 1; transform: scale(1); }
              }
            `}</style>
            <div
              className="flex-1 overflow-y-auto max-w-2xl w-full mx-auto space-y-3"
              style={{ animation: 'battleFlashIn 0.35s ease-out' }}
            >
              {/* Battle Banner */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-rose-500/40">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-rose-400">⚔️ 4-Row Phase Encounter (5.5e)</div>
                  <h2 className="text-lg font-black text-amber-300">{currentLocation.name || currentChapter}</h2>
                </div>
                <div className="flex gap-1.5">
                  {lastPartyCommands && (
                    <button
                      type="button"
                      onClick={() => { setPartyCommands(lastPartyCommands); showToast('Re-queued last round!'); }}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-[11px] font-bold text-amber-300"
                    >
                      Repeat [R]
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setBattleModalMinimized(true)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-[11px] font-bold text-slate-300"
                  >
                    Story
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInBattle(false); setBattleModalMinimized(false); setMapMode('world'); }}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-rose-500/40 text-[11px] font-bold text-rose-300"
                  >
                    End
                  </button>
                </div>
              </div>

              {/* 4-Row Formation Overview */}
              <div className="space-y-1.5 text-[11px]">
                <div className="p-2 rounded-xl bg-rose-950/35 border border-rose-500/30 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase text-rose-400 shrink-0">Enemy Back</span>
                  <div className="flex flex-wrap gap-1 justify-end">
                    {foes.filter(f => f.row === 'back').length > 0
                      ? foes.filter(f => f.row === 'back').map(f => (
                          <span key={f.id} className="px-2 py-0.5 rounded bg-rose-900/60 border border-rose-500/40 font-bold text-rose-200">{f.name}</span>
                        ))
                      : <span className="text-slate-500 italic">Empty</span>}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-rose-950/60 border border-rose-500/50 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase text-rose-300 shrink-0">Enemy Front</span>
                  <div className="flex flex-wrap gap-1 justify-end">
                    {foes.filter(f => (f.row || 'front') === 'front').length > 0
                      ? foes.filter(f => (f.row || 'front') === 'front').map(f => (
                          <span key={f.id} className="px-2 py-0.5 rounded bg-rose-600/80 border border-rose-400 font-bold text-white">{f.name}</span>
                        ))
                      : <span className="text-slate-400 italic">Hostile Forces</span>}
                  </div>
                </div>
              </div>

              {/* Latest Combat Beat */}
              {latestAiMsg && (
                <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-200 leading-relaxed max-h-32 overflow-y-auto whitespace-pre-wrap">
                  {renderStoryText(stripHiddenTags(latestAiMsg.text))}
                </div>
              )}

              {/* Party Status & 3-Slot Command Bar */}
              <div className="space-y-2">
                {partyList.map(member => {
                  const row = partyRows[member.id] || 'front';
                  const defaultAct = member.isHero && equippedWeapon ? `Weapon: ${equippedWeapon.name}` : 'Attack';
                  const cmd = partyCommands[member.id] || { action: defaultAct, target: foes[0]?.name || 'Foe 1', shift: 'Hold', stance: 'Normal' };
                  const hpPct = Math.max(0, Math.min(100, Math.round((member.hp / Math.max(1, member.maxHp)) * 100)));
                  const menu = combatSubMenu[member.id] || 'action';
                  const reaction = reactionPolicies[member.id] || 'Opportunity Attack';
                  const outOfReach = member.isHero && weaponRange === 'melee' && row === 'back' && hasEnemyFront;

                  return (
                    <div key={member.id} className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-slate-100">{member.name}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${row === 'front' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'}`}>
                            {row} Row
                          </span>
                          {row === 'back' && <span className="text-[9px] text-emerald-300 font-bold">+2 Cover</span>}
                        </div>
                        <span className="text-[11px] font-bold text-emerald-300">HP {member.hp}/{member.maxHp}</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                        <div className={`h-full transition-all ${hpPct > 50 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${hpPct}%` }} />
                      </div>

                      {/* 3-Slot Command Tabs */}
                      <div className="grid grid-cols-3 gap-1 text-[10px]">
                        {[
                          { id: 'action', label: 'Action' },
                          { id: 'tactics', label: 'Tactics (18)' },
                          { id: 'setup', label: 'Row / React' }
                        ].map(t => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setCombatSubMenu(prev => ({ ...prev, [member.id]: t.id }))}
                            className={`py-1 rounded-lg font-bold border ${menu === t.id ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-950 border-slate-800 text-slate-400'}`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>

                      {menu === 'action' && (
                        <div className="flex items-center gap-1.5">
                          <select
                            value={cmd.action}
                            onChange={e => setPartyCommands(prev => ({ ...prev, [member.id]: { ...cmd, action: e.target.value } }))}
                            className="flex-1 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px]"
                          >
                            {member.isHero && equippedWeapon && (
                              <option value={`Weapon: ${equippedWeapon.name}`}>
                                {equippedWeapon.name} ({equippedWeapon.dmg || '1d8'}{outOfReach ? ' • Out of 5ft' : ''})
                              </option>
                            )}
                            <option value="Attack">Attack (Basic)</option>
                            {member.isHero && char.charClass === 'Fighter' && (
                              <option value="Second Wind">Second Wind (Bonus Heal)</option>
                            )}
                            {member.isHero && heroSpells.map(sp => (
                              <option key={sp} value={`Spell: ${sp}`}>Spell: {sp}</option>
                            ))}
                            <option value="Dodge">Dodge (DIS incoming)</option>
                            <option value="Heal">First Aid (Medicine)</option>
                          </select>
                          <select
                            value={cmd.target}
                            onChange={e => setPartyCommands(prev => ({ ...prev, [member.id]: { ...cmd, target: e.target.value } }))}
                            className="w-28 px-1.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px]"
                          >
                            {foes.length > 0 ? foes.map(f => (
                              <option key={f.id} value={f.name}>{f.name}</option>
                            )) : (
                              <>
                                <option value="Foe 1">Foe 1</option>
                                <option value="Foe 2">Foe 2</option>
                              </>
                            )}
                          </select>
                        </div>
                      )}

                      {menu === 'tactics' && (
                        <select
                          value={cmd.action}
                          onChange={e => setPartyCommands(prev => ({ ...prev, [member.id]: { ...cmd, action: e.target.value } }))}
                          className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-amber-500/40 text-[11px]"
                        >
                          <option value="Skill: Shove / Pull | Athletics">Shove / Pull (Athletics {formatMod(getSkillMod('Athletics', member))})</option>
                          <option value="Skill: Grapple / Pin | Athletics">Grapple / Pin (Athletics {formatMod(getSkillMod('Athletics', member))})</option>
                          <option value="Skill: Tumble Shift | Acrobatics">Tumble Evade (Acrobatics {formatMod(getSkillMod('Acrobatics', member))})</option>
                          <option value="Skill: Hide | Stealth">Hide — Back Row (Stealth {formatMod(getSkillMod('Stealth', member))})</option>
                          <option value="Skill: Disarm | Sleight of Hand">Disarm / Steal (Sleight of Hand {formatMod(getSkillMod('Sleight of Hand', member))})</option>
                          <option value="Skill: Taunt | Intimidation">Taunt (Intimidation {formatMod(getSkillMod('Intimidation', member))})</option>
                          <option value="Skill: Feint | Deception">Feint (Deception {formatMod(getSkillMod('Deception', member))})</option>
                          <option value="Skill: Command Companion | Animal Handling">Command Companion (Animal Handling {formatMod(getSkillMod('Animal Handling', member))})</option>
                          <option value="Skill: Inspect Target | Perception">Inspect Target (Perception {formatMod(getSkillMod('Perception', member))})</option>
                          <option value="Skill: Recall Lore | Arcana">Recall Lore (Arcana {formatMod(getSkillMod('Arcana', member))})</option>
                          <option value="Skill: First Aid | Medicine">First Aid (Medicine {formatMod(getSkillMod('Medicine', member))})</option>
                        </select>
                      )}

                      {menu === 'setup' && (
                        <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                          <button
                            type="button"
                            onClick={() => setPartyCommands(prev => ({ ...prev, [member.id]: { ...cmd, shift: cmd.shift === 'Shift' ? 'Hold' : 'Shift' } }))}
                            className={`px-2 py-1 rounded-lg border font-bold ${cmd.shift === 'Shift' ? 'bg-sky-500 text-slate-950 border-sky-400' : 'bg-slate-950 border-slate-700 text-slate-300'}`}
                          >
                            {cmd.shift === 'Shift' ? 'Shift Row' : 'Hold Row'}
                          </button>
                          <select
                            value={cmd.stance || 'Normal'}
                            onChange={e => setPartyCommands(prev => ({ ...prev, [member.id]: { ...cmd, stance: e.target.value } }))}
                            className="px-1.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[10px]"
                          >
                            <option value="Normal">Stance: Normal</option>
                            <option value="GWM / SS (-5/+10)">GWM/SS (-5/+10)</option>
                            <option value="Reckless Attack">Reckless (ADV)</option>
                          </select>
                          <select
                            value={reaction}
                            onChange={e => setReactionPolicies(prev => ({ ...prev, [member.id]: e.target.value }))}
                            className="px-1.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[10px]"
                          >
                            <option value="Opportunity Attack">OA</option>
                            <option value="Shield (+5 AC)">Shield</option>
                            <option value="Sentinel">Sentinel</option>
                            <option value="Uncanny Dodge">Uncanny Dodge</option>
                            <option value="Counterspell">Counterspell</option>
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sticky Execute Action */}
            <div className="max-w-2xl w-full mx-auto pt-3">
              <button
                type="button"
                disabled={isSending}
                onClick={executeWizardryRound}
                className="w-full py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-black text-sm shadow-lg shadow-rose-500/25 disabled:opacity-50"
              >
                {isSending ? 'Resolving Round...' : '⚔️ Execute Full 5.5e Combat Round'}
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}