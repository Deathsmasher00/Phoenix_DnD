import React, { useState, useEffect, useRef } from 'react';

import {
  Sword, Shield, Dices, BookOpen, Save, Sparkles, Plus, Minus,
  Trash2, Check, X, Download, Upload, Settings, ChevronRight,
  Heart, Coins, Backpack, ScrollText, RotateCcw, Award, Edit3, Send,
  Mic, MicOff, Volume2, VolumeX, Users, Gift, Compass, GitBranch, BarChart3,
  Search, BookMarked, UserPlus, Zap
} from 'lucide-react';

// ============================================================
// INLINED COMBAT RULES (formerly src/combat/rules.js)
// ============================================================
/**
 * src/combat/rules.js
 * Pure 2024 5.5e combat math, dice expression parsing, weapon/spell ability scaling,
 * fighting styles (all 8), weapon masteries (all 8), conditions, and death saves.
 *
 * All functions are deterministic-friendly (accept an optional `rng` returning [0, 1))
 * so they can be unit-tested cleanly without globals.
 */

const calcMod = (score) => Math.floor(((score ?? 10) - 10) / 2);

const getProfBonus = (level) => Math.ceil((Math.max(1, level || 1)) / 4) + 1;
const getEchoAc = (level) => 14 + getProfBonus(level);

const rollDie = (sides, rng = Math.random) => {
  const s = Math.max(1, Math.floor(sides || 6));
  return Math.floor(rng() * s) + 1;
};

/**
 * Parses and rolls complex dice expressions supporting:
 * - multiple dice terms: "2d6 + 1d4"
 * - positive and negative flat modifiers: "1d8 + 3", "2d6 + 1d4 - 1", "1d6-2"
 * - plain flat numbers: "5", "-2"
 * - optional Great Weapon Fighting (reroll 1s and 2s once on weapon dice)
 *
 * Returns { total, min, max, rolls }.
 */
const rollDiceExprCore = (expr = '1d8', options = {}) => {
  const {
    rng = Math.random,
    rerollLow = false,       // GWF: reroll 1s and 2s once
    doubleDice = false,      // Critical hit: double dice count
    minimum = 0              // Floor for total damage (caller usually sets 1 for hits)
  } = options;

  const cleaned = String(expr || '1d8')
    .replace(/\b(slashing|piercing|bludgeoning|necrotic|cold|fire|radiant|psychic|lightning|thunder|poison|acid|force)\b/gi, '')
    .trim();

  // Tokenize signed terms like "+2d6", "-1d4", "+3", "-1"
  const tokenRegex = /([+-]?\s*(?:\d+d\d+|\d+))/gi;
  const matches = cleaned.match(tokenRegex);

  if (!matches || matches.length === 0) {
    const val = rollDie(8, rng);
    return { total: Math.max(minimum, val), min: 1, max: 8, rolls: [val] };
  }

  let total = 0;
  let minPossible = 0;
  let maxPossible = 0;
  const rolls = [];

  for (const rawToken of matches) {
    const token = rawToken.replace(/\s+/g, '');
    const sign = token.startsWith('-') ? -1 : 1;
    const body = token.replace(/^[+-]/, '');

    const dieMatch = body.match(/^(\d+)d(\d+)$/i);
    if (dieMatch) {
      const baseCount = Math.max(0, Number(dieMatch[1]) || 0);
      const sides = Math.max(1, Number(dieMatch[2]) || 6);
      const count = doubleDice && sign > 0 ? baseCount * 2 : baseCount;

      for (let i = 0; i < count; i++) {
        let r = rollDie(sides, rng);
        if (rerollLow && sides >= 3 && (r === 1 || r === 2)) {
          r = rollDie(sides, rng);
        }
        rolls.push(sign * r);
        total += sign * r;
      }
      minPossible += sign > 0 ? count * 1 : -count * sides;
      maxPossible += sign > 0 ? count * sides : -count * 1;
    } else {
      const flat = Number(body) || 0;
      total += sign * flat;
      minPossible += sign * flat;
      maxPossible += sign * flat;
    }
  }

  return {
    total: Math.max(minimum, total),
    min: minPossible,
    max: maxPossible,
    rolls
  };
};

/**
 * Class-specific spellcasting ability matching CLASSES_DB in src/App.jsx.
 */
const CLASS_SPELLCASTING_ABILITY = {
  Bard: 'cha',
  Cleric: 'wis',
  Druid: 'wis',
  Paladin: 'cha',
  Ranger: 'wis',
  Sorcerer: 'cha',
  Warlock: 'cha',
  Wizard: 'int',
  // Half/third/non-casters fallback sensibly
  Fighter: 'int',
  Rogue: 'int',
  Monk: 'wis',
  Barbarian: 'con'
};

const getSpellcastingAbility = (charClass) => {
  if (!charClass) return 'wis';
  return CLASS_SPELLCASTING_ABILITY[charClass] || 'wis';
};

const getSpellcastingMod = (actor) => {
  const ability = actor?.spellcastingAbility || getSpellcastingAbility(actor?.charClass || actor?.role);
  const score = actor?.stats?.[ability] ?? 10;
  return calcMod(score);
};

/**
 * Class-based tactical skill table (11 complete, grounded options — fixes the "Tactics (18)" mismatch).
 */
const TACTICAL_ACTIONS = [
  { id: 'shove', label: 'Shove Back', skill: 'Athletics', effect: 'push_or_prone', summary: 'forces the foe off-balance or back a step' },
  { id: 'grapple', label: 'Grapple / Pin', skill: 'Athletics', effect: 'restrained', summary: 'pins the foe in place' },
  { id: 'tumble', label: 'Tumble Evade', skill: 'Acrobatics', effect: 'dodge', summary: 'slips clear of incoming strikes' },
  { id: 'hide', label: 'Fade Into Cover', skill: 'Stealth', effect: 'hidden', summary: 'slips out of sight to set up an ambush' },
  { id: 'disarm', label: 'Disarm / Snatch', skill: 'Sleight of Hand', effect: 'sapped', summary: 'throws off the foe’s weapon grip' },
  { id: 'taunt', label: 'Draw Attention', skill: 'Intimidation', effect: 'frightened', summary: 'rattles the foe’s nerve' },
  { id: 'feint', label: 'Feint Opening', skill: 'Deception', effect: 'vexed', summary: 'baits the foe into dropping their guard' },
  { id: 'inspect', label: 'Read Weakness', skill: 'Insight', effect: 'vexed', summary: 'spots a gap in the foe’s defense' },
  { id: 'lore', label: 'Recall Lore', skill: 'Arcana', effect: 'vexed', summary: 'identifies a telling vulnerability' },
  { id: 'first_aid', label: 'Field First Aid', skill: 'Medicine', effect: 'heal_small', summary: 'patches wounds mid-skirmish' },
  { id: 'command', label: 'Rally Ally', skill: 'Persuasion', effect: 'rally', summary: 'steadies a companion for the next exchange' }
];

const SKILL_ABILITY_MAP = {
  Athletics: 'str',
  Acrobatics: 'dex',
  'Sleight of Hand': 'dex',
  Stealth: 'dex',
  Arcana: 'int',
  History: 'int',
  Investigation: 'int',
  Nature: 'int',
  Religion: 'int',
  'Animal Handling': 'wis',
  Insight: 'wis',
  Medicine: 'wis',
  Perception: 'wis',
  Survival: 'wis',
  Deception: 'cha',
  Intimidation: 'cha',
  Performance: 'cha',
  Persuasion: 'cha'
};

const getActorSkillProfLevel = (skillName, actor, fallbackSkillRanks = {}) => {
  const rank = Math.max(
    Number(actor?.skillRanks?.[skillName] || 0),
    Number(fallbackSkillRanks?.[skillName] || 0)
  );
  if ((actor?.rogueExpertise || []).includes(skillName) || rank >= 2) return 'expert';
  if ((actor?.skills || []).includes(skillName) || rank >= 1) return 'proficient';
  return 'none';
};

const getSkillModCore = (skillName, actor, fallbackSkillRanks = {}) => {
  const stats = actor?.stats || {};
  const level = actor?.level || 1;
  const pb = getProfBonus(level);
  const abKey = SKILL_ABILITY_MAP[skillName] || 'wis';
  const base = calcMod(stats[abKey] ?? 10);
  const profLevel = getActorSkillProfLevel(skillName, actor, fallbackSkillRanks);
  return base + (profLevel === 'expert' ? pb * 2 : profLevel === 'proficient' ? pb : 0);
};

/**
 * Infers weapon properties (rangeType, ability, twoHanded, light, reach, masteryKey)
 * cleanly from existing GEAR_CATALOG items in src/App.jsx even when optional fields are omitted.
 */
const getWeaponProperties = (weapon) => {
  if (!weapon) {
    return {
      rangeType: 'melee',
      ability: 'str',
      twoHanded: false,
      versatile: false,
      light: false,
      reachFt: 5,
      dmg: '1d4 bludgeoning',
      masteryKey: null
    };
  }

  const name = String(weapon.name || '').toLowerCase();
  const masteryRaw = String(weapon.mastery || '').toLowerCase();

  // Range classification
  let rangeType = weapon.rangeType || 'melee';
  if (!weapon.rangeType) {
    if (/bow|crossbow|sling|dart|blowgun/.test(name)) rangeType = 'ranged';
    else if (/halberd|glaive|pike|lance|whip/.test(name)) rangeType = 'reach';
  }

  // Ability scaling (fixes the old Math.max(strMod, dexMod) shortcut)
  let ability = weapon.ability;
  if (!ability) {
    if (rangeType === 'ranged' && !/javelin|handaxe|spear|dagger|light hammer|trident/.test(name)) {
      ability = 'dex';
    } else if (/rapier|dagger|knife|scimitar|shortsword|whip/.test(name) && !/greatsword|greataxe|maul/.test(name)) {
      ability = 'finesse';
    } else {
      ability = 'str';
    }
  }

  const twoHanded = Boolean(
    weapon.twoHanded ?? /greatsword|greataxe|maul|halberd|glaive|pike|longbow|heavy crossbow|2h/.test(name)
  );
  const versatile = Boolean(
    weapon.versatile ?? /longsword|battleaxe|warhammer|quarterstaff|spear|trident/.test(name)
  );
  const light = Boolean(
    weapon.light ?? /dagger|shortsword|scimitar|handaxe|sickle|light hammer|nick/.test(name)
  );
  const reachFt = weapon.reachFt ?? (rangeType === 'ranged' ? 60 : rangeType === 'reach' ? 10 : 5);

  const masteryMatch = masteryRaw.match(/^(sap|vex|graze|topple|push|cleave|slow|nick)\b/i);
  const masteryKey = weapon.masteryKey || (masteryMatch ? masteryMatch[1].toLowerCase() : null);

  return {
    rangeType,
    ability,
    twoHanded,
    versatile,
    light,
    reachFt,
    dmg: weapon.dmg || '1d8',
    masteryKey
  };
};

const getActorSubclasses = (actor) => {
  const list = [];
  if (actor?.subclass) list.push(String(actor.subclass));
  if (actor?.subclasses && typeof actor.subclasses === 'object') {
    Object.values(actor.subclasses).forEach((s) => { if (s) list.push(String(s)); });
  }
  return list.map((s) => s.toLowerCase());
};

const hasSubclass = (actor, name) => {
  const needle = String(name || '').toLowerCase();
  return getActorSubclasses(actor).some((s) => s.includes(needle));
};

const getWeaponDamageType = (weapon, dmgExpr = '') => {
  const raw = String(dmgExpr || weapon?.dmg || '').toLowerCase();
  if (/pierc/.test(raw)) return 'piercing';
  if (/bludg/.test(raw)) return 'bludgeoning';
  if (/slash/.test(raw)) return 'slashing';
  const nm = String(weapon?.name || '').toLowerCase();
  if (/mace|hammer|maul|club|staff|flail|sling/.test(nm)) return 'bludgeoning';
  if (/bow|crossbow|dart|rapier|dagger|knife|spear|trident|pike|lance|sting/.test(nm)) return 'piercing';
  return 'slashing';
};

const getWeaponAbilityInfo = (weapon, actor) => {
  const stats = actor?.stats || {};
  const strMod = calcMod(stats.str ?? 10);
  const dexMod = calcMod(stats.dex ?? 10);
  const chaMod = calcMod(stats.cha ?? 10);
  const props = getWeaponProperties(weapon);

  let label = 'STR';
  let mod = strMod;
  if (props.ability === 'dex') {
    label = 'DEX';
    mod = dexMod;
  } else if (props.ability === 'finesse') {
    if (dexMod >= strMod) { label = 'DEX'; mod = dexMod; }
    else { label = 'STR'; mod = strMod; }
  }
  // The Hexblade (Warlock): use CHA for weapon attack & damage when higher than STR/DEX
  if (hasSubclass(actor, 'hexblade') && chaMod > mod) {
    label = 'CHA';
    mod = chaMod;
  }
  return { label, mod };
};

const getWeaponAbilityMod = (weapon, actor) => getWeaponAbilityInfo(weapon, actor).mod;

const getDraconicHpBonus = (level = 1, charClass = '', subclass = '') => {
  const isDraconic = String(subclass || '').toLowerCase().includes('draconic');
  if (!isDraconic) return 0;
  return Math.max(0, Number(level) || 0);
};

/**
 * Pure AC calculator compatible with campaign.character.inventory and companion objects.
 */
const getItemMagicBonus = (item) => {
  if (!item) return 0;
  if (typeof item.magicBonus === 'number') return item.magicBonus;
  const m = String(item.name || '').match(/\+(\d+)\b/);
  return m ? Number(m[1]) : 0;
};

const getActorFeats = (actor) =>
  (actor?.feats || []).map((f) => String(f || '').toLowerCase());

const calculateActorAC = (actor, coverBonus = 0) => {
  if (!actor) return 10;
  const inventory = actor.inventory || actor.gear || [];
  const equippedItems = inventory.filter((i) => i && typeof i === 'object' && i.equipped);
  const equippedArmor = equippedItems.find((i) => i.category === 'Armor' && (!i.slot || i.slot === 'armor'));
  const equippedShield = equippedItems.find((i) => i.category === 'Shield' || i.slot === 'shield');
  const equippedWeapons = equippedItems.filter((i) => i.category === 'Weapon');

  if (!equippedArmor && !equippedShield && typeof actor.ac === 'number' && !actor.isHero) {
    return actor.ac + (coverBonus || 0);
  }

  const dexMod = calcMod(actor.stats?.dex ?? 10);
  const conMod = calcMod(actor.stats?.con ?? 10);
  const wisMod = calcMod(actor.stats?.wis ?? 10);

  let ac;
  if (equippedArmor) {
    const armorMagic = typeof equippedArmor.bonusAc === 'number' ? equippedArmor.bonusAc : getItemMagicBonus(equippedArmor);
    ac = (typeof equippedArmor.baseAc === 'number' ? equippedArmor.baseAc : 10) + Math.min(dexMod, equippedArmor.dexCap ?? 10) + armorMagic;
  } else if (actor.charClass === 'Barbarian' && !equippedShield) {
    ac = 10 + dexMod + conMod;
  } else if (actor.charClass === 'Barbarian') {
    ac = 10 + dexMod + conMod;
  } else if (actor.charClass === 'Monk' && !equippedShield) {
    ac = 10 + dexMod + wisMod;
  } else if (hasSubclass(actor, 'draconic')) {
    ac = 13 + dexMod;
  } else {
    ac = 10 + dexMod;
  }

  if (equippedShield) {
    const shieldMagic = typeof equippedShield.bonusAc === 'number' ? equippedShield.bonusAc : getItemMagicBonus(equippedShield);
    ac += (equippedShield.acBonus || 2) + shieldMagic;
  }

  // Misc equipped AC bonuses (Ring/Cloak of Protection, Bracers, etc.)
  for (const item of equippedItems) {
    if (item === equippedArmor || item === equippedShield) continue;
    if (typeof item.bonusAc === 'number') ac += item.bonusAc;
    else if (typeof item.acBonus === 'number' && item.acBonus > 0) ac += item.acBonus;
  }

  if (equippedArmor && actor.fightingStyle === 'Defense') ac += 1;

  // Dual Wielder feat: +1 AC while wielding two weapons
  const feats = getActorFeats(actor);
  if (feats.some((f) => f.includes('dual_wielder') || f.includes('dual wielder')) && equippedWeapons.length >= 2) {
    ac += 1;
  }

  const pAc = Number(actor?.prestigeAcBonus) || 0;
  return ac + pAc + (coverBonus || 0);
};

/**
 * Parses BESTIARY `atk` strings like "+7 (2d6+4)" or "+8 (1d8+4 + necrotic)" or "+6 (psychic drain)".
 */
const parseBestiaryAttack = (atkStr = '+4 (1d6+2)') => {
  const s = String(atkStr || '+4 (1d6+2)');
  const hitMatch = s.match(/([+-]\d+)/);
  const dmgMatch = s.match(/\(([^)]+)\)/);
  const hitBonus = hitMatch ? Number(hitMatch[1]) : 4;
  let dmgExpr = dmgMatch ? dmgMatch[1].trim() : '1d6+2';
  // If a bestiary entry has descriptive-only damage like "psychic drain", default to a fair 1d8+2
  if (!/\d+d\d+/i.test(dmgExpr)) {
    dmgExpr = '1d8+2';
  }
  return { hitBonus, dmgExpr };
};

/**
 * Second Wind resource rules (2024 5.5e Fighter: 2 uses at L1-3, 3 at L4-9, 4 at L10+).
 * Returns 0 for non-Fighters unless explicitly granted.
 */
const getMaxSecondWindUses = (actor) => {
  if (!actor) return 0;
  if (actor.charClass !== 'Fighter' && actor.role !== 'Fighter') return 0;
  const lvl = actor.level || 1;
  if (lvl >= 10) return 4;
  if (lvl >= 4) return 3;
  return 2;
};

/**
 * Action Surge resource rules (2024 5.5e Fighter: 1 use at L2-16, 2 at L17+).
 */
const getMaxActionSurgeUses = (actor) => {
  if (!actor) return 0;
  if (actor.charClass !== 'Fighter' && actor.role !== 'Fighter') return 0;
  const lvl = actor.level || 1;
  if (lvl < 2) return 0;
  return lvl >= 17 ? 2 : 1;
};

/**
 * Rage resource rules (2024 5.5e Barbarian: 2 L1-2, 3 L3-5, 4 L6-11, 5 L12-16, 6 L17+).
 */
const getMaxRageUses = (actor) => {
  if (!actor) return 0;
  if (actor.charClass !== 'Barbarian' && actor.role !== 'Barbarian') return 0;
  const lvl = actor.level || 1;
  if (lvl >= 17) return 6;
  if (lvl >= 12) return 5;
  if (lvl >= 6) return 4;
  if (lvl >= 3) return 3;
  return 2;
};

// === TIER 2 SUBCLASS / CLASS RESOURCE HELPERS ===
const getMaxUnleashUses = (actor) => {
  if (!actor || !hasSubclass(actor, 'echo knight') || (actor.level || 1) < 3) return 0;
  return Math.max(1, calcMod(actor.stats?.con ?? 10));
};

const getMaxSuperiorityDice = (actor) => {
  if (!actor || !hasSubclass(actor, 'battle master') || (actor.level || 1) < 3) return 0;
  return 4;
};

const getSuperiorityDieSides = (actor) => {
  const lvl = actor?.level || 1;
  return lvl >= 18 ? 12 : lvl >= 10 ? 10 : 8;
};

const getMaxBardicUses = (actor) => {
  if (!actor || (actor.charClass !== 'Bard' && actor.role !== 'Bard')) return 0;
  return Math.max(1, calcMod(actor.stats?.cha ?? 10));
};

const getBardicDieSides = (actor) => {
  const lvl = actor?.level || 1;
  return lvl >= 15 ? 12 : lvl >= 10 ? 10 : lvl >= 5 ? 8 : 6;
};

const getMaxChannelUses = (actor) => {
  if (!actor || (actor.charClass !== 'Cleric' && actor.role !== 'Cleric')) return 0;
  const lvl = actor.level || 1;
  if (lvl < 2) return 0;
  return lvl >= 18 ? 3 : lvl >= 6 ? 2 : 1;
};

const getMaxWildShapeUses = (actor) => {
  if (!actor || (actor.charClass !== 'Druid' && actor.role !== 'Druid')) return 0;
  return (actor.level || 1) >= 2 ? 2 : 0;
};

const getWildShapeFormStats = (actor) => {
  const lvl = actor?.level || 1;
  const isMoon = hasSubclass(actor, 'circle of the moon') || hasSubclass(actor, 'moon');
  if (isMoon) {
    return { name: 'Cave Bear', hp: Math.max(30, lvl * 6 + 6), ac: 13, dmg: '2d6 slashing', str: 20 };
  }
  return { name: 'Dire Wolf', hp: Math.max(16, lvl * 4 + 4), ac: 14, dmg: '2d4 piercing', str: 17 };
};

const isUndeadOrFiend = (enemy) => {
  if (!enemy) return false;
  const blob = `${enemy.name || ''} ${enemy.type || ''} ${Array.isArray(enemy.traits) ? enemy.traits.join(' ') : (enemy.traits || '')}`.toLowerCase();
  return /undead|skeleton|zombie|ghoul|wraith|ghost|lich|vampire|dementor|fiend|demon|devil|imp|specter|shadow/.test(blob);
};

const COMBAT_WIRED_FEATS = new Set([
  'alert', 'dual_wielder', 'dual wielder', 'crossbow_expert', 'crossbow expert',
  'heavy_armor_master', 'heavy armor master', 'great_weapon_master', 'great weapon master',
  'sharpshooter', 'elven_accuracy', 'elven accuracy', 'savage_attacker', 'savage attacker',
  'piercer', 'crusher', 'slasher', 'sentinel', 'lucky', 'elemental_adept', 'elemental adept'
]);
const REST_SHEET_WIRED_FEATS = new Set([
  'tough', 'mobile', 'observant', 'durable', 'chef', 'inspiring_leader', 'inspiring leader',
  'healer', 'war_caster', 'war caster', 'mage_slayer', 'mage slayer'
]);
const COMBAT_WIRED_SUBCLASSES = ['echo knight', 'battle master', 'champion', 'assassin', 'gloom stalker', 'draconic bloodline', 'hexblade', 'circle of the moon'];

const getFeatWiringStatus = (featNameOrId) => {
  const key = String(featNameOrId || '').trim().toLowerCase();
  if (COMBAT_WIRED_FEATS.has(key) || [...COMBAT_WIRED_FEATS].some((k) => key.includes(k))) return 'Combat Wired';
  if (REST_SHEET_WIRED_FEATS.has(key) || [...REST_SHEET_WIRED_FEATS].some((k) => key.includes(k))) return 'Rest / Sheet Wired';
  return 'Story / DM Guided';
};

const getSubclassWiringStatus = (subclassName) => {
  const key = String(subclassName || '').trim().toLowerCase();
  if (!key) return 'Story / DM Guided';
  return COMBAT_WIRED_SUBCLASSES.some((k) => key.includes(k)) ? 'Combat Wired' : 'Story / DM Guided';
};

const getMaxLuckPoints = (actor) => {
  const feats = getActorFeats(actor);
  return feats.some((f) => f === 'lucky' || f.includes('lucky')) ? 3 : 0;
};

const buildActivePerksContext = (actor, featsDb = [], extraFeats = []) => {
  if (!actor) return '';
  const allFeats = [...new Set([...(actor.feats || []), ...(extraFeats || [])])].filter(Boolean);
  const lines = [];
  if (actor.subclass) {
    lines.push(`- Subclass (${actor.charClass || 'Hero'}): ${actor.subclass} [${getSubclassWiringStatus(actor.subclass)}]`);
  }
  allFeats.forEach((ft) => {
    const fObj = (featsDb || []).find((f) => f.name.toLowerCase() === String(ft).toLowerCase() || f.id === String(ft).toLowerCase());
    const label = fObj?.name || ft;
    const desc = fObj?.bonus ? `: ${fObj.bonus}` : '';
    lines.push(`- Feat — ${label} [${getFeatWiringStatus(label)}]${desc}`);
  });
  if (lines.length === 0) return '';
  return `ACTIVE FEATS & PERKS TO HONOR:\n${lines.join('\n')}\n- Weave these acquired feats and subclass traits naturally into clues, dialogue, stealth, traps, magic, and story outcomes (never invent unacquired perks, and never expose dice/rolls/AC numbers during combat narration).`;
};

const FULL_CASTER_SLOTS = {
  1: [2], 2: [3], 3: [4, 2], 4: [4, 3], 5: [4, 3, 2],
  6: [4, 3, 3], 7: [4, 3, 3, 1], 8: [4, 3, 3, 2], 9: [4, 3, 3, 3, 1], 10: [4, 3, 3, 3, 2],
  11: [4, 3, 3, 3, 2, 1], 12: [4, 3, 3, 3, 2, 1], 13: [4, 3, 3, 3, 2, 1, 1], 14: [4, 3, 3, 3, 2, 1, 1],
  15: [4, 3, 3, 3, 2, 1, 1, 1], 16: [4, 3, 3, 3, 2, 1, 1, 1], 17: [4, 3, 3, 3, 2, 1, 1, 1, 1],
  18: [4, 3, 3, 3, 3, 1, 1, 1, 1], 19: [4, 3, 3, 3, 3, 2, 1, 1, 1], 20: [4, 3, 3, 3, 3, 2, 2, 1, 1]
};

const getSpellSlotsForLevel = (charClass, level = 1) => {
  const cls = String(charClass || '').toLowerCase();
  const lvl = Math.max(1, Math.min(20, Number(level) || 1));
  let effLvl = 0;
  if (['bard', 'cleric', 'druid', 'sorcerer', 'wizard'].includes(cls)) effLvl = lvl;
  else if (['paladin', 'ranger'].includes(cls)) effLvl = Math.ceil(lvl / 2);
  else if (cls === 'warlock') {
    const slotLvl = lvl >= 9 ? 5 : lvl >= 7 ? 4 : lvl >= 5 ? 3 : lvl >= 3 ? 2 : 1;
    const count = lvl >= 17 ? 4 : lvl >= 11 ? 3 : lvl >= 2 ? 2 : 1;
    return { [slotLvl]: { used: 0, max: count } };
  }
  if (effLvl <= 0) return {};
  const arr = FULL_CASTER_SLOTS[effLvl] || [];
  const out = {};
  arr.forEach((max, idx) => { out[idx + 1] = { used: 0, max }; });
  return out;
};

const getLowestAvailableSlot = (spellSlots = {}) => {
  const levels = Object.keys(spellSlots).map(Number).filter((n) => n >= 1).sort((a, b) => a - b);
  for (const lvl of levels) {
    const s = spellSlots[lvl];
    if (s && (s.used || 0) < (s.max || 0)) return lvl;
  }
  return 0;
};

/**
 * Checks whether an actor can cast a spell of a given level, returning { ok, slotLevel }.
 * Level 0 (cantrips) are always allowed.
 */
const canCastSpell = (spellSlots = {}, spellLevel = 0) => {
  const lvl = Math.max(0, Number(spellLevel) || 0);
  if (lvl === 0) return { ok: true, slotLevel: 0 };
  const slot = spellSlots[lvl];
  if (slot && (slot.used || 0) < (slot.max || 0)) {
    return { ok: true, slotLevel: lvl };
  }
  return { ok: false, slotLevel: lvl };
};

const spendSpellSlot = (spellSlots = {}, spellLevel = 0) => {
  const lvl = Math.max(0, Number(spellLevel) || 0);
  if (lvl === 0) return spellSlots;
  const slot = spellSlots[lvl];
  if (!slot || (slot.used || 0) >= (slot.max || 0)) return spellSlots;
  return {
    ...spellSlots,
    [lvl]: { ...slot, used: (slot.used || 0) + 1 }
  };
};

/**
 * Active condition helpers. Each condition entry:
 * { id, name, targetId, sourceId, rounds } (rounds: remaining turns, -1 for permanent until cleared)
 */
const CONDITION_LABELS = {
  prone: 'knocked prone',
  poisoned: 'poisoned',
  restrained: 'pinned down',
  frightened: 'shaken',
  sapped: 'thrown off balance',
  vexed: 'exposed',
  slowed: 'slowed',
  pinned: 'pinned in place',
  crushed: 'staggered wide open',
  inspired: 'inspired',
  riposte: 'poised to counter',
  dodge: 'on guard',
  hidden: 'hidden from view',
  blinded: 'blinded',
  bless: 'blessed',
  bane: 'hexed',
  raging: 'raging',
  stabilized: 'stabilized',
  unconscious: 'unconscious'
};

const hasCondition = (conditions = [], targetId, name) =>
  conditions.some((c) => c.targetId === targetId && c.name === name && c.rounds !== 0);

const addCondition = (conditions = [], { targetId, name, rounds = 1, sourceId = null }) => {
  const filtered = conditions.filter((c) => !(c.targetId === targetId && c.name === name));
  return [...filtered, { id: `${targetId}:${name}`, targetId, name, rounds, sourceId }];
};

const consumeCondition = (conditions = [], targetId, name) =>
  conditions.filter((c) => !(c.targetId === targetId && c.name === name));

const tickConditions = (conditions = [], targetId) => {
  const expired = [];
  const next = [];
  for (const c of conditions) {
    if (c.targetId !== targetId || c.rounds === -1) {
      next.push(c);
      continue;
    }
    const remaining = c.rounds - 1;
    if (remaining <= 0) expired.push(c);
    else next.push({ ...c, rounds: remaining });
  }
  return { next, expired };
};

/**
 * Hidden d20 resolver respecting advantage / disadvantage cancellation.
 */
const rollD20Check = ({ adv = false, dis = false, elvenAccuracy = false, rng = Math.random } = {}) => {
  if (adv && !dis) {
    const r1 = rollDie(20, rng);
    const r2 = rollDie(20, rng);
    if (elvenAccuracy) return Math.max(r1, r2, rollDie(20, rng));
    return Math.max(r1, r2);
  }
  if (dis && !adv) return Math.min(rollDie(20, rng), rollDie(20, rng));
  return rollDie(20, rng);
};

/**
 * Resolves a single attack silently under the hood, applying:
 * - Weapon-property ability scaling
 * - Fighting Styles: Archery (+2 hit ranged), Dueling (+2 dmg 1H melee),
 *   Great Weapon Fighting (reroll 1s & 2s on 2H/versatile), Two-Weapon Fighting (offhand mod),
 *   Blind Fighting (ignores hidden/obscured penalty)
 * - Weapon Masteries: Sap, Vex, Graze, Topple, Push, Cleave, Slow, Nick
 * - Active conditions (Prone, Poisoned, Restrained, Frightened, Sapped, Vexed, Dodge, Hidden)
 */
const resolveAttackRoll = ({
  attacker,
  defender,
  weapon = null,
  isOffhand = false,
  piercerAvailable = true,
  attackerHitBonusOverride = null,
  attackerDmgExprOverride = null,
  attackerRow = 'front',
  defenderRow = 'front',
  hasEnemyInFront = false,
  coverBonus = 0,
  stance = 'Normal',
  conditions = [],
  roundNumber = 1,
  targetHasNotActed = false,
  luckAvailable = 0,
  rng = Math.random
}) => {
  const props = getWeaponProperties(weapon);
  const atkLevel = attacker?.level || 1;
  const pb = getProfBonus(atkLevel);
  const style = attacker?.fightingStyle || '';
  const atkInv = attacker?.inventory || attacker?.gear || [];
  const equippedMeleeWeapons = atkInv.filter(
    (i) => i && typeof i === 'object' && i.equipped && i.category === 'Weapon' && getWeaponProperties(i).rangeType !== 'ranged'
  );
  const isDualWielding = equippedMeleeWeapons.length >= 2;
  const atkFeats = getActorFeats(attacker);
  const defFeats = getActorFeats(defender);

  // Weapon magic / custom bonuses (+1/+2/+3 in name, or explicit bonusAtk/bonusDmg/magicBonus)
  const wMagic = getItemMagicBonus(weapon);
  const wBonusAtk = typeof weapon?.bonusAtk === 'number' ? weapon.bonusAtk : wMagic;
  const wBonusDmg = typeof weapon?.bonusDmg === 'number' ? weapon.bonusDmg : wMagic;

  const abilityInfo = getWeaponAbilityInfo(weapon, attacker);
  let abilityMod = abilityInfo.mod;
  const pAtk = Number(attacker?.prestigeAtkBonus) || 0;
  const pDmg = Number(attacker?.prestigeDmgBonus) || 0;
  let hitBonus = (attackerHitBonusOverride !== null ? attackerHitBonusOverride : abilityMod + pb + wBonusAtk) + pAtk;
  let dmgBonus = (attackerHitBonusOverride !== null ? 0 : abilityMod + wBonusDmg) + pDmg;
  const dmgExpr = attackerDmgExprOverride || props.dmg;

  // Bless (+1d4 to hit) / Bane (-1d4 to hit) / Bardic Inspiration
  if (hasCondition(conditions, attacker?.id, 'bless')) hitBonus += rollDie(4, rng);
  if (hasCondition(conditions, attacker?.id, 'bane')) hitBonus -= rollDie(4, rng);
  if (hasCondition(conditions, attacker?.id, 'inspired')) hitBonus += rollDie(getBardicDieSides(attacker), rng);

  // Fighting Style bonuses (Dueling works WITH a shield; only blocked by 2H or dual-wielding)
  if (attackerHitBonusOverride === null) {
    if (style === 'Archery' && props.rangeType === 'ranged') hitBonus += 2;
    if (style === 'Dueling' && props.rangeType !== 'ranged' && !props.twoHanded && !isDualWielding) dmgBonus += 2;
    if (isOffhand && style !== 'Two-Weapon Fighting') dmgBonus = Math.min(0, dmgBonus);
  }

  // Barbarian Rage bonus melee damage (+2 L1-8, +3 L9-15, +4 L16+)
  const isRaging = hasCondition(conditions, attacker?.id, 'raging') || (attacker?.charClass === 'Barbarian' && stance === 'Reckless Attack');
  if (attackerHitBonusOverride === null && isRaging && props.rangeType !== 'ranged') {
    dmgBonus += atkLevel >= 16 ? 4 : atkLevel >= 9 ? 3 : 2;
  }

  // Heroic Resolve: temporary surge (+2 attack, +3 damage)
  if (hasCondition(conditions, attacker?.id, 'resolve')) {
    hitBonus += 2;
    dmgBonus += 3;
  }

  // Optional stance modifiers (GWM / SS)
  if (stance === 'GWM / SS (-5/+10)') {
    hitBonus -= 5;
    dmgBonus += 10;
  }

  // Advantage / Disadvantage sources
  const isBlindFighter = style === 'Blind Fighting';
  const defHasAlert = defFeats.some((f) => f.includes('alert'));
  const hasCrossbowExpert = atkFeats.some((f) => f.includes('crossbow_expert') || f.includes('crossbow expert'));

  const isAssassinR1 = attackerHitBonusOverride === null && hasSubclass(attacker, 'assassin') && roundNumber === 1 && targetHasNotActed;
  const adv =
    stance === 'Reckless Attack' ||
    isAssassinR1 ||
    (hasCondition(conditions, defender?.id, 'prone') && props.rangeType !== 'ranged') ||
    hasCondition(conditions, defender?.id, 'restrained') ||
    hasCondition(conditions, defender?.id, 'unconscious') ||
    hasCondition(conditions, defender?.id, 'vexed') ||
    hasCondition(conditions, defender?.id, 'crushed') ||
    hasCondition(conditions, defender?.id, 'blinded') ||
    (hasCondition(conditions, attacker?.id, 'hidden') && !defHasAlert);

  const dis =
    (props.rangeType === 'ranged' && attackerRow === 'front' && hasEnemyInFront && !hasCrossbowExpert) ||
    (hasCondition(conditions, defender?.id, 'prone') && props.rangeType === 'ranged') ||
    hasCondition(conditions, attacker?.id, 'poisoned') ||
    hasCondition(conditions, attacker?.id, 'restrained') ||
    hasCondition(conditions, attacker?.id, 'frightened') ||
    hasCondition(conditions, attacker?.id, 'blinded') ||
    hasCondition(conditions, attacker?.id, 'sapped') ||
    hasCondition(conditions, defender?.id, 'dodge') ||
    (hasCondition(conditions, defender?.id, 'hidden') && !isBlindFighter);

  const hasElvenAcc = atkFeats.some((f) => f.includes('elven_accuracy') || f.includes('elven accuracy'));
  const hasSavageAttacker = atkFeats.some((f) => f.includes('savage_attacker') || f.includes('savage attacker'));
  const hasPiercer = atkFeats.some((f) => f.includes('piercer'));
  const hasCrusher = atkFeats.some((f) => f.includes('crusher'));
  const hasSlasher = atkFeats.some((f) => f.includes('slasher'));
  const hasSentinel = atkFeats.some((f) => f.includes('sentinel'));
  const hasSharpshooter = atkFeats.some((f) => f.includes('sharpshooter') || f === 'ss');
  const hasGWM = atkFeats.some((f) => f.includes('great_weapon_master') || f.includes('great weapon master') || f === 'gwm');
  const dmgType = getWeaponDamageType(weapon, dmgExpr);

  // Elven Accuracy: roll 3 d20s on advantage using DEX, INT, WIS, or CHA
  const useElvenAcc = hasElvenAcc && adv && !dis && (
    attackerHitBonusOverride !== null || ['DEX', 'CHA'].includes(abilityInfo.label)
  );
  const d20 = rollD20Check({ adv, dis, elvenAccuracy: useElvenAcc, rng });

  // Champion (Fighter): crit on 19-20 (18-20 at L15+)
  const critThreshold = hasSubclass(attacker, 'champion') ? (atkLevel >= 15 ? 18 : 19) : 20;
  const isCritMiss = d20 === 1;
  // Sharpshooter: ignore cover bonus on ranged attacks
  const effCover = hasSharpshooter && props.rangeType === 'ranged' ? 0 : coverBonus;
  const targetAC = calculateActorAC(defender, effCover);
  const hasLucky = atkFeats.some((f) => f === 'lucky' || f.includes('lucky'));
  const hasElementalAdept = atkFeats.some((f) => f.includes('elemental_adept') || f.includes('elemental adept'));
  let effD20 = d20;
  let usedLuck = false;
  let naturalCrit = effD20 >= critThreshold;
  let hit = naturalCrit || (!isCritMiss && effD20 + hitBonus >= targetAC);
  if (!hit && hasLucky && luckAvailable > 0 && attackerHitBonusOverride === null) {
    usedLuck = true;
    const luckRoll = rollDie(20, rng);
    if (luckRoll > effD20) effD20 = luckRoll;
    naturalCrit = effD20 >= critThreshold;
    hit = naturalCrit || (effD20 !== 1 && effD20 + hitBonus >= targetAC);
  }
  // Assassin (Rogue): auto-crit on hit against a foe that hasn't acted on Round 1
  const isCrit = hit && (naturalCrit || isAssassinR1);

  const rerollLow = style === 'Great Weapon Fighting' && props.rangeType !== 'ranged' && (props.twoHanded || props.versatile);
  let damage = 0;
  const appliedEffects = [];
  let bonusFollowUp = null;

  if (hit) {
    let rolled = rollDiceExprCore(dmgExpr, { rng, rerollLow, doubleDice: isCrit });
    // Elemental Adept: treat 1s on spell damage dice as 2s
    if (attackerHitBonusOverride !== null && hasElementalAdept && Array.isArray(rolled.rolls)) {
      let bump = 0;
      rolled.rolls.forEach((v) => { if (v === 1) bump += 1; });
      rolled = { ...rolled, total: rolled.total + bump };
    }
    // Savage Attacker: roll weapon damage dice twice and take higher total (primary attack)
    if (attackerHitBonusOverride === null && hasSavageAttacker && !isOffhand) {
      const rolledAlt = rollDiceExprCore(dmgExpr, { rng, rerollLow, doubleDice: isCrit });
      if (rolledAlt.total > rolled.total) rolled = rolledAlt;
    }

    // Piercer (5.5e): once per turn reroll one low piercing die (keeping new roll) & add +1 extra weapon die on piercing crit
    let piercerBonus = 0;
    let piercerRerolled = false;
    if (attackerHitBonusOverride === null && hasPiercer && String(dmgType || '').toLowerCase() === 'piercing') {
      const dieMatch = String(dmgExpr).match(/(\d*)d(\d+)/i);
      const sides = dieMatch ? Number(dieMatch[2]) : 6;
      if (isCrit) piercerBonus += rollDie(sides, rng);
      if (piercerAvailable && Array.isArray(rolled.rolls) && rolled.rolls.length > 0) {
        const minVal = Math.min(...rolled.rolls);
        const lowThreshold = Math.max(2, Math.floor(sides / 2) - 1);
        if (minVal <= lowThreshold) {
          const minIdx = rolled.rolls.indexOf(minVal);
          const rerollVal = rollDie(sides, rng);
          piercerBonus += rerollVal - rolled.rolls[minIdx];
          piercerRerolled = true;
        }
      }
    }

    // Gloom Stalker (Ranger): Dread Ambusher +1d8 weapon damage on Round 1
    let dreadBonus = 0;
    if (attackerHitBonusOverride === null && hasSubclass(attacker, 'gloom stalker') && roundNumber === 1 && !isOffhand) {
      dreadBonus = rollDiceExprCore('1d8', { rng, doubleDice: isCrit }).total;
    }

    // Rogue Sneak Attack (finesse or ranged with advantage)
    let sneakDmg = 0;
    if (
      attackerHitBonusOverride === null &&
      attacker?.charClass === 'Rogue' &&
      (props.ability === 'finesse' || props.rangeType === 'ranged') &&
      adv && !dis
    ) {
      const sneakDice = Math.ceil(atkLevel / 2);
      sneakDmg = rollDiceExprCore(`${sneakDice}d6`, { rng, doubleDice: isCrit }).total;
    }

    damage = Math.max(1, rolled.total + dmgBonus + sneakDmg + piercerBonus + dreadBonus);

    // Heavy Armor Master: reduce incoming weapon damage by 3 when defender wears heavy armor (dexCap === 0)
    const defArmor = (defender?.inventory || []).find((i) => i && i.equipped && i.category === 'Armor');
    const defHasHAM = defFeats.some((f) => f.includes('heavy_armor_master') || f.includes('heavy armor master'));
    if (defHasHAM && defArmor && defArmor.dexCap === 0 && !wMagic) {
      damage = Math.max(1, damage - 3);
    }
    // Heroic Resolve: brief grit damage reduction (-2 incoming damage, min 1)
    if (hasCondition(conditions, defender?.id, 'resolve')) {
      damage = Math.max(1, damage - 2);
    }

    // Feat hit / crit status effects (Crusher, Slasher, Sentinel)
    if (attackerHitBonusOverride === null && hasCrusher && dmgType === 'bludgeoning' && isCrit) {
      appliedEffects.push({ name: 'crushed', rounds: 1 });
    }
    if (attackerHitBonusOverride === null && hasSlasher && dmgType === 'slashing') {
      appliedEffects.push({ name: 'slowed', rounds: 1 });
      if (isCrit) appliedEffects.push({ name: 'sapped', rounds: 1 });
    }
    if (attackerHitBonusOverride === null && hasSentinel && props.rangeType !== 'ranged') {
      appliedEffects.push({ name: 'pinned', rounds: 1 });
    }
    // GWM bonus Hew strike on crit
    if (attackerHitBonusOverride === null && hasGWM && props.rangeType !== 'ranged' && isCrit && !isOffhand) {
      bonusFollowUp = 'gwm_hew';
    }

    // 2024 5.5e Weapon Masteries (mechanical)
    if (props.masteryKey === 'sap') appliedEffects.push({ name: 'sapped', rounds: 1 });
    if (props.masteryKey === 'vex') appliedEffects.push({ name: 'vexed', rounds: 1 });
    if (props.masteryKey === 'slow') appliedEffects.push({ name: 'slowed', rounds: 1 });
    if (props.masteryKey === 'push') appliedEffects.push({ name: 'push', rounds: 0 });
    if (props.masteryKey === 'cleave' && !bonusFollowUp) bonusFollowUp = 'cleave';
    if (props.masteryKey === 'nick' && !isOffhand && !bonusFollowUp) bonusFollowUp = 'nick';
    if (props.masteryKey === 'topple') {
      const conSave = rollDie(20, rng) + calcMod(defender?.stats?.con ?? 10);
      const dc = 8 + pb + abilityMod;
      if (conSave < dc) appliedEffects.push({ name: 'prone', rounds: 2 });
    }
  } else if (props.masteryKey === 'graze' && attackerHitBonusOverride === null) {
    // Graze: deal ability modifier damage on a miss (min 1 if positive)
    const grazeDmg = Math.max(0, abilityMod);
    if (grazeDmg > 0) damage = grazeDmg;
  }

  return {
    hit,
    isCrit,
    isCritMiss,
    damage,
    grazed: !hit && damage > 0,
    appliedEffects,
    bonusFollowUp,
    masteryKey: props.masteryKey,
    hadAdvantage: adv && !dis,
    hadDisadvantage: dis && !adv,
    usedLuck,
    defenderRow,
    // Internal only — never serialize these into UI logs or AI DM prompts
    _internal: { d20, hitBonus, dmgBonus, targetAC }
  };
};

/**
 * Hidden Death Save resolution for an unconscious hero (0 HP).
 * - Nat 20: regain 1 HP, reset saves
 * - Nat 1: 2 failures
 * - >= 10: 1 success (3 successes = stabilized)
 * - < 10: 1 failure (3 failures = fallen)
 */
const resolveDeathSave = (deathSaves = { success: 0, fail: 0 }, rng = Math.random) => {
  const d = rollDie(20, rng);
  let success = deathSaves.success || 0;
  let fail = deathSaves.fail || 0;
  let status = 'pending';
  let hpRegained = 0;

  if (d === 20) {
    success = 0;
    fail = 0;
    status = 'revived';
    hpRegained = 1;
  } else if (d === 1) {
    fail = Math.min(3, fail + 2);
    status = fail >= 3 ? 'fallen' : 'pending';
  } else if (d >= 10) {
    success = Math.min(3, success + 1);
    status = success >= 3 ? 'stabilized' : 'pending';
  } else {
    fail = Math.min(3, fail + 1);
    status = fail >= 3 ? 'fallen' : 'pending';
  }

  return { deathSaves: { success, fail }, status, hpRegained };
};

// ============================================================
// INLINED BATTLE ENGINE (formerly src/combat/battleEngine.js)
// ============================================================
/**
 * src/combat/battleEngine.js
 * Deterministic, client-side round resolution for Phoenix_DnD:
 *   1. Hero's chosen action (solo player control only)
 *   2. AI-controlled companion turns (archetype + toggleable stance)
 *   3. Deterministic enemy turns (BESTIARY stats + 12x12 grid proximity)
 *   4. Condition ticking & Death Saves
 *   5. Outcome-only event log + strict no-rolls AI DM narration prompt
 *
 * ZERO dice, d20 results, modifiers, AC numbers, or roll formulas ever enter
 * the returned `outcomes`, `summaryLines`, or `dmPrompt`.
 */

const COMPANION_ARCHETYPES = ['Tank', 'Healer', 'Striker', 'Skirmisher'];
const COMPANION_STANCES = ['Protect Hero', 'Aggressive', 'Save Resources'];

const inferCompanionArchetype = (companion) => {
  if (COMPANION_ARCHETYPES.includes(companion?.archetype)) return companion.archetype;
  const text = `${companion?.role || ''} ${companion?.name || ''}`.toLowerCase();
  if (/cleric|healer|druid|bard|priest|paladin|guide/.test(text)) return 'Healer';
  if (/tank|guard|knight|fighter|warrior|shield|barbarian/.test(text)) return 'Tank';
  if (/ranger|rogue|scout|archer|skirmish|assassin/.test(text)) return 'Skirmisher';
  return 'Striker';
};

const getGridDistFt = (a, b) => {
  if (!a || !b) return 0;
  return Math.max(Math.abs((a.x ?? 0) - (b.x ?? 0)), Math.abs((a.y ?? 0) - (b.y ?? 0))) * 5;
};

const stepToward = (from, to, maxSteps = 1) => {
  let x = from.x;
  let y = from.y;
  for (let i = 0; i < maxSteps; i++) {
    const dx = Math.sign((to.x ?? x) - x);
    const dy = Math.sign((to.y ?? y) - y);
    if (dx === 0 && dy === 0) break;
    if (Math.abs((to.x ?? x) - x) >= Math.abs((to.y ?? y) - y)) x += dx;
    else y += dy;
    if (Math.abs(x - to.x) <= 1 && Math.abs(y - to.y) <= 1) break;
  }
  return { x: Math.max(0, Math.min(11, x)), y: Math.max(0, Math.min(11, y)) };
};

const computeResolveTempHp = (level = 1) => Math.max(5, Math.min(10, 4 + Math.ceil((Number(level) || 1) / 2)));

const parseResolveTagPayload = (payload = '') => {
  const parts = String(payload || '').split('|').map(s => s.trim()).filter(Boolean);
  const name = parts[0] || '';
  let reason = '';
  let rounds = 3;
  for (let i = 1; i < parts.length; i++) {
    const rm = parts[i].match(/^rounds?\s*=\s*(\d+)$/i);
    if (rm) rounds = Math.max(1, Math.min(6, Number(rm[1]) || 3));
    else if (!reason) reason = parts[i];
  }
  return { name, reason: reason || 'Stepped forward with fierce courage', rounds };
};

const applyResolveToConditions = (conditions = [], targetId, { rounds = 3, reason = '', level = 1 } = {}) => {
  const filtered = (conditions || []).filter(c => !(c.targetId === targetId && c.name === 'resolve'));
  const tempHp = computeResolveTempHp(level);
  return {
    conditions: [...filtered, { targetId, name: 'resolve', rounds, reason, tempHp, dmgReduction: 2 }],
    tempHp,
    atkBonus: 2,
    dmgBonus: 3,
    dmgReduction: 2
  };
};

const formatConditionText = (name) => name === 'resolve' ? 'Resolve' : (CONDITION_LABELS[name] || name);

const resolveBestiaryStats = (enemyToken, bestiary = [], options = {}) => {
  if (typeof enemyToken.hp === 'number' && typeof enemyToken.ac === 'number' && enemyToken.atk) {
    return {
      ac: enemyToken.ac,
      hp: enemyToken.hp,
      maxHp: enemyToken.maxHp ?? enemyToken.hp,
      atk: enemyToken.atk
    };
  }
  if (typeof resolveEnemyTemplate === 'function') {
    const tmpl = resolveEnemyTemplate(enemyToken.name, { bestiary, ...options });
    return {
      ac: enemyToken.ac ?? tmpl.ac,
      hp: enemyToken.hp ?? tmpl.hp,
      maxHp: enemyToken.maxHp ?? tmpl.hp,
      atk: enemyToken.atk ?? tmpl.atk
    };
  }
  return {
    ac: enemyToken.ac ?? 13,
    hp: enemyToken.hp ?? 20,
    maxHp: enemyToken.maxHp ?? 20,
    atk: enemyToken.atk ?? '+4 (1d6+2)'
  };
};

const inferWeaponFromGearEntry = (entry) => {
  if (!entry) return null;
  if (typeof entry === 'object') return entry.category === 'Weapon' ? entry : null;
  const raw = String(entry).trim();
  const n = raw.toLowerCase();
  if (/greatsword|claymore/.test(n)) {
    return { name: raw, category: 'Weapon', equipped: true, dmg: '2d6 slashing', ability: 'str', rangeType: 'melee', twoHanded: true, magicBonus: /valyrian|elven|magic/.test(n) ? 1 : 0 };
  }
  if (/greataxe|battleaxe.*2h|maul/.test(n)) {
    return { name: raw, category: 'Weapon', equipped: true, dmg: /maul/.test(n) ? '2d6 bludgeoning' : '1d12 slashing', ability: 'str', rangeType: 'melee', twoHanded: true };
  }
  if (/recurve bow|longbow|hunting bow/.test(n)) {
    return { name: raw, category: 'Weapon', equipped: true, dmg: '1d8 piercing', ability: 'dex', rangeType: 'ranged', twoHanded: true };
  }
  if (/shortbow|bow/.test(n)) {
    return { name: raw, category: 'Weapon', equipped: true, dmg: '1d6 piercing', ability: 'dex', rangeType: 'ranged', twoHanded: true };
  }
  if (/crossbow/.test(n)) {
    return { name: raw, category: 'Weapon', equipped: true, dmg: '1d8 piercing', ability: 'dex', rangeType: 'ranged', twoHanded: true };
  }
  if (/longsword|elven sword|glamdring|anduril|andúril/.test(n)) {
    return { name: raw, category: 'Weapon', equipped: true, dmg: '1d8 slashing', ability: 'str', rangeType: 'melee', versatile: true, magicBonus: /glamdring|elven|anduril|andúril|valyrian/.test(n) ? 1 : 0 };
  }
  if (/rapier/.test(n)) {
    return { name: raw, category: 'Weapon', equipped: true, dmg: '1d8 piercing', ability: 'finesse', rangeType: 'melee' };
  }
  if (/scimitar|shortsword|sting/.test(n)) {
    return { name: raw, category: 'Weapon', equipped: true, dmg: '1d6 piercing', ability: 'finesse', rangeType: 'melee', light: true, magicBonus: /sting/.test(n) ? 1 : 0 };
  }
  if (/dagger|knife/.test(n)) {
    return { name: raw, category: 'Weapon', equipped: true, dmg: '1d4 piercing', ability: 'finesse', rangeType: 'melee', light: true };
  }
  if (/battleaxe|warhammer|mace|axe/.test(n)) {
    return { name: raw, category: 'Weapon', equipped: true, dmg: /mace/.test(n) ? '1d6 bludgeoning' : '1d8 slashing', ability: 'str', rangeType: 'melee', versatile: !/mace/.test(n) };
  }
  if (/spear|trident/.test(n)) {
    return { name: raw, category: 'Weapon', equipped: true, dmg: '1d6 piercing', ability: 'str', rangeType: 'melee', versatile: true };
  }
  if (/wizard's staff|quarterstaff|staff/.test(n)) {
    return { name: raw, category: 'Weapon', equipped: true, dmg: '1d6 bludgeoning', ability: 'str', rangeType: 'melee', versatile: true };
  }
  return null;
};

const computeWeaponCombatSummary = (weapon, actor, isOffhand = false, conditions = []) => {
  const item = typeof weapon === 'string' ? inferWeaponFromGearEntry(weapon) : weapon;
  if (!item) return null;
  const props = getWeaponProperties(item);
  const stats = actor?.stats || {};
  const level = actor?.level || 1;
  const pb = getProfBonus(level);
  const style = actor?.fightingStyle || '';
  const inv = actor?.inventory || actor?.gear || [];
  const equippedMelee = inv.filter(
    (i) => i && typeof i === 'object' && i.equipped && i.category === 'Weapon' && getWeaponProperties(i).rangeType !== 'ranged'
  );
  const isDual = equippedMelee.length >= 2;
  const mag = getItemMagicBonus(item);
  const atkBonusW = typeof item.bonusAtk === 'number' ? item.bonusAtk : mag;
  const dmgBonusW = typeof item.bonusDmg === 'number' ? item.bonusDmg : mag;
  const abInfo = getWeaponAbilityInfo(item, actor);
  const abLabel = abInfo.label;
  const abMod = abInfo.mod;
  const critRange = hasSubclass(actor, 'champion') ? (level >= 15 ? '18–20' : '19–20') : '20';
  const archeryBonus = style === 'Archery' && props.rangeType === 'ranged' ? 2 : 0;
  const duelingBonus = style === 'Dueling' && props.rangeType !== 'ranged' && !props.twoHanded && !isDual ? 2 : 0;
  const rageBonus = actor?.charClass === 'Barbarian' && props.rangeType !== 'ranged' && (conditions || []).some((c) => c.name === 'raging')
    ? (level >= 16 ? 4 : level >= 9 ? 3 : 2)
    : 0;
  const effDmgAb = isOffhand && style !== 'Two-Weapon Fighting' ? Math.min(0, abMod) : abMod;
  const totalAtk = abMod + pb + atkBonusW + archeryBonus;
  const totalDmgMod = effDmgAb + dmgBonusW + duelingBonus + rageBonus;
  const rawParts = String(props.dmg || item.dmg || '1d4 bludgeoning').trim().split(/\s+/);
  const diePart = rawParts[0].replace(/[+-]\d+$/, '');
  const typePart = rawParts.slice(1).join(' ');
  const modStr = totalDmgMod === 0 ? '' : totalDmgMod > 0 ? `+${totalDmgMod}` : `${totalDmgMod}`;
  const dmgFormula = `${diePart}${modStr}${typePart ? ' ' + typePart : ''}`;
  const atkParts = [`PB +${pb}`, `${abLabel} ${formatMod(abMod)}`];
  if (atkBonusW) atkParts.push(`Magic ${formatMod(atkBonusW)}`);
  if (archeryBonus) atkParts.push(`Archery +${archeryBonus}`);
  const dmgParts = [diePart, `${abLabel} ${formatMod(effDmgAb)}`];
  if (dmgBonusW) dmgParts.push(`Magic ${formatMod(dmgBonusW)}`);
  if (duelingBonus) dmgParts.push(`Dueling +${duelingBonus}`);
  if (rageBonus) dmgParts.push(`Rage +${rageBonus}`);
  return {
    props,
    mag,
    totalAtk,
    dmgFormula,
    atkBreakdown: atkParts.join(' + '),
    dmgBreakdown: dmgParts.join(' + '),
    abLabel,
    critRange,
    isOffhand,
    styleNotes: [
      critRange !== '20' ? `Champion: Critical hits score on ${critRange}.` : null,
      abLabel === 'CHA' && hasSubclass(actor, 'hexblade') ? 'Hexblade: Using Charisma for attack and damage.' : null,
      style === 'Great Weapon Fighting' && props.rangeType !== 'ranged' && (props.twoHanded || props.versatile)
        ? 'Great Weapon Fighting: Reroll 1s and 2s on weapon damage dice.'
        : null,
      isOffhand && style !== 'Two-Weapon Fighting'
        ? 'Offhand rule: Ability modifier is only added to offhand damage with the Two-Weapon Fighting style.'
        : null
    ].filter(Boolean)
  };
};

const getWeaponForActor = (actor, weaponName = null) => {
  const inv = actor?.inventory || actor?.gear || [];
  if (weaponName) {
    const found = inv.find((i) => i && typeof i === 'object' && i.name === weaponName && i.category === 'Weapon');
    if (found) return found;
  }
  const objEquipped = inv.find((i) => i && typeof i === 'object' && i.equipped && i.category === 'Weapon');
  if (objEquipped) return objEquipped;
  const objAny = inv.find((i) => i && typeof i === 'object' && i.category === 'Weapon');
  if (objAny) return objAny;
  // Support canonical companions whose gear entries are strings (e.g. "Ranger's Longsword", "Recurve Bow & Arrows")
  for (const entry of inv) {
    const inferred = inferWeaponFromGearEntry(entry);
    if (inferred) return inferred;
  }
  return null;
};

const isEligibleOffhandWeapon = (weapon, actor) => {
  if (!weapon || weapon.category !== 'Weapon') return false;
  const props = getWeaponProperties(weapon);
  const lowName = String(weapon.name || '').toLowerCase();
  const feats = getActorFeats(actor);
  const hasDualWielder = feats.some((f) => f.includes('dual_wielder') || f.includes('dual wielder'));
  const hasXbowExpert = feats.some((f) => f.includes('crossbow_expert') || f.includes('crossbow expert'));
  // Never allow two-handed weapons, bows, or non-hand-crossbow ranged weapons in off-hand
  if (props.twoHanded || /\b(longbow|shortbow|recurve bow|hunting bow|bow|greatsword|greataxe|halberd|glaive|pike|maul|lance)\b/i.test(lowName)) {
    return false;
  }
  if (props.rangeType === 'ranged') {
    return hasXbowExpert && /hand crossbow/i.test(lowName);
  }
  return Boolean(props.light) || hasDualWielder;
};

const getOffhandWeapon = (actor, mainWeapon) => {
  const inv = actor?.inventory || actor?.gear || [];
  const hasShield = inv.some((i) => i && i.equipped && (i.category === 'Shield' || i.slot === 'shield'));
  if (hasShield) return null;
  if (mainWeapon) {
    const mainProps = getWeaponProperties(mainWeapon);
    const mainLow = String(mainWeapon.name || '').toLowerCase();
    const feats = getActorFeats(actor);
    const hasDualWielder = feats.some((f) => f.includes('dual_wielder') || f.includes('dual wielder'));
    if (mainProps.twoHanded || /\b(longbow|shortbow|recurve bow|hunting bow|bow|greatsword|greataxe|halberd|glaive|pike|maul|lance)\b/i.test(mainLow)) {
      return null;
    }
    if (mainProps.rangeType === 'ranged' && !/hand crossbow/i.test(mainLow)) return null;
    if (!mainProps.light && !hasDualWielder) return null;
  }
  return inv.find(
    (i) => i && i.equipped && i.category === 'Weapon' && i !== mainWeapon && isEligibleOffhandWeapon(i, actor)
  ) || null;
};

const makeOutcome = (actor, type, text, meta = {}) => ({
  actorId: actor?.id || 'system',
  actorName: actor?.name || 'Battle',
  type, // 'hit' | 'crit' | 'miss' | 'graze' | 'heal' | 'status' | 'move' | 'resource' | 'defeat' | 'death_save' | 'error'
  text,
  ...meta
});

const describeHit = (attackerName, targetName, damage, isCrit, masteryEffects = []) => {
  const verb = isCrit ? 'lands a devastating critical blow on' : 'strikes';
  const effectNote = masteryEffects.length
    ? `, leaving ${targetName} ${masteryEffects.map((e) => formatConditionText(e.name)).join(' and ')}`
    : '';
  return `${attackerName} ${verb} ${targetName} for ${damage} damage${effectNote}.`;
};

const applyAttackEffects = ({
  state,
  attacker,
  target,
  result,
  isEnemyTarget,
  targetToken,
  allEnemies
}) => {
  if (result.damage > 0) {
    target.hp = Math.max(0, (target.hp ?? 0) - result.damage);
  }

  // Apply mastery conditions
  for (const eff of result.appliedEffects || []) {
    if (eff.name === 'push' && targetToken) {
      const dx = Math.sign((targetToken.x ?? 0) - (attacker.x ?? 0)) || 1;
      const dy = Math.sign((targetToken.y ?? 0) - (attacker.y ?? 0));
      targetToken.x = Math.max(0, Math.min(11, targetToken.x + dx));
      targetToken.y = Math.max(0, Math.min(11, targetToken.y + dy));
      state.outcomes.push(makeOutcome(attacker, 'move', `${target.name} is driven back a step.`));
    } else if (eff.name !== 'push') {
      state.conditions = addCondition(state.conditions, {
        targetId: target.id,
        name: eff.name,
        rounds: eff.rounds,
        sourceId: attacker.id
      });
    }
  }

  // Consume one-shot exposure/hidden states
  if (hasCondition(state.conditions, target.id, 'vexed')) {
    state.conditions = consumeCondition(state.conditions, target.id, 'vexed');
  }
  if (hasCondition(state.conditions, attacker.id, 'hidden')) {
    state.conditions = consumeCondition(state.conditions, attacker.id, 'hidden');
  }

  if (result.hit) {
    const isMobTarget = isEnemyTarget && (target.maxCount || 1) > 1 && (target.hpPerUnit || 0) > 0;
    const prevCount = isMobTarget ? getLiveMobCount({ ...target, hp: (target.hp || 0) + result.damage }) : 1;
    const nextCount = isMobTarget ? getLiveMobCount(target) : 1;
    const fallenNow = isMobTarget ? Math.max(0, prevCount - nextCount) : 0;
    if (isMobTarget) {
      target.count = nextCount;
      // Cleave splash deals extra thinning damage to mobs/swarms
      if (result.bonusFollowUp === 'cleave' && target.hp > 0) {
        const splash = Math.max(2, target.hpPerUnit || 3);
        target.hp = Math.max(0, target.hp - splash);
        target.count = getLiveMobCount(target);
      }
    }
    const baseText = describeHit(attacker.name, target.name, result.damage, result.isCrit, (result.appliedEffects || []).filter((e) => e.name !== 'push'));
    const mobTail = isMobTarget && fallenNow > 0
      ? (target.count > 0
        ? ` (${fallenNow} fall — ${target.count} remain!)`
        : ' (The entire group falls!)')
      : '';
    state.outcomes.push(
      makeOutcome(
        attacker,
        result.isCrit ? 'crit' : 'hit',
        `${baseText}${mobTail}`,
        {
          targetId: target.id,
          damage: result.damage,
          ...(result.damageType ? { damageType: result.damageType } : {}),
          ...(result.isEcho || attacker?.id === 'echo' ? { isEcho: true } : {})
        }
      )
    );
  } else if (result.grazed) {
    state.outcomes.push(
      makeOutcome(
        attacker,
        'graze',
        `${attacker.name}'s strike glances off ${target.name} for ${result.damage} damage.`,
        {
          targetId: target.id,
          damage: result.damage,
          ...(result.damageType ? { damageType: result.damageType } : {}),
          ...(result.isEcho || attacker?.id === 'echo' ? { isEcho: true } : {})
        }
      )
    );
  } else {
    state.outcomes.push(
      makeOutcome(attacker, 'miss', `${attacker.name} swings at ${target.name} and misses.`, { targetId: target.id })
    );
  }

  // Cleave mastery: strike a second nearby enemy on a hit
  if (result.bonusFollowUp === 'cleave' && isEnemyTarget) {
    const secondary = allEnemies.find((e) => e.id !== target.id && e.hp > 0);
    if (secondary) {
      const cleaveDmg = Math.max(1, rollDiceExprCore('1d6', { rng: state.rng }).total);
      secondary.hp = Math.max(0, secondary.hp - cleaveDmg);
      state.outcomes.push(
        makeOutcome(attacker, 'hit', `${attacker.name}'s follow-through clips ${secondary.name} for ${cleaveDmg} damage.`, {
          targetId: secondary.id,
          damage: cleaveDmg
        })
      );
      if (secondary.hp === 0) {
        state.outcomes.push(makeOutcome(attacker, 'defeat', `${secondary.name} falls!`, { targetId: secondary.id }));
      }
    }
  }

  const attackerFeats = getActorFeats(attacker);
  const attackerHasGWM = attackerFeats.some((f) => f.includes('great_weapon_master') || f.includes('great weapon master') || f === 'gwm');
  const triggerGwmHew = isEnemyTarget && attackerHasGWM && (result.bonusFollowUp === 'gwm_hew' || (result.hit && target.hp === 0));
  if (target.hp === 0) {
    if (isEnemyTarget) {
      state.outcomes.push(makeOutcome(attacker, 'defeat', `${target.name} is defeated!`, { targetId: target.id }));
    } else if (target.id === 'hero') {
      state.conditions = addCondition(state.conditions, { targetId: 'hero', name: 'unconscious', rounds: -1 });
      state.outcomes.push(makeOutcome(target, 'defeat', `${target.name} collapses, gravely wounded!`));
    } else {
      state.outcomes.push(makeOutcome(target, 'defeat', `${target.name} is knocked out of the fight!`));
    }
  }
  if (triggerGwmHew) {
    const nextFoe = allEnemies.find((e) => e.id !== target.id && e.hp > 0) || (target.hp > 0 ? target : null);
    if (nextFoe) {
      const hewRes = resolveAttackRoll({
        attacker,
        defender: nextFoe,
        weapon: getWeaponForActor(attacker),
        isOffhand: true,
        conditions: state.conditions,
        roundNumber: 2,
        rng: state.rng
      });
      if (hewRes.hit) {
        nextFoe.hp = Math.max(0, nextFoe.hp - hewRes.damage);
        state.outcomes.push(
          makeOutcome(attacker, 'hit', `${attacker.name} presses the momentum with a sweeping follow-up against ${nextFoe.name} for ${hewRes.damage} damage!`, { targetId: nextFoe.id, damage: hewRes.damage })
        );
        if (nextFoe.hp === 0) {
          state.outcomes.push(makeOutcome(attacker, 'defeat', `${nextFoe.name} is defeated!`, { targetId: nextFoe.id }));
        }
      }
    }
  }
};

/**
 * Resolves a single full combat round deterministically on the client.
 */
const getMaxAttacksPerAction = (hero) => {
  const cls = String(hero?.charClass || hero?.role || '').toLowerCase();
  const sub = String(hero?.subclass || '').toLowerCase();
  const lvl = Math.max(1, Number(hero?.level) || 1);
  if (cls === 'fighter') {
    if (lvl >= 20) return 4;
    if (lvl >= 11) return 3;
    if (lvl >= 5) return 2;
    return 1;
  }
  if (['barbarian', 'paladin', 'ranger', 'monk'].includes(cls) && lvl >= 5) return 2;
  if ((sub.includes('bladesinger') || sub.includes('valor') || sub.includes('swords')) && lvl >= 6) return 2;
  return 1;
};

const getInitialTurnResources = (hero) => {
  const attacksMax = getMaxAttacksPerAction(hero);
  return {
    attacksRemaining: attacksMax,
    attacksMax,
    bonusRemaining: 1,
    bonusMax: 1,
    actionSurgeUsedThisTurn: false
  };
};

const getActionEconomyCost = (action = '') => {
  const a = String(action || '').trim();
  const low = a.toLowerCase();
  if (low === 'end turn' || low === 'pass') return 'endTurn';
  if (low === 'action surge') return 'surge';
  if (low === 'unleash incarnation') return 'unleash';
  if (['second wind', 'manifest echo', 'echo swap', 'rage', 'bardic inspiration', 'bonus attack', 'offhand attack', 'cunning action', 'healing word', 'misty step', 'shield of faith', "hunter's mark", 'hex'].includes(low)) {
    return 'bonus';
  }
  if (low.startsWith('weapon:') || ['attack', 'unarmed strike', 'trip attack', 'disarming attack', 'divine smite'].includes(low)) {
    return 'attack';
  }
  return 'action';
};

const applyTurnResourceSpend = (turnRes, cost) => {
  const base = turnRes && typeof turnRes === 'object'
    ? { ...turnRes }
    : { attacksRemaining: 1, attacksMax: 1, bonusRemaining: 1, bonusMax: 1, actionSurgeUsedThisTurn: false };

  if (cost === 'endTurn') {
    return { next: { ...base, attacksRemaining: 0, bonusRemaining: 0 }, shouldAutoEndTurn: true, error: null };
  }
  if (cost === 'surge') {
    return {
      next: {
        ...base,
        attacksRemaining: (base.attacksRemaining || 0) + (base.attacksMax || 1),
        actionSurgeUsedThisTurn: true
      },
      shouldAutoEndTurn: false,
      error: null
    };
  }
  if (cost === 'unleash') {
    return { next: base, shouldAutoEndTurn: false, error: null };
  }
  if (cost === 'bonus') {
    if ((base.bonusRemaining || 0) <= 0) {
      return { next: base, shouldAutoEndTurn: false, error: 'Bonus Action already spent this turn.' };
    }
    const nextBonus = Math.max(0, (base.bonusRemaining || 0) - 1);
    return {
      next: { ...base, bonusRemaining: nextBonus },
      shouldAutoEndTurn: false,
      error: null
    };
  }
  if (cost === 'attack') {
    if ((base.attacksRemaining || 0) <= 0) {
      return { next: base, shouldAutoEndTurn: false, error: 'No Attacks remaining this turn. Tap End Turn or use Action Surge.' };
    }
    const nextAtk = Math.max(0, (base.attacksRemaining || 0) - 1);
    return {
      next: { ...base, attacksRemaining: nextAtk },
      shouldAutoEndTurn: nextAtk === 0 && (base.bonusRemaining || 0) === 0,
      error: null
    };
  }
  // Standard full action (Dodge, Disengage, Dash, spell, etc.)
  return {
    next: { ...base, attacksRemaining: 0 },
    shouldAutoEndTurn: (base.bonusRemaining || 0) === 0,
    error: null
  };
};

const resolveCombatRound = ({
  hero,
  companions = [],
  companionStances = {},
  heroCommand = { action: 'Attack', targetId: null, shift: 'Hold', stance: 'Normal' },
  mapTokens = [],
  partyRows = { hero: 'front' },
  spellSlots = {},
  resources = {}, // { secondWindUsed: 0, companionHealingUses: {} }
  conditions = [],
  deathSaves = { success: 0, fail: 0 },
  moveRemainingFt = 30,
  bestiary = [],
  roundNumber = 1,
  skipPhase2And3 = false,
  rng = Math.random
}) => {
  // Clone mutable working state
  const nextHero = { ...hero, id: 'hero', isHero: true, stats: { ...(hero.stats || {}) } };
  const partitionedParty = partitionAlliedCompany(companions, 3);
  const nextCompanions = partitionedParty.combatList.map((c) => ({
    ...c,
    id: c.id || `comp-${c.name}`,
    isHero: false,
    level: c.level || hero.level || 1,
    archetype: c.unitType === 'allied_squad' ? 'Tank' : inferCompanionArchetype(c),
    stance: companionStances[c.id || `comp-${c.name}`] || c.stance || 'Protect Hero',
    stats: { ...(c.stats || {}) }
  }));

  const nextTokens = mapTokens.map((t) => ({ ...t }));
  const nextRows = { ...partyRows };
  let nextSpellSlots = { ...spellSlots };
  const nextResources = {
    secondWindUsed: resources.secondWindUsed || 0,
    actionSurgeUsed: resources.actionSurgeUsed || 0,
    rageUsed: resources.rageUsed || 0,
    echoActive: Boolean(resources.echoActive),
    echoRow: resources.echoRow || 'front',
    unleashUsed: resources.unleashUsed || 0,
    superiorityUsed: resources.superiorityUsed || 0,
    bardicUsed: resources.bardicUsed || 0,
    channelUsed: resources.channelUsed || 0,
    wildShapeUsed: resources.wildShapeUsed || 0,
    wildShapeForm: resources.wildShapeForm || null,
    wildShapeHp: resources.wildShapeHp || 0,
    luckUsed: resources.luckUsed || 0,
    companionHealingUses: { ...(resources.companionHealingUses || {}) },
    companionSpellSlotsUsed: { ...(resources.companionSpellSlotsUsed || {}) },
    companionSigUses: { ...(resources.companionSigUses || {}) }
  };

  const enemies = nextTokens
    .filter((t) => t.type === 'enemy' && (t.hp ?? 1) > 0)
    .map((t) => {
      const stats = resolveBestiaryStats(t, bestiary, { heroLevel: nextHero.level || 1, world: nextHero.world || null });
      return {
        ...t,
        hp: stats.hp,
        maxHp: stats.maxHp,
        ac: stats.ac,
        atk: stats.atk,
        row: t.row || (t.y <= 3 ? 'back' : 'front')
      };
    });

  const syncEnemyToken = (enemy) => {
    const tok = nextTokens.find((t) => t.id === enemy.id);
    if (tok) {
      tok.hp = enemy.hp;
      tok.maxHp = enemy.maxHp;
      tok.ac = enemy.ac;
      tok.atk = enemy.atk;
      tok.x = enemy.x;
      tok.y = enemy.y;
      if ((enemy.maxCount || 1) > 1) {
        tok.maxCount = enemy.maxCount;
        tok.hpPerUnit = enemy.hpPerUnit;
        tok.unitType = enemy.unitType;
        tok.count = getLiveMobCount(enemy);
      }
    }
  };

  const state = {
    conditions: [...conditions],
    deathSaves: { ...deathSaves },
    outcomes: [],
    turnMoveUsed: 0,
    rng
  };

  const heroToken = nextTokens.find((t) => t.id === 'hero') || { id: 'hero', x: 2, y: 8 };
  nextHero.x = heroToken.x;
  nextHero.y = heroToken.y;

  const hasEnemyInFront = () => enemies.some((e) => e.hp > 0 && e.row === 'front');

  const pickTarget = (preferredIdOrName) => {
    if (preferredIdOrName) {
      const exact = enemies.find(
        (e) => e.hp > 0 && (e.id === preferredIdOrName || e.name === preferredIdOrName)
      );
      if (exact) return exact;
    }
    return enemies.find((e) => e.hp > 0) || null;
  };

  // Optional hero row shift before acting
  if (heroCommand.shift === 'Shift') {
    nextRows.hero = (nextRows.hero || 'front') === 'front' ? 'back' : 'front';
    state.outcomes.push(
      makeOutcome(nextHero, 'move', `${nextHero.name} shifts to the ${nextRows.hero} line.`)
    );
  }

  // =========================================================================
  // PHASE 1: HERO TURN (Player-controlled only)
  // =========================================================================
  if (nextHero.hp <= 0) {
    if (!hasCondition(state.conditions, 'hero', 'stabilized')) {
      const ds = resolveDeathSave(state.deathSaves, rng);
      state.deathSaves = ds.deathSaves;
      if (ds.status === 'revived') {
        nextHero.hp = ds.hpRegained;
        state.conditions = consumeCondition(state.conditions, 'hero', 'unconscious');
        state.outcomes.push(makeOutcome(nextHero, 'death_save', `${nextHero.name} gasps awake, clinging to life!`));
      } else if (ds.status === 'stabilized') {
        state.conditions = addCondition(state.conditions, { targetId: 'hero', name: 'stabilized', rounds: -1 });
        state.outcomes.push(makeOutcome(nextHero, 'death_save', `${nextHero.name}'s breathing steadies—stabilized for now.`));
      } else if (ds.status === 'fallen') {
        state.outcomes.push(makeOutcome(nextHero, 'death_save', `${nextHero.name}'s strength slips away completely.`));
      } else {
        state.outcomes.push(makeOutcome(nextHero, 'death_save', `${nextHero.name} struggles to hold on while unconscious.`));
      }
    }
  } else {
    const action = String(heroCommand.action || 'Attack');
    const target = pickTarget(heroCommand.targetId || heroCommand.target);

    if (action === 'Dodge') {
      state.conditions = addCondition(state.conditions, { targetId: 'hero', name: 'dodge', rounds: 1 });
      state.outcomes.push(makeOutcome(nextHero, 'status', `${nextHero.name} adopts a guarded stance, ready to evade.`));
    } else if (action === 'End Turn') {
      // Hero passes remaining actions; proceed straight to companions & enemies
    } else if (action === 'Bonus Attack' && target) {
      const mainWep = getWeaponForActor(nextHero);
      const offWep = getOffhandWeapon(nextHero, mainWep);
      if (!offWep) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `Off-hand bonus attack requires two eligible melee weapons and no shield equipped.`));
      } else {
        const res = resolveAttackRoll({
          attacker: nextHero,
          defender: target,
          weapon: offWep,
          isOffhand: true,
          attackerRow: nextRows.hero || 'front',
          defenderRow: target.row,
          hasEnemyInFront: hasEnemyInFront(),
          conditions: state.conditions,
          roundNumber,
          rng
        });
        applyAttackEffects({ state, attacker: nextHero, target, result: res, isEnemyTarget: true, targetToken: target, allEnemies: enemies });
        syncEnemyToken(target);
      }
    } else if (action === 'Second Wind') {
      const maxUses = getMaxSecondWindUses(nextHero);
      if (maxUses <= 0) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `${nextHero.name} does not have Second Wind available.`));
      } else if (nextResources.secondWindUsed >= maxUses) {
        state.outcomes.push(makeOutcome(nextHero, 'resource', `${nextHero.name} has already spent Second Wind and catches a brief breath instead.`));
      } else {
        const heal = Math.max(1, rollDie(10, rng) + (nextHero.level || 1));
        nextHero.hp = Math.min(nextHero.maxHp, nextHero.hp + heal);
        nextResources.secondWindUsed += 1;
        state.outcomes.push(
          makeOutcome(nextHero, 'heal', `${nextHero.name} rallies with renewed grit, recovering ${heal} HP.`, { heal })
        );
      }
    } else if (action === 'Action Surge') {
      const maxUses = getMaxActionSurgeUses(nextHero);
      if (maxUses <= 0) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `${nextHero.name} has not acquired Action Surge.`));
      } else if (nextResources.actionSurgeUsed >= maxUses) {
        state.outcomes.push(makeOutcome(nextHero, 'resource', `${nextHero.name} has already spent Action Surge and must rest before surging again.`));
      } else {
        nextResources.actionSurgeUsed += 1;
        state.outcomes.push(
          makeOutcome(nextHero, 'status', `${nextHero.name} pushes beyond mortal limits in a sudden surge of speed—ready to act again immediately!`)
        );
        const surgeLines = state.outcomes.map((o) => o.text);
        return {
          hero: nextHero,
          companions: nextCompanions,
          mapTokens: nextTokens,
          partyRows: nextRows,
          spellSlots: nextSpellSlots,
          resources: nextResources,
          conditions: state.conditions,
          deathSaves: state.deathSaves,
          turnMoveUsed: state.turnMoveUsed,
          outcomes: state.outcomes,
          summaryLines: surgeLines,
          battleEnded: false,
          victory: false,
          grantExtraAction: true,
          dmPrompt: buildNarrationPrompt({ summaryLines: surgeLines, roundNumber, battleEnded: false, victory: false })
        };
      }
    } else if (action === 'Rage') {
      const maxUses = getMaxRageUses(nextHero);
      const alreadyRaging = hasCondition(state.conditions, 'hero', 'raging');
      if (maxUses <= 0) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `${nextHero.name} has not acquired Rage.`));
      } else if (alreadyRaging) {
        state.conditions = consumeCondition(state.conditions, 'hero', 'raging');
        state.outcomes.push(makeOutcome(nextHero, 'status', `${nextHero.name} lets the battle-fury ebb, breathing hard.`));
      } else if (nextResources.rageUsed >= maxUses) {
        state.outcomes.push(makeOutcome(nextHero, 'resource', `${nextHero.name} has no Rage left until a long rest.`));
      } else {
        nextResources.rageUsed += 1;
        state.conditions = addCondition(state.conditions, { targetId: 'hero', name: 'raging', rounds: 10 });
        state.outcomes.push(makeOutcome(nextHero, 'status', `${nextHero.name} erupts into primal Rage—fierce fury steadies every blow!`));
      }
    } else if (action === 'Manifest Echo') {
      if (!hasSubclass(nextHero, 'echo knight') || (nextHero.level || 1) < 3) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `${nextHero.name} cannot manifest a spectral echo.`));
      } else {
        nextResources.echoActive = true;
        nextResources.echoRow = nextRows.hero || 'front';
        state.outcomes.push(makeOutcome(nextHero, 'status', `A translucent shadow peels away from ${nextHero.name}, coalescing into a silent spectral echo!`));
      }
    } else if (action === 'Echo Swap') {
      if (!nextResources.echoActive) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `No spectral echo is currently manifested to swap places with.`));
      } else {
        const prevHeroRow = nextRows.hero || 'front';
        nextRows.hero = nextResources.echoRow || 'front';
        nextResources.echoRow = prevHeroRow;
        state.outcomes.push(makeOutcome(nextHero, 'move', `In a blink of shadow, ${nextHero.name} trades places cleanly with their spectral echo!`));
      }
    } else if (action === 'Unleash Incarnation' && target) {
      const maxU = getMaxUnleashUses(nextHero);
      if (!nextResources.echoActive) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `Manifest your spectral echo before unleashing an incarnation strike.`));
      } else if (nextResources.unleashUsed >= maxU) {
        state.outcomes.push(makeOutcome(nextHero, 'resource', `${nextHero.name} must rest before unleashing another echo strike.`));
      } else {
        nextResources.unleashUsed += 1;
        const echoActor = { ...nextHero, id: 'echo', name: `${nextHero.name}'s Echo` };
        const weapon = getWeaponForActor(nextHero);
        const res = resolveAttackRoll({
          attacker: echoActor,
          defender: target,
          weapon,
          attackerRow: nextResources.echoRow || 'front',
          defenderRow: target.row,
          hasEnemyInFront: hasEnemyInFront(),
          conditions: state.conditions,
          roundNumber,
          rng
        });
        if (res.hit || res.grazed) {
          res.isEcho = true;
          res.damageType = res.damageType || 'arcane';
        }
        applyAttackEffects({ state, attacker: echoActor, target, result: res, isEnemyTarget: true, targetToken: target, allEnemies: enemies });
        syncEnemyToken(target);
      }
    } else if ((action === 'Trip Attack' || action === 'Disarming Attack') && target) {
      const maxD = getMaxSuperiorityDice(nextHero);
      if (maxD <= 0) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `${nextHero.name} has not mastered Battle Master maneuvers.`));
      } else if (nextResources.superiorityUsed >= maxD) {
        state.outcomes.push(makeOutcome(nextHero, 'resource', `${nextHero.name} has no superiority dice left until a short rest.`));
      } else {
        nextResources.superiorityUsed += 1;
        const weapon = getWeaponForActor(nextHero);
        const res = resolveAttackRoll({
          attacker: nextHero,
          defender: target,
          weapon,
          attackerRow: nextRows.hero || 'front',
          defenderRow: target.row,
          hasEnemyInFront: hasEnemyInFront(),
          conditions: state.conditions,
          roundNumber,
          rng
        });
        if (res.hit) {
          const bonus = rollDie(getSuperiorityDieSides(nextHero), rng);
          res.damage += bonus;
          res.appliedEffects.push({ name: action === 'Trip Attack' ? 'prone' : 'sapped', rounds: 1 });
        }
        applyAttackEffects({ state, attacker: nextHero, target, result: res, isEnemyTarget: true, targetToken: target, allEnemies: enemies });
        syncEnemyToken(target);
      }
    } else if (action === 'Riposte') {
      const maxD = getMaxSuperiorityDice(nextHero);
      if (maxD <= 0) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `${nextHero.name} has not mastered Riposte.`));
      } else if (nextResources.superiorityUsed >= maxD) {
        state.outcomes.push(makeOutcome(nextHero, 'resource', `${nextHero.name} has no superiority dice left until a short rest.`));
      } else {
        nextResources.superiorityUsed += 1;
        state.conditions = addCondition(state.conditions, { targetId: 'hero', name: 'riposte', rounds: 1 });
        state.outcomes.push(makeOutcome(nextHero, 'status', `${nextHero.name} settles into a coiled guard, blade poised to punish any missed swing!`));
      }
    } else if (action === 'Divine Smite' && target) {
      const isPal = nextHero.charClass === 'Paladin' || nextHero.role === 'Paladin';
      const slotLvl = getLowestAvailableSlot(nextSpellSlots);
      if (!isPal || (nextHero.level || 1) < 2) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `${nextHero.name} cannot channel Divine Smite.`));
      } else if (slotLvl <= 0) {
        state.outcomes.push(makeOutcome(nextHero, 'resource', `${nextHero.name} has no spell energy left to channel Divine Smite.`));
      } else {
        nextSpellSlots = spendSpellSlot(nextSpellSlots, slotLvl);
        const weapon = getWeaponForActor(nextHero);
        const res = resolveAttackRoll({
          attacker: nextHero,
          defender: target,
          weapon,
          attackerRow: nextRows.hero || 'front',
          defenderRow: target.row,
          hasEnemyInFront: hasEnemyInFront(),
          conditions: state.conditions,
          roundNumber,
          rng
        });
        if (res.hit) {
          const baseDice = Math.min(5, 1 + slotLvl) + (isUndeadOrFiend(target) ? 1 : 0);
          const smiteDmg = rollDiceExprCore(`${baseDice}d8`, { rng, doubleDice: res.isCrit }).total;
          res.damage += smiteDmg;
          state.outcomes.push(makeOutcome(nextHero, 'status', `Radiant fire erupts along ${nextHero.name}'s blade as sacred judgement crashes down!`));
        }
        applyAttackEffects({ state, attacker: nextHero, target, result: res, isEnemyTarget: true, targetToken: target, allEnemies: enemies });
        syncEnemyToken(target);
      }
    } else if (action === 'Bardic Inspiration') {
      const maxB = getMaxBardicUses(nextHero);
      if (maxB <= 0) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `${nextHero.name} has not acquired Bardic Inspiration.`));
      } else if (nextResources.bardicUsed >= maxB) {
        state.outcomes.push(makeOutcome(nextHero, 'resource', `${nextHero.name} has spent all Bardic Inspiration until resting.`));
      } else {
        nextResources.bardicUsed += 1;
        state.conditions = addCondition(state.conditions, { targetId: 'hero', name: 'inspired', rounds: 2 });
        state.outcomes.push(makeOutcome(nextHero, 'status', `${nextHero.name} weaves a stirring note of courage through the clash—steadying their next strike!`));
      }
    } else if (action === 'Turn Undead') {
      const maxC = getMaxChannelUses(nextHero);
      if (maxC <= 0) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `${nextHero.name} has not acquired Channel Divinity.`));
      } else if (nextResources.channelUsed >= maxC) {
        state.outcomes.push(makeOutcome(nextHero, 'resource', `${nextHero.name} must rest before channeling divinity again.`));
      } else {
        nextResources.channelUsed += 1;
        const undeadList = enemies.filter((e) => e.hp > 0 && isUndeadOrFiend(e));
        undeadList.forEach((u) => {
          state.conditions = addCondition(state.conditions, { targetId: u.id, name: 'frightened', rounds: 2 });
        });
        state.outcomes.push(
          makeOutcome(
            nextHero,
            'status',
            undeadList.length > 0
              ? `${nextHero.name} raises a blazing holy symbol—unholy foes recoil in terror!`
              : `${nextHero.name} raises a blazing holy symbol, though no undead stand before them to flee.`
          )
        );
      }
    } else if (action === 'Preserve Life') {
      const maxC = getMaxChannelUses(nextHero);
      if (maxC <= 0) {
        state.outcomes.push(makeOutcome(nextHero, 'error', `${nextHero.name} has not acquired Channel Divinity.`));
      } else if (nextResources.channelUsed >= maxC) {
        state.outcomes.push(makeOutcome(nextHero, 'resource', `${nextHero.name} must rest before channeling divinity again.`));
      } else {
        nextResources.channelUsed += 1;
        const injured = [nextHero, ...nextCompanions].filter((a) => (a.hp ?? 0) > 0 && a.hp < a.maxHp);
        const pool = Math.max(5, (nextHero.level || 1) * 5);
        const share = injured.length > 0 ? Math.max(2, Math.floor(pool / injured.length)) : 0;
        injured.forEach((a) => { a.hp = Math.min(a.maxHp, a.hp + share); });
        state.outcomes.push(
          makeOutcome(
            nextHero,
            'heal',
            injured.length > 0
              ? `${nextHero.name} invokes Preserve Life—warm golden light mends wounds across the party!`
              : `${nextHero.name} invokes Preserve Life, bathing the healthy company in soothing warmth.`,
            { heal: share }
          )
        );
      }
    } else if (action === 'Wild Shape') {
      if (nextResources.wildShapeForm) {
        nextResources.wildShapeForm = null;
        nextResources.wildShapeHp = 0;
        state.outcomes.push(makeOutcome(nextHero, 'status', `${nextHero.name} releases the wild spirit and returns smoothly to humanoid form.`));
      } else {
        const maxW = getMaxWildShapeUses(nextHero);
        if (maxW <= 0) {
          state.outcomes.push(makeOutcome(nextHero, 'error', `${nextHero.name} has not acquired Wild Shape.`));
        } else if (nextResources.wildShapeUsed >= maxW) {
          state.outcomes.push(makeOutcome(nextHero, 'resource', `${nextHero.name} must rest before shifting forms again.`));
        } else {
          const form = getWildShapeFormStats(nextHero);
          nextResources.wildShapeUsed += 1;
          nextResources.wildShapeForm = form.name;
          nextResources.wildShapeHp = form.hp;
          state.outcomes.push(makeOutcome(nextHero, 'status', `${nextHero.name}'s silhouette blurs and surges into a fierce ${form.name}!`));
        }
      }
    } else if (action.startsWith('Spell:')) {
      const spellName = action.replace(/^Spell:\s*/i, '').trim();
      const spellLevel = Number(heroCommand.spellLevel ?? 1);
      const check = canCastSpell(nextSpellSlots, spellLevel);
      if (!check.ok) {
        state.outcomes.push(
          makeOutcome(nextHero, 'resource', `${nextHero.name} lacks the arcane reserve to cast ${spellName} and holds back.`)
        );
      } else if (target) {
        nextSpellSlots = spendSpellSlot(nextSpellSlots, spellLevel);
        const castMod = getSpellcastingMod(nextHero);
        const pb = getProfBonus(nextHero.level || 1);
        const dmgExpr = heroCommand.spellDmg || (spellLevel === 0 ? '1d10' : `${Math.max(2, spellLevel + 1)}d6`);
        const res = resolveAttackRoll({
          attacker: nextHero,
          defender: target,
          attackerHitBonusOverride: castMod + pb,
          attackerDmgExprOverride: dmgExpr,
          attackerRow: nextRows.hero || 'front',
          defenderRow: target.row,
          hasEnemyInFront: hasEnemyInFront(),
          conditions: state.conditions,
          rng
        });
        state.outcomes.push(
          makeOutcome(
            nextHero,
            res.hit ? (res.isCrit ? 'crit' : 'hit') : 'miss',
            res.hit
              ? `${nextHero.name} unleashes ${spellName} into ${target.name} for ${res.damage} damage.`
              : `${nextHero.name} casts ${spellName}, but ${target.name} evades the brunt of it.`,
            { targetId: target.id, damage: res.damage }
          )
        );
        if (res.hit) {
          target.hp = Math.max(0, target.hp - res.damage);
          if (target.hp === 0) {
            state.outcomes.push(makeOutcome(nextHero, 'defeat', `${target.name} is defeated!`, { targetId: target.id }));
          }
        }
      }
    } else if (action.startsWith('Tactic:')) {
      const tacticId = action.replace(/^Tactic:\s*/i, '').trim().toLowerCase();
      const tactic = TACTICAL_ACTIONS.find((t) => t.id === tacticId || t.label.toLowerCase() === tacticId) || TACTICAL_ACTIONS[0];
      const skillMod = getSkillModCore(tactic.skill, nextHero, nextHero.skillRanks || {});
      const dc = 12;
      const checkTotal = rollDie(20, rng) + skillMod;
      const success = checkTotal >= dc;

      if (tactic.effect === 'heal_small') {
        const heal = success ? rollDie(4, rng) + 2 : 1;
        nextHero.hp = Math.min(nextHero.maxHp, nextHero.hp + heal);
        state.outcomes.push(makeOutcome(nextHero, 'heal', `${nextHero.name} patches wounds in the fray, recovering ${heal} HP.`, { heal }));
      } else if (tactic.effect === 'dodge' || tactic.effect === 'hidden') {
        if (success) {
          state.conditions = addCondition(state.conditions, { targetId: 'hero', name: tactic.effect, rounds: 1 });
          state.outcomes.push(makeOutcome(nextHero, 'status', `${nextHero.name} uses ${tactic.label} and ${tactic.summary}.`));
        } else {
          state.outcomes.push(makeOutcome(nextHero, 'miss', `${nextHero.name} tries ${tactic.label} but cannot find an opening.`));
        }
      } else if (target && success) {
        if (tactic.effect === 'push_or_prone') {
          state.conditions = addCondition(state.conditions, { targetId: target.id, name: 'prone', rounds: 2 });
        } else if (tactic.effect !== 'rally') {
          state.conditions = addCondition(state.conditions, { targetId: target.id, name: tactic.effect, rounds: 1 });
        }
        state.outcomes.push(makeOutcome(nextHero, 'status', `${nextHero.name} uses ${tactic.label}—${target.name} ${tactic.summary}.`));
      } else {
        state.outcomes.push(makeOutcome(nextHero, 'miss', `${nextHero.name} attempts ${tactic.label}, but it fails to take hold.`));
      }
    } else if (target) {
      // Weapon / basic attack with range & row enforcement
      const weaponName = action.startsWith('Weapon:') ? action.replace(/^Weapon:\s*/i, '').trim() : null;
      const wsForm = nextResources.wildShapeForm ? getWildShapeFormStats(nextHero) : null;
      const weapon = wsForm
        ? { name: `${wsForm.name} Claws`, category: 'Weapon', equipped: true, dmg: wsForm.dmg, ability: 'str', rangeType: 'melee' }
        : getWeaponForActor(nextHero, weaponName);
      const props = getWeaponProperties(weapon);

      // Enforce melee range consistency with row + 12x12 grid
      const needsFrontRow = props.rangeType === 'melee' && (nextRows.hero || 'front') === 'back' && hasEnemyInFront();
      const distFt = getGridDistFt(heroToken, target);
      const outOfReach = props.rangeType !== 'ranged' && (needsFrontRow || distFt > props.reachFt);

      if (outOfReach) {
        if (moveRemainingFt >= 5) {
          // Auto-shift forward into range using movement
          nextRows.hero = 'front';
          const step = stepToward(heroToken, target, Math.max(1, Math.floor(moveRemainingFt / 5)));
          const movedFt = getGridDistFt(heroToken, step);
          heroToken.x = step.x;
          heroToken.y = step.y;
          nextHero.x = step.x;
          nextHero.y = step.y;
          state.turnMoveUsed += Math.max(5, movedFt);
          state.outcomes.push(makeOutcome(nextHero, 'move', `${nextHero.name} surges forward to close the gap with ${target.name}.`));
        } else {
          state.outcomes.push(
            makeOutcome(nextHero, 'error', `${nextHero.name} cannot reach ${target.name} with a melee strike this turn.`, { blocked: true })
          );
          syncEnemyToken(target);
          return finalizeResult({ state, nextHero, nextCompanions, nextTokens, nextRows, nextSpellSlots, nextResources, roundNumber, heroToken });
        }
      }

      const coverBonus = props.rangeType !== 'ranged' && target.row === 'back' && hasEnemyInFront() ? 2 : 0;
      const heroRowNow = nextRows.hero || 'front';
      const echoIsUp = Boolean(nextResources.echoActive);
      const echoLaunchesMain = echoIsUp && heroRowNow !== 'front';
      const mainAttacker = echoLaunchesMain
        ? { ...nextHero, id: 'echo', name: `${nextHero.name}'s Echo` }
        : nextHero;
      const mainAttackerRow = echoLaunchesMain ? (nextResources.echoRow || 'front') : heroRowNow;

      const res = resolveAttackRoll({
        attacker: mainAttacker,
        defender: target,
        weapon,
        attackerRow: mainAttackerRow,
        defenderRow: target.row,
        hasEnemyInFront: hasEnemyInFront(),
        coverBonus,
        stance: heroCommand.stance || 'Normal',
        conditions: state.conditions,
        roundNumber,
        targetHasNotActed: roundNumber === 1,
        luckAvailable: Math.max(0, getMaxLuckPoints(nextHero) - nextResources.luckUsed),
        rng
      });
      if (res.usedLuck) nextResources.luckUsed += 1;
      applyAttackEffects({ state, attacker: mainAttacker, target, result: res, isEnemyTarget: true, targetToken: target, allEnemies: enemies });

      // Front-row Echo Knight bonus: automatic weaker (~50%, min 1) spectral Echo follow-up beat from Echo rectangle
      if (echoIsUp && heroRowNow === 'front' && target.hp > 0) {
        const echoActor = { ...nextHero, id: 'echo', name: `${nextHero.name}'s Echo` };
        const echoRes = resolveAttackRoll({
          attacker: echoActor,
          defender: target,
          weapon,
          attackerRow: nextResources.echoRow || 'front',
          defenderRow: target.row,
          hasEnemyInFront: hasEnemyInFront(),
          conditions: state.conditions,
          roundNumber,
          rng
        });
        if (echoRes.hit) {
          echoRes.damage = Math.max(1, Math.round((echoRes.damage || 1) * 0.5));
          echoRes.damageType = 'arcane';
          echoRes.isEcho = true;
        }
        applyAttackEffects({ state, attacker: echoActor, target, result: echoRes, isEnemyTarget: true, targetToken: target, allEnemies: enemies });
        syncEnemyToken(target);
      }

      // Two-Weapon Fighting / Nick offhand follow-up
      const offhand = getOffhandWeapon(nextHero, weapon);
      if (target.hp > 0 && (res.bonusFollowUp === 'nick' || (props.light && offhand))) {
        const offRes = resolveAttackRoll({
          attacker: nextHero,
          defender: target,
          weapon: offhand || weapon,
          isOffhand: true,
          attackerRow: nextRows.hero || 'front',
          defenderRow: target.row,
          hasEnemyInFront: hasEnemyInFront(),
          conditions: state.conditions,
          rng
        });
        applyAttackEffects({ state, attacker: nextHero, target, result: offRes, isEnemyTarget: true, targetToken: target, allEnemies: enemies });
      }
    }
  }

  const livingAfterHero = enemies.filter((e) => e.hp > 0);
  if (skipPhase2And3 && livingAfterHero.length > 0 && nextHero.hp > 0) {
    const partialLines = state.outcomes.map((o) => o.text);
    return {
      hero: nextHero,
      companions: nextCompanions,
      mapTokens: nextTokens,
      partyRows: nextRows,
      spellSlots: nextSpellSlots,
      resources: nextResources,
      conditions: state.conditions,
      deathSaves: state.deathSaves,
      turnMoveUsed: state.turnMoveUsed,
      outcomes: state.outcomes,
      summaryLines: partialLines,
      battleEnded: false,
      victory: false,
      turnPartial: true,
      dmPrompt: buildNarrationPrompt({ summaryLines: partialLines, roundNumber, battleEnded: false, victory: false })
    };
  }

  // =========================================================================
  // PHASE 2: AI COMPANION TURNS (Book-accurate kits + Protect/Aggressive/Save)
  // =========================================================================
  for (const comp of nextCompanions) {
    if ((comp.hp ?? 0) <= 0) continue;
    const compToken = nextTokens.find((t) => t.id === comp.id || t.name === comp.name);
    const compRow = nextRows[comp.id] || (comp.archetype === 'Tank' ? 'front' : 'back');
    const livingEnemies = enemies.filter((e) => e.hp > 0);
    if (livingEnemies.length === 0) break;

    const kit = COMPANION_KITS[comp.name] || {};
    const compLvl = comp.level || 1;
    const cantrips = (comp.cantrips || kit.cantrips || []).filter(c => compLvl >= (c.unlockLevel || 1));
    const spells = (comp.spells || kit.spells || []).filter(s => compLvl >= (s.unlockLevel || 1));
    const rawSig = comp.signatureSkill || kit.signatureSkill || null;
    const sig = rawSig && compLvl >= (rawSig.unlockLevel || 1) ? rawSig : null;
    const maxSlots = comp.maxSpellSlots ?? kit.maxSpellSlots ?? 0;
    const slotsUsed = nextResources.companionSpellSlotsUsed[comp.id] || 0;
    const slotsLeft = Math.max(0, maxSlots - slotsUsed);
    const sigUsed = nextResources.companionSigUses[comp.id] || 0;
    const sigLeft = sig ? Math.max(0, (sig.maxUses || 1) - sigUsed) : 0;

    // Helper: pick most injured living party member (Hero OR companion)
    const partyPool = [
      ...(nextHero.hp > 0 ? [{ isHero: true, ref: nextHero, name: nextHero.name, id: nextHero.id || 'hero' }] : []),
      ...nextCompanions.filter(c => (c.hp ?? 0) > 0).map(c => ({ isHero: false, ref: c, name: c.name, id: c.id }))
    ];
    const findMostInjured = (threshold) => {
      const hurt = partyPool
        .filter(m => (m.ref.hp / Math.max(1, m.ref.maxHp || 1)) < threshold)
        .sort((a, b) => (a.ref.hp / Math.max(1, a.ref.maxHp || 1)) - (b.ref.hp / Math.max(1, b.ref.maxHp || 1)));
      return hurt[0] || null;
    };

    const healSpell = spells.find(s => s.kind === 'heal');
    const wardSpell = spells.find(s => s.kind === 'ward');
    const aoeSpell = spells.find(s => s.kind === 'aoe');
    const isSaveMode = comp.stance === 'Save Resources';
    const isProtectMode = comp.stance === 'Protect Hero';
    const isAggroMode = comp.stance === 'Aggressive';

    const applyPartyHeal = (targetEntry, amount, label, proseLine, cleanse = false) => {
      targetEntry.ref.hp = Math.min(targetEntry.ref.maxHp || 10, (targetEntry.ref.hp || 0) + amount);
      if (cleanse) {
        state.conditions = (state.conditions || []).filter(c => !(c.targetId === targetEntry.id && c.name === 'poisoned'));
      }
      state.outcomes.push(makeOutcome(comp, 'heal', proseLine, { heal: amount, targetId: targetEntry.id, label }));
    };

    // 1) PROTECT MODE: Heal injured party member (<60%), then defensive ward / party rally
    if (isProtectMode) {
      const hurtTarget = findMostInjured(0.60);
      if (hurtTarget) {
        if (sig && (sig.kind === 'heal' || sig.kind === 'heal_cleanse') && sigLeft > 0) {
          const heal = Math.max(3, rollDiceExprCore(sig.healExpr || '2d6', { rng }).total + (sig.healBonus || 2));
          nextResources.companionSigUses[comp.id] = sigUsed + 1;
          const proseLine = sig.prose
            ? sig.prose(comp, hurtTarget)
            : `${comp.name} uses ${sig.name}, tending ${hurtTarget.name}’s wounds!`;
          applyPartyHeal(hurtTarget, heal, sig.name, proseLine, sig.kind === 'heal_cleanse');
          continue;
        }
        if (healSpell && slotsLeft > 0) {
          const heal = Math.max(2, rollDiceExprCore(healSpell.healExpr || '1d8', { rng }).total + (healSpell.healBonus || 2));
          nextResources.companionSpellSlotsUsed[comp.id] = slotsUsed + 1;
          applyPartyHeal(
            hurtTarget, heal, healSpell.name,
            `${comp.name} weaves ${healSpell.name}, sending warm restorative light to ${hurtTarget.name}!`
          );
          continue;
        }
      }
      // Generic Healer archetype fallback if no kit heal available
      const healUses = nextResources.companionHealingUses[comp.id] || 0;
      if (comp.archetype === 'Healer' && healUses < 3 && hurtTarget) {
        const heal = Math.max(2, rollDie(8, rng) + Math.max(1, calcMod(comp.stats?.wis ?? 12)));
        nextResources.companionHealingUses[comp.id] = healUses + 1;
        applyPartyHeal(hurtTarget, heal, 'Restorative Aid', `${comp.name} rushes in with restorative aid, steadying ${hurtTarget.name}.`);
        continue;
      }
      // Party rally / buff signature skill
      if (sig && sig.kind === 'buff_party' && sigLeft > 0) {
        nextResources.companionSigUses[comp.id] = sigUsed + 1;
        partyPool.forEach(m => {
          state.conditions = addCondition(state.conditions, { targetId: m.id, name: 'blessed', rounds: 2 });
        });
        const proseLine = sig.prose ? sig.prose(comp) : `${comp.name} triggers ${sig.name}, steeling the company!`;
        state.outcomes.push(makeOutcome(comp, 'status', proseLine, { label: sig.name }));
        continue;
      }
      // Defensive ward spell when hero is threatened
      if (wardSpell && slotsLeft > 0 && findMostInjured(0.85)) {
        nextResources.companionSpellSlotsUsed[comp.id] = slotsUsed + 1;
        state.conditions = addCondition(state.conditions, { targetId: comp.id, name: 'dodge', rounds: 1 });
        if (nextHero.hp > 0) state.conditions = addCondition(state.conditions, { targetId: nextHero.id || 'hero', name: 'dodge', rounds: 1 });
        state.outcomes.push(makeOutcome(comp, 'status', `${comp.name} raises ${wardSpell.name}, veiling the party in shimmering protection!`, { label: wardSpell.name }));
        continue;
      }
    }

    // 2) AGGRESSIVE MODE: Emergency heal only (<25%), else spend signature bursts & leveled offensive spells!
    if (isAggroMode) {
      const critHurt = findMostInjured(0.25);
      if (critHurt && sig && (sig.kind === 'heal' || sig.kind === 'heal_cleanse') && sigLeft > 0) {
        const heal = Math.max(3, rollDiceExprCore(sig.healExpr || '2d6', { rng }).total + (sig.healBonus || 2));
        nextResources.companionSigUses[comp.id] = sigUsed + 1;
        applyPartyHeal(critHurt, heal, sig.name, sig.prose ? sig.prose(comp, critHurt) : `${comp.name} rushes ${sig.name} to ${critHurt.name}!`, sig.kind === 'heal_cleanse');
        continue;
      }
      if (sig && sig.kind === 'aoe_ward' && sigLeft > 0) {
        nextResources.companionSigUses[comp.id] = sigUsed + 1;
        let total = 0;
        livingEnemies.forEach(e => {
          const dmg = Math.max(3, rollDiceExprCore(sig.dmgExpr || '2d8', { rng }).total);
          e.hp = Math.max(0, e.hp - dmg);
          total += dmg;
        });
        partyPool.forEach(m => {
          state.conditions = addCondition(state.conditions, { targetId: m.id, name: 'dodge', rounds: 1 });
        });
        const proseLine = sig.prose ? sig.prose(comp) : `${comp.name} unleashes ${sig.name} across the enemy line!`;
        state.outcomes.push(makeOutcome(comp, 'hit', proseLine, { damage: total, damageType: sig.dmgType || 'radiant', targetId: livingEnemies[0]?.id, spell: sig.name, label: sig.name }));
        continue;
      }
      if (sig && sig.kind === 'burst_single' && sigLeft > 0) {
        const focus = [...livingEnemies].sort((a, b) => a.hp - b.hp)[0];
        const dmg = Math.max(4, rollDiceExprCore(sig.dmgExpr || '3d6', { rng }).total + 3);
        focus.hp = Math.max(0, focus.hp - dmg);
        nextResources.companionSigUses[comp.id] = sigUsed + 1;
        const proseLine = sig.prose ? sig.prose(comp, focus) : `${comp.name} lands ${sig.name} on ${focus.name}!`;
        state.outcomes.push(makeOutcome(comp, 'hit', proseLine, { damage: dmg, damageType: sig.dmgType || 'arcane', targetId: focus.id, spell: sig.name, label: sig.name }));
        continue;
      }
      if (aoeSpell && slotsLeft > 0) {
        nextResources.companionSpellSlotsUsed[comp.id] = slotsUsed + 1;
        let total = 0;
        livingEnemies.forEach(e => {
          const dmg = Math.max(2, rollDiceExprCore(aoeSpell.dmgExpr || '2d6', { rng }).total);
          e.hp = Math.max(0, e.hp - dmg);
          total += dmg;
        });
        state.outcomes.push(makeOutcome(comp, 'hit', `${comp.name} unleashes ${aoeSpell.name}, engulfing the foes in roaring force!`, { damage: total, damageType: aoeSpell.dmgType || 'fire', targetId: livingEnemies[0]?.id, spell: aoeSpell.name, label: aoeSpell.name }));
        continue;
      }
    }

    // 3) SAVE MODE: Tanks hold guard; others conserve spell slots
    if (isSaveMode && comp.archetype === 'Tank') {
      state.conditions = addCondition(state.conditions, { targetId: comp.id, name: 'dodge', rounds: 1 });
      state.outcomes.push(makeOutcome(comp, 'status', `${comp.name} braces behind a tight guard, conserving strength and holding the line.`));
      continue;
    }

    // 3b) KIT CANTRIPS & RANGED SIGNATURES (All stances! Keeps Gandalf casting spells & Bilbo tossing stones instead of swinging melee weapons!)
    if (cantrips.length > 0 && comp.unitType !== 'allied_squad') {
      const cantrip = cantrips[(roundNumber - 1) % cantrips.length] || cantrips[0];
      const cTarget = isAggroMode
        ? [...livingEnemies].sort((a, b) => a.hp - b.hp)[0]
        : (livingEnemies.find((e) => e.row === 'front') || livingEnemies[0]);
      const dmg = Math.max(1, rollDiceExprCore(cantrip.dmgExpr || '1d6', { rng }).total);
      cTarget.hp = Math.max(0, cTarget.hp - dmg);
      const isThrow = /stone|rock|pebble|toss|sling/i.test(cantrip.name);
      const verb = isThrow
        ? `${comp.name} hurls a ${cantrip.name} from cover at ${cTarget.name} for ${dmg} damage!`
        : `${comp.name} casts ${cantrip.name} at ${cTarget.name} for ${dmg} damage!`;
      state.outcomes.push(makeOutcome(comp, 'hit', verb, {
        damage: dmg,
        damageType: cantrip.dmgType || 'arcane',
        targetId: cTarget.id,
        spell: cantrip.name,
        label: cantrip.name
      }));
      syncEnemyToken(cTarget);
      continue;
    }

    // Select target: Aggressive picks lowest HP enemy to finish off; Protect Hero picks front-line threat
    const target = comp.stance === 'Aggressive'
      ? [...livingEnemies].sort((a, b) => a.hp - b.hp)[0]
      : livingEnemies.find((e) => e.row === 'front') || livingEnemies[0];

    const weapon = getWeaponForActor(comp);
    const props = getWeaponProperties(weapon);
    const res = resolveAttackRoll({
      attacker: { ...comp, x: compToken?.x ?? 2, y: compToken?.y ?? 8 },
      defender: target,
      weapon,
      attackerRow: compRow,
      defenderRow: target.row,
      hasEnemyInFront: hasEnemyInFront(),
      stance: comp.stance === 'Aggressive' && comp.archetype === 'Striker' ? 'Reckless Attack' : 'Normal',
      conditions: state.conditions,
      rng
    });
    if (comp.unitType === 'allied_squad') {
      const liveNow = getLiveMobCount(comp);
      comp.count = liveNow;
      if (liveNow <= 0) continue;
      const ratio = Math.max(0.4, liveNow / Math.max(1, comp.maxCount || liveNow));
      const bonusDmg = Math.max(1, Math.round(rollDie(8, rng) * ratio * (comp.stance === 'Aggressive' ? 1.4 : 1.0)));
      const hitTarget = res.hit || rng() < 0.72;
      if (hitTarget && target) {
        const wasMob = (target.maxCount || 1) > 1 && (target.hpPerUnit || 0) > 0;
        const prevEnemyCnt = wasMob ? getLiveMobCount(target) : 1;
        target.hp = Math.max(0, target.hp - bonusDmg);
        const nextEnemyCnt = wasMob ? getLiveMobCount(target) : (target.hp > 0 ? 1 : 0);
        if (wasMob) target.count = nextEnemyCnt;
        const dropped = wasMob ? Math.max(0, prevEnemyCnt - nextEnemyCnt) : 0;
        const squadVerb = comp.stance === 'Protect Hero'
          ? 'locks shields and drives into'
          : comp.stance === 'Aggressive'
            ? 'charges in a fierce wave against'
            : 'harries the flanks of';
        const tail = wasMob && dropped > 0
          ? (nextEnemyCnt > 0 ? ` — ${dropped} fall!` : ' — routing the entire group!')
          : (target.hp <= 0 ? ' — bringing them down!' : '!');
        state.outcomes.push(makeOutcome(comp, 'hit', `The ${comp.name} ${squadVerb} ${target.name}${tail}`, { targetId: target.id, damage: bonusDmg }));
        syncEnemyToken(target);
      } else {
        state.outcomes.push(makeOutcome(comp, 'status', `The ${comp.name} holds formation tightly, trading blows with ${target ? target.name : 'the enemy line'}.`));
      }
      continue;
    }

    applyAttackEffects({
      state,
      attacker: comp,
      target,
      result: res,
      isEnemyTarget: true,
      targetToken: target,
      allEnemies: enemies
    });
  }

  // =========================================================================
  // PHASE 3: DETERMINISTIC ENEMY TURNS (BESTIARY stats + grid proximity)
  // =========================================================================
  const partyAllies = [nextHero, ...nextCompanions].filter((a) => (a.hp ?? 0) > 0);
  for (const enemy of enemies) {
    if (enemy.hp <= 0) {
      syncEnemyToken(enemy);
      continue;
    }
    const livingAllies = partyAllies.filter((a) => (a.hp ?? 0) > 0);
    if (livingAllies.length === 0) break;

    // Prefer Tanks in Protect Hero stance or closest party member
    const protector = livingAllies.find((a) => !a.isHero && a.archetype === 'Tank' && a.stance === 'Protect Hero');
    const chosenTarget = protector || [...livingAllies].sort((a, b) => {
      const ta = nextTokens.find((t) => t.id === a.id) || heroToken;
      const tb = nextTokens.find((t) => t.id === b.id) || heroToken;
      return getGridDistFt(enemy, ta) - getGridDistFt(enemy, tb);
    })[0];

    const { hitBonus, dmgExpr } = parseBestiaryAttack(enemy.atk);
    const targetRow = nextRows[chosenTarget.id] || 'front';
    const backRowCover = targetRow === 'back' && livingAllies.some((a) => (nextRows[a.id] || 'front') === 'front') ? 2 : 0;

    // Protection fighting style reaction (adjacent ally with shield imposes disadvantage)
    const protectedByAlly = livingAllies.some(
      (a) => a.id !== chosenTarget.id && a.fightingStyle === 'Protection' && (a.inventory || []).some((i) => i.equipped && i.category === 'Shield')
    );

    // Fragile 1-HP Echo: enemies swinging at the Front line may target the Echo, rolling properly against Echo AC (14 + Prof)
    if (nextResources.echoActive && targetRow === 'front' && (nextResources.echoRow || 'front') === 'front' && rng() < 0.22) {
      const echoAc = getEchoAc(nextHero.level || 1);
      const echoRoll = rollDie(20, rng);
      const echoHit = echoRoll === 20 || (echoRoll !== 1 && (echoRoll + hitBonus) >= echoAc);
      if (echoHit) {
        nextResources.echoActive = false;
        state.outcomes.push(
          makeOutcome(enemy, 'hit', `${enemy.name} slashes through the spectral Echo—the Echo shatters into mist!`, {
            targetId: 'echo',
            damage: 1,
            damageType: 'arcane'
          })
        );
      } else {
        state.outcomes.push(
          makeOutcome(enemy, 'miss', `The blow passes harmlessly through the flickering Echo!`, {
            targetId: 'echo'
          })
        );
      }
      continue;
    }

    const res = resolveAttackRoll({
      attacker: { id: enemy.id, name: enemy.name, level: nextHero.level || 1, stats: { str: 14, dex: 12, con: 14 } },
      defender: chosenTarget,
      attackerHitBonusOverride: hitBonus,
      attackerDmgExprOverride: dmgExpr,
      attackerRow: enemy.row,
      defenderRow: targetRow,
      hasEnemyInFront: true,
      coverBonus: backRowCover,
      conditions: protectedByAlly
        ? addCondition(state.conditions, { targetId: chosenTarget.id, name: 'dodge', rounds: 1 })
        : state.conditions,
      rng
    });

    // Interception fighting style reaction reduces damage to ally by 1d10 + PB
    const interceptor = livingAllies.find(
      (a) => a.id !== chosenTarget.id && a.fightingStyle === 'Interception'
    );
    // Weakened mobs/swarms strike softer as their numbers fall
    if (res.hit && (enemy.maxCount || 1) > 1 && (enemy.hpPerUnit || 0) > 0) {
      const liveNow = getLiveMobCount(enemy);
      const ratio = Math.max(0.3, liveNow / enemy.maxCount);
      res.damage = Math.max(1, Math.round(res.damage * ratio));
    }

    if (res.hit && interceptor && res.damage > 0) {
      const reduced = rollDie(10, rng) + getProfBonus(interceptor.level || 1);
      res.damage = Math.max(1, res.damage - reduced);
      state.outcomes.push(
        makeOutcome(interceptor, 'status', `${interceptor.name} intercepts part of the blow aimed at ${chosenTarget.name}!`)
      );
    }

    if (chosenTarget.id === 'hero' && res.hit && nextResources.wildShapeHp > 0) {
      const absorbed = Math.min(nextResources.wildShapeHp, res.damage);
      nextResources.wildShapeHp -= absorbed;
      res.damage -= absorbed;
      if (nextResources.wildShapeHp <= 0) {
        const oldForm = nextResources.wildShapeForm;
        nextResources.wildShapeForm = null;
        nextResources.wildShapeHp = 0;
        state.outcomes.push(makeOutcome(nextHero, 'status', `The ${oldForm} form shatters under the blow, snapping ${nextHero.name} back to humanoid form!`));
      }
    }
    applyAttackEffects({
      state,
      attacker: enemy,
      target: chosenTarget,
      result: res,
      isEnemyTarget: false,
      targetToken: nextTokens.find((t) => t.id === chosenTarget.id),
      allEnemies: enemies
    });
    if (chosenTarget.id === 'hero' && !res.hit && hasCondition(state.conditions, 'hero', 'riposte') && enemy.hp > 0) {
      state.conditions = consumeCondition(state.conditions, 'hero', 'riposte');
      const ripRes = resolveAttackRoll({
        attacker: nextHero,
        defender: enemy,
        weapon: getWeaponForActor(nextHero),
        attackerRow: nextRows.hero || 'front',
        defenderRow: enemy.row,
        hasEnemyInFront: hasEnemyInFront(),
        conditions: state.conditions,
        roundNumber,
        rng
      });
      if (ripRes.hit) {
        ripRes.damage += rollDie(getSuperiorityDieSides(nextHero), rng);
      }
      state.outcomes.push(makeOutcome(nextHero, 'status', `${nextHero.name} springs a lightning counter-strike!`));
      applyAttackEffects({ state, attacker: nextHero, target: enemy, result: ripRes, isEnemyTarget: true, targetToken: enemy, allEnemies: enemies });
      syncEnemyToken(enemy);
    }

    syncEnemyToken(enemy);
  }

  // =========================================================================
  // PHASE 4: TICK CONDITIONS & FINALIZE
  // =========================================================================
  for (const entity of [nextHero, ...nextCompanions, ...enemies]) {
    const ticked = tickConditions(state.conditions, entity.id);
    state.conditions = ticked.next;
  }

  return finalizeResult({ state, nextHero, nextCompanions, nextTokens, nextRows, nextSpellSlots, nextResources, roundNumber, heroToken });
};

const finalizeResult = ({ state, nextHero, nextCompanions, nextTokens, nextRows, nextSpellSlots, nextResources, roundNumber, heroToken }) => {
  const allEnemyTokens = (nextTokens || []).filter((t) => t.type === 'enemy');
  const livingEnemies = allEnemyTokens.filter((t) => (t.hp ?? 1) > 0);
  const hadEnemies = allEnemyTokens.length > 0;
  const heroAlive = nextHero.hp > 0;
  const victory = hadEnemies && livingEnemies.length === 0;
  const battleEnded = victory || (!heroAlive && state.deathSaves.fail >= 3);

  // Compute initiative / speed order (DEX mod + Alert +5 for party; speed bonus for foes)
  const initRng = state?.rng || Math.random;
  const initEnemies = (nextTokens || []).filter((t) => t.type === 'enemy');
  const initiativeScores = new Map();
  const heroFeats = getActorFeats(nextHero);
  const heroAlert = heroFeats.some((f) => f.includes('alert')) ? 5 : 0;
  const heroGloom = hasSubclass(nextHero, 'gloom stalker') ? Math.max(0, calcMod(nextHero.stats?.wis ?? 10)) : 0;
  initiativeScores.set('hero', rollDie(20, initRng) + calcMod(nextHero.stats?.dex ?? 10) + heroAlert + heroGloom);
  nextCompanions.forEach((c) => {
    const cFeats = getActorFeats(c);
    const cAlert = cFeats.some((f) => f.includes('alert')) ? 5 : 0;
    initiativeScores.set(c.id, rollDie(20, initRng) + calcMod(c.stats?.dex ?? 10) + cAlert);
  });
  initEnemies.forEach((e) => {
    const spdBonus = Math.floor(((e.speed || 30) - 25) / 5);
    initiativeScores.set(e.id, rollDie(20, initRng) + Math.max(0, spdBonus));
  });
  const initiativeOrder = [...initiativeScores.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, score]) => ({ id, score }));

  const initRank = new Map(initiativeOrder.map((entry, idx) => [entry.id, idx]));
  const orderedOutcomes = [...state.outcomes].sort((a, b) => {
    const ra = initRank.has(a.actorId) ? initRank.get(a.actorId) : 999;
    const rb = initRank.has(b.actorId) ? initRank.get(b.actorId) : 999;
    return ra - rb;
  });

  const summaryLines = orderedOutcomes.map((o) => o.text);
  const dmPrompt = buildNarrationPrompt({ summaryLines, roundNumber, battleEnded, victory });

  return {
    hero: nextHero,
    companions: nextCompanions,
    mapTokens: nextTokens,
    partyRows: nextRows,
    spellSlots: nextSpellSlots,
    resources: nextResources,
    conditions: state.conditions,
    deathSaves: state.deathSaves,
    turnMoveUsed: state.turnMoveUsed,
    outcomes: orderedOutcomes,
    initiativeOrder,
    summaryLines,
    battleEnded,
    victory,
    dmPrompt
  };
};

/**
 * Builds a strict, hidden-roll narration prompt for the AI DM.
 * Contains ONLY semantic outcomes (never dice, d20s, modifiers, or AC numbers).
 */
const shouldHideEnemyHp = (enemy) => {
  if (!enemy) return false;
  if (enemy.hideHp === true) return true;
  if (enemy.hideHp === false) return false;
  const blob = `${enemy.name || ''} ${enemy.type || ''} ${Array.isArray(enemy.traits) ? enemy.traits.join(' ') : (enemy.traits || '')}`.toLowerCase();
  return /mystery|unknown|shrouded|masked|hidden|unseen|\bboss\b|legendary/.test(blob);
};

const formatCombatRoundBubble = (rawText) => {
  const s = String(rawText || '');
  if (!/^\[Combat Round \d+ — Narrate Outcomes Only\]/i.test(s)) return null;
  const roundMatch = s.match(/\[Combat Round (\d+)/i);
  const roundLabel = roundMatch ? `Round ${roundMatch[1]}` : 'Combat Round';
  const afterHeader = s.split(/Verified round outcomes:\s*/i)[1] || '';
  const outcomeLines = afterHeader
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('- '))
    .map((l) => l.slice(2).trim())
    .filter(Boolean);
  if (outcomeLines.length === 0) return `${roundLabel}: The combatants clash.`;
  return `${roundLabel}: ${outcomeLines.join(' ')}`;
};

const buildNarrationPrompt = ({ summaryLines = [], roundNumber = 1, battleEnded = false, victory = false, rewardXp = 0, rewardGold = 0 }) => {
  const lines = summaryLines.length ? summaryLines.map((l) => `- ${l}`).join('\n') : '- The combatants circle warily.';
  const rewardLine = rewardXp > 0 || rewardGold > 0
    ? ` The party earned ${rewardXp} XP and ${rewardGold} gold (already awarded on the client).`
    : '';
  const endingNote = battleEnded
    ? victory
      ? `\nAll foes are defeated.${rewardLine} Narrate the victory cleanly. Do NOT emit [XP:], [GOLD:], or [ITEM_ADD:] tags — just close the scene.`
      : '\nThe hero has fallen. Narrate the dramatic turn cleanly. Do NOT emit [XP:], [GOLD:], or [ITEM_ADD:] tags.'
    : '';

  return [
    `[Combat Round ${roundNumber} — Narrate Outcomes Only]`,
    'STRICT NARRATION RULE: Write 2–3 punchy, vivid story sentences describing the exchange below.',
    'Do NOT mention dice, die rolls, d20 results, modifiers, saving throws, difficulty numbers, or AC numbers anywhere.',
    'Do NOT override or change any damage, healing, or defeat outcomes listed below, and do NOT emit [HP:] tags (HP is already updated on the client).',
    'Verified round outcomes:',
    lines + endingNote
  ].join('\n');
};

// ============================================================
// INLINED TAG PARSER (formerly src/combat/tagParser.js)
// ============================================================
/**
 * src/combat/tagParser.js
 * Strict bracketed tag parser for AI Dungeon Master replies in Phoenix_DnD.
 * Validates coordinate bounds, numeric deltas, and malformed tags, returning
 * structured `actions`, `warnings`, and `cleanText` instead of silently desyncing state.
 */

const MAP_SIZE_DEFAULT = 12;

const parseStoryTags = (reply = '', options = {}) => {
  const { mapSize = MAP_SIZE_DEFAULT, inBattle = false } = options;
  const raw = String(reply || '');
  const warnings = [];

  const actions = {
    battleStart: false,
    battleEnd: false,
    bookEnd: false,
    shortRest: false,
    longRest: false,
    shopOpen: false,
    shopClose: false,
    hpDelta: 0,
    xpDelta: 0,
    goldDelta: 0,
    itemsAdded: [],
    itemsRemoved: [],
    itemsUpgraded: [],
    chapterTarget: null,
    chapterAdvance: false,
    moves: [],
    location: null,
    petAdded: null,
    petHpDelta: 0,
    petRemoved: false,
    companionsJoined: [],
    companionsLeft: [],
    companionsReturned: [],
    companionsArrived: [],
    companionsEvolved: [],
    resolves: []
  };

  // Match all [TAG...] blocks for inspection & unknown/malformed detection
  const tagBlocks = [...raw.matchAll(/\[([A-Z_]+)(?::\s*([^\]]*))?\]/gi)];

  for (const match of tagBlocks) {
    const full = match[0];
    const tag = match[1].toUpperCase();
    const payload = (match[2] ?? '').trim();

    switch (tag) {
      case 'BATTLE_START':
      case 'COMBAT_START':
      case 'COMBAT':
        actions.battleStart = true;
        if (payload) {
          const parsed = payload
            .split(/[,|;]/)
            .map(s => s.replace(/^\s*\d+\s*[x×]\s*/i, '').trim())
            .filter(Boolean);
          if (parsed.length > 0) {
            actions.battleEnemies = [...(actions.battleEnemies || []), ...parsed];
          }
        }
        break;
      case 'ENEMY':
        if (payload) {
          const parsed = payload.split(/[,|;]/).map(s => s.trim()).filter(Boolean);
          if (parsed.length > 0) {
            actions.battleEnemies = [...(actions.battleEnemies || []), ...parsed];
          }
        }
        break;
      case 'BATTLE_END':
        actions.battleEnd = true;
        break;
      case 'BOOK_END':
      case 'STORY_END':
      case 'CAMPAIGN_END':
        actions.bookEnd = true;
        break;
      case 'SHORT_REST':
        if (inBattle) warnings.push('Ignored [SHORT_REST] mid-battle.');
        else actions.shortRest = true;
        break;
      case 'LONG_REST':
        if (inBattle) warnings.push('Ignored [LONG_REST] mid-battle.');
        else actions.longRest = true;
        break;
      case 'SHOP_OPEN':
        actions.shopOpen = true;
        break;
      case 'SHOP_CLOSE':
        actions.shopClose = true;
        break;

      case 'HP': {
        const m = payload.match(/^([+-]?\d+)$/);
        if (!m) {
          warnings.push(`Malformed HP tag ignored: ${full}`);
        } else if (inBattle) {
          warnings.push(`Ignored AI [HP] tag during client-resolved battle: ${full}`);
        } else {
          actions.hpDelta += Number(m[1]);
        }
        break;
      }

      case 'XP': {
        const m = payload.match(/^([+-]?\d+)$/);
        if (!m) warnings.push(`Malformed XP tag ignored: ${full}`);
        else actions.xpDelta += Number(m[1]);
        break;
      }

      case 'GOLD': {
        const m = payload.match(/^([+-]?\d+)$/);
        if (!m) warnings.push(`Malformed GOLD tag ignored: ${full}`);
        else actions.goldDelta += Number(m[1]);
        break;
      }

      case 'MOVE': {
        const m = payload.match(/^([a-zA-Z0-9_]+)\s*=\s*(-?\d+)\s*,\s*(-?\d+)$/);
        if (!m) {
          warnings.push(`Malformed MOVE tag ignored: ${full}`);
        } else {
          const rawX = Number(m[2]);
          const rawY = Number(m[3]);
          if (rawX < 1 || rawX > mapSize || rawY < 1 || rawY > mapSize) {
            warnings.push(`Out-of-bounds MOVE clamped for "${m[1]}": (${rawX}, ${rawY})`);
          }
          actions.moves.push({
            id: m[1],
            x: Math.max(0, Math.min(mapSize - 1, rawX - 1)),
            y: Math.max(0, Math.min(mapSize - 1, rawY - 1))
          });
        }
        break;
      }

      case 'ITEM_ADD':
      case 'ADD_ITEM':
      case 'ITEM_GAIN':
      case 'GAIN_ITEM':
      case 'LOOT': {
        const parts = payload.split('|').map((s) => s.trim());
        const itemName = parts[0] || '';
        const isPlaceholder = !itemName || /^(n|x|item|tbd|none|placeholder|\?+)$/i.test(itemName);
        if (isPlaceholder) {
          warnings.push(`Malformed or placeholder ${tag} tag ignored: ${full}`);
        } else {
          actions.itemsAdded.push({
            name: itemName,
            category: parts[1] && parts[1] !== 'Loot' ? parts[1] : undefined,
            desc: parts[2] || ''
          });
        }
        break;
      }

      case 'ITEM_REMOVE':
      case 'REMOVE_ITEM': {
        const parts = payload.split('|').map((s) => s.trim());
        const itemName = parts[0] || '';
        if (!itemName) {
          warnings.push(`Malformed ${tag} tag ignored: ${full}`);
        } else {
          actions.itemsRemoved.push(itemName);
        }
        break;
      }

      case 'ITEM_UPGRADE':
      case 'UPGRADE_ITEM': {
        const upg = parseUpgradeTagPayload(payload);
        if (!upg) {
          warnings.push(`Malformed ${tag} tag ignored: ${full}`);
        } else {
          actions.itemsUpgraded.push(upg);
        }
        break;
      }

      case 'CHAPTER_ADVANCE':
      case 'ADVANCE_CHAPTER':
        actions.chapterAdvance = true;
        break;

      case 'CHAPTER': {
        const m = payload.match(/(\d+)/);
        if (m) actions.chapterTarget = Math.max(0, parseInt(m[1], 10) - 1);
        else warnings.push(`Malformed CHAPTER tag ignored: ${full}`);
        break;
      }

      case 'LOCATION': {
        const parts = payload.split('|').map((s) => s.trim());
        if (!parts[0]) {
          warnings.push(`Malformed LOCATION tag ignored: ${full}`);
        } else {
          actions.location = { name: parts[0], desc: parts[1] || '' };
        }
        break;
      }

      case 'PET_ADD': {
        const parts = payload.split('|').map((s) => s.trim());
        if (!parts[0]) warnings.push(`Malformed PET_ADD tag ignored: ${full}`);
        else actions.petAdded = { name: parts[0], type: parts[1] || 'Wolf' };
        break;
      }

      case 'PET_HP': {
        const m = payload.match(/^([+-]?\d+)$/);
        if (!m) warnings.push(`Malformed PET_HP tag ignored: ${full}`);
        else actions.petHpDelta += Number(m[1]);
        break;
      }

      case 'PET_REMOVE':
        actions.petRemoved = true;
        break;

      case 'COMP_JOIN':
      case 'COMPANION_JOIN': {
        if (!payload) warnings.push(`Malformed ${tag} tag ignored: ${full}`);
        else actions.companionsJoined.push(payload);
        break;
      }

      case 'COMPANION_RETURN':
      case 'COMPANION_REJOIN': {
        if (!payload) warnings.push(`Malformed ${tag} tag ignored: ${full}`);
        else actions.companionsReturned.push(payload);
        break;
      }

      case 'COMPANION_ARRIVE': {
        if (!payload) warnings.push(`Malformed ${tag} tag ignored: ${full}`);
        else actions.companionsArrived.push(payload);
        break;
      }

      case 'COMPANION_EVOLVE': {
        if (!payload) warnings.push(`Malformed ${tag} tag ignored: ${full}`);
        else actions.companionsEvolved.push(payload);
        break;
      }

      case 'RESOLVE':
      case 'HEROIC_RESOLVE':
      case 'SURGE_RESOLVE':
      case 'HEROIC_SURGE': {
        if (!payload) warnings.push(`Malformed ${tag} tag ignored: ${full}`);
        else actions.resolves.push(payload);
        break;
      }

      case 'COMP_LEAVE':
      case 'COMPANION_LEAVE':
      case 'COMPANION_DEPART':
      case 'COMPANION_SEPARATE':
      case 'PARTY_LEAVE': {
        if (!payload) warnings.push(`Malformed ${tag} tag ignored: ${full}`);
        else actions.companionsLeft.push(payload);
        break;
      }

      default:
        // Do not fail on narrative bracketed text unless it looks like a command tag
        if (payload || tag.includes('_')) {
          warnings.push(`Unrecognized control tag ignored: ${full}`);
        }
        break;
    }
  }

  // Guard against conflicting start/end in the same reply
  if (actions.battleStart && actions.battleEnd) {
    warnings.push('Both [BATTLE_START] and [BATTLE_END] found in one reply; prioritizing [BATTLE_END].');
    actions.battleStart = false;
  }

  const cleanText = stripStoryTags(raw);

  return { actions, warnings, cleanText };
};

const parseUpgradeTagPayload = (payload = '') => {
  const raw = String(payload || '').trim();
  if (!raw) return null;
  const [leftPart, ...restParts] = raw.split('|');
  const effectNote = restParts.join(' | ').trim();
  const arrowMatch = leftPart.match(/^(.+?)\s*(?:->|=>|→)\s*(.+)$/);
  if (arrowMatch) {
    return {
      oldName: arrowMatch[1].trim(),
      newName: arrowMatch[2].trim(),
      effect: effectNote
    };
  }
  const oldName = leftPart.trim();
  if (!oldName) return null;
  return { oldName, newName: oldName, effect: effectNote };
};

const applyItemUpgradeToList = (inventory = [], upgrade = null, hydrateFn = null) => {
  if (!upgrade || !upgrade.oldName) return { nextInventory: inventory, upgradedItem: null, oldName: '' };
  const targetLow = upgrade.oldName.toLowerCase();
  let matchIdx = inventory.findIndex(it => String(it?.name || '').trim().toLowerCase() === targetLow);
  if (matchIdx < 0) {
    matchIdx = inventory.findIndex(it => {
      const nm = String(it?.name || '').toLowerCase();
      return nm.includes(targetLow) || targetLow.includes(nm);
    });
  }
  const nextInv = [...inventory];
  if (matchIdx < 0) return { nextInventory: inventory, upgradedItem: null, oldName: upgrade.oldName };

  const baseRaw = nextInv[matchIdx];
  const base = hydrateFn ? hydrateFn(baseRaw) : { ...baseRaw };
  const eff = String(upgrade.effect || '').trim();
  const effLow = eff.toLowerCase();
  const plusMatch = eff.match(/\+(\d+)/) || String(upgrade.newName || '').match(/\+(\d+)/);
  const bonusBump = plusMatch ? parseInt(plusMatch[1], 10) : 1;
  const nextMagic = Math.max((base.magicBonus || 0) + (plusMatch ? 0 : 1), bonusBump);
  const isLighter = /light|lighter|feather|weight/i.test(effLow);
  const nextWeight = isLighter && base.weightKg ? Math.max(0.1, Number((base.weightKg * 0.7).toFixed(2))) : base.weightKg;
  const nextRarity = base.rarity === 'Common' ? 'Uncommon' : base.rarity === 'Uncommon' ? 'Rare' : base.rarity === 'Rare' ? 'Very Rare' : (base.rarity || 'Uncommon');
  const nextAcBonus = (base.category === 'Shield' || base.category === 'Armor' || base.slot === 'cloak' || /ac|ward|shield|armor/i.test(effLow))
    ? (typeof base.acBonus === 'number' ? base.acBonus + 1 : 1)
    : base.acBonus;
  const upgraded = {
    ...base,
    id: baseRaw.id || base.id,
    equipped: Boolean(baseRaw.equipped),
    slot: baseRaw.slot || base.slot,
    name: upgrade.newName || base.name,
    magicBonus: nextMagic,
    rarity: nextRarity,
    weightKg: nextWeight,
    valueGp: Math.round((base.valueGp || base.cost || 10) * 2.2),
    cost: Math.round((base.valueGp || base.cost || 10) * 2.2),
    ...(typeof nextAcBonus === 'number' ? { acBonus: nextAcBonus } : {}),
    effect: eff ? `${base.effect ? `${base.effect} • ` : ''}${eff}` : (base.effect || 'Enhanced by masterwork craft.'),
    desc: eff
      ? `${base.desc || ''} Upgraded: ${eff}.`.trim()
      : `${base.desc || ''} Enhanced with magical craftsmanship.`.trim()
  };
  nextInv[matchIdx] = upgraded;
  return { nextInventory: nextInv, upgradedItem: upgraded, oldName: baseRaw.name || upgrade.oldName };
};

const stripTacticalMapLeak = (text = '') =>
  String(text || '')
    .replace(/Tactical Map\s*\([^)]*\):\s*(?:-[^\n]*?\[(?:\d+\s*ft\s+from\s+[^\]]+)\]\s*)+/gi, '')
    .replace(/Tactical Map\s*\([^)]*\):[^\n]*?(?=\n\n|[A-Z][a-z]+,\s+the\s|\bHow do you\b|\bWhat do you\b|$)/gi, '')
    .replace(/\s*\[\d+\s*ft\s+from\s+[^\]]+\]/gi, '')
    .replace(/\s+at\s*\(\d+\s*,\s*\d+\)/gi, '')
    .replace(/\s*-\s*Cover\/Obstacle[^\n.;]*/gi, '');

const isCombatPromptLeak = (text = '') => {
  const s = String(text || '');
  if (!s.trim()) return false;
  return /^\s*\[Combat Round\s+\d+/i.test(s)
    || /STRICT NARRATION RULE:/i.test(s)
    || /Verified round outcomes:/i.test(s);
};

const stripCombatPromptLeak = (text = '') =>
  String(text || '')
    .replace(/\[Combat Round\s+\d+[^\]]*\]\s*(?:STRICT NARRATION RULE:[\s\S]*)?$/gi, '')
    .replace(/STRICT NARRATION RULE:[\s\S]*?(?=\n\n|$)/gi, '')
    .replace(/Verified round outcomes:[\s\S]*?(?=\n\n|$)/gi, '')
    .replace(/\[Combat Round\s+\d+[^\]]*\]/gi, '');

const shouldTriggerRadiantFlash = (name = '', { isArrive = false, isEvolve = false, forceFlash = false } = {}) => {
  if (isArrive || isEvolve || forceFlash) return 'radiant';
  if (/\b(gandalf|dumbledore|eagles?|phoenix|patronus|galadriel|elrond|arwen|fawkes|balrog)\b/i.test(String(name || ''))) {
    return 'radiant';
  }
  return 'shimmer';
};

const parseCompanionArrivalPayload = (payload = '') => {
  const parts = String(payload || '').split('|').map(s => s.trim()).filter(Boolean);
  const name = parts[0] || '';
  let heal = 0;
  let forceFlash = false;
  const items = [];
  for (let i = 1; i < parts.length; i++) {
    const rawPart = parts[i];
    const low = rawPart.toLowerCase();
    const hm = low.match(/^heal\s*=\s*(\d+)$/);
    const im = rawPart.match(/^items?\s*=\s*(.+)$/i);
    if (hm) heal = Number(hm[1]) || 0;
    else if (im) {
      im[1].split(',').map(x => x.trim()).filter(Boolean).forEach(x => items.push(x));
    } else if (low === 'flash' || low === 'radiant') forceFlash = true;
  }
  return { name, heal, forceFlash, items };
};

const parseCompanionEvolvePayload = (payload = '') => {
  const raw = String(payload || '').trim();
  const [left, ...rest] = raw.split('|');
  const noteParts = [];
  const items = [];
  rest.forEach(part => {
    const p = String(part || '').trim();
    if (!p) return;
    const im = p.match(/^items?\s*=\s*(.+)$/i);
    if (im) im[1].split(',').map(x => x.trim()).filter(Boolean).forEach(x => items.push(x));
    else noteParts.push(p);
  });
  const m = String(left || '').match(/^(.+?)\s*(?:->|=>|→)\s*(.+)$/);
  if (!m) return null;
  return { oldName: m[1].trim(), newName: m[2].trim(), note: noteParts.join(' | ').trim(), items };
};

const attachSignatureItemsToCompanion = (comp, itemNames = []) => {
  if (!comp || !Array.isArray(itemNames) || itemNames.length === 0) return comp;
  const norm = (x) => String(typeof x === 'string' ? x : (x?.name || '')).trim().toLowerCase();
  const nextGear = Array.isArray(comp.gear) ? [...comp.gear] : [];
  const nextSig = Array.isArray(comp.signatureItems) ? [...comp.signatureItems] : [];
  const existingGear = new Set(nextGear.map(norm));
  const existingSig = new Set(nextSig.map(norm));
  itemNames.forEach(rawName => {
    const clean = String(rawName || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    const hydrated = (typeof hydrateLootItem === 'function')
      ? hydrateLootItem({ name: clean, equipped: true })
      : { name: clean, equipped: true };
    if (!existingGear.has(key)) {
      nextGear.push(hydrated.name);
      existingGear.add(key);
    }
    if (!existingSig.has(key)) {
      nextSig.push(hydrated);
      existingSig.add(key);
    }
  });
  return { ...comp, gear: nextGear, signatureItems: nextSig };
};

const DramaticArrivalOverlay = ({ arrival }) => {
  if (!arrival) return null;
  const isRadiant = arrival.flashType === 'radiant';
  return (
    <div
      className="fixed inset-0 z-[120] pointer-events-none flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      <div
        className={`absolute inset-0 transition-opacity ${isRadiant ? 'arrival-veil-radiant' : 'arrival-veil-shimmer'}`}
        style={{
          background: isRadiant
            ? 'radial-gradient(circle at center, rgba(255,252,235,0.92) 0%, rgba(253,230,138,0.62) 32%, rgba(251,191,36,0.22) 60%, rgba(0,0,0,0) 85%)'
            : 'radial-gradient(circle at center, rgba(254,243,199,0.42) 0%, rgba(251,191,36,0.14) 45%, rgba(0,0,0,0) 75%)',
          animation: isRadiant ? 'arrivalFade 1.15s ease-out forwards' : 'arrivalFade 0.9s ease-out forwards'
        }}
      />
      {isRadiant && (
        <svg viewBox="0 0 240 240" className="w-[340px] h-[340px] opacity-90" style={{ animation: 'arrivalRing 1.1s ease-out forwards' }}>
          <circle cx="120" cy="120" r="46" fill="none" stroke="rgba(255,251,235,0.95)" strokeWidth="4" />
          <circle cx="120" cy="120" r="76" fill="none" stroke="rgba(253,224,71,0.65)" strokeWidth="2.5" strokeDasharray="10 8" />
          <g stroke="rgba(255,251,235,0.8)" strokeWidth="2.2" strokeLinecap="round">
            <line x1="120" y1="18" x2="120" y2="54" />
            <line x1="120" y1="186" x2="120" y2="222" />
            <line x1="18" y1="120" x2="54" y2="120" />
            <line x1="186" y1="120" x2="222" y2="120" />
            <line x1="48" y1="48" x2="73" y2="73" />
            <line x1="167" y1="167" x2="192" y2="192" />
            <line x1="192" y1="48" x2="167" y2="73" />
            <line x1="73" y1="167" x2="48" y2="192" />
          </g>
        </svg>
      )}
      <div
        className={`absolute px-5 py-2.5 rounded-full border shadow-2xl font-serif font-bold tracking-wide text-center ${
          isRadiant
            ? 'bg-amber-50/95 border-amber-300 text-amber-950 text-sm shadow-amber-200/80'
            : 'bg-slate-900/90 border-amber-400/60 text-amber-200 text-xs shadow-amber-500/20'
        }`}
        style={{ animation: 'arrivalBanner 1.15s ease-out forwards' }}
      >
        {arrival.label}
      </div>
      <style>{`
        @keyframes arrivalFade { 0% { opacity: 0; } 14% { opacity: 1; } 100% { opacity: 0; } }
        @keyframes arrivalRing { 0% { opacity: 0; transform: scale(0.45); } 22% { opacity: 0.95; transform: scale(1.05); } 100% { opacity: 0; transform: scale(2.1); } }
        @keyframes arrivalBanner { 0% { opacity: 0; transform: translateY(8px) scale(0.95); } 18% { opacity: 1; transform: translateY(0) scale(1); } 78% { opacity: 1; } 100% { opacity: 0; transform: translateY(-6px); } }
        @media (prefers-reduced-motion: reduce) {
          .arrival-veil-radiant, .arrival-veil-shimmer { animation-duration: 0.25s !important; }
        }
      `}</style>
    </div>
  );
};

const stripStoryTags = (text = '') =>
  stripCombatPromptLeak(stripTacticalMapLeak(String(text || '')))
    .replace(/\[(?:BATTLE_START|COMBAT_START|COMBAT|BATTLE_END|SHORT_REST|LONG_REST|BOOK_END|STORY_END|CAMPAIGN_END|CHAPTER_ADVANCE|ADVANCE_CHAPTER|SHOP_OPEN|SHOP_CLOSE|PET_REMOVE)\]/gi, '')
    .replace(/\[(?:BATTLE_START|COMBAT_START|COMBAT|ENEMY|HP|XP|GOLD|MOVE|ITEM_ADD|ADD_ITEM|ITEM_GAIN|GAIN_ITEM|LOOT|ITEM_REMOVE|REMOVE_ITEM|ITEM_UPGRADE|UPGRADE_ITEM|CHAPTER|LOCATION|PET_ADD|PET_HP|COMP_JOIN|COMP_LEAVE|COMPANION_JOIN|COMPANION_LEAVE|COMPANION_DEPART|COMPANION_SEPARATE|PARTY_LEAVE|COMPANION_RETURN|COMPANION_REJOIN|COMPANION_ARRIVE|COMPANION_EVOLVE|RESOLVE|HEROIC_RESOLVE|SURGE_RESOLVE|HEROIC_SURGE|COMP_GEAR_ADD|COMP_GEAR_REMOVE|COMP_GOLD):[^\]]*\]/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

const COMPANION_ALIAS_MAP = {
  'gandalf': 'gandalf',
  'gandalf the grey': 'gandalf',
  'gandalf the white': 'gandalf',
  'mithrandir': 'gandalf',
  'grey pilgrim': 'gandalf',
  'stormcrow': 'gandalf',
  'thorin': 'thorin oakenshield',
  'thorin oakenshield': 'thorin oakenshield',
  'thorin ii': 'thorin oakenshield',
  'bilbo': 'bilbo baggins',
  'bilbo baggins': 'bilbo baggins',
  'aragorn': 'aragorn',
  'strider': 'aragorn',
  'elessar': 'aragorn',
  'legolas': 'legolas',
  'legolas greenleaf': 'legolas',
  'gimli': 'gimli',
  'gimli son of gloin': 'gimli',
  'frodo': 'frodo baggins',
  'frodo baggins': 'frodo baggins',
  'sam': 'samwise gamgee',
  'samwise': 'samwise gamgee',
  'samwise gamgee': 'samwise gamgee',
  'merry': 'meriadoc brandybuck',
  'meriadoc': 'meriadoc brandybuck',
  'meriadoc brandybuck': 'meriadoc brandybuck',
  'pippin': 'peregrin took',
  'peregrin': 'peregrin took',
  'peregrin took': 'peregrin took',
  'boromir': 'boromir',
  'elrond': 'elrond',
  'galadriel': 'galadriel',
  'jon': 'jon snow',
  'jon snow': 'jon snow',
  'arya': 'arya stark',
  'arya stark': 'arya stark',
  'tyrion': 'tyrion lannister',
  'tyrion lannister': 'tyrion lannister',
  'ned': 'eddard stark',
  'ned stark': 'eddard stark',
  'eddard': 'eddard stark',
  'eddard stark': 'eddard stark',
  'harry': 'harry potter',
  'harry potter': 'harry potter',
  'hermione': 'hermione granger',
  'hermione granger': 'hermione granger',
  'ron': 'ron weasley',
  'ron weasley': 'ron weasley',
  'katniss': 'katniss everdeen',
  'katniss everdeen': 'katniss everdeen',
  'peeta': 'peeta mellark',
  'peeta mellark': 'peeta mellark',
};

const getCanonicalCompanionKey = (rawName = '') => {
  const norm = String(rawName || '')
    .toLowerCase()
    .replace(/['’]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return '';
  if (COMPANION_ALIAS_MAP[norm]) return COMPANION_ALIAS_MAP[norm];
  const noThe = norm.replace(/^the\s+/, '').trim();
  if (COMPANION_ALIAS_MAP[noThe]) return COMPANION_ALIAS_MAP[noThe];
  return noThe;
};

const scoreCompanionEntry = (entry) => {
  if (!entry) return 0;
  const name = typeof entry === 'string' ? entry : (entry.name || '');
  let score = 0;
  if (typeof COMPANION_KITS === 'object' && COMPANION_KITS && COMPANION_KITS[name]) score += 10;
  if (typeof COMPANION_PROFILES === 'object' && COMPANION_PROFILES && COMPANION_PROFILES[name]) score += 8;
  if (typeof entry === 'object') {
    score += (Number(entry.level) || 1) * 2;
    score += (Number(entry.maxHp || entry.hp) || 0) / 100;
    if (entry.signatureSkill) score += 2;
  }
  return score;
};

const dedupeCompanions = (list = []) => {
  if (!Array.isArray(list) || list.length <= 1) return Array.isArray(list) ? list : [];
  const byKey = new Map();
  const order = [];
  for (const item of list) {
    const rawName = typeof item === 'string' ? item : (item?.name || '');
    const key = getCanonicalCompanionKey(rawName) || rawName.toLowerCase().trim();
    if (!key) continue;
    if (!byKey.has(key)) {
      byKey.set(key, item);
      order.push(key);
    } else {
      const existing = byKey.get(key);
      if (scoreCompanionEntry(item) > scoreCompanionEntry(existing)) {
        byKey.set(key, item);
      }
    }
  }
  return order.map(k => byKey.get(k));
};

const buildFreshEnemyToken = (name, idx = 0, options = {}) => {
  const cleanName = String(name || `Raider ${idx + 1}`).trim();
  const tmpl = (typeof resolveEnemyTemplate === 'function')
    ? resolveEnemyTemplate(cleanName, options)
    : { hp: 22, ac: 12, atk: '+4 (1d6+2)', row: 'front', count: 1, maxCount: 1, unitType: 'single', hpPerUnit: 22 };
  const maxHp = Math.max(1, Number(tmpl.hp) || 22);
  const shortLbl = `${cleanName.charAt(0).toUpperCase()}${idx + 1}`;
  return {
    id: `enemy-${idx + 1}`,
    label: shortLbl,
    name: cleanName,
    type: 'enemy',
    hp: maxHp,
    maxHp,
    ac: tmpl.ac,
    atk: tmpl.atk,
    row: tmpl.row || 'front',
    count: tmpl.count || 1,
    maxCount: tmpl.maxCount || 1,
    unitType: tmpl.unitType || 'single',
    hpPerUnit: tmpl.hpPerUnit || maxHp,
    dead: false,
    x: 6 - (idx % 3),
    y: 2 + Math.floor(idx / 3)
  };
};

const ProjectileFlightOverlay = ({ proj }) => {
  if (!proj || typeof proj.fromX !== 'number' || typeof proj.toX !== 'number') return null;
  const dx = proj.toX - proj.fromX;
  const dy = proj.toY - proj.fromY;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const type = proj.type || 'arcane';
  const isBeam = type === 'lightning' || type === 'radiant';

  // Compute jagged lightning polyline between start and end
  const boltPoints = (() => {
    if (type !== 'lightning') return '';
    const steps = 6;
    const pts = [`${proj.fromX},${proj.fromY}`];
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const jitter = (i % 2 === 0 ? -1 : 1) * 10;
      const nx = -dy / Math.max(1, Math.hypot(dx, dy));
      const ny = dx / Math.max(1, Math.hypot(dx, dy));
      pts.push(`${Math.round(proj.fromX + dx * t + nx * jitter)},${Math.round(proj.fromY + dy * t + ny * jitter)}`);
    }
    pts.push(`${proj.toX},${proj.toY}`);
    return pts.join(' ');
  })();

  const colorMap = {
    fire: { main: '#f97316', glow: '#fef08a' },
    cold: { main: '#38bdf8', glow: '#e0f2fe' },
    lightning: { main: '#fef08a', glow: '#7dd3fc' },
    radiant: { main: '#fde047', glow: '#ffffff' },
    arcane: { main: '#818cf8', glow: '#e0e7ff' },
    necrotic: { main: '#7e22ce', glow: '#d8b4fe' },
    poison: { main: '#10b981', glow: '#a7f3d0' },
    arrow: { main: '#e2e8f0', glow: '#f59e0b' }
  };
  const pal = colorMap[type] || colorMap.arcane;

  return (
    <div className="pointer-events-none fixed inset-0 z-[90] overflow-hidden">
      {isBeam ? (
        <svg className="w-full h-full animate-proj-beam">
          {type === 'lightning' ? (
            <>
              <polyline points={boltPoints} fill="none" stroke={pal.glow} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />
              <polyline points={boltPoints} fill="none" stroke={pal.main} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : (
            <>
              <line x1={proj.fromX} y1={proj.fromY} x2={proj.toX} y2={proj.toY} stroke={pal.main} strokeWidth="7" strokeLinecap="round" opacity="0.45" />
              <line x1={proj.fromX} y1={proj.fromY} x2={proj.toX} y2={proj.toY} stroke={pal.glow} strokeWidth="2.6" strokeLinecap="round" />
            </>
          )}
        </svg>
      ) : (
        <div
          className="absolute animate-proj-fly"
          style={{
            left: proj.fromX,
            top: proj.fromY,
            '--pdx': `${dx}px`,
            '--pdy': `${dy}px`,
            marginLeft: '-14px',
            marginTop: '-14px',
            width: '28px',
            height: '28px'
          }}
        >
          <svg viewBox="0 0 28 28" className="w-full h-full overflow-visible" style={{ transform: `rotate(${angleDeg}deg)` }}>
            {type === 'arrow' ? (
              <>
                <line x1="2" y1="14" x2="23" y2="14" stroke={pal.main} strokeWidth="2.2" strokeLinecap="round" />
                <polygon points="26,14 20,10.5 20,17.5" fill={pal.glow} />
                <path d="M 4,14 L 1,10.5 M 4,14 L 1,17.5" stroke={pal.glow} strokeWidth="1.4" strokeLinecap="round" />
              </>
            ) : (
              <>
                <ellipse cx="10" cy="14" rx="10" ry="4" fill={pal.main} opacity="0.45" />
                <circle cx="16" cy="14" r={type === 'fire' ? 7.5 : 5.8} fill={pal.main} opacity="0.9" />
                <circle cx="17" cy="14" r={type === 'fire' ? 4 : 3} fill={pal.glow} />
              </>
            )}
          </svg>
        </div>
      )}
    </div>
  );
};

const BattleFxOverlay = ({ fx }) => {
  if (!fx || (!fx.effect && !fx.critFlash)) return null;
  const eff = fx.effect;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-visible z-50 flex items-center justify-center">
      {fx.critFlash && (
        <div className="absolute inset-0 rounded animate-crit-flash bg-amber-100/75" />
      )}
      {eff === 'slash' && (
        <svg viewBox="0 0 80 44" className="w-full h-full overflow-visible animate-fx-slash">
          <path d="M 10,36 Q 38,8 70,6" fill="none" stroke="#fef3c7" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M 14,34 Q 40,12 68,8" fill="none" stroke="#f59e0b" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
        </svg>
      )}
      {eff === 'pierce' && (
        <svg viewBox="0 0 80 44" className="w-full h-full overflow-visible animate-fx-pierce">
          <line x1="8" y1="30" x2="62" y2="14" stroke="#fef3c7" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="62" cy="14" r="5" fill="#fbbf24" opacity="0.9" />
          <path d="M 62,6 L 62,22 M 54,14 L 70,14" stroke="#fff7ed" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )}
      {eff === 'blunt' && (
        <svg viewBox="0 0 80 44" className="w-full h-full overflow-visible animate-fx-shockwave">
          <ellipse cx="40" cy="22" rx="18" ry="12" fill="none" stroke="#f59e0b" strokeWidth="3" />
          <ellipse cx="40" cy="22" rx="10" ry="7" fill="none" stroke="#fef3c7" strokeWidth="1.8" opacity="0.85" />
        </svg>
      )}
      {eff === 'fire' && (
        <svg viewBox="0 0 80 44" className="w-full h-full overflow-visible animate-fx-burst">
          <circle cx="40" cy="22" r="16" fill="#f97316" fillOpacity="0.32" />
          <circle cx="28" cy="16" r="3" fill="#fef08a" />
          <circle cx="52" cy="14" r="2.8" fill="#fb923c" />
          <circle cx="42" cy="30" r="2.5" fill="#fde047" />
          <circle cx="34" cy="24" r="2" fill="#f97316" />
        </svg>
      )}
      {eff === 'cold' && (
        <svg viewBox="0 0 80 44" className="w-full h-full overflow-visible animate-fx-burst">
          <circle cx="40" cy="22" r="15" fill="#38bdf8" fillOpacity="0.28" stroke="#bae6fd" strokeWidth="1.8" />
          <path d="M 40,8 L 40,36 M 26,22 L 54,22 M 31,13 L 49,31 M 49,13 L 31,31" stroke="#e0f2fe" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      )}
      {eff === 'lightning' && (
        <svg viewBox="0 0 80 44" className="w-full h-full overflow-visible animate-fx-lightning">
          <polyline points="44,0 32,18 42,18 28,44" fill="none" stroke="#fef08a" strokeWidth="3.2" strokeLinejoin="round" />
          <polyline points="44,0 32,18 42,18 28,44" fill="none" stroke="#7dd3fc" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      )}
      {eff === 'radiant' && (
        <svg viewBox="0 0 80 44" className="w-full h-full overflow-visible animate-fx-burst">
          <circle cx="40" cy="22" r="14" fill="#fef08a" fillOpacity="0.42" />
          <path d="M 40,3 L 40,41 M 20,22 L 60,22 M 26,9 L 54,35 M 54,9 L 26,35" stroke="#fef9c3" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )}
      {eff === 'necrotic' && (
        <div className="absolute inset-0 rounded animate-fx-burst bg-violet-950/55 ring-1 ring-violet-400/70" />
      )}
      {eff === 'poison' && (
        <div className="absolute inset-0 rounded animate-fx-burst bg-emerald-900/45 ring-1 ring-emerald-400/70" />
      )}
      {eff === 'arcane' && (
        <svg viewBox="0 0 80 44" className="w-full h-full overflow-visible animate-fx-shockwave">
          <ellipse cx="40" cy="22" rx="20" ry="13" fill="none" stroke="#a5b4fc" strokeWidth="2.2" strokeDasharray="5 3" />
          <circle cx="40" cy="22" r="6" fill="#818cf8" fillOpacity="0.45" />
        </svg>
      )}
      {eff === 'shieldBlock' && (
        <div className="relative flex flex-col items-center animate-fx-shield">
          <svg viewBox="0 0 36 40" className="w-7 h-7 drop-shadow-[0_0_8px_rgba(251,191,36,0.75)]">
            <path d="M18 3 L32 8 V19 C32 28 25 34 18 37 C11 34 4 28 4 19 V8 Z" fill="#1e293b" fillOpacity="0.88" stroke="#fbbf24" strokeWidth="2.4" />
            <path d="M18 7 V33 M8 18 H28" stroke="#fde68a" strokeWidth="1.4" opacity="0.7" />
          </svg>
          <span className="text-[8px] font-black uppercase tracking-wider text-amber-200 -mt-0.5 drop-shadow">
            Blocked
          </span>
        </div>
      )}
      {(eff === 'healSparkle' || eff === 'protectSparkle') && (
        <svg viewBox="0 0 80 44" className="w-full h-full overflow-visible animate-fx-sparkle">
          <circle cx="20" cy="28" r="2.6" fill={eff === 'healSparkle' ? '#6ee7b7' : '#fde68a'} />
          <circle cx="38" cy="12" r="3" fill={eff === 'healSparkle' ? '#a7f3d0' : '#fef3c7'} />
          <circle cx="58" cy="26" r="2.5" fill={eff === 'healSparkle' ? '#34d399' : '#fbbf24'} />
          <circle cx="48" cy="16" r="1.8" fill="#ffffff" />
        </svg>
      )}
      {fx.label && eff !== 'shieldBlock' && (
        <span className="absolute -top-3 px-1 rounded bg-amber-950/90 border border-amber-400/70 text-[8px] font-black uppercase tracking-wider text-amber-200 animate-fx-float">
          {fx.label}
        </span>
      )}
    </div>
  );
};

const isGenericFoeName = (name = '') => {
  const s = String(name || '').trim();
  if (!s) return true;
  return /^(?:foe|enemy|creature|monster|opponent|attacker|target)(?:\s*\d+)?$/i.test(s);
};

const singularizeCreature = (phrase = '') => {
  const p = String(phrase || '').trim();
  if (!p) return '';
  if (/\bwolves$/i.test(p)) return p.replace(/wolves$/i, 'wolf');
  if (/\bdwarves$/i.test(p)) return p.replace(/dwarves$/i, 'dwarf');
  if (/\belves$/i.test(p)) return p.replace(/elves$/i, 'elf');
  if (/\bthieves$/i.test(p)) return p.replace(/thieves$/i, 'thief');
  if (/\bmen$/i.test(p) && !/\bomen$/i.test(p)) return p.replace(/men$/i, 'man');
  if (/(?:s|sh|ch|x|z)es$/i.test(p) && !/\b(?:wolves|elves|dwarves)$/i.test(p)) {
    return p.replace(/es$/i, '');
  }
  if (/s$/i.test(p) && !/(?:ss|us|is|os)$/i.test(p)) {
    return p.slice(0, -1);
  }
  return p;
};

const toTitleCaseCreature = (phrase = '') =>
  singularizeCreature(phrase)
    .replace(/[-_]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');

const CREATURE_KEYWORDS_RE = /\b(hill trolls?|stone trolls?|cave trolls?|mountain trolls?|snow trolls?|forest trolls?|trolls?|giant spiders?|acromantulas?|spiders?|dire wolves|dire wolf|wargs?|wolves|wolf|uruk-hai|uruks?|orcs?|hobgoblins?|goblins?|ringwraiths?|nazg[uû]l|white walkers?|death eaters?|dark wizards?|dementors?|bandits?|brigands?|raiders?|sellswords?|skeletons?|ghouls?|wraiths?|zombies?|dragons?|wyrms?|basilisks?|vampires?|stone golems?|golems?|fire elementals?|elementals?|dire bears?|cave bears?|bears?|boars?|assassins?|cultists?|peacekeepers?|muttations?|tributes?|smugglers?|ogres?|giants?|vipers?|snakes?|bats?|hounds?|rats?)\b/gi;

const extractEnemyNamesFromText = (prose = '', fallbackCount = 2) => {
  const clean = stripTacticalMapLeak(String(prose || ''));
  const wordCounts = { one: 1, a: 1, an: 1, two: 2, pair: 2, three: 3, four: 4, five: 5 };
  const matches = [];
  let m;
  CREATURE_KEYWORDS_RE.lastIndex = 0;
  while ((m = CREATURE_KEYWORDS_RE.exec(clean)) !== null) {
    const rawWord = m[1];
    const startIdx = m.index;
    const before = clean.slice(Math.max(0, startIdx - 18), startIdx).toLowerCase();
    const isPlural = /s$/i.test(rawWord) && !/(?:ss|us|is|os)$/i.test(rawWord) || /wolves$/i.test(rawWord);
    const numWordMatch = before.match(/\b(one|two|three|four|five|pair|a|an|\d+)\s+(?:of\s+)?$/i);
    let hintCount = 0;
    if (numWordMatch) {
      const tok = numWordMatch[1].toLowerCase();
      hintCount = /^\d+$/.test(tok) ? Math.min(6, Math.max(1, parseInt(tok, 10))) : (wordCounts[tok] || 1);
    }
    const baseName = toTitleCaseCreature(rawWord);
    matches.push({ baseName, isPlural, hintCount, len: baseName.length });
  }
  if (matches.length === 0) return [];
  // Prefer longest/most specific phrase (e.g. "Hill Troll" over "Troll")
  const primary = [...matches].sort((a, b) => (b.len - a.len) || (b.hintCount - a.hintCount))[0];
  const targetCount = primary.hintCount > 0
    ? primary.hintCount
    : (primary.isPlural ? Math.max(2, fallbackCount) : 1);
  return Array.from({ length: Math.min(6, targetCount) }, () => primary.baseName);
};

const applySmartEnemyNumbering = (names = []) => {
  const baseNames = names.map(n => String(n || '').replace(/\s+\d+$/, '').trim()).filter(Boolean);
  const counts = {};
  baseNames.forEach(b => { counts[b.toLowerCase()] = (counts[b.toLowerCase()] || 0) + 1; });
  const seen = {};
  return baseNames.map(b => {
    const k = b.toLowerCase();
    if (counts[k] <= 1) return b;
    seen[k] = (seen[k] || 0) + 1;
    return `${b} ${seen[k]}`;
  });
};

const resolveBattleEnemyNames = ({ taggedNames = [], prose = '', existingEnemies = [] } = {}) => {
  const cleanTagged = (taggedNames || []).map(s => String(s || '').trim()).filter(s => !isGenericFoeName(s));
  if (cleanTagged.length > 0) return applySmartEnemyNumbering(cleanTagged);

  const fallbackCount = existingEnemies.length > 0 ? existingEnemies.length : 2;
  const fromProse = extractEnemyNamesFromText(prose, fallbackCount);
  if (fromProse.length > 0) return applySmartEnemyNumbering(fromProse);

  const cleanExisting = (existingEnemies || [])
    .map(e => (typeof e === 'object' ? e?.name : e))
    .filter(s => !isGenericFoeName(s));
  if (cleanExisting.length > 0) return applySmartEnemyNumbering(cleanExisting);

  return applySmartEnemyNumbering(Array.from({ length: Math.max(1, fallbackCount) }, () => 'Raider'));
};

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
    guide: 'Gandalf, Thorin Oakenshield & Bilbo Baggins',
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

const BOOK_CHAPTERS_BY_TITLE = {
  'The Hobbit': [
    'Ch. 1: The Shire & Bag End',
    'Ch. 2: Trollshaws',
    'Ch. 3: Rivendell',
    'Ch. 4: Goblin-town & Misty Mountains',
    'Ch. 5: Mirkwood & Elvenking’s Halls',
    'Ch. 6: Lake-town',
    'Ch. 7: Erebor & The Lonely Mountain'
  ]
};

const getBookGuideNames = (worldId, bookTitle) => {
  const meta = getBookMeta(worldId, bookTitle);
  return String(meta.guide || 'Guide')
    .split(/,|&|\band\b/i)
    .map(s => s.trim())
    .filter(Boolean);
};

const getChaptersForCampaign = (camp) => {
  if (!camp) return BOOK_CHAPTERS.lotr;
  const title = camp.title || camp.customBookTitle || '';
  if (BOOK_CHAPTERS_BY_TITLE[title]) return BOOK_CHAPTERS_BY_TITLE[title];
  return BOOK_CHAPTERS[camp.worldId] || BOOK_CHAPTERS.lotr;
};

const formatNameList = (names) => {
  const clean = (names || []).map(n => String(n || '').trim()).filter(Boolean);
  if (clean.length === 0) return 'no companions yet';
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} & ${clean[1]}`;
  return `${clean.slice(0, -1).join(', ')}, and ${clean[clean.length - 1]}`;
};

const WORLD_ATLAS_DATA = {
  lotr: {
    title: 'Middle-earth',
    subtitle: 'Eriador, Rhovanion & the Misty Mountains',
    seaLabel: 'Belegaer (Great Sea)',
    landPaths: [
      'M 22,55 C 35,32 82,22 145,28 C 210,18 282,24 345,35 C 382,42 396,82 388,136 C 378,186 342,216 286,218 C 236,220 198,204 166,212 C 118,224 62,214 34,186 C 14,162 12,92 22,55 Z'
    ],
    mountains: [
      { x: 185, y: 66 }, { x: 196, y: 52 }, { x: 205, y: 74 }, { x: 194, y: 92 },
      { x: 198, y: 112 }, { x: 192, y: 132 }, { x: 206, y: 148 },
      { x: 280, y: 162 }, { x: 294, y: 154 }, { x: 308, y: 166 },
      { x: 332, y: 58 }
    ],
    forests: [
      { x: 256, y: 88, r: 16 }, { x: 274, y: 96, r: 14 }, { x: 266, y: 112, r: 12 },
      { x: 222, y: 128, r: 11 }, { x: 116, y: 84, r: 10 }
    ],
    rivers: [
      'M 232,48 Q 222,95 236,142 Q 252,182 268,214',
      'M 94,76 Q 108,118 82,162',
      'M 328,72 Q 320,104 316,136'
    ],
    hobbitNodes: [
      { x: 74, y: 92, label: 'The Shire', note: 'Rolling green hills of Hobbiton and Bag End, where the unexpected party begins.' },
      { x: 126, y: 86, label: 'Trollshaws', note: 'Rain-soaked pinewoods east of the Hoarwell haunted by three stone-bound trolls.' },
      { x: 170, y: 78, label: 'Rivendell', note: 'Elrond’s hidden valley refuge tucked beneath the western eaves of the Misty Mountains.' },
      { x: 204, y: 84, label: 'Goblin-town', note: 'Deep caverns beneath the High Pass, swarming with goblins—and Gollum’s dark lake below.' },
      { x: 268, y: 96, label: 'Mirkwood', note: 'Ancient shadowed forest of giant spiders, winding paths, and Thranduil’s Elven halls.' },
      { x: 316, y: 102, label: 'Lake-town', note: 'Timbered stilt-town of Esgaroth resting upon the chilly waters of the Long Lake.' },
      { x: 336, y: 66, label: 'Erebor', note: 'The Lonely Mountain, ancient Dwarf-kingdom beneath the shadow of Smaug the Terrible.' }
    ],
    nodes: [
      { x: 74, y: 92, label: 'The Shire', note: 'Peaceful homeland of the Hobbits, where Bilbo’s ring first passes into quiet custody.' },
      { x: 112, y: 88, label: 'Bree', note: 'Crossroads town where the Prancing Pony shelters travelers from the dark road.' },
      { x: 146, y: 84, label: 'Weathertop', note: 'Ruined watchtower hill offering a sweeping view of the East Road—and little cover.' },
      { x: 176, y: 78, label: 'Rivendell', note: 'Last Homely House east of the sea, where the Council determines the Ring’s fate.' },
      { x: 202, y: 126, label: 'Moria', note: 'Vast subterranean halls of Khazad-dûm, silent beneath the Misty Mountains.' },
      { x: 228, y: 138, label: 'Lothlórien', note: 'Golden forest of the Galadhrim, lit by mallorn trees and guarded by Lady Galadriel.' },
      { x: 256, y: 174, label: 'Amon Hen', note: 'Hill of Sight overlooking the Falls of Rauros, where the Fellowship is broken.' }
    ]
  },
  got: {
    title: 'Westeros',
    subtitle: 'The Seven Kingdoms along the Kingsroad',
    seaLabel: 'Narrow Sea',
    landPaths: [
      'M 135,16 C 175,14 235,20 264,42 C 258,76 286,98 282,134 C 276,162 294,186 276,208 C 238,224 166,222 124,202 C 110,174 128,144 122,110 C 116,74 114,34 135,16 Z'
    ],
    mountains: [
      { x: 148, y: 126 }, { x: 162, y: 132 }, { x: 214, y: 42 }, { x: 228, y: 48 }
    ],
    forests: [
      { x: 196, y: 58, r: 14 }, { x: 232, y: 158, r: 12 }
    ],
    rivers: [
      'M 184,102 Q 204,126 238,142',
      'M 172,148 Q 202,162 246,164'
    ],
    nodes: [
      { x: 186, y: 54, label: 'Winterfell', note: 'Ancient granite stronghold of House Stark in the snowy North.' },
      { x: 196, y: 92, label: 'Kingsroad', note: 'Long dirt artery stretching south through the Neck toward the Riverlands.' },
      { x: 248, y: 146, label: 'King’s Landing', note: 'Walled capital overlooking Blackwater Bay, ruled from the Iron Throne.' },
      { x: 206, y: 118, label: 'Crossroads Inn', note: 'Bustling tavern where the Kingsroad meets the River Road.' },
      { x: 168, y: 128, label: 'Whispering Wood', note: 'Fog-bound valley forest west of Riverrun, primed for ambush.' },
      { x: 266, y: 126, label: 'Dragonstone', note: 'Volcanic island citadel brooding at the mouth of Blackwater Bay.' }
    ]
  },
  hp: {
    title: 'Wizarding Britain',
    subtitle: 'From Diagon Alley to the Scottish Highlands',
    seaLabel: 'North Sea',
    landPaths: [
      'M 146,24 C 192,16 242,24 258,56 C 248,88 268,122 284,162 C 296,192 276,216 218,218 C 166,218 128,196 132,162 C 138,124 126,88 146,24 Z'
    ],
    mountains: [
      { x: 180, y: 54 }, { x: 196, y: 46 }, { x: 212, y: 58 }
    ],
    forests: [
      { x: 224, y: 78, r: 15 }, { x: 170, y: 140, r: 11 }
    ],
    rivers: [
      'M 158,180 Q 210,186 258,182'
    ],
    nodes: [
      { x: 232, y: 182, label: 'Diagon Alley', note: 'Hidden cobbled shopping street behind the Leaky Cauldron in London.' },
      { x: 198, y: 66, label: 'Hogwarts', note: 'Enchanted Highland castle of moving staircases, towers, and house common rooms.' },
      { x: 214, y: 78, label: 'Dungeons', note: 'Chilly stone corridors beneath the castle—home to Potions and nocturnal wanderers.' },
      { x: 182, y: 84, label: 'Mirror Hall', note: 'Empty classroom concealing the tall, gilded Mirror of Erised.' },
      { x: 228, y: 68, label: 'Forbidden Forest', note: 'Dense dark wood bordering the castle grounds, strictly out of bounds.' },
      { x: 204, y: 54, label: 'Third-Floor Vault', note: 'Locked corridor hiding a trapdoor and a succession of lethal trials.' }
    ]
  },
  kk: {
    title: 'Magic Kingdom',
    subtitle: 'After-Hours Map of the Enchanted Park',
    seaLabel: 'Seven Seas Lagoon',
    landPaths: [
      'M 72,188 C 62,130 74,72 132,42 C 194,16 266,22 318,58 C 350,86 346,158 312,190 C 266,220 124,224 72,188 Z'
    ],
    mountains: [
      { x: 116, y: 92 }, { x: 294, y: 96 }
    ],
    forests: [
      { x: 132, y: 134, r: 14 }, { x: 268, y: 142, r: 13 }
    ],
    rivers: [
      'M 146,162 Q 204,132 262,158'
    ],
    nodes: [
      { x: 202, y: 192, label: 'Main Gate', note: 'Iron turnstiles opening into the silent park after closing time.' },
      { x: 202, y: 152, label: 'Main Street', note: 'Gas-lit avenue echoing with footsteps and waking shadows.' },
      { x: 132, y: 122, label: 'Adventureland', note: 'Torchlit jungle pathways, tiki drums, and lurking Overtakers.' },
      { x: 256, y: 126, label: 'Utilidor Tunnels', note: 'Hidden concrete service labyrinth running beneath the entire park.' },
      { x: 202, y: 82, label: 'The Castle', note: 'Cinderella Castle rising against the midnight sky for the final confrontation.' }
    ]
  },
  hg: {
    title: 'Panem Arena',
    subtitle: 'District 12, the Capitol & the 74th Games',
    seaLabel: 'Outer Perimeter',
    landPaths: [
      'M 42,46 C 98,22 288,20 356,52 C 384,96 382,164 342,196 C 276,222 108,224 54,186 C 24,148 22,88 42,46 Z'
    ],
    mountains: [
      { x: 142, y: 62 }, { x: 158, y: 52 }, { x: 254, y: 164 }
    ],
    forests: [
      { x: 112, y: 148, r: 16 }, { x: 288, y: 92, r: 16 }, { x: 244, y: 124, r: 13 }
    ],
    rivers: [
      'M 218,34 Q 210,116 184,202'
    ],
    nodes: [
      { x: 76, y: 146, label: 'District 12', note: 'Coal-dusted Appalachian district where the Reaping draws two tributes.' },
      { x: 152, y: 112, label: 'The Capitol', note: 'Gleaming city of glass towers, televised pageantry, and training centers.' },
      { x: 224, y: 108, label: 'Cornucopia', note: 'Golden horn gleaming with weapons, packs, and supplies at the center of the arena.' },
      { x: 274, y: 128, label: 'Arena Woods', note: 'Vast engineered wilderness of tracker jackers, streams, and sudden fires.' },
      { x: 318, y: 86, label: 'Final Clearing', note: 'High ridge overlooking the lake where the last tribute stands.' }
    ]
  }
};

// ============================================================
// EQUIPMENT, BESTIARY, SKILLS, SPELLS, LOOT, GENERATORS
// ============================================================

const inferChapterIndexForLocation = (locName = '', locDesc = '', worldId = 'lotr', bookTitle = '') => {
  const hay = `${String(locName || '')} ${String(locDesc || '')}`.toLowerCase();
  if (!hay.trim()) return null;

  const mapByRules = (rules) => {
    for (const [idx, re] of rules) {
      if (re.test(hay)) return idx;
    }
    return null;
  };

  if (worldId === 'lotr' && String(bookTitle || '').trim() === 'The Hobbit') {
    return mapByRules([
      [6, /\b(?:erebor|lonely mountain|smaug|front gate|ravenhill)\b/i],
      [5, /\b(?:lake-town|laketown|esgaroth|long lake)\b/i],
      [4, /\b(?:mirkwood|elvenking|thranduil|enchanted river|giant spiders?)\b/i],
      [3, /\b(?:high pass|misty mountains|goblin-town|goblin town|gollum|overhill|underhill)\b/i],
      [2, /\b(?:rivendell|elrond|last homely house|imladris)\b/i],
      [1, /\b(?:trollshaws|last bridge|hoarwell|lone-lands|lone lands|troll cave|troll clearing)\b/i],
      [0, /\b(?:the shire|shire|bag end|hobbiton|bywater|green dragon|buckland)\b/i],
    ]);
  }
  if (worldId === 'lotr') {
    return mapByRules([
      [6, /\b(?:amon hen|rauros|parth galen)\b/i],
      [5, /\b(?:lothl[oó]rien|galadriel|caras galadhon)\b/i],
      [4, /\b(?:moria|khazad-d[uû]m|khazad dum|caradhras|balrog)\b/i],
      [3, /\b(?:rivendell|elrond|imladris|high pass|misty mountains)\b/i],
      [2, /\b(?:weathertop|amon s[uû]l|amon sul)\b/i],
      [1, /\b(?:bree|prancing pony|trollshaws)\b/i],
      [0, /\b(?:the shire|shire|bag end|hobbiton|bywater|green dragon)\b/i],
    ]);
  }
  if (worldId === 'got') {
    return mapByRules([
      [5, /\b(?:dragonstone)\b/i],
      [4, /\b(?:whispering wood|riverrun)\b/i],
      [3, /\b(?:crossroads inn|river road|trident)\b/i],
      [2, /\b(?:king['’]s landing|red keep|iron throne|blackwater)\b/i],
      [1, /\b(?:kingsroad|moat cailin|the neck)\b/i],
      [0, /\b(?:winterfell|godswood)\b/i],
    ]);
  }
  if (worldId === 'hp') {
    return mapByRules([
      [5, /\b(?:third-floor|third floor|trapdoor|fluffy|philosopher|sorcerer|vault)\b/i],
      [4, /\b(?:forbidden forest|dark forest)\b/i],
      [3, /\b(?:mirror hall|erised)\b/i],
      [2, /\b(?:dungeons?|potions classroom)\b/i],
      [1, /\b(?:hogwarts|great hall|gryffindor|hogsmeade)\b/i],
      [0, /\b(?:diagon alley|leaky cauldron|ollivanders|gringotts)\b/i],
    ]);
  }
  if (worldId === 'kk') {
    return mapByRules([
      [4, /\b(?:cinderella castle|the castle|fantasyland)\b/i],
      [3, /\b(?:utilidor|service tunnel|backstage tunnel|tunnels?)\b/i],
      [2, /\b(?:adventureland|jungle cruise|tiki|overtaker)\b/i],
      [1, /\b(?:main street|emporium)\b/i],
      [0, /\b(?:main gate|turnstile)\b/i],
    ]);
  }
  if (worldId === 'hg') {
    return mapByRules([
      [4, /\b(?:feast|muttation|finale)\b/i],
      [3, /\b(?:tracker jacker|arena forest|arena lake)\b/i],
      [2, /\b(?:cornucopia|bloodbath|the arena)\b/i],
      [1, /\b(?:the capitol|capitol|training center|tribute parade)\b/i],
      [0, /\b(?:district 12|reaping|the seam|the hob)\b/i],
    ]);
  }
  return null;
};

const inferSceneAndChapterFromMessages = (messages = [], worldId = 'lotr', bookTitle = '', currentChapterIndex = 0) => {
  if (!Array.isArray(messages) || messages.length === 0) return null;

  const isHobbit = worldId === 'lotr' && String(bookTitle || '').trim() === 'The Hobbit';

  const RULES_BY_WORLD = {
    hobbit: [
      { chapterIdx: 6, name: 'Erebor & The Lonely Mountain', desc: 'The ancient dwarven realm beneath the Lonely Mountain, guarded by Smaug.', re: /\b(?:erebor|lonely mountain|smaug(?:'s|’s)?\s+lair|front gate|ravenhill)\b/gi },
      { chapterIdx: 5, name: 'Lake-town (Esgaroth)', desc: 'A wooden trading town built on stilts across the Long Lake.', re: /\b(?:lake-town|laketown|esgaroth|long lake)\b/gi },
      { chapterIdx: 4, name: 'Mirkwood', desc: 'The vast, shadowed forest of giant spiders and the Elvenking’s halls.', re: /\b(?:mirkwood|elvenking(?:'s|’s)?\s+halls|thranduil(?:'s|’s)?\s+halls|enchanted river|beorn(?:'s|’s)?\s+hall)\b/gi },
      { chapterIdx: 3, name: 'The High Pass', desc: 'Stony, winding mountain trails rising into the cold, mist-shrouded peaks of the Misty Mountains.', re: /\b(?:high pass|goblin-town|goblin town|gollum(?:'s|’s)?\s+cave|stone[- ]giants?|misty mountains|overhill|underhill)\b/gi },
      { chapterIdx: 2, name: 'Rivendell / Last Bridge', desc: 'Elrond’s hidden valley refuge and the nearby Last Bridge beneath the eaves of the Misty Mountains.', re: /\b(?:rivendell|last homely house|house of elrond|imladris|last bridge|elven smith)\b/gi },
      { chapterIdx: 1, name: 'Trollshaws', desc: 'Dark pine hills and stone clearings east of the Shire where trolls prowl.', re: /\b(?:trollshaws|troll cave|troll clearing|lone-lands|lone lands|hoarwell)\b/gi },
      { chapterIdx: 0, name: 'The Shire & Bag End', desc: 'Rolling green hills of Hobbiton and Bag End, where the journey begins.', re: /\b(?:bag end|hobbiton|the shire|bywater|green dragon(?:\s+inn)?|buckland)\b/gi },
    ],
    lotr: [
      { chapterIdx: 6, name: 'Amon Hen', desc: 'The Hill of Sight above the Great River Anduin and the Falls of Rauros.', re: /\b(?:amon hen|rauros|parth galen)\b/gi },
      { chapterIdx: 5, name: 'Lothlórien', desc: 'The golden wood of Lady Galadriel and the tree-city of Caras Galadhon.', re: /\b(?:lothl[oó]rien|caras galadhon|galadriel)\b/gi },
      { chapterIdx: 4, name: 'Mines of Moria', desc: 'The shadowed subterranean halls of Khazad-dûm beneath the Misty Mountains.', re: /\b(?:mines of moria|moria|khazad-d[uû]m|khazad dum|caradhras|balrog)\b/gi },
      { chapterIdx: 3, name: 'Rivendell', desc: 'The Last Homely House east of the Sea, refuge of Elrond.', re: /\b(?:rivendell|imladris|last homely house|high pass)\b/gi },
      { chapterIdx: 2, name: 'Weathertop', desc: 'The windswept ruins of Amon Sûl watching over the Great East Road.', re: /\b(?:weathertop|amon s[uû]l|amon sul)\b/gi },
      { chapterIdx: 1, name: 'Bree', desc: 'A crossroads village of Men and Hobbits home to The Prancing Pony.', re: /\b(?:prancing pony|bree|trollshaws)\b/gi },
      { chapterIdx: 0, name: 'The Shire', desc: 'Rolling green hills of Hobbiton and Bag End.', re: /\b(?:bag end|hobbiton|the shire|bywater|green dragon(?:\s+inn)?)\b/gi },
    ],
    got: [
      { chapterIdx: 5, name: 'Dragonstone', desc: 'The volcanic island citadel at the mouth of Blackwater Bay.', re: /\b(?:dragonstone)\b/gi },
      { chapterIdx: 4, name: 'Riverrun', desc: 'The triangular river fortress of House Tully.', re: /\b(?:whispering wood|riverrun)\b/gi },
      { chapterIdx: 3, name: 'Crossroads Inn', desc: 'The busy tavern where the Kingsroad meets the River Road.', re: /\b(?:crossroads inn|river road|the trident)\b/gi },
      { chapterIdx: 2, name: 'King’s Landing', desc: 'The sprawling capital of the Seven Kingdoms beneath the Red Keep.', re: /\b(?:king['’]s landing|red keep|iron throne|blackwater)\b/gi },
      { chapterIdx: 1, name: 'The Kingsroad', desc: 'The long stone highway cutting south through Moat Cailin and the Neck.', re: /\b(?:kingsroad|moat cailin|the neck)\b/gi },
      { chapterIdx: 0, name: 'Winterfell', desc: 'The ancient stone stronghold of House Stark in the North.', re: /\b(?:winterfell|godswood)\b/gi },
    ],
    hp: [
      { chapterIdx: 5, name: 'Third-Floor Corridor', desc: 'The forbidden corridor guarding the trapdoor beneath Hogwarts.', re: /\b(?:third-floor|third floor|trapdoor|philosopher(?:'s|’s)? stone|sorcerer(?:'s|’s)? stone)\b/gi },
      { chapterIdx: 4, name: 'Forbidden Forest', desc: 'The ancient, misty woodland bordering Hogwarts grounds.', re: /\b(?:forbidden forest|dark forest)\b/gi },
      { chapterIdx: 3, name: 'Mirror Hall', desc: 'A forgotten classroom housing the Mirror of Erised.', re: /\b(?:mirror hall|erised)\b/gi },
      { chapterIdx: 2, name: 'Hogwarts Dungeons', desc: 'Cold stone corridors beneath the castle near the Potions classroom.', re: /\b(?:potions classroom|the dungeons?)\b/gi },
      { chapterIdx: 1, name: 'Hogwarts', desc: 'The enchanted castle of witchcraft and wizardry.', re: /\b(?:great hall|gryffindor|hogsmeade|hogwarts)\b/gi },
      { chapterIdx: 0, name: 'Diagon Alley', desc: 'The hidden cobblestone shopping street of the wizarding world.', re: /\b(?:diagon alley|leaky cauldron|ollivanders|gringotts)\b/gi },
    ],
    kk: [
      { chapterIdx: 4, name: 'Cinderella Castle', desc: 'The soaring spire at the heart of the Magic Kingdom.', re: /\b(?:cinderella castle|fantasyland)\b/gi },
      { chapterIdx: 3, name: 'Utilidor Tunnels', desc: 'The hidden service corridors running beneath the park.', re: /\b(?:utilidor|service tunnels?|backstage tunnels?)\b/gi },
      { chapterIdx: 2, name: 'Adventureland', desc: 'Torchlit jungles, twisting waterways, and restless magic.', re: /\b(?:adventureland|jungle cruise|tiki room|overtakers?)\b/gi },
      { chapterIdx: 1, name: 'Main Street, U.S.A.', desc: 'Lantern-lit turn-of-the-century boulevard leading toward the Castle.', re: /\b(?:main street|emporium)\b/gi },
      { chapterIdx: 0, name: 'Main Gate', desc: 'The park entrance turnstiles beneath the railroad station.', re: /\b(?:main gate|turnstiles?)\b/gi },
    ],
    hg: [
      { chapterIdx: 4, name: 'The Finale', desc: 'The closing storm of the Arena where the last tributes clash.', re: /\b(?:muttations?|the feast)\b/gi },
      { chapterIdx: 3, name: 'Arena Forest', desc: 'Dense canopy hiding traps, streams, and tracker jacker nests.', re: /\b(?:tracker jackers?|arena forest|arena lake)\b/gi },
      { chapterIdx: 2, name: 'The Cornucopia', desc: 'The gleaming golden horn at the center of the Arena clearing.', re: /\b(?:cornucopia|bloodbath)\b/gi },
      { chapterIdx: 1, name: 'The Capitol', desc: 'Towering glass spires and the tribute Training Center.', re: /\b(?:the capitol|training center|tribute parade)\b/gi },
      { chapterIdx: 0, name: 'District 12', desc: 'The coal-mining district home to the Seam and the Hob.', re: /\b(?:district 12|the reaping|the seam|the hob)\b/gi },
    ],
  };

  const rules = isHobbit ? RULES_BY_WORLD.hobbit : (RULES_BY_WORLD[worldId] || RULES_BY_WORLD.lotr);

  const FUTURE_AFTER_RE = /^\s*(?:,)?\s*(?:loom(?:s|ing)?\s+ahead|lies?\s+ahead|lie\s+ahead|are\s+ahead|is\s+ahead|ahead\b|in\s+the\s+distance|far\s+off|on\s+the\s+horizon|beyond\b|still\s+far|await(?:s|ing)?)/i;
  const FUTURE_BEFORE_RE = /(?:\b(?:toward|towards|heading\s+(?:for|to|toward|towards)|bound\s+for|road\s+to|journey\s+to|way\s+to|path\s+to|quest\s+(?:for|to)|destination\s+(?:is|of)|goal\s+(?:is|of)|to\s+reach|before\s+reaching|far\s+from|distant|someday|eventually|ahead\s+(?:lies?|looms?|stands?)|leaving)\s+(?:the\s+)?)$/i;
  const STRONG_ARRIVAL_RE = /(?:\b(?:entered|entering|arrived\s+(?:at|in)|reached|reaching|welcome\s+to|standing\s+in|stand\s+in|inside|within|climbing\s+(?:the\s+)?(?:stony\s+)?(?:trails?\s+of\s+)?(?:the\s+)?|winding\s+into|deep\s+in(?:to)?|heart\s+of|assemble\s+by|assembled\s+by|by\s+the|across\s+the)\s+(?:the\s+)?)$/i;

  const assistantMsgs = messages
    .filter(m => m && m.role === 'assistant' && typeof m.text === 'string' && m.text.trim().length > 0)
    .slice(-8)
    .reverse();

  const curIdx = typeof currentChapterIndex === 'number' && currentChapterIndex >= 0 ? currentChapterIndex : 0;

  for (const msg of assistantMsgs) {
    const text = msg.text;
    const candidates = [];
    for (const rule of rules) {
      const re = new RegExp(rule.re.source, rule.re.flags);
      let m;
      while ((m = re.exec(text)) !== null) {
        const before = text.slice(Math.max(0, m.index - 45), m.index);
        const after = text.slice(m.index + m[0].length, Math.min(text.length, m.index + m[0].length + 40));
        const isStrong = STRONG_ARRIVAL_RE.test(before);
        const isFuture = !isStrong && (FUTURE_BEFORE_RE.test(before) || FUTURE_AFTER_RE.test(after));
        if (isFuture) continue;
        // Guard against wild jumps to far-off chapters from a passing mention
        const explicitJump = /\b(?:entered|arrived\s+(?:at|in)|reached|welcome\s+to|inside)\s+(?:the\s+)?$/i.test(before);
        if (rule.chapterIdx > curIdx + 2 && !explicitJump) continue;
        const score = (isStrong ? 3 : 1) + (m.index / Math.max(1, text.length)) * 0.5 + (rule.chapterIdx >= curIdx ? 0.4 : 0);
        candidates.push({
          chapterIdx: rule.chapterIdx,
          name: rule.name,
          desc: rule.desc,
          matched: m[0],
          isStrong,
          score,
          index: m.index,
        });
      }
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => b.score - a.score || b.chapterIdx - a.chapterIdx);
      const best = candidates[0];
      return {
        chapterIdx: best.chapterIdx,
        name: best.name,
        desc: best.desc,
        matched: best.matched,
        isStrong: best.isStrong,
      };
    }
  }
  return null;
};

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

const ITEM_TEMPLATES = [
  {"name": "Club", "category": "Weapon", "weightKg": 0.9, "valueGp": 1, "rarity": "Common", "description": "Sturdy wooden cudgel suited for close brawls.", "slot": "weapon", "dmg": "1d4 bludgeoning", "damageType": "bludgeoning", "properties": "Light", "mastery": "Slow (Reduce foe’s speed by 10 ft)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Dagger", "category": "Weapon", "weightKg": 0.5, "valueGp": 2, "rarity": "Common", "description": "Quick double-edged blade ideal for parrying or throwing.", "slot": "weapon", "dmg": "1d4 piercing", "damageType": "piercing", "properties": "Finesse, Light, Thrown", "mastery": "Nick (Extra off-hand light attack)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": true},
  {"name": "Worn Dagger", "category": "Weapon", "weightKg": 0.5, "valueGp": 2, "rarity": "Common", "description": "Travel-scarred dagger with a dull hilt and keen point.", "slot": "weapon", "dmg": "1d4 piercing", "damageType": "piercing", "properties": "Finesse, Light, Thrown", "mastery": "Nick (Extra off-hand light attack)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": true},
  {"name": "Jagged Dagger", "category": "Weapon", "weightKg": 0.5, "valueGp": 3, "rarity": "Common", "description": "Serrated knife that bites cruelly on the draw.", "slot": "weapon", "dmg": "1d4 piercing", "damageType": "piercing", "properties": "Finesse, Light", "mastery": "Nick (Extra off-hand light attack)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Silvered Dagger", "category": "Weapon", "weightKg": 0.5, "valueGp": 102, "rarity": "Uncommon", "description": "Alchemically silvered blade feared by fiends and lycanthropes.", "slot": "weapon", "dmg": "1d4 piercing", "damageType": "piercing", "properties": "Finesse, Light, Thrown", "mastery": "Nick (Extra off-hand light attack)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": true},
  {"name": "Handaxe", "category": "Weapon", "weightKg": 0.9, "valueGp": 5, "rarity": "Common", "description": "Balanced throwing hatchet favored by skirmishers.", "slot": "weapon", "dmg": "1d6 slashing", "damageType": "slashing", "properties": "Light, Thrown", "mastery": "Vex (Adv on your next attack vs target)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": true},
  {"name": "Notched Handaxe", "category": "Weapon", "weightKg": 0.9, "valueGp": 4, "rarity": "Common", "description": "Battle-chipped hatchet still heavy enough to cleave leather.", "slot": "weapon", "dmg": "1d6 slashing", "damageType": "slashing", "properties": "Light, Thrown", "mastery": "Vex (Adv on your next attack vs target)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": true},
  {"name": "Javelin", "category": "Weapon", "weightKg": 0.9, "valueGp": 1, "rarity": "Common", "description": "Light throwing spear balanced for long arcs.", "slot": "weapon", "dmg": "1d6 piercing", "damageType": "piercing", "properties": "Thrown", "mastery": "Slow (Reduce foe’s speed by 10 ft)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": false, "thrown": true},
  {"name": "Light Hammer", "category": "Weapon", "weightKg": 0.9, "valueGp": 2, "rarity": "Common", "description": "Compact iron hammer useful both in melee and thrown.", "slot": "weapon", "dmg": "1d4 bludgeoning", "damageType": "bludgeoning", "properties": "Light, Thrown", "mastery": "Nick (Extra off-hand light attack)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": true},
  {"name": "Mace", "category": "Weapon", "weightKg": 1.8, "valueGp": 5, "rarity": "Common", "description": "Flanged steel head built to dent mail and shields.", "slot": "weapon", "dmg": "1d6 bludgeoning", "damageType": "bludgeoning", "properties": "Melee", "mastery": "Sap (Disadv on foe’s next attack)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Quarterstaff", "category": "Weapon", "weightKg": 1.8, "valueGp": 1, "rarity": "Common", "description": "Shod ash staff favored by travelers and mages.", "slot": "weapon", "dmg": "1d6 bludgeoning", "damageType": "bludgeoning", "properties": "Versatile", "mastery": "Topple (CON save or knocked prone)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": false},
  {"name": "Sickle", "category": "Weapon", "weightKg": 0.9, "valueGp": 1, "rarity": "Common", "description": "Curved harvest blade repurposed for swift cuts.", "slot": "weapon", "dmg": "1d4 slashing", "damageType": "slashing", "properties": "Light", "mastery": "Nick (Extra off-hand light attack)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Spear", "category": "Weapon", "weightKg": 1.4, "valueGp": 1, "rarity": "Common", "description": "Ash-hafted spear effective one- or two-handed.", "slot": "weapon", "dmg": "1d6 piercing", "damageType": "piercing", "properties": "Thrown, Versatile", "mastery": "Sap (Disadv on foe’s next attack)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": true},
  {"name": "Shortbow", "category": "Weapon", "weightKg": 0.9, "valueGp": 25, "rarity": "Common", "description": "Compact bow suited for woodland ambushes.", "slot": "weapon", "dmg": "1d6 piercing", "damageType": "piercing", "properties": "Ranged, Two-Handed", "mastery": "Vex (Adv on your next attack vs target)", "magicBonus": 0, "ability": "dex", "rangeType": "ranged", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Sling", "category": "Weapon", "weightKg": 0.1, "valueGp": 1, "rarity": "Common", "description": "Leather strap that hurls lead bullets with sharp snap.", "slot": "weapon", "dmg": "1d4 bludgeoning", "damageType": "bludgeoning", "properties": "Ranged", "mastery": "Slow (Reduce foe’s speed by 10 ft)", "magicBonus": 0, "ability": "dex", "rangeType": "ranged", "light": false, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Dart", "category": "Weapon", "weightKg": 0.1, "valueGp": 1, "rarity": "Common", "description": "Weighted throwing spike carried in bundles.", "slot": "weapon", "dmg": "1d4 piercing", "damageType": "piercing", "properties": "Finesse, Thrown", "mastery": "Vex (Adv on your next attack vs target)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": false, "thrown": true},
  {"name": "Battleaxe", "category": "Weapon", "weightKg": 1.8, "valueGp": 10, "rarity": "Common", "description": "Broad crescent axe built for sweeping strikes.", "slot": "weapon", "dmg": "1d8 slashing", "damageType": "slashing", "properties": "Versatile", "mastery": "Topple (CON save or knocked prone)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": false},
  {"name": "Dwarven Battleaxe", "category": "Weapon", "weightKg": 2.0, "valueGp": 28, "rarity": "Uncommon", "description": "Rune-etched forged steel with immaculate balance.", "slot": "weapon", "dmg": "1d8 slashing", "damageType": "slashing", "properties": "Versatile", "mastery": "Topple (CON save or knocked prone)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": false},
  {"name": "Flail", "category": "Weapon", "weightKg": 0.9, "valueGp": 10, "rarity": "Common", "description": "Spiked head on a short chain to wrap past shields.", "slot": "weapon", "dmg": "1d8 bludgeoning", "damageType": "bludgeoning", "properties": "Melee", "mastery": "Sap (Disadv on foe’s next attack)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Glaive", "category": "Weapon", "weightKg": 2.7, "valueGp": 20, "rarity": "Common", "description": "Curved polearm blade granting decisive reach.", "slot": "weapon", "dmg": "1d10 slashing", "damageType": "slashing", "properties": "Heavy, Reach, Two-Handed", "mastery": "Graze (Deal ability mod dmg on miss)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Greataxe", "category": "Weapon", "weightKg": 3.2, "valueGp": 30, "rarity": "Common", "description": "Massive two-handed axe capable of splitting helms.", "slot": "weapon", "dmg": "1d12 slashing", "damageType": "slashing", "properties": "Heavy, Two-Handed", "mastery": "Cleave (Hit adjacent foe on hit)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Greatsword", "category": "Weapon", "weightKg": 2.7, "valueGp": 50, "rarity": "Common", "description": "Long double-edged blade swung with full momentum.", "slot": "weapon", "dmg": "2d6 slashing", "damageType": "slashing", "properties": "Heavy, Two-Handed", "mastery": "Graze (Deal ability mod dmg on miss)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Halberd", "category": "Weapon", "weightKg": 2.7, "valueGp": 20, "rarity": "Common", "description": "Axeblade, spike, and hook mounted on an eight-foot shaft.", "slot": "weapon", "dmg": "1d10 slashing", "damageType": "slashing", "properties": "Heavy, Reach, Two-Handed", "mastery": "Cleave (Hit adjacent foe on hit)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Lance", "category": "Weapon", "weightKg": 2.7, "valueGp": 10, "rarity": "Common", "description": "Long cavalry spear with devastating mounted reach.", "slot": "weapon", "dmg": "1d12 piercing", "damageType": "piercing", "properties": "Heavy, Reach", "mastery": "Topple (CON save or knocked prone)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Longsword", "category": "Weapon", "weightKg": 1.4, "valueGp": 15, "rarity": "Common", "description": "Classic knightly blade balanced for thrust or cut.", "slot": "weapon", "dmg": "1d8 slashing", "damageType": "slashing", "properties": "Versatile", "mastery": "Sap (Disadv on foe’s next attack)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": false},
  {"name": "Masterwork Longsword", "category": "Weapon", "weightKg": 1.3, "valueGp": 65, "rarity": "Uncommon", "description": "Folded steel edge forged by a master armorer.", "slot": "weapon", "dmg": "1d8 slashing", "damageType": "slashing", "properties": "Versatile", "mastery": "Sap (Disadv on your foe’s next attack)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": false},
  {"name": "Maul", "category": "Weapon", "weightKg": 4.5, "valueGp": 10, "rarity": "Common", "description": "Iron-headed sledge built to shatter stone and plate.", "slot": "weapon", "dmg": "2d6 bludgeoning", "damageType": "bludgeoning", "properties": "Heavy, Two-Handed", "mastery": "Topple (CON save or knocked prone)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Morningstar", "category": "Weapon", "weightKg": 1.8, "valueGp": 15, "rarity": "Common", "description": "Heavy spiked sphere capable of piercing thick hide.", "slot": "weapon", "dmg": "1d8 piercing", "damageType": "piercing", "properties": "Melee", "mastery": "Sap (Disadv on foe’s next attack)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Pike", "category": "Weapon", "weightKg": 8.2, "valueGp": 5, "rarity": "Common", "description": "Long infantry spear formed to hold tight ranks.", "slot": "weapon", "dmg": "1d10 piercing", "damageType": "piercing", "properties": "Heavy, Reach, Two-Handed", "mastery": "Push (Push Large or smaller foe 10 ft)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Rapier", "category": "Weapon", "weightKg": 0.9, "valueGp": 25, "rarity": "Common", "description": "Slender dueling blade built for lethal precision.", "slot": "weapon", "dmg": "1d8 piercing", "damageType": "piercing", "properties": "Finesse", "mastery": "Vex (Adv on your next attack vs target)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Silvered Rapier", "category": "Weapon", "weightKg": 0.9, "valueGp": 125, "rarity": "Uncommon", "description": "Gleaming dueling sword tempered with pure silver.", "slot": "weapon", "dmg": "1d8 piercing", "damageType": "piercing", "properties": "Finesse", "mastery": "Vex (Adv on your next attack vs target)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Scimitar", "category": "Weapon", "weightKg": 1.4, "valueGp": 25, "rarity": "Common", "description": "Sweeping curved blade light enough for paired fighting.", "slot": "weapon", "dmg": "1d6 slashing", "damageType": "slashing", "properties": "Finesse, Light", "mastery": "Nick (Extra off-hand light attack)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Shortsword", "category": "Weapon", "weightKg": 0.9, "valueGp": 10, "rarity": "Common", "description": "Compact thrusting sword ideal for cramped tunnels.", "slot": "weapon", "dmg": "1d6 piercing", "damageType": "piercing", "properties": "Finesse, Light", "mastery": "Vex (Adv on your next attack vs target)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Notched Shortsword", "category": "Weapon", "weightKg": 0.9, "valueGp": 7, "rarity": "Common", "description": "Pitted iron blade recovered from old battlefields.", "slot": "weapon", "dmg": "1d6 piercing", "damageType": "piercing", "properties": "Finesse, Light", "mastery": "Vex (Adv on your next attack vs target)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Trident", "category": "Weapon", "weightKg": 1.8, "valueGp": 5, "rarity": "Common", "description": "Three-pronged spear suited for thrusting or throwing.", "slot": "weapon", "dmg": "1d8 piercing", "damageType": "piercing", "properties": "Thrown, Versatile", "mastery": "Topple (CON save or knocked prone)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": true},
  {"name": "Warhammer", "category": "Weapon", "weightKg": 0.9, "valueGp": 15, "rarity": "Common", "description": "Square-faced steel hammer forged to crush armor.", "slot": "weapon", "dmg": "1d8 bludgeoning", "damageType": "bludgeoning", "properties": "Versatile", "mastery": "Push (Push Large or smaller foe 10 ft)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": false},
  {"name": "War Pick", "category": "Weapon", "weightKg": 0.9, "valueGp": 5, "rarity": "Common", "description": "Curved steel spike engineered to punch through plate.", "slot": "weapon", "dmg": "1d8 piercing", "damageType": "piercing", "properties": "Versatile", "mastery": "Sap (Disadv on foe’s next attack)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": false},
  {"name": "Whip", "category": "Weapon", "weightKg": 1.4, "valueGp": 2, "rarity": "Common", "description": "Braided leather lash offering surprising reach.", "slot": "weapon", "dmg": "1d4 slashing", "damageType": "slashing", "properties": "Finesse, Reach", "mastery": "Slow (Reduce foe’s speed by 10 ft)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Longbow", "category": "Weapon", "weightKg": 0.9, "valueGp": 50, "rarity": "Common", "description": "Tall yew bow capable of piercing mail at range.", "slot": "weapon", "dmg": "1d8 piercing", "damageType": "piercing", "properties": "Heavy, Ranged, Two-Handed", "mastery": "Slow (Reduce foe’s speed by 10 ft)", "magicBonus": 0, "ability": "dex", "rangeType": "ranged", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Heavy Crossbow", "category": "Weapon", "weightKg": 8.2, "valueGp": 50, "rarity": "Common", "description": "Winch-drawn crossbow with fearsome armor punch.", "slot": "weapon", "dmg": "1d10 piercing", "damageType": "piercing", "properties": "Heavy, Ranged, Two-Handed", "mastery": "Push (Push Large or smaller foe 10 ft)", "magicBonus": 0, "ability": "dex", "rangeType": "ranged", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Light Crossbow", "category": "Weapon", "weightKg": 2.3, "valueGp": 25, "rarity": "Common", "description": "Simple lever crossbow easy to aim from cover.", "slot": "weapon", "dmg": "1d8 piercing", "damageType": "piercing", "properties": "Ranged, Two-Handed", "mastery": "Slow (Reduce foe’s speed by 10 ft)", "magicBonus": 0, "ability": "dex", "rangeType": "ranged", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Hand Crossbow", "category": "Weapon", "weightKg": 1.4, "valueGp": 75, "rarity": "Uncommon", "description": "Compact pistol-like crossbow used one-handed.", "slot": "weapon", "dmg": "1d6 piercing", "damageType": "piercing", "properties": "Light, Ranged", "mastery": "Vex (Adv on your next attack vs target)", "magicBonus": 0, "ability": "dex", "rangeType": "ranged", "light": true, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Orcish Cleaver", "category": "Weapon", "weightKg": 2.3, "valueGp": 9, "rarity": "Common", "description": "Brutal iron chopping blade notched for cruel weight.", "slot": "weapon", "dmg": "1d8 slashing", "damageType": "slashing", "properties": "Melee", "mastery": "Cleave (Hit adjacent foe on hit)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Rusty Scimitar", "category": "Weapon", "weightKg": 1.4, "valueGp": 12, "rarity": "Common", "description": "Oxidized curved blade still sharp enough to wound.", "slot": "weapon", "dmg": "1d6 slashing", "damageType": "slashing", "properties": "Finesse, Light", "mastery": "Nick (Extra off-hand light attack)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Elven Longblade", "category": "Weapon", "weightKg": 1.2, "valueGp": 95, "rarity": "Uncommon", "description": "Graceful pale steel humming softly in starlight.", "slot": "weapon", "dmg": "1d8 slashing", "damageType": "slashing", "properties": "Finesse, Versatile", "mastery": "Sap (Disadv on foe’s next attack)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": false},
  {"name": "Crude Iron Mace", "category": "Weapon", "weightKg": 2.0, "valueGp": 4, "rarity": "Common", "description": "Rough-forged club banded with riveted iron straps.", "slot": "weapon", "dmg": "1d6 bludgeoning", "damageType": "bludgeoning", "properties": "Melee", "mastery": "Sap (Disadv on foe’s next attack)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Bone Spear", "category": "Weapon", "weightKg": 1.3, "valueGp": 6, "rarity": "Common", "description": "Carved femur tip lashed tightly to seasoned ash.", "slot": "weapon", "dmg": "1d6 piercing", "damageType": "piercing", "properties": "Thrown, Versatile", "mastery": "Sap (Disadv on foe’s next attack)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": true},
  {"name": "Curved Cutlass", "category": "Weapon", "weightKg": 1.2, "valueGp": 22, "rarity": "Common", "description": "Corsair sword balanced for boarding actions.", "slot": "weapon", "dmg": "1d6 slashing", "damageType": "slashing", "properties": "Finesse, Light", "mastery": "Vex (Adv on your next attack vs target)", "magicBonus": 0, "ability": "finesse", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Troll Club", "category": "Weapon", "weightKg": 4.5, "valueGp": 4, "rarity": "Common", "description": "Iron-bound timber trunk wielded only by great strength.", "slot": "weapon", "dmg": "1d10 bludgeoning", "damageType": "bludgeoning", "properties": "Heavy, Two-Handed", "mastery": "Topple (CON save or knocked prone)", "magicBonus": 0, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Longsword +1", "category": "Weapon", "weightKg": 1.4, "valueGp": 260, "rarity": "Uncommon", "description": "Enchanted blade that holds a razor edge forever.", "slot": "weapon", "dmg": "1d8+1 slashing", "damageType": "slashing", "properties": "Versatile", "mastery": "Sap (Disadv on foe’s next attack)", "magicBonus": 1, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": false},
  {"name": "Shortsword +1", "category": "Weapon", "weightKg": 0.9, "valueGp": 250, "rarity": "Uncommon", "description": "Spell-tempered shortsword striking true in dim light.", "slot": "weapon", "dmg": "1d6+1 piercing", "damageType": "piercing", "properties": "Finesse, Light", "mastery": "Vex (Adv on your next attack vs target)", "magicBonus": 1, "ability": "finesse", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": false},
  {"name": "Warhammer +1", "category": "Weapon", "weightKg": 1.0, "valueGp": 275, "rarity": "Uncommon", "description": "Rune-struck hammer ringing like a bell on impact.", "slot": "weapon", "dmg": "1d8+1 bludgeoning", "damageType": "bludgeoning", "properties": "Versatile", "mastery": "Push (Push Large or smaller foe 10 ft)", "magicBonus": 1, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": false, "versatile": true, "thrown": false},
  {"name": "Longbow +1", "category": "Weapon", "weightKg": 0.9, "valueGp": 300, "rarity": "Uncommon", "description": "Enchanted bow whose string never dampens in rain.", "slot": "weapon", "dmg": "1d8+1 piercing", "damageType": "piercing", "properties": "Heavy, Ranged, Two-Handed", "mastery": "Slow (Reduce foe’s speed by 10 ft)", "magicBonus": 1, "ability": "dex", "rangeType": "ranged", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Greatsword +2", "category": "Weapon", "weightKg": 2.6, "valueGp": 850, "rarity": "Rare", "description": "Masterpiece runeblade gleaming with inner fire.", "slot": "weapon", "dmg": "2d6+2 slashing", "damageType": "slashing", "properties": "Heavy, Two-Handed", "mastery": "Graze (Deal ability mod dmg on miss)", "magicBonus": 2, "ability": "str", "rangeType": "melee", "light": false, "twoHanded": true, "versatile": false, "thrown": false},
  {"name": "Dagger +1", "category": "Weapon", "weightKg": 0.4, "valueGp": 200, "rarity": "Uncommon", "description": "Feather-light enchanted dagger returning true poise.", "slot": "weapon", "dmg": "1d4+1 piercing", "damageType": "piercing", "properties": "Finesse, Light, Thrown", "mastery": "Nick (Extra off-hand light attack)", "magicBonus": 1, "ability": "finesse", "rangeType": "melee", "light": true, "twoHanded": false, "versatile": false, "thrown": true},
  {"name": "Padded Armor", "category": "Armor", "weightKg": 3.6, "valueGp": 5, "rarity": "Common", "description": "Quilted cloth layers offering basic cushion.", "slot": "armor", "baseAc": 11, "dexCap": 10},
  {"name": "Leather Armor", "category": "Armor", "weightKg": 4.5, "valueGp": 10, "rarity": "Common", "description": "Supple boiled leather breastplate and shoulder guards.", "slot": "armor", "baseAc": 11, "dexCap": 10},
  {"name": "Studded Leather", "category": "Armor", "weightKg": 5.9, "valueGp": 45, "rarity": "Common", "description": "Reinforced leather studded with closely spaced rivets.", "slot": "armor", "baseAc": 12, "dexCap": 10},
  {"name": "Hide Armor", "category": "Armor", "weightKg": 5.4, "valueGp": 10, "rarity": "Common", "description": "Thick layered pelts favored by wildland scouts.", "slot": "armor", "baseAc": 12, "dexCap": 2},
  {"name": "Chain Shirt", "category": "Armor", "weightKg": 9.1, "valueGp": 50, "rarity": "Common", "description": "Interlocking steel rings worn beneath tunic cloth.", "slot": "armor", "baseAc": 13, "dexCap": 2},
  {"name": "Scale Mail", "category": "Armor", "weightKg": 20.4, "valueGp": 50, "rarity": "Common", "description": "Overlapping metal scales sewn onto tough leather.", "slot": "armor", "baseAc": 14, "dexCap": 2},
  {"name": "Breastplate", "category": "Armor", "weightKg": 9.1, "valueGp": 400, "rarity": "Uncommon", "description": "Fitted steel cuirass leaving arms agile.", "slot": "armor", "baseAc": 14, "dexCap": 2},
  {"name": "Half Plate", "category": "Armor", "weightKg": 18.0, "valueGp": 750, "rarity": "Rare", "description": "Shaped steel plates covering most vital areas.", "slot": "armor", "baseAc": 15, "dexCap": 2},
  {"name": "Ring Mail", "category": "Armor", "weightKg": 18.1, "valueGp": 30, "rarity": "Common", "description": "Heavy leather sewn with broad iron rings.", "slot": "armor", "baseAc": 14, "dexCap": 0},
  {"name": "Chain Mail", "category": "Armor", "weightKg": 25.0, "valueGp": 75, "rarity": "Common", "description": "Full hauberk of riveted steel rings.", "slot": "armor", "baseAc": 16, "dexCap": 0},
  {"name": "Splint Armor", "category": "Armor", "weightKg": 27.2, "valueGp": 200, "rarity": "Uncommon", "description": "Vertical metal strips bound over padded leather.", "slot": "armor", "baseAc": 17, "dexCap": 0},
  {"name": "Plate Armor", "category": "Armor", "weightKg": 29.5, "valueGp": 1500, "rarity": "Rare", "description": "Masterwork interlocking plates forged for peak defense.", "slot": "armor", "baseAc": 18, "dexCap": 0},
  {"name": "Crested Plate", "category": "Armor", "weightKg": 28.0, "valueGp": 950, "rarity": "Rare", "description": "Heraldic steel plate trimmed in gilt edging.", "slot": "armor", "baseAc": 17, "dexCap": 0},
  {"name": "Wooden Buckler", "category": "Shield", "weightKg": 1.4, "valueGp": 6, "rarity": "Common", "description": "Light round shield strapped to the forearm.", "slot": "shield", "acBonus": 1},
  {"name": "Iron-Rimmed Shield", "category": "Shield", "weightKg": 2.7, "valueGp": 10, "rarity": "Common", "description": "Oak kite shield bound tightly in forged iron.", "slot": "shield", "acBonus": 2},
  {"name": "Steel Shield", "category": "Shield", "weightKg": 2.7, "valueGp": 15, "rarity": "Common", "description": "Solid stamped steel shield bearing battle dents.", "slot": "shield", "acBonus": 2},
  {"name": "Tower Shield", "category": "Shield", "weightKg": 5.0, "valueGp": 35, "rarity": "Uncommon", "description": "Massive wall-like shield offering stout cover.", "slot": "shield", "acBonus": 2, "effect": "Grants strong frontline cover against ranged volleys."},
  {"name": "Shield +1", "category": "Shield", "weightKg": 2.5, "valueGp": 320, "rarity": "Uncommon", "description": "Enchanted shield humming softly when struck.", "slot": "shield", "acBonus": 3, "magicBonus": 1},
  {"name": "Fur Mantle", "category": "Gear", "weightKg": 1.8, "valueGp": 12, "rarity": "Common", "description": "Thick wolf-and-bear pelt cloak providing warmth and light defense.", "slot": "cloak", "effect": "Shields against biting wind, frost, and rough travel."},
  {"name": "Woolen Traveler Cloak", "category": "Gear", "weightKg": 0.9, "valueGp": 5, "rarity": "Common", "description": "Heavy hooded cloak woven to shed rain.", "slot": "cloak", "effect": "Keeps gear dry during wet marches."},
  {"name": "Elven Cloak", "category": "Gear", "weightKg": 0.7, "valueGp": 220, "rarity": "Rare", "description": "Leaf-clasped grey mantle shifting with surrounding shadow.", "slot": "cloak", "effect": "Blends naturally into forest, rock, and twilight."},
  {"name": "Cloak of Protection", "category": "Gear", "weightKg": 0.8, "valueGp": 450, "rarity": "Uncommon", "description": "Stitched with subtle warding thread.", "slot": "cloak", "acBonus": 1, "effect": "+1 AC and warding poise against danger."},
  {"name": "Shadowweave Cape", "category": "Gear", "weightKg": 0.6, "valueGp": 180, "rarity": "Uncommon", "description": "Dark silk cape favoring quiet movement.", "slot": "cloak", "effect": "Muffles footsteps during nighttime scouting."},
  {"name": "Leather Brigandine", "category": "Armor", "weightKg": 6.5, "valueGp": 65, "rarity": "Common", "description": "Riveted steel plates tucked inside supple leather.", "slot": "armor", "baseAc": 13, "dexCap": 2},
  {"name": "Ranger Boots", "category": "Gear", "weightKg": 0.9, "valueGp": 15, "rarity": "Common", "description": "Well-greased high boots built for endless trails.", "slot": "boots", "effect": "Reliable traction across mud, scree, and roots."},
  {"name": "Iron-Shod Greaves", "category": "Gear", "weightKg": 2.2, "valueGp": 22, "rarity": "Common", "description": "Riveted leg guards protecting shins and knees.", "slot": "legs", "effect": "Steady footing in tight melee."},
  {"name": "Bracers of Defense", "category": "Gear", "weightKg": 0.8, "valueGp": 400, "rarity": "Rare", "description": "Engraved bronze cuffs pulsing with quiet wards.", "slot": "wrists", "acBonus": 2, "effect": "+2 AC while unarmored."},
  {"name": "Archer Bracers", "category": "Gear", "weightKg": 0.4, "valueGp": 18, "rarity": "Common", "description": "Boiled leather arm guards for crisp bow draw.", "slot": "wrists", "effect": "Protects forearm from string snap."},
  {"name": "Leather Gauntlets", "category": "Gear", "weightKg": 0.5, "valueGp": 8, "rarity": "Common", "description": "Reinforced gloves stitched for firm weapon grip.", "slot": "hands", "effect": "Improved grip in wet or cold fights."},
  {"name": "Black Gloves", "category": "Gear", "weightKg": 0.3, "valueGp": 12, "rarity": "Common", "description": "Supple dyed gloves favored by scouts and rogues.", "slot": "hands", "effect": "Quiet handling of locks and gear."},
  {"name": "Bronzed Helm", "category": "Gear", "weightKg": 1.5, "valueGp": 18, "rarity": "Common", "description": "Rounded bronze cap guarding brow and crown.", "slot": "head", "effect": "Deflects glancing blows from above."},
  {"name": "Dented Greathelm", "category": "Gear", "weightKg": 2.4, "valueGp": 24, "rarity": "Common", "description": "Full-faced knightly helm scarred by past wars.", "slot": "head", "effect": "Heavy protection for frontline chargers."},
  {"name": "Silver Circlet", "category": "Treasure", "weightKg": 0.2, "valueGp": 85, "rarity": "Uncommon", "description": "Delicate woven band set with a pale moonstone.", "slot": "head", "effect": "Symbol of noble bearing or arcane focus."},
  {"name": "Ring of Protection", "category": "Treasure", "weightKg": 0.05, "valueGp": 500, "rarity": "Rare", "description": "Plain gold band radiating steady warding warmth.", "slot": "ring", "acBonus": 1, "effect": "+1 AC against incoming attacks."},
  {"name": "Amulet of Vitality", "category": "Treasure", "weightKg": 0.1, "valueGp": 280, "rarity": "Uncommon", "description": "Warm amber pendant soothing weary limbs.", "slot": "neck", "effect": "Supports stamina during grueling marches."},
  {"name": "Tarnished Silver Ring", "category": "Treasure", "weightKg": 0.05, "valueGp": 14, "rarity": "Common", "description": "Old band etched with faint geometric swirls.", "slot": "ring", "effect": "Wearable trinket or merchant trade piece."},
  {"name": "Iron Signet Ring", "category": "Treasure", "weightKg": 0.05, "valueGp": 18, "rarity": "Common", "description": "Heavy seal ring stamped with a forgotten crest.", "slot": "ring", "effect": "Shows minor station or trade value."},
  {"name": "Ruby Amulet", "category": "Treasure", "weightKg": 0.15, "valueGp": 95, "rarity": "Uncommon", "description": "Crimson gem cradled in slender filigree.", "slot": "neck", "effect": "Prized by jewelers and nobles alike."},
  {"name": "Sturdy Belt Pouch", "category": "Gear", "weightKg": 0.3, "valueGp": 4, "rarity": "Common", "description": "Buckled pouch keeping small items close at hand.", "slot": "belt", "effect": "Handy storage for coins, keys, or herbs."},
  {"name": "Studded War Belt", "category": "Gear", "weightKg": 0.7, "valueGp": 15, "rarity": "Common", "description": "Wide leather belt fitted with brass buckles.", "slot": "belt", "effect": "Balances heavy scabbards on the hip."},
  {"name": "Healing Potion", "category": "Consumable", "weightKg": 0.25, "valueGp": 50, "rarity": "Common", "description": "Crimson ruby draught that mends wounds in seconds.", "effect": "Heal 2d4+2 HP", "healing": "2d4+2"},
  {"name": "Greater Healing Potion", "category": "Consumable", "weightKg": 0.25, "valueGp": 150, "rarity": "Uncommon", "description": "Bright scarlet elixir radiating soothing warmth.", "effect": "Heal 4d4+4 HP", "healing": "4d4+4"},
  {"name": "Superior Healing Potion", "category": "Consumable", "weightKg": 0.3, "valueGp": 450, "rarity": "Rare", "description": "Glowing amber-red vial brewed by master apothecaries.", "effect": "Heal 8d4+8 HP", "healing": "8d4+8"},
  {"name": "Crimson Vial", "category": "Consumable", "weightKg": 0.2, "valueGp": 40, "rarity": "Common", "description": "Small glass ampoule filled with restorative tonic.", "effect": "Heal 2d4+2 HP", "healing": "2d4+2"},
  {"name": "Herbal Salve", "category": "Consumable", "weightKg": 0.2, "valueGp": 20, "rarity": "Common", "description": "Fragrant green balm soothing cuts and burns.", "effect": "Heal 1d6+2 HP", "healing": "1d6+2"},
  {"name": "Field Bandages", "category": "Consumable", "weightKg": 0.15, "valueGp": 5, "rarity": "Common", "description": "Clean linen rolls packed for quick trail dressing.", "effect": "Heal 1d4+2 HP", "healing": "1d4+2"},
  {"name": "Healer Poultice", "category": "Consumable", "weightKg": 0.2, "valueGp": 18, "rarity": "Common", "description": "Steeped moss-and-mint compress easing deep bruises.", "effect": "Heal 1d8+1 HP", "healing": "1d8+1"},
  {"name": "Antitoxin Vial", "category": "Consumable", "weightKg": 0.2, "valueGp": 50, "rarity": "Common", "description": "Bitter clear draught neutralizing common venoms.", "effect": "Neutralizes poison & restores 1d4 HP", "healing": "1d4"},
  {"name": "Troll-Blood Vial", "category": "Consumable", "weightKg": 0.25, "valueGp": 85, "rarity": "Uncommon", "description": "Dark regenerating serum prized by reckless sellswords.", "effect": "Heal 2d6+3 HP", "healing": "2d6+3"},
  {"name": "Miruvor", "category": "Consumable", "weightKg": 0.3, "valueGp": 180, "rarity": "Rare", "description": "Fragrant golden cordial of Rivendell restoring vigor.", "effect": "Heal 3d4+4 HP & lift fatigue", "healing": "3d4+4", "world": "lotr"},
  {"name": "Lembas Bread", "category": "Consumable", "weightKg": 0.2, "valueGp": 25, "rarity": "Uncommon", "description": "Crisp silver-wrapped waybread sustaining a traveler all day.", "effect": "Full nourishment & heal 2d4 HP", "healing": "2d4", "world": "lotr"},
  {"name": "Athelas (Kingsfoil)", "category": "Consumable", "weightKg": 0.1, "valueGp": 45, "rarity": "Uncommon", "description": "Sweet-scented healing leaf easing dark wounds and dread.", "effect": "Heal 2d6+2 HP & purge dark chill", "healing": "2d6+2", "world": "lotr"},
  {"name": "Ent-Draught Flask", "category": "Consumable", "weightKg": 0.4, "valueGp": 90, "rarity": "Rare", "description": "Fresh cool spring water brimming with deep forest life.", "effect": "Heal 3d4+3 HP", "healing": "3d4+3", "world": "lotr"},
  {"name": "Orc-Draught", "category": "Consumable", "weightKg": 0.3, "valueGp": 20, "rarity": "Common", "description": "Harsh bitter liquor warming frozen bones on forced marches.", "effect": "Heal 1d6+1 HP (bitter taste)", "healing": "1d6+1", "world": "lotr"},
  {"name": "Milk of the Poppy", "category": "Consumable", "weightKg": 0.2, "valueGp": 35, "rarity": "Common", "description": "Thick white anesthetic dulling fierce agony.", "effect": "Heal 2d4+1 HP & ease pain", "healing": "2d4+1", "world": "got"},
  {"name": "Essence of Nightshade", "category": "Consumable", "weightKg": 0.15, "valueGp": 75, "rarity": "Uncommon", "description": "Dark bitter tincture feared by maesters and spies.", "effect": "Potent sleeping/poison draft (trade or intrigue)", "world": "got"},
  {"name": "Maester Tonic", "category": "Consumable", "weightKg": 0.25, "valueGp": 45, "rarity": "Common", "description": "Carefully measured Citadel restorative mixture.", "effect": "Heal 2d4+2 HP", "healing": "2d4+2", "world": "got"},
  {"name": "Arbor Gold Flask", "category": "Consumable", "weightKg": 0.4, "valueGp": 30, "rarity": "Common", "description": "Sweet golden vintage steadying frayed nerves.", "effect": "Restores morale & 1d4+1 HP", "healing": "1d4+1", "world": "got"},
  {"name": "Skelegro", "category": "Consumable", "weightKg": 0.3, "valueGp": 110, "rarity": "Uncommon", "description": "Fiery wizarding potion famed for mending broken bone.", "effect": "Heal 3d4+3 HP", "healing": "3d4+3", "world": "hp"},
  {"name": "Felix Felicis", "category": "Consumable", "weightKg": 0.15, "valueGp": 400, "rarity": "Very Rare", "description": "Molten-gold liquid luck bottled in tiny glass.", "effect": "Extraordinary luck & heal 2d4+4 HP", "healing": "2d4+4", "world": "hp"},
  {"name": "Wiggenweld Potion", "category": "Consumable", "weightKg": 0.25, "valueGp": 55, "rarity": "Common", "description": "Classic green Hogwarts healing brew.", "effect": "Heal 2d4+2 HP", "healing": "2d4+2", "world": "hp"},
  {"name": "Pepperup Potion", "category": "Consumable", "weightKg": 0.2, "valueGp": 40, "rarity": "Common", "description": "Steaming tonic banishing chills and sudden fatigue.", "effect": "Heal 1d8+2 HP", "healing": "1d8+2", "world": "hp"},
  {"name": "Chocolate Frog", "category": "Consumable", "weightKg": 0.1, "valueGp": 8, "rarity": "Common", "description": "Enchanted confectionery boosting spirits after dark chills.", "effect": "Ease dread & heal 1d4+1 HP", "healing": "1d4+1", "world": "hp"},
  {"name": "Bezoar", "category": "Consumable", "weightKg": 0.1, "valueGp": 140, "rarity": "Rare", "description": "Rugged stone neutralizing nearly every known poison.", "effect": "Antidote to toxins & +1d6 HP", "healing": "1d6", "world": "hp"},
  {"name": "Tracker Jacker Antidote", "category": "Consumable", "weightKg": 0.15, "valueGp": 65, "rarity": "Uncommon", "description": "Capitol-distilled syringe soothing hallucinogenic stings.", "effect": "Cure venom & heal 2d4+2 HP", "healing": "2d4+2", "world": "hg"},
  {"name": "Burn Ointment", "category": "Consumable", "weightKg": 0.2, "valueGp": 35, "rarity": "Common", "description": "Cool metallic cream sealing seared skin cleanly.", "effect": "Heal 2d4+1 HP", "healing": "2d4+1", "world": "hg"},
  {"name": "Sponsor Water Flask", "category": "Consumable", "weightKg": 0.35, "valueGp": 30, "rarity": "Common", "description": "Sealed metallic canteen keeping water crisp.", "effect": "Hydration & heal 1d4+2 HP", "healing": "1d4+2", "world": "hg"},
  {"name": "Dried Rations", "category": "Consumable", "weightKg": 0.9, "valueGp": 2, "rarity": "Common", "description": "Hardtack, salted jerky, and dried fruit for travel.", "effect": "Restores light stamina (+1d4 HP)", "healing": "1d4"},
  {"name": "Hearty Stew Flask", "category": "Consumable", "weightKg": 0.6, "valueGp": 4, "rarity": "Common", "description": "Spiced broth keeping morale high around camp.", "effect": "Warm meal (+1d6 HP)", "healing": "1d6"},
  {"name": "Honeyed Mead", "category": "Consumable", "weightKg": 0.5, "valueGp": 5, "rarity": "Common", "description": "Sweet tavern brew sharing easy warmth.", "effect": "Light comfort (+1d4 HP)", "healing": "1d4"},
  {"name": "Alchemist’s Fire", "category": "Consumable", "weightKg": 0.5, "valueGp": 50, "rarity": "Uncommon", "description": "Volatile oil flask bursting into sticky flame when thrown.", "effect": "Throwable fire flask (1d4 ongoing burn flavor)"},
  {"name": "Smoke Bomb", "category": "Consumable", "weightKg": 0.3, "valueGp": 35, "rarity": "Common", "description": "Fused clay sphere billowing dense grey concealment.", "effect": "Obscures sight to cover quick retreats"},
  {"name": "Flash Powder", "category": "Consumable", "weightKg": 0.2, "valueGp": 40, "rarity": "Uncommon", "description": "Bright magnesium dust blinding unwary ambushers.", "effect": "Startles foes during chaotic escapes"},
  {"name": "Flask of Oil", "category": "Consumable", "weightKg": 0.5, "valueGp": 1, "rarity": "Common", "description": "Lamp oil usable for lanterns or fiery traps.", "effect": "Fuel or slick surface hazard"},
  {"name": "Weapon Whetstone", "category": "Consumable", "weightKg": 0.4, "valueGp": 2, "rarity": "Common", "description": "Fine-grained sharpening stone keeping steel keen.", "effect": "Maintains blades between fights"},
  {"name": "Polishing Oil", "category": "Consumable", "weightKg": 0.2, "valueGp": 3, "rarity": "Common", "description": "Light linseed blend protecting blades from rust.", "effect": "Protects armor and steel in wet weather"},
  {"name": "Vitality Tea", "category": "Consumable", "weightKg": 0.15, "valueGp": 15, "rarity": "Common", "description": "Bitter mountain leaf tea clearing tired eyes.", "effect": "Heal 1d6+1 HP", "healing": "1d6+1"},
  {"name": "Silvered Salve", "category": "Consumable", "weightKg": 0.2, "valueGp": 45, "rarity": "Uncommon", "description": "Cooling moon-petal ointment soothing cursed scratches.", "effect": "Heal 2d4+2 HP", "healing": "2d4+2"},
  {"name": "Smelling Salts", "category": "Consumable", "weightKg": 0.1, "valueGp": 15, "rarity": "Common", "description": "Sharp ammonia vial snapping dazed allies awake.", "effect": "Revives stunned allies (+1d4 HP)", "healing": "1d4"},
  {"name": "Dwarven Ale", "category": "Consumable", "weightKg": 0.6, "valueGp": 8, "rarity": "Common", "description": "Rich malted stout brewed deep beneath granite halls.", "effect": "Hearty morale boost (+1d6 HP)", "healing": "1d6", "world": "lotr"},
  {"name": "Honey Cakes", "category": "Consumable", "weightKg": 0.3, "valueGp": 6, "rarity": "Common", "description": "Dense twice-baked cakes keeping hunger at bay.", "effect": "Nourishment (+1d4+1 HP)", "healing": "1d4+1", "world": "lotr"},
  {"name": "Energy Gel Pack", "category": "Consumable", "weightKg": 0.15, "valueGp": 22, "rarity": "Common", "description": "Sealed futuristic ration bar restoring quick stamina.", "effect": "Heal 1d6+2 HP", "healing": "1d6+2", "world": "kk"},
  {"name": "Electrolyte Vial", "category": "Consumable", "weightKg": 0.2, "valueGp": 18, "rarity": "Common", "description": "Crisp chilled bottle boosting sprint endurance.", "effect": "Heal 1d4+2 HP", "healing": "1d4+2", "world": "kk"},
  {"name": "Field Med-Patch", "category": "Consumable", "weightKg": 0.1, "valueGp": 45, "rarity": "Uncommon", "description": "Adhesive restorative pad sealing scrapes smoothly.", "effect": "Heal 2d4+2 HP", "healing": "2d4+2", "world": "kk"},
  {"name": "Mint Compress", "category": "Consumable", "weightKg": 0.15, "valueGp": 12, "rarity": "Common", "description": "Cool herbal wrap easing sprains and sore joints.", "effect": "Heal 1d4+1 HP", "healing": "1d4+1"},
  {"name": "Barrow-blade", "category": "Weapon", "weightKg": 0.9, "valueGp": 320, "rarity": "Rare", "description": "Ancient bronze-hilted blade forged against dark wraiths.", "world": "lotr", "slot": "weapon", "dmg": "1d6+1 piercing", "damageType": "piercing", "properties": "Finesse, Light", "mastery": "Vex (Adv on your next attack vs target)", "magicBonus": 1, "ability": "finesse", "light": true},
  {"name": "Troll-cleaver", "category": "Weapon", "weightKg": 3.4, "valueGp": 140, "rarity": "Uncommon", "description": "Heavy broad blade scored by giant bone.", "world": "lotr", "slot": "weapon", "dmg": "1d12 slashing", "damageType": "slashing", "properties": "Heavy, Two-Handed", "mastery": "Cleave (Hit adjacent foe on hit)", "twoHanded": true},
  {"name": "Mithril Chain", "category": "Armor", "weightKg": 2.0, "valueGp": 1200, "rarity": "Very Rare", "description": "Feather-light silvery mail shimmering like woven moonbeams.", "world": "lotr", "slot": "armor", "baseAc": 14, "dexCap": 10, "magicBonus": 1},
  {"name": "Mirkwood Bow", "category": "Weapon", "weightKg": 0.9, "valueGp": 240, "rarity": "Rare", "description": "Dark supple recurve carved by woodland wardens.", "world": "lotr", "slot": "weapon", "dmg": "1d8+1 piercing", "damageType": "piercing", "properties": "Ranged, Two-Handed", "mastery": "Slow (Reduce foe’s speed by 10 ft)", "magicBonus": 1, "ability": "dex", "rangeType": "ranged", "twoHanded": true},
  {"name": "Gondor Tower Shield", "category": "Shield", "weightKg": 3.2, "valueGp": 55, "rarity": "Uncommon", "description": "White-tree emblazoned shield built to endure siege volleys.", "world": "lotr", "slot": "shield", "acBonus": 2},
  {"name": "Dwarven War-Mask", "category": "Gear", "weightKg": 1.9, "valueGp": 110, "rarity": "Uncommon", "description": "Angular iron visage carved with mountain runes.", "world": "lotr", "slot": "head", "effect": "Intimidating helm guarding face and brow."},
  {"name": "Shire Pipe-Weed Tin", "category": "Treasure", "weightKg": 0.2, "valueGp": 12, "rarity": "Common", "description": "Brass tin fragrant with Old Toby leaf.", "world": "lotr", "effect": "Beloved comfort around peaceful campfires."},
  {"name": "Elven Rope", "category": "Gear", "weightKg": 1.1, "valueGp": 45, "rarity": "Uncommon", "description": "Silvery braided cord remarkably light yet unbreakable.", "world": "lotr", "effect": "Holds great weight and unties cleanly when needed."},
  {"name": "Starlight Phial", "category": "Treasure", "weightKg": 0.2, "valueGp": 350, "rarity": "Rare", "description": "Small crystal bottle gleaming with pale star-fire.", "world": "lotr", "slot": "neck", "effect": "Sheds steady silver light against creeping shadow."},
  {"name": "Wraith-Forged Cloak Clasp", "category": "Treasure", "weightKg": 0.1, "valueGp": 90, "rarity": "Rare", "description": "Cold blackened clasp humming with lingering dread.", "world": "lotr", "slot": "neck"},
  {"name": "Cursed Morgul Shard", "category": "Treasure", "weightKg": 0.15, "valueGp": 75, "rarity": "Rare", "description": "Jagged pale sliver icy to the bare skin.", "world": "lotr"},
  {"name": "Iron War-Tusk", "category": "Treasure", "weightKg": 0.6, "valueGp": 18, "rarity": "Common", "description": "Heavy notched trophy strapped to orcish helms.", "world": "lotr"},
  {"name": "Valyrian Dagger", "category": "Weapon", "weightKg": 0.5, "valueGp": 900, "rarity": "Very Rare", "description": "Rippled dark steel blade with dragonbone grip.", "world": "got", "slot": "weapon", "dmg": "1d4+2 piercing", "damageType": "piercing", "properties": "Finesse, Light", "mastery": "Nick (Extra off-hand light attack)", "magicBonus": 2, "ability": "finesse", "light": true},
  {"name": "Dragonglass Blade", "category": "Weapon", "weightKg": 0.7, "valueGp": 160, "rarity": "Rare", "description": "Razor-sharp obsidian knife deadly against winter horrors.", "world": "got", "slot": "weapon", "dmg": "1d6 piercing", "damageType": "piercing", "properties": "Finesse, Light", "mastery": "Vex (Adv on your next attack vs target)", "ability": "finesse", "light": true},
  {"name": "Wildling Axe", "category": "Weapon", "weightKg": 2.0, "valueGp": 14, "rarity": "Common", "description": "Rough-bound heavy axe forged beyond the Wall.", "world": "got", "slot": "weapon", "dmg": "1d8 slashing", "damageType": "slashing", "properties": "Versatile", "mastery": "Topple (CON save or knocked prone)", "versatile": true},
  {"name": "Curved Arakh", "category": "Weapon", "weightKg": 1.4, "valueGp": 38, "rarity": "Common", "description": "Sweeping scythe-sword carried by steppe riders.", "world": "got", "slot": "weapon", "dmg": "1d8 slashing", "damageType": "slashing", "properties": "Finesse", "mastery": "Vex (Adv on your next attack vs target)", "ability": "finesse"},
  {"name": "Lannister Signet", "category": "Treasure", "weightKg": 0.05, "valueGp": 85, "rarity": "Uncommon", "description": "Heavy golden lion seal stamped for noble correspondence.", "world": "got", "slot": "ring"},
  {"name": "Stark Direwolf Pin", "category": "Treasure", "weightKg": 0.05, "valueGp": 50, "rarity": "Uncommon", "description": "Hammered silver brooch shaped in snarling profile.", "world": "got", "slot": "neck"},
  {"name": "Rime-Glass Spearhead", "category": "Weapon", "weightKg": 0.6, "valueGp": 120, "rarity": "Rare", "description": "Clear frozen point that never melts even near flame.", "world": "got", "slot": "weapon", "dmg": "1d6 piercing", "damageType": "piercing", "properties": "Thrown", "mastery": "Slow (Reduce foe’s speed by 10 ft)"},
  {"name": "Kingsguard Cloak", "category": "Gear", "weightKg": 1.5, "valueGp": 160, "rarity": "Rare", "description": "Crisp white enameled cape worn by sworn shields.", "world": "got", "slot": "cloak", "acBonus": 1, "effect": "Commanding presence and fine protection."},
  {"name": "Frostbound Amulet", "category": "Treasure", "weightKg": 0.1, "valueGp": 130, "rarity": "Rare", "description": "Pale stone pendant radiating bitter winter calm.", "world": "got", "slot": "neck"},
  {"name": "Sellsword Brigandine", "category": "Armor", "weightKg": 7.2, "valueGp": 55, "rarity": "Common", "description": "Road-worn studded armor patched with stout iron.", "world": "got", "slot": "armor", "baseAc": 13, "dexCap": 2},
  {"name": "Ravensong Scroll", "category": "Treasure", "weightKg": 0.1, "valueGp": 15, "rarity": "Common", "description": "Tightly rolled wax-sealed dispatch bearing house marks.", "world": "got"},
  {"name": "Golden Dragon Coin", "category": "Treasure", "weightKg": 0.05, "valueGp": 12, "rarity": "Common", "description": "Bright heavy gold stag-and-dragon trade piece.", "world": "got"},
  {"name": "Holly Wand", "category": "Gear", "weightKg": 0.1, "valueGp": 80, "rarity": "Uncommon", "description": "Supple carved wand responsive to quick protective spells.", "world": "hp", "slot": "neck", "effect": "Arcane spellcasting focus."},
  {"name": "Blackthorn Wand", "category": "Gear", "weightKg": 0.1, "valueGp": 75, "rarity": "Uncommon", "description": "Dark gnarled wand suited for fierce duelists.", "world": "hp", "slot": "neck", "effect": "Arcane spellcasting focus."},
  {"name": "Dragon-Heartstring Core", "category": "Treasure", "weightKg": 0.1, "valueGp": 210, "rarity": "Rare", "description": "Warm pulsing cord prized by wandmakers.", "world": "hp"},
  {"name": "Phoenix Feather Quill", "category": "Treasure", "weightKg": 0.05, "valueGp": 160, "rarity": "Rare", "description": "Crimson-gold feather glowing dimly at dusk.", "world": "hp"},
  {"name": "Invisibility Cloak", "category": "Gear", "weightKg": 0.6, "valueGp": 850, "rarity": "Very Rare", "description": "Silvery fluid cloth shimmering gently over shoulders.", "world": "hp", "slot": "cloak", "effect": "Shields the wearer from prying eyes."},
  {"name": "Time-Turner Charm", "category": "Treasure", "weightKg": 0.1, "valueGp": 450, "rarity": "Very Rare", "description": "Delicate hourglass pendant etched with spinning rings.", "world": "hp", "slot": "neck"},
  {"name": "Enchanted Brass Compass", "category": "Gear", "weightKg": 0.25, "valueGp": 45, "rarity": "Uncommon", "description": "Needle points steadily toward hidden magical currents.", "world": "hp"},
  {"name": "Marauder Parchment", "category": "Treasure", "weightKg": 0.1, "valueGp": 60, "rarity": "Rare", "description": "Blank weathered sheet humming with faint ink.", "world": "hp"},
  {"name": "Frozen Tear Gem", "category": "Treasure", "weightKg": 0.1, "valueGp": 95, "rarity": "Rare", "description": "Ice-blue crystal left behind by drifting dread.", "world": "hp"},
  {"name": "House Scarf", "category": "Gear", "weightKg": 0.3, "valueGp": 10, "rarity": "Common", "description": "Warm knitted wool scarf in vibrant woven stripes.", "world": "hp", "slot": "cloak", "effect": "Keeps away castle drafts."},
  {"name": "Silver Cauldron Spoon", "category": "Gear", "weightKg": 0.25, "valueGp": 14, "rarity": "Common", "description": "Long spotless stirring rod for brewing tonics.", "world": "hp"},
  {"name": "Wizard Chocolate Card", "category": "Treasure", "weightKg": 0.05, "valueGp": 5, "rarity": "Common", "description": "Collectible animated portrait card tucked in foil.", "world": "hp"},
  {"name": "Holo-Compass", "category": "Gear", "weightKg": 0.2, "valueGp": 110, "rarity": "Uncommon", "description": "Translucent map disk projecting floating landmarks.", "world": "kk", "effect": "Tracks hidden passages across park realms."},
  {"name": "Cast Member Keycard", "category": "Treasure", "weightKg": 0.05, "valueGp": 40, "rarity": "Uncommon", "description": "Magnetic badge unlocking backstage maintenance doors.", "world": "kk"},
  {"name": "Enchanted Token", "category": "Treasure", "weightKg": 0.05, "valueGp": 55, "rarity": "Uncommon", "description": "Warm brass coin vibrating near dormant illusions.", "world": "kk"},
  {"name": "Carbon-Edge Blade", "category": "Weapon", "weightKg": 0.8, "valueGp": 120, "rarity": "Uncommon", "description": "Lightweight tactical blade gleaming with dark sheen.", "world": "kk", "slot": "weapon", "dmg": "1d6 slashing", "damageType": "slashing", "properties": "Finesse, Light", "mastery": "Nick (Extra off-hand light attack)", "ability": "finesse", "light": true},
  {"name": "Cracked Optic Lens", "category": "Treasure", "weightKg": 0.1, "valueGp": 22, "rarity": "Common", "description": "Prism eyepiece salvaged from watchful patrols.", "world": "kk"},
  {"name": "Diagnostic Pad", "category": "Gear", "weightKg": 0.4, "valueGp": 75, "rarity": "Uncommon", "description": "Sleek handheld slate displaying cryptic system readouts.", "world": "kk"},
  {"name": "Signal Jammer", "category": "Gear", "weightKg": 0.35, "valueGp": 95, "rarity": "Rare", "description": "Pocket emitter scrambling nearby tracking beacons.", "world": "kk"},
  {"name": "Park Utility Belt", "category": "Gear", "weightKg": 0.6, "valueGp": 25, "rarity": "Common", "description": "Zippered strap carrying tools, passes, and batteries.", "world": "kk", "slot": "belt"},
  {"name": "Glow-Stick Baton", "category": "Weapon", "weightKg": 0.5, "valueGp": 12, "rarity": "Common", "description": "Compact glowing rod doubling as light and club.", "world": "kk", "slot": "weapon", "dmg": "1d4 bludgeoning", "damageType": "bludgeoning", "properties": "Light", "mastery": "Slow (Reduce foe’s speed by 10 ft)", "light": true},
  {"name": "Shadow-Circuit Chip", "category": "Treasure", "weightKg": 0.05, "valueGp": 65, "rarity": "Rare", "description": "Cold obsidian wafer pulsing with eerie violet code.", "world": "kk"},
  {"name": "Night-Vision Goggles", "category": "Gear", "weightKg": 0.5, "valueGp": 130, "rarity": "Rare", "description": "Tinted visor lenses clarifying dim corridors.", "world": "kk", "slot": "head"},
  {"name": "Magnetic Grapple", "category": "Gear", "weightKg": 0.8, "valueGp": 50, "rarity": "Uncommon", "description": "Coiled line with silent motorized latch.", "world": "kk"},
  {"name": "District 12 Bow", "category": "Weapon", "weightKg": 0.9, "valueGp": 65, "rarity": "Uncommon", "description": "Hand-oiled dark wooden bow tuned for quiet hunting.", "world": "hg", "slot": "weapon", "dmg": "1d8 piercing", "damageType": "piercing", "properties": "Ranged, Two-Handed", "mastery": "Slow (Reduce foe’s speed by 10 ft)", "ability": "dex", "rangeType": "ranged", "twoHanded": true},
  {"name": "Survival Knife", "category": "Weapon", "weightKg": 0.4, "valueGp": 15, "rarity": "Common", "description": "Hollow-handled serrated blade ideal for bushcraft.", "world": "hg", "slot": "weapon", "dmg": "1d4 piercing", "damageType": "piercing", "properties": "Finesse, Light, Thrown", "mastery": "Nick (Extra off-hand light attack)", "ability": "finesse", "light": true},
  {"name": "Arena Survival Knife", "category": "Weapon", "weightKg": 0.45, "valueGp": 22, "rarity": "Common", "description": "Matte-black balanced throwing knife from supply cornucopia.", "world": "hg", "slot": "weapon", "dmg": "1d4 piercing", "damageType": "piercing", "properties": "Finesse, Light, Thrown", "mastery": "Nick (Extra off-hand light attack)", "ability": "finesse", "light": true},
  {"name": "Sponsor Parachute Vial", "category": "Consumable", "weightKg": 0.2, "valueGp": 70, "rarity": "Uncommon", "description": "Silver-threaded capsule containing cooling healing gel.", "world": "hg", "healing": "2d4+3", "effect": "Heal 2d4+3 HP"},
  {"name": "Nightlock Berries", "category": "Treasure", "weightKg": 0.1, "valueGp": 30, "rarity": "Uncommon", "description": "Glossy deadly indigo berries stored in sealed cloth.", "world": "hg"},
  {"name": "Mockingjay Pin", "category": "Treasure", "weightKg": 0.05, "valueGp": 85, "rarity": "Rare", "description": "Delicate gold songbird badge inspiring quiet defiance.", "world": "hg", "slot": "neck"},
  {"name": "Coiled Snare Wire", "category": "Gear", "weightKg": 0.3, "valueGp": 8, "rarity": "Common", "description": "Thin steel wire spool for setting swift trail traps.", "world": "hg"},
  {"name": "Water Purifier Bottle", "category": "Gear", "weightKg": 0.4, "valueGp": 30, "rarity": "Common", "description": "Spigot bottle filtering cloudy stream water.", "world": "hg"},
  {"name": "Camouflage Tarpaulin", "category": "Gear", "weightKg": 1.1, "valueGp": 20, "rarity": "Common", "description": "Weatherproof matte sheet blending into pine needles.", "world": "hg", "slot": "cloak"},
  {"name": "Arena Trident", "category": "Weapon", "weightKg": 1.8, "valueGp": 45, "rarity": "Uncommon", "description": "Gleaming alloy trident weighted for lethal throws.", "world": "hg", "slot": "weapon", "dmg": "1d8 piercing", "damageType": "piercing", "properties": "Thrown, Versatile", "mastery": "Topple (CON save or knocked prone)", "versatile": true},
  {"name": "Thermal Sleeping Bag", "category": "Gear", "weightKg": 1.2, "valueGp": 28, "rarity": "Common", "description": "Compact reflective liner guarding against freezing nights.", "world": "hg"},
  {"name": "Peacekeeper Helmet", "category": "Gear", "weightKg": 1.7, "valueGp": 35, "rarity": "Common", "description": "White glossy visor helm dampening heavy impact.", "world": "hg", "slot": "head"},
  {"name": "Leather Pouch", "category": "Treasure", "weightKg": 0.3, "valueGp": 4, "rarity": "Common", "description": "Stitched leather pouch holding spare odds, buttons, and small coins."},
  {"name": "Coin Purse", "category": "Treasure", "weightKg": 0.25, "valueGp": 10, "rarity": "Common", "description": "Drawstring velvet purse smelling faintly of brass."},
  {"name": "Goblin Coin Pouch", "category": "Treasure", "weightKg": 0.25, "valueGp": 6, "rarity": "Common", "description": "Greasy scrap pouch stuffed with chipped trade bits."},
  {"name": "Roadside Purse", "category": "Treasure", "weightKg": 0.25, "valueGp": 12, "rarity": "Common", "description": "Cutpurse booty holding mixed silver fragments."},
  {"name": "Raider Satchel", "category": "Gear", "weightKg": 0.8, "valueGp": 8, "rarity": "Common", "description": "Tattered canvas bag strapped with worn buckles."},
  {"name": "Silver Signet", "category": "Treasure", "weightKg": 0.05, "valueGp": 25, "rarity": "Common", "description": "Polished silver ring bearing a merchant emblem.", "slot": "ring"},
  {"name": "Ruby Brooch", "category": "Treasure", "weightKg": 0.1, "valueGp": 75, "rarity": "Uncommon", "description": "Bright scarlet stone framed in tarnished brass.", "slot": "neck"},
  {"name": "Amber Gem", "category": "Treasure", "weightKg": 0.1, "valueGp": 35, "rarity": "Common", "description": "Warm golden resin enclosing a tiny ancient leaf."},
  {"name": "Gilded Brooch", "category": "Treasure", "weightKg": 0.1, "valueGp": 45, "rarity": "Uncommon", "description": "Fine leaf-shaped pin washed in gleaming gold.", "slot": "neck"},
  {"name": "Ruby Goblet", "category": "Treasure", "weightKg": 0.6, "valueGp": 120, "rarity": "Rare", "description": "Ornate wine cup studded with deep red cabochons."},
  {"name": "Ancient Sovereign Crown", "category": "Treasure", "weightKg": 0.9, "valueGp": 450, "rarity": "Very Rare", "description": "Bent gold circlet etched with vanished kings.", "slot": "head"},
  {"name": "Crude Gold Torque", "category": "Treasure", "weightKg": 0.5, "valueGp": 55, "rarity": "Uncommon", "description": "Twisted heavy neckband beaten from raw ore.", "slot": "neck"},
  {"name": "Chipped Burial Ring", "category": "Treasure", "weightKg": 0.05, "valueGp": 16, "rarity": "Common", "description": "Tarnished funerary ring found in old stone tombs.", "slot": "ring"},
  {"name": "Dark Silver Ring", "category": "Treasure", "weightKg": 0.05, "valueGp": 32, "rarity": "Uncommon", "description": "Dull smoky band cold against the knuckles.", "slot": "ring"},
  {"name": "Velvet Noble Signet", "category": "Treasure", "weightKg": 0.05, "valueGp": 65, "rarity": "Uncommon", "description": "Fine silk-boxed crest ring worn by court insiders.", "slot": "ring"},
  {"name": "Tattered Map", "category": "Treasure", "weightKg": 0.1, "valueGp": 15, "rarity": "Common", "description": "Weathered parchment inked with faded trail marks."},
  {"name": "Merchant Ledger", "category": "Treasure", "weightKg": 0.4, "valueGp": 22, "rarity": "Common", "description": "Tightly bound book detailing shipments and debts."},
  {"name": "Charred Scroll", "category": "Treasure", "weightKg": 0.1, "valueGp": 18, "rarity": "Common", "description": "Singed vellum bearing half-legible arcane notes."},
  {"name": "Stained Prayer Scroll", "category": "Treasure", "weightKg": 0.1, "valueGp": 10, "rarity": "Common", "description": "Candle-waxed liturgical scroll carrying faint ink."},
  {"name": "Thieves’ Tools", "category": "Gear", "weightKg": 0.5, "valueGp": 25, "rarity": "Common", "description": "Roll of delicate picks, files, and tiny mirrors.", "effect": "Essential kit for picking stubborn locks and disarming traps."},
  {"name": "Healer’s Kit", "category": "Gear", "weightKg": 1.4, "valueGp": 5, "rarity": "Common", "description": "Satchel of salves, splints, and clean bandages.", "effect": "Stabilizes fallen allies cleanly on the trail."},
  {"name": "Spyglass", "category": "Gear", "weightKg": 0.45, "valueGp": 80, "rarity": "Uncommon", "description": "Telescoping brass lens clarifying distant horizons.", "effect": "Spot ambushes and landmarks far down the road."},
  {"name": "Lockpicks", "category": "Gear", "weightKg": 0.15, "valueGp": 12, "rarity": "Common", "description": "Slim steel tension wrenches and hooked probes.", "effect": "Opens simple chests and barred gates."},
  {"name": "Rope (50 ft)", "category": "Gear", "weightKg": 4.5, "valueGp": 1, "rarity": "Common", "description": "Coiled hemp rope useful for cliffs and river crossings."},
  {"name": "Lantern", "category": "Gear", "weightKg": 0.9, "valueGp": 5, "rarity": "Common", "description": "Hooded brass lantern casting steady warm light."},
  {"name": "Cold Crypt Key", "category": "Treasure", "weightKg": 0.1, "valueGp": 10, "rarity": "Common", "description": "Heavy iron skeleton key chilled by old stone."},
  {"name": "Troll Hide", "category": "Treasure", "weightKg": 4.2, "valueGp": 45, "rarity": "Uncommon", "description": "Thick leathery hide prized by armorers."},
  {"name": "Warg Pelt", "category": "Treasure", "weightKg": 2.8, "valueGp": 28, "rarity": "Common", "description": "Coarse grey-black fur smelling of pine and iron."},
  {"name": "Silvered Wolf Pelt", "category": "Treasure", "weightKg": 2.2, "valueGp": 32, "rarity": "Uncommon", "description": "Sleek winter pelt gleaming under moonlight."},
  {"name": "Spider Venom Sac", "category": "Treasure", "weightKg": 0.25, "valueGp": 38, "rarity": "Uncommon", "description": "Sealed gland treasured by apothecaries."},
  {"name": "Goblin Ears", "category": "Treasure", "weightKg": 0.1, "valueGp": 5, "rarity": "Common", "description": "Bounty proof paid out by nervous border captains."},
  {"name": "Thick Dire Hide", "category": "Treasure", "weightKg": 3.5, "valueGp": 42, "rarity": "Uncommon", "description": "Heavy scarred hide suitable for winter mantles."},
  {"name": "Crimson Dragon Scale", "category": "Treasure", "weightKg": 0.8, "valueGp": 250, "rarity": "Very Rare", "description": "Iridescent furnace-hard scale deflecting spark and steel."},
  {"name": "Dragonfire Amber", "category": "Treasure", "weightKg": 0.2, "valueGp": 180, "rarity": "Rare", "description": "Glowing orange crystal radiating faint ember heat."},
  {"name": "Cinder-Core Ember", "category": "Treasure", "weightKg": 0.2, "valueGp": 95, "rarity": "Rare", "description": "Warm pulsing coal that refuses to turn to ash."},
  // --- LEGENDARY RELICS (Tier 4 / Boss Hoards) ---
  {"name": "Arkenstone", "category": "Treasure", "world": "lotr", "weightKg": 0.3, "valueGp": 5000, "rarity": "Legendary", "description": "Heart of the Mountain — a great white jewel glowing with inner starlight."},
  {"name": "Mithril Coat", "category": "Armor", "world": "lotr", "slot": "armor", "baseAc": 15, "dexCap": 4, "weightKg": 2.0, "valueGp": 4500, "rarity": "Legendary", "acBonus": 4, "magicBonus": 3, "rarityTag": "Legendary", "description": "Feather-light Dwarven mail forged from true-silver that turns aside mortal spears."},
  {"name": "Glamdring", "category": "Weapon", "world": "lotr", "weightKg": 1.4, "valueGp": 3800, "rarity": "Legendary", "dmg": "1d10+3 slashing", "ability": "str", "rangeType": "melee", "magicBonus": 3, "description": "Foe-hammer of Gondolin; blazes pale blue when goblins or orcs draw near."},
  {"name": "Orcrist", "category": "Weapon", "world": "lotr", "weightKg": 1.4, "valueGp": 3600, "rarity": "Legendary", "dmg": "1d10+3 slashing", "ability": "str", "rangeType": "melee", "magicBonus": 3, "description": "Goblin-cleaver — an ancient Elven blade feared in every cavern beneath the mountains."},
  {"name": "Sting", "category": "Weapon", "world": "lotr", "weightKg": 0.7, "valueGp": 2800, "rarity": "Legendary", "dmg": "1d6+3 piercing", "ability": "dex", "rangeType": "melee", "finesse": true, "magicBonus": 2, "description": "Keen Elven shortsword that warns its bearer with cold blue radiance."},
  {"name": "Elder Wand", "category": "Weapon", "world": "hp", "weightKg": 0.2, "valueGp": 5200, "rarity": "Legendary", "dmg": "2d6+3 force", "ability": "int", "rangeType": "ranged", "magicBonus": 3, "description": "An elder-wood wand of unmatched spellcraft, whispered to conquer death itself."},
  {"name": "Cloak of Invisibility", "category": "Armor", "world": "hp", "slot": "cloak", "weightKg": 0.8, "valueGp": 4400, "rarity": "Legendary", "acBonus": 2, "magicBonus": 3, "description": "Silvery heirloom weave that bends light cleanly around its wearer."},
  {"name": "Longclaw", "category": "Weapon", "world": "got", "weightKg": 1.8, "valueGp": 3500, "rarity": "Legendary", "dmg": "1d10+3 slashing", "ability": "str", "rangeType": "melee", "magicBonus": 3, "description": "Valyrian steel bastard sword bearing a pale wolf pommel; bites cleanly through dark frost."},
  {"name": "Dark Sister", "category": "Weapon", "world": "got", "weightKg": 1.3, "valueGp": 3400, "rarity": "Legendary", "dmg": "1d8+3 slashing", "ability": "dex", "rangeType": "melee", "finesse": true, "magicBonus": 3, "description": "Slender Valyrian blade balanced for swift, deadly strikes."},
  {"name": "Valyrian Greatsword", "category": "Weapon", "world": "got", "weightKg": 2.4, "valueGp": 4200, "rarity": "Legendary", "dmg": "2d6+3 slashing", "ability": "str", "rangeType": "melee", "twoHanded": true, "magicBonus": 3, "description": "Rippled dragon-forged steel capable of cleaving heavy plate and icy wraiths alike."},
  {"name": "Sorcerer's Ember", "category": "Treasure", "world": "kk", "weightKg": 0.3, "valueGp": 3900, "rarity": "Legendary", "description": "A radiant core of pure dreamlight that pushes back the darkest Overtaker shadows."},
  {"name": "Starlight Aegis", "category": "Shield", "world": "kk", "slot": "shield", "weightKg": 1.8, "valueGp": 3600, "rarity": "Legendary", "acBonus": 3, "magicBonus": 3, "description": "Shimmering warded shield-cloak humming with castle-born magic."},
  {"name": "Phoenix Crown", "category": "Armor", "world": "hg", "slot": "head", "weightKg": 0.6, "valueGp": 3700, "rarity": "Legendary", "acBonus": 2, "magicBonus": 3, "description": "Burnished golden diadem forged in defiance, bolstering courage under fire."},
  {"name": "Mockingjay Longbow", "category": "Weapon", "world": "hg", "weightKg": 1.1, "valueGp": 3200, "rarity": "Legendary", "dmg": "1d8+3 piercing", "ability": "dex", "rangeType": "ranged", "twoHanded": true, "magicBonus": 3, "description": "Carbon-forged symbol of rebellion whose arrows fly dead true across any arena."},
  {"name": "The One Ring", "category": "Treasure", "world": "lotr", "slot": "ring", "weightKg": 0.02, "valueGp": 10000, "rarity": "Legendary", "magicBonus": 2, "effect": "Turn Invisible at will (Advantage on Stealth & ambush strikes); draws dark gaze if overused.", "description": "A plain golden band forged in the fires of Mount Doom. Whispers coldly to its bearer while veiling them from mortal eyes."},
  {"name": "White Staff", "category": "Weapon", "world": "lotr", "slot": "weapon", "weightKg": 1.6, "valueGp": 4200, "rarity": "Legendary", "dmg": "1d8+3 radiant", "ability": "wis", "rangeType": "melee", "magicBonus": 3, "effect": "Radiant beacon of hope; empowers light and warding magic.", "description": "Blazing pale ash staff borne by Gandalf the White, capable of shattering shadow and dread."},
  // --- LEGS & EARRINGS (Expanded 5.5e Wearable Slots) ---
  {"name": "Studded Leather Leggings", "category": "Gear", "weightKg": 1.6, "valueGp": 28, "rarity": "Common", "slot": "legs", "description": "Supple leather leg guards reinforced with riveted bronze studs."},
  {"name": "Reinforced Steel Cuisses", "category": "Gear", "weightKg": 3.0, "valueGp": 140, "rarity": "Uncommon", "slot": "legs", "acBonus": 1, "description": "Articulated steel thigh and shin plates granting +1 AC."},
  {"name": "Silver Leaf Earring", "category": "Treasure", "world": "lotr", "weightKg": 0.02, "valueGp": 45, "rarity": "Common", "slot": "earring", "description": "Delicate hammered silver leaf worn on the ear."},
  {"name": "Runed Ear Stud", "category": "Treasure", "weightKg": 0.02, "valueGp": 180, "rarity": "Uncommon", "slot": "earring", "effect": "Steady poise against startling noise and dread.", "description": "Tiny engraved obsidian stud humming faintly with warding runes."},
  {"name": "Elven Star-Drop Earrings", "category": "Treasure", "world": "lotr", "weightKg": 0.03, "valueGp": 520, "rarity": "Rare", "slot": "earring", "acBonus": 1, "effect": "+1 AC and sharp twilight awareness.", "description": "Pale moonstone pendants gleaming softly like distant stars."},
];

const ITEM_TEMPLATE_MAP = (() => {
  const m = new Map();
  ITEM_TEMPLATES.forEach(it => m.set(String(it.name || '').trim().toLowerCase(), it));
  return m;
})();

const findItemTemplate = (rawName = '') => {
  const low = String(rawName || '').trim().toLowerCase();
  if (!low) return null;
  if (ITEM_TEMPLATE_MAP.has(low)) return ITEM_TEMPLATE_MAP.get(low);
  // Normalized match (strip parentheticals / punctuation / extra spaces)
  const norm = low.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/[^a-z0-9+\s-]/g, '').replace(/\s+/g, ' ').trim();
  for (const t of ITEM_TEMPLATES) {
    const tn = t.name.toLowerCase().replace(/\s*\([^)]*\)\s*/g, ' ').replace(/[^a-z0-9+\s-]/g, '').replace(/\s+/g, ' ').trim();
    if (tn === norm) return t;
  }
  // Partial longest-name match (min 4 chars)
  const match = ITEM_TEMPLATES
    .filter(t => {
      const tn = t.name.toLowerCase().replace(/\s*\([^)]*\)\s*/g, '').trim();
      return tn.length >= 4 && norm.includes(tn);
    })
    .sort((a, b) => b.name.length - a.name.length)[0];
  return match || null;
};

const pickThematicDrops = ({ worldId = '', tier = 1, count = 1, exclude = [], isBoss = false } = {}) => {
  const effTier = isBoss ? Math.max(3, Number(tier) || 1) : Math.max(1, Math.min(4, Number(tier) || 1));
  const weightsByTier = {
    1: [['Common', 0.82], ['Uncommon', 0.18]],
    2: [['Common', 0.45], ['Uncommon', 0.43], ['Rare', 0.12]],
    3: [['Common', 0.10], ['Uncommon', 0.42], ['Rare', 0.38], ['Very Rare', 0.10]],
    4: [['Uncommon', 0.08], ['Rare', 0.40], ['Very Rare', 0.34], ['Legendary', 0.18]]
  };
  const rarityWeights = weightsByTier[effTier] || weightsByTier[1];
  const allowedRarities = rarityWeights.map(([r]) => r);
  const exSet = new Set((exclude || []).map(x => String(x || '').toLowerCase()));
  const basePool = ITEM_TEMPLATES.filter(t =>
    allowedRarities.includes(t.rarity) &&
    !exSet.has(t.name.toLowerCase()) &&
    (!t.world || t.world === worldId || Math.random() < 0.08)
  );
  if (basePool.length === 0) return [];

  const rollRarity = () => {
    const r = Math.random();
    let acc = 0;
    for (const [rar, w] of rarityWeights) {
      acc += w;
      if (r <= acc) return rar;
    }
    return rarityWeights[rarityWeights.length - 1][0];
  };

  const chosen = [];
  const used = new Set();
  for (let i = 0; i < count; i++) {
    const targetRarity = rollRarity();
    let candidates = basePool.filter(p => p.rarity === targetRarity && !used.has(p.name));
    if (candidates.length === 0) {
      candidates = basePool.filter(p => !used.has(p.name));
    }
    if (candidates.length === 0) break;
    const worldCandidates = worldId ? candidates.filter(p => p.world === worldId) : [];
    const pickFrom = (worldCandidates.length > 0 && Math.random() < 0.55) ? worldCandidates : candidates;
    const item = pickFrom[Math.floor(Math.random() * pickFrom.length)];
    used.add(item.name);
    chosen.push(item.name);
  }
  return chosen;
};

const normalizeSlotKey = (s = '') => {
  const k = String(s || '').trim().toLowerCase();
  if (k === 'helm' || k === 'helmet' || k === 'headgear') return 'head';
  if (k === 'gloves' || k === 'glove' || k === 'gauntlets') return 'hands';
  if (k === 'bracers' || k === 'bracer' || k === 'vambraces') return 'wrists';
  if (k === 'amulet' || k === 'necklace' || k === 'pendant') return 'neck';
  if (k === 'feet' || k === 'foot' || k === 'shoes') return 'boots';
  if (k === 'greaves' || k === 'leggings' || k === 'cuisses') return 'legs';
  if (k === 'waist' || k === 'girdle') return 'belt';
  if (k === 'ear' || k === 'ears' || k === 'earrings') return 'earring';
  if (k === 'ring1' || k === 'ring2') return 'ring';
  if (k === 'focus' || k === 'artifact') return 'trinket';
  return k;
};

const inferWearableSlot = (item) => {
  if (!item) return '';
  const obj = typeof item === 'object' ? item : { name: String(item || '') };
  const explicit = normalizeSlotKey(obj.slot || '');
  const lowName = String(obj.name || '').trim().toLowerCase();
  const cat = String(obj.category || '').trim();

  // Explicit normalized slot takes priority (except fix legacy greaves-as-boots / masks)
  if (/greaves|leggings|trousers|cuisses|pants|breeches|chausses/.test(lowName)) return 'legs';
  if (/\b(war[-\s]?mask|mask|visor|faceguard|helm|helmet|greathelm|crown|circlet|diadem|tiara|cap|hat|hood|cowl|goggles)\b/.test(lowName)) return 'head';
  if (explicit && ['weapon', 'shield', 'armor', 'head', 'cloak', 'legs', 'boots', 'belt', 'hands', 'wrists', 'neck', 'earring', 'ring', 'trinket'].includes(explicit)) {
    return explicit;
  }
  if (/\b(earring|earrings|ear[-\s]?stud|ear[-\s]?cuff)\b/.test(lowName)) return 'earring';
  if (/\b(cloak|mantle|cape|shroud)\b/.test(lowName)) return 'cloak';
  if (/\b(boots|boot|sandals|slippers|shoes)\b/.test(lowName)) return 'boots';
  if (/\b(belt|girdle|sash)\b/.test(lowName)) return 'belt';
  if (/\b(gloves|glove|gauntlets|gauntlet|mitts)\b/.test(lowName)) return 'hands';
  if (/\b(bracers|bracer|armguards|armguard|vambraces|vambrace|cuffs)\b/.test(lowName)) return 'wrists';
  if (/\b(amulet|necklace|pendant|brooch|medallion|torque|choker|locket)\b/.test(lowName)) return 'neck';
  if (/\b(ring|signet|band)\b/.test(lowName)) return 'ring';
  if (/\b(wand|pin|badge|token|relic|talisman|orb|focus|phial|compass|charm)\b/.test(lowName)) return 'trinket';
  if (cat === 'Weapon') return 'weapon';
  if (cat === 'Shield') return 'shield';
  if (cat === 'Armor') return 'armor';
  return '';
};

const hydrateLootItem = (rawItem) => {
  const isObj = rawItem && typeof rawItem === 'object';
  const rawName = String(isObj ? (rawItem.name || 'Salvaged Item') : (rawItem || 'Salvaged Item')).trim();
  const lowName = rawName.toLowerCase();

  // Preserve non-placeholder object fields
  const orig = isObj ? rawItem : {};
  const needsHydrate = !isObj || !orig.category || orig.category === 'Loot' || !orig.weightKg || (orig.category === 'Weapon' && !orig.dmg);

  // 0) Match rich ITEM_TEMPLATES library first (exact -> normalized -> partial)
  const tplMatch = findItemTemplate(rawName);
  const tplObj = tplMatch ? { ...tplMatch, cost: tplMatch.valueGp, desc: tplMatch.description } : null;

  // Match GEAR_CATALOG (exact or longest base-name substring)
  const exactCat = GEAR_CATALOG.find(g =>
    String(g.name || '').trim().toLowerCase() === lowName ||
    String(g.id || '').trim().toLowerCase() === lowName
  );
  const partialCat = exactCat || GEAR_CATALOG
    .filter(g => {
      const gn = String(g.name || '').toLowerCase().replace(/\s*\([^)]*\)\s*/g, '').trim();
      return gn.length >= 4 && lowName.includes(gn);
    })
    .sort((a, b) => b.name.length - a.name.length)[0] || null;

  // Infer weapon profile (extends inferWeaponFromGearEntry with club/scimitar/cutlass/arakh/knife/handaxe/etc.)
  let weaponInfo = inferWeaponFromGearEntry(rawName);
  if (!weaponInfo && /handaxe|hatchet/.test(lowName)) {
    weaponInfo = { name: rawName, category: 'Weapon', dmg: '1d6 slashing', damageType: 'slashing', ability: 'str', rangeType: 'melee', light: true, thrown: true, mastery: 'Vex (Adv on your next attack vs target)', weightKg: 0.9, cost: 5 };
  } else if (!weaponInfo && /club|branch|cudgel/.test(lowName)) {
    const isHeavy = /troll|giant|heavy|great/.test(lowName);
    weaponInfo = { name: rawName, category: 'Weapon', dmg: isHeavy ? '1d8 bludgeoning' : '1d4 bludgeoning', damageType: 'bludgeoning', ability: 'str', rangeType: 'melee', twoHanded: isHeavy, light: !isHeavy, mastery: 'Slow (Reduce foe’s speed by 10 ft)', weightKg: isHeavy ? 4.5 : 0.9, cost: isHeavy ? 4 : 1 };
  } else if (!weaponInfo && /arakh|cutlass|blade|sword|cleaver/.test(lowName)) {
    weaponInfo = { name: rawName, category: 'Weapon', dmg: '1d6 slashing', damageType: 'slashing', ability: 'finesse', rangeType: 'melee', light: true, mastery: 'Nick (Extra off-hand light attack)', weightKg: 1.2, cost: 15 };
  } else if (!weaponInfo && /fang|claw/.test(lowName)) {
    weaponInfo = { name: rawName, category: 'Weapon', dmg: '1d4 piercing', damageType: 'piercing', ability: 'finesse', rangeType: 'melee', light: true, mastery: 'Nick (Extra off-hand light attack)', weightKg: 0.3, cost: 4 };
  }

  // Quality prefix flavor
  const qualityMatch = rawName.match(/\b(notched|worn|rusty|crude|chipped|bent|dented|sturdy|fine|masterwork|silvered|elven|dwarven|orc|goblin|troll|valyrian|mithril)\b/i);
  const qualityWord = qualityMatch ? qualityMatch[1].charAt(0).toUpperCase() + qualityMatch[1].slice(1).toLowerCase() : '';
  const magicMatch = rawName.match(/(?:^|\s)\+([1-3])(?:\s|$)/);
  const magicBonus = (isObj && getItemMagicBonus(orig)) || (magicMatch ? parseInt(magicMatch[1], 10) : (/valyrian|elven|mithril|glamdring|sting|anduril|andúril/.test(lowName) ? 1 : 0));

  let category = (!needsHydrate && orig.category && orig.category !== 'Loot') ? orig.category : (tplObj?.category || partialCat?.category || weaponInfo?.category || '');
  let weightKg = Number(orig.weightKg) || Number(tplObj?.weightKg) || Number(partialCat?.weightKg) || Number(weaponInfo?.weightKg) || 0;
  let cost = Number(orig.cost || orig.valueGp) || Number(tplObj?.cost) || Number(partialCat?.cost) || Number(weaponInfo?.cost) || 0;
  let rarity = orig.rarity || tplObj?.rarity || (magicBonus >= 2 ? 'Rare' : magicBonus === 1 ? 'Uncommon' : 'Common');
  let world = orig.world || tplObj?.world || undefined;
  let slot = orig.slot || tplObj?.slot || '';
  let dmg = orig.dmg || tplObj?.dmg || partialCat?.dmg || weaponInfo?.dmg || '';
  let properties = orig.properties || tplObj?.properties || '';
  let mastery = orig.mastery || tplObj?.mastery || partialCat?.mastery || weaponInfo?.mastery || '';
  let baseAc = typeof orig.baseAc === 'number' ? orig.baseAc : (typeof tplObj?.baseAc === 'number' ? tplObj.baseAc : (typeof partialCat?.baseAc === 'number' ? partialCat.baseAc : undefined));
  let dexCap = typeof orig.dexCap === 'number' ? orig.dexCap : (typeof tplObj?.dexCap === 'number' ? tplObj.dexCap : (typeof partialCat?.dexCap === 'number' ? partialCat.dexCap : undefined));
  let acBonus = typeof orig.acBonus === 'number' ? orig.acBonus : (typeof tplObj?.acBonus === 'number' ? tplObj.acBonus : (typeof partialCat?.acBonus === 'number' ? partialCat.acBonus : undefined));
  let effect = orig.effect || tplObj?.effect || partialCat?.effect || '';
  let healing = orig.healing || tplObj?.healing || '';
  let desc = (orig.desc && orig.desc !== 'Claimed from defeated foes after battle.') ? orig.desc : (tplObj?.desc || '');

  if (!category || category === 'Loot') {
    if (weaponInfo || /blade|sword|arakh|cutlass|dagger|knife|bow|crossbow|spear|halberd|glaive|pike|lance|axe|mace|hammer|staff|club|claws|fang/.test(lowName)) {
      category = 'Weapon';
    } else if (/shield|buckler/.test(lowName)) {
      category = 'Shield';
    } else if (/armor|plate|chain|mail|helm|greathelm|cuirass|breastplate|hauberk|brigandine/.test(lowName)) {
      category = 'Armor';
    } else if (/potion|vial|elixir|tonic|bread|lembas|salve|poultice|draught|brew|ration|bandage|herb/.test(lowName)) {
      category = 'Consumable';
    } else if (/mantle|cloak|cape|pelt|robe/.test(lowName)) {
      category = 'Gear';
      slot = slot || 'cloak';
    } else if (/ring|signet/.test(lowName)) {
      category = 'Treasure';
      slot = slot || 'ring';
    } else if (/amulet|talisman|pendant|necklace|locket|wand/.test(lowName)) {
      category = 'Treasure';
      slot = slot || 'amulet';
    } else if (/pouch|purse|gem|amber|jewel|crown|torque|chalice|brooch|coin/.test(lowName)) {
      category = 'Treasure';
    } else {
      category = 'Gear';
    }
  }

  // Fill realistic defaults for stats, weight, value, and description by category
  if (category === 'Weapon') {
    slot = slot || 'weapon';
    if (!dmg) dmg = /dagger|knife|fang|claw/.test(lowName) ? '1d4 piercing' : /bow|crossbow/.test(lowName) ? '1d8 piercing' : /greatsword|maul/.test(lowName) ? '2d6 slashing' : '1d6 slashing';
    if (!weightKg) weightKg = /dagger|knife/.test(lowName) ? 0.5 : /greatsword|halberd|glaive|maul/.test(lowName) ? 2.7 : /handaxe|hatchet|shortsword|rapier/.test(lowName) ? 0.9 : 1.4;
    if (!cost) cost = /dagger|knife/.test(lowName) ? 2 : /handaxe|hatchet/.test(lowName) ? 5 : /greatsword/.test(lowName) ? 50 : 12;
    if (!desc) desc = `${qualityWord ? `${qualityWord} ` : ''}Battle-ready weapon salvaged from a fallen foe. Equip it to use in combat.`;
  } else if (category === 'Shield') {
    slot = slot || 'shield';
    if (typeof acBonus !== 'number') acBonus = /buckler/.test(lowName) ? 1 : 2;
    if (!weightKg) weightKg = /buckler/.test(lowName) ? 1.5 : 2.7;
    if (!cost) cost = /buckler/.test(lowName) ? 5 : 10;
    if (!desc) desc = 'Protective shield worn on your off-hand to deflect incoming blows.';
  } else if (category === 'Armor') {
    slot = slot || 'armor';
    if (typeof baseAc !== 'number' && typeof acBonus !== 'number') {
      if (/plate|greathelm|crested/.test(lowName)) { baseAc = 15; dexCap = 2; }
      else if (/chain|mail/.test(lowName)) { baseAc = 13; dexCap = 2; }
      else { baseAc = 11; dexCap = 10; }
    }
    if (!weightKg) weightKg = /plate|mail/.test(lowName) ? 12.0 : 4.5;
    if (!cost) cost = /plate/.test(lowName) ? 100 : 15;
    if (!desc) desc = 'Protective armor salvaged from the battlefield.';
  } else if (category === 'Consumable') {
    if (!healing && /potion|vial|elixir|salve|poultice|bandage|herb/.test(lowName)) healing = '2d4+2';
    if (!effect) effect = healing ? `Heal ${healing} HP` : 'Single-use provisions offering brief recovery.';
    if (!weightKg) weightKg = 0.25;
    if (!cost) cost = /potion|elixir/.test(lowName) ? 50 : 15;
    if (!desc) desc = `Consumable supply (${effect}). Tap Use in your Bag to consume.`;
  } else if (/mantle|cloak|cape|pelt/.test(lowName)) {
    slot = slot || 'cloak';
    if (!effect) effect = 'Warm weather cloak offering comfort against cold and rough travel.';
    if (!weightKg) weightKg = /fur|pelt|heavy/.test(lowName) ? 1.8 : 0.9;
    if (!cost) cost = /fur|wolf|warg|bear/.test(lowName) ? 12 : 6;
    if (!desc) desc = `${qualityWord ? `${qualityWord} ` : ''}Heavy travel mantle worn in the Cloak / Back slot. ${effect}`;
  } else if (category === 'Treasure') {
    if (!weightKg) weightKg = /pouch|purse/.test(lowName) ? 0.3 : /crown|chalice|torque/.test(lowName) ? 0.8 : 0.1;
    if (!cost) cost = /crown|chalice/.test(lowName) ? 60 : /gem|amber|jewel/.test(lowName) ? 25 : /ring|amulet|signet|torque/.test(lowName) ? 15 : /pouch|purse/.test(lowName) ? 4 : 8;
    if (!desc) desc = /pouch|purse/.test(lowName) ? 'Stitched leather pouch carrying odds, ends, and spare trade trinkets. Sellable at a merchant.' : 'Valuable salvaged trinket that can be worn or sold at a merchant.';
  } else {
    if (!weightKg) weightKg = 0.5;
    if (!cost) cost = 5;
    if (!desc) desc = 'Useful salvaged gear recovered after battle.';
  }

  // Slight value discount for damaged prefixes (unless magical)
  if (magicBonus === 0 && /notched|worn|rusty|crude|chipped|bent|dented/.test(lowName) && cost > 2 && !orig.cost) {
    cost = Math.max(1, Math.round(cost * 0.7));
  }

  const dmgParts = dmg ? String(dmg).trim().split(/\s+/) : [];
  const damageType = orig.damageType || (dmgParts.length > 1 ? dmgParts.slice(1).join(' ') : '');

  return {
    ...(isObj ? orig : {}),
    id: orig.id || `item-${lowName.replace(/[^a-z0-9]+/g, '-')}-${Math.random().toString(36).slice(2, 6)}`,
    name: rawName,
    category,
    qty: Number(orig.qty) > 0 ? Number(orig.qty) : 1,
    equipped: Boolean(orig.equipped),
    slot: inferWearableSlot({ name: rawName, category, slot: slot || orig.slot }) || undefined,
    weightKg: Number(weightKg.toFixed ? weightKg.toFixed(2) : weightKg),
    cost,
    valueGp: cost,
    rarity,
    ...(world ? { world } : {}),
    ...(properties ? { properties } : {}),
    magicBonus: magicBonus || orig.magicBonus || 0,
    ...(dmg ? { dmg, damageType } : {}),
    ...(weaponInfo?.ability ? { ability: orig.ability || weaponInfo.ability } : {}),
    ...(weaponInfo?.rangeType ? { rangeType: orig.rangeType || weaponInfo.rangeType } : {}),
    ...(weaponInfo?.light ? { light: true } : {}),
    ...(weaponInfo?.thrown ? { thrown: true } : {}),
    ...(weaponInfo?.twoHanded ? { twoHanded: true } : {}),
    ...(weaponInfo?.versatile ? { versatile: true } : {}),
    ...(mastery ? { mastery } : {}),
    ...(typeof baseAc === 'number' ? { baseAc } : {}),
    ...(typeof dexCap === 'number' ? { dexCap } : {}),
    ...(typeof acBonus === 'number' ? { acBonus } : {}),
    ...(effect ? { effect } : {}),
    ...(healing ? { healing } : {}),
    desc
  };
};

const buildLootInspectorPayload = (rawItem, inventoryList = []) => {
  const isObj = rawItem && typeof rawItem === 'object';
  const rawName = String(isObj ? (rawItem.name || 'Mystery Loot') : (rawItem || 'Mystery Loot')).trim();
  const lowName = rawName.toLowerCase();

  // 1) Look up matching entry in inventory (exact case-insensitive name)
  const invMatch = Array.isArray(inventoryList)
    ? inventoryList.find(i => i && typeof i === 'object' && String(i.name || '').trim().toLowerCase() === lowName)
    : null;

  // 2) Look up matching entry in GEAR_CATALOG (exact name/id, or catalog base name contained inside loot name)
  const exactCat = GEAR_CATALOG.find(g =>
    String(g.name || '').trim().toLowerCase() === lowName ||
    String(g.id || '').trim().toLowerCase() === lowName
  );
  const partialCat = exactCat || GEAR_CATALOG
    .filter(g => {
      const gn = String(g.name || '').toLowerCase().replace(/\s*\([^)]*\)\s*/g, '').trim();
      return gn.length >= 4 && lowName.includes(gn);
    })
    .sort((a, b) => b.name.length - a.name.length)[0] || null;

  // 3) Infer weapon stats if it looks like a weapon
  const inferredWeapon = inferWeaponFromGearEntry(rawName);
  const hydrated = hydrateLootItem(invMatch || rawItem);
  const baseObj = { ...(partialCat || {}), ...(inferredWeapon || {}), ...hydrated, ...(isObj ? rawItem : {}), category: hydrated.category, weightKg: hydrated.weightKg, cost: hydrated.cost };

  const magicBonus = getItemMagicBonus(baseObj) || (() => {
    const m = rawName.match(/(?:^|\s)\+([1-3])(?:\s|$)/);
    return m ? parseInt(m[1], 10) : 0;
  })();

  // Determine category
  let category = baseObj.category && baseObj.category !== 'Loot' ? baseObj.category : '';
  if (!category) {
    if (inferredWeapon || /blade|sword|arakh|cutlass|dagger|knife|bow|crossbow|spear|halberd|glaive|pike|lance|axe|mace|hammer|staff|claws|fang/.test(lowName)) {
      category = 'Weapon';
    } else if (/shield|buckler/.test(lowName)) {
      category = 'Shield';
    } else if (/armor|plate|chain|mail|helm|greathelm|leather|cuirass|breastplate|hauberk|brigandine/.test(lowName)) {
      category = 'Armor';
    } else if (/potion|vial|elixir|tonic|bread|lembas|salve|poultice|draught|brew/.test(lowName)) {
      category = 'Consumable';
    } else if (/scroll|tome|journal|book|map|notes|ledger|parchment|contract/.test(lowName)) {
      category = 'Scroll / Lore';
    } else if (/ring|amulet|talisman|sigil|crown|torque|signet|gem|amber|jewel|coin|chalice|pendant|brooch|key/.test(lowName)) {
      category = 'Trinket / Relic';
    } else if (/scale|pelt|hide|tusk|horn|heartwood|feather|ember|shard|bone|dust|essence/.test(lowName)) {
      category = 'Trophy / Material';
    } else {
      category = 'Loot';
    }
  }

  // Build stats rows
  const stats = [];
  stats.push({ label: 'Category', value: category });

  if (magicBonus > 0) {
    stats.push({ label: 'Magic Bonus', value: `+${magicBonus}` });
  }

  if (category === 'Weapon' || baseObj.dmg) {
    const wProps = inferredWeapon ? getWeaponProperties(inferredWeapon) : getWeaponProperties(baseObj);
    const dmgVal = baseObj.dmg || wProps?.dmg || '';
    if (dmgVal) stats.push({ label: 'Damage', value: dmgVal });
    const propTags = [];
    if (wProps?.rangeType === 'ranged') propTags.push('Ranged');
    else if (wProps?.rangeType === 'melee') propTags.push('Melee');
    if (wProps?.twoHanded || baseObj.twoHanded) propTags.push('Two-Handed');
    if (wProps?.versatile || baseObj.versatile) propTags.push('Versatile');
    if (wProps?.ability === 'finesse' || baseObj.ability === 'finesse') propTags.push('Finesse');
    if (wProps?.light || baseObj.light) propTags.push('Light');
    if (propTags.length > 0) stats.push({ label: 'Properties', value: propTags.join(', ') });
    if (baseObj.mastery) stats.push({ label: '5.5e Mastery', value: baseObj.mastery });
  }

  if (typeof baseObj.baseAc === 'number' && baseObj.baseAc > 0) {
    const dexLabel = typeof baseObj.dexCap === 'number'
      ? (baseObj.dexCap === 0 ? ' (no DEX)' : baseObj.dexCap >= 10 ? ' + DEX' : ` + DEX (max +${baseObj.dexCap})`)
      : '';
    stats.push({ label: 'Armor Class', value: `AC ${baseObj.baseAc + magicBonus}${dexLabel}` });
  } else if (typeof baseObj.acBonus === 'number' && baseObj.acBonus > 0) {
    stats.push({ label: 'AC Bonus', value: `+${baseObj.acBonus + magicBonus}` });
  } else if (category === 'Shield') {
    stats.push({ label: 'AC Bonus', value: `+${2 + magicBonus}` });
  }

  const effectText = baseObj.effect || (
    category === 'Consumable'
      ? (/heal|potion|vial|elixir|salve|poultice/.test(lowName) ? 'Restores HP when consumed (check Gear tab to use).' : 'Single-use consumable item.')
      : ''
  );
  if (effectText) stats.push({ label: 'Effect', value: effectText });

  if (typeof baseObj.weightKg === 'number' && baseObj.weightKg > 0) {
    stats.push({ label: 'Weight', value: `${baseObj.weightKg} kg` });
  }
  if (typeof baseObj.cost === 'number' && baseObj.cost > 0) {
    stats.push({ label: 'Value', value: `${baseObj.cost} gp` });
  }

  const summary =
    (invMatch?.desc && invMatch.desc !== 'Claimed from defeated foes after battle.' ? invMatch.desc : '') ||
    baseObj.description ||
    (effectText ? `${rawName} — ${effectText}` : '') ||
    (partialCat ? `Matched to ${partialCat.name}. Added to your pack from the fallen.` : `A ${category.toLowerCase()} piece claimed from defeated foes and added to your pack.`);

  const details = [];
  if (partialCat && partialCat.name.toLowerCase() !== lowName) {
    details.push(`Uses base profile from ${partialCat.name}.`);
  }
  if (magicBonus > 0) {
    details.push(`Enchanted (+${magicBonus}) craftsmanship.`);
  }
  if (category === 'Weapon' && !baseObj.mastery) {
    details.push('Check the Gear tab to equip this weapon into your active loadout.');
  } else {
    details.push('Added automatically to your inventory — view or manage it anytime in the Gear tab.');
  }

  return {
    badge: `${hydrated.rarity || 'Common'} • ${category}`,
    title: rawName,
    accent: magicBonus > 0 ? 'text-cyan-300' : category === 'Weapon' ? 'text-amber-300' : category === 'Consumable' ? 'text-emerald-300' : 'text-amber-200',
    summary,
    stats,
    details
  };
};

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
  // --- TIER 1: Early / Skirmish ---
  { name: 'Goblin Cutthroat', tier: 1, ac: 13, hp: 11, atk: '+4 (1d6+2)', dmg: '1d6+2 piercing', speed: 30, row: 'front', xp: 50, gold: [4, 12], traits: ['nimble', 'ambush'], loot: ['Jagged Dagger', 'Tarnished Silver Ring', 'Goblin Coin Pouch'], note: 'Darts between shadows to strike unwary flanks.', introVerb: 'scuttles out of the brush with a rusted blade', attackVerb: 'lunges low with a crooked dagger', defeatVerb: 'drops its blade and vanishes into a heap of rags' },
  { name: 'Bandit Archer', tier: 1, ac: 12, hp: 14, atk: '+4 (1d8+2)', dmg: '1d8+2 piercing', speed: 30, row: 'back', xp: 60, gold: [6, 16], traits: ['ranged', 'humanoid'], loot: ['Fletched Arrows (10)', 'Worn Leather Quiver', 'Roadside Purse'], note: 'Keeps to the rear line and peppers exposed foes.', introVerb: 'draws a taut string from the shadows', attackVerb: 'looses a stinging shaft across the field', defeatVerb: 'slumps back as the bow clatters to the stone' },
  { name: 'Skeleton Swordsman', tier: 1, ac: 13, hp: 16, atk: '+4 (1d6+2)', dmg: '1d6+2 slashing', speed: 30, row: 'front', xp: 50, gold: [2, 8], traits: ['undead', 'relentless'], loot: ['Notched Shortsword', 'Cracked Signet', 'Grave-Dirt Medallion'], note: 'Silent bone warrior bound by lingering necromancy.', introVerb: 'rises with a dry rattle of bleached ribs', attackVerb: 'hacks stiffly with a grave-pitted sword', defeatVerb: 'collapses in a clatter of scattered bones' },
  { name: 'Giant Wolf', tier: 1, ac: 13, hp: 18, atk: '+4 (2d4+2)', dmg: '2d4+2 piercing', speed: 40, row: 'front', xp: 75, gold: [0, 4], traits: ['beast', 'pack'], loot: ['Silvered Wolf Pelt', 'Curved Fang'], note: 'Fast hunter that tries to drag prey off-balance.', introVerb: 'pads into the light, low growl rumbling in its chest', attackVerb: 'snaps forward with bone-crushing jaws', defeatVerb: 'lets out a final whimper and crashes to the earth' },
  { name: 'Cult Acolyte', tier: 1, ac: 11, hp: 13, atk: '+3 (1d8+1)', dmg: '1d8+1 necrotic', speed: 30, row: 'back', xp: 50, gold: [5, 14], traits: ['caster', 'humanoid'], loot: ['Blackened Talisman', 'Stained Prayer Scroll', 'Obsidian Bead'], note: 'Whispers bitter hexes from behind shielded zealots.', introVerb: 'steps forward beneath a hooded cowl, murmuring dark vows', attackVerb: 'hurls a crackling shard of shadow-fire', defeatVerb: 'falls breathless, dark prayers dying on its lips' },
  { name: 'Blighted Briar-Hound', tier: 1, ac: 12, hp: 17, atk: '+4 (1d8+2)', dmg: '1d8+2 piercing', speed: 35, row: 'front', xp: 65, gold: [1, 6], traits: ['plant', 'thorns'], loot: ['Bramble Heartwood', 'Sap-Stained Collar'], note: 'Thorn-bound predator steeped in bitter swamp rot.', introVerb: 'bursts through dead brambles, splinters bristling along its spine', attackVerb: 'tears in with barbed, twisting fangs', defeatVerb: 'shrivels into dry bark and smoking ash' },

  // --- TIER 2: Mid / Classic D&D ---
  { name: 'Orc Marauder', tier: 2, ac: 13, hp: 15, atk: '+5 (1d12+3)', dmg: '1d12+3 slashing', speed: 30, row: 'front', xp: 100, gold: [8, 22], traits: ['aggressive', 'humanoid'], loot: ['Heavy Cleaver', 'Iron War-Tusk', 'Raider Satchel'], note: 'Aggressive bonus-action dash toward foes.', introVerb: 'charges out of the gloom with a guttural war-cry', attackVerb: 'heaves a jagged greataxe in a brutal arc', defeatVerb: 'falls face-first, fingers still locked around its axe' },
  { name: 'Ghoul Stalker', tier: 2, ac: 12, hp: 26, atk: '+4 (2d4+2)', dmg: '2d4+2 slashing', speed: 30, row: 'front', xp: 200, gold: [5, 18], traits: ['undead', 'paralytic'], loot: ['Chipped Burial Ring', 'Cold Crypt Key', 'Frayed Silk Sash'], note: 'Carrion feeder whose icy claws numb the flesh.', introVerb: 'creeps forward on knotted limbs, reeking of old earth', attackVerb: 'rakes wildly with filthy, numbing claws', defeatVerb: 'crumples motionless back into the dust of the crypt' },
  { name: 'Dire Bear', tier: 2, ac: 13, hp: 54, atk: '+6 (2d6+4)', dmg: '2d6+4 slashing', speed: 40, row: 'front', xp: 450, gold: [0, 8], traits: ['beast', 'brute'], loot: ['Thick Dire Hide', 'Ivory Bear Claws'], note: 'Towering woodland brute with crushing reach.', introVerb: 'rears to terrifying height, roaring loud enough to shake dust free', attackVerb: 'swipes a massive paw like a falling tree trunk', defeatVerb: 'topples sideways with a ground-shaking thud' },
  { name: 'Hobgoblin Captain', tier: 2, ac: 16, hp: 39, atk: '+5 (1d8+3)', dmg: '1d8+3 slashing', speed: 30, row: 'front', xp: 450, gold: [18, 42], traits: ['tactical', 'humanoid'], loot: ['Tempered Longsword', 'Crimson War Banner', 'Steel Signet'], note: 'Disciplined officer who exploits allies in formation.', introVerb: 'marches into position, blade raised in crisp salute', attackVerb: 'drives forward with cold, drilled precision', defeatVerb: 'drops to one knee in disbelief before collapsing in iron silence' },
  { name: 'Shadow Wraith', tier: 2, ac: 13, hp: 38, atk: '+5 (2d6+2)', dmg: '2d6+2 necrotic', speed: 40, row: 'back', xp: 350, gold: [10, 28], traits: ['undead', 'incorporeal'], loot: ['Wisp-Touched Locket', 'Ghostly Ash Vial'], note: 'Drifting shade that chills the lantern light around it.', introVerb: 'peels away from the darkness as a ragged silhouette', attackVerb: 'reaches through steel with frost-cold spirit fingers', defeatVerb: 'shreds into pale mist that sighs away into nothing' },
  { name: 'Mimic', tier: 2, ac: 12, hp: 58, atk: '+5 (1d8+3)', dmg: '1d8+3 bludgeoning', speed: 15, row: 'front', xp: 450, gold: [25, 65], traits: ['ambush', 'adhesive'], loot: ['Amber Gem', 'Gilded Brooch', 'Merchant Ledger'], note: 'Predatory shapeshifter disguised as prized treasure.', introVerb: 'splits open along a false iron seam, revealing jagged rows of teeth', attackVerb: 'lashes out with a glistening, grasping tongue', defeatVerb: 'goes limp as a slack heap of splintered wood and dull hide' },
  { name: 'Owlbear', tier: 2, ac: 13, hp: 59, atk: '+7 (2d8+5)', dmg: '2d8+5 slashing', speed: 40, row: 'front', xp: 700, gold: [0, 12], traits: ['monstrosity', 'brute'], loot: ['Tufted Owlbear Plume', 'Iron-Hard Beak'], note: 'Fierce feathered nightmare driven by relentless hunger.', introVerb: 'screeches through the air like a tearing sail and thunders forward', attackVerb: 'tears at armor with curved beak and crushing talons', defeatVerb: 'crashes hard onto its broad, feathered flanks and lies still' },

  // --- TIER 3: Dangerous / Arcane & Dark ---
  { name: 'Cave Troll', tier: 3, ac: 15, hp: 84, atk: '+7 (2d6+4)', dmg: '2d6+4 bludgeoning', speed: 30, row: 'front', xp: 1100, gold: [20, 55], traits: ['giant', 'regenerates'], loot: ['Moss-Crusted Club', 'Troll-Blood Vial', 'Crude Gold Torque'], note: 'Multiattack: bite and two claws.', introVerb: 'lumbers out of the cavern shadow, knuckles scraping stone', attackVerb: 'brings a boulder-like fist crashing down', defeatVerb: 'falls with a heavy rumble that rattles every pebble nearby' },
  { name: 'Nazgûl (Ringwraith)', tier: 3, ac: 18, hp: 112, atk: '+8 (1d8+4 + necrotic)', dmg: '1d8+4 necrotic', speed: 35, row: 'front', xp: 1800, gold: [40, 95], traits: ['undead', 'dread', 'resists_steel'], loot: ['Wraith-Forged Cloak Clasp', 'Cursed Morgul Shard', 'Dark Silver Ring'], note: 'Aura of Dread; resists non-magical steel.', introVerb: 'glides closer in ragged black robes as the air turns to ice', attackVerb: 'sweeps a dread-steeped blade straight for the soul', defeatVerb: 'shrieks thinly as tattered black cloth collapses onto empty stone' },
  { name: 'White Walker', tier: 3, ac: 16, hp: 78, atk: '+7 (1d8+4 + cold)', dmg: '1d8+4 cold', speed: 30, row: 'front', xp: 1400, gold: [15, 45], traits: ['cold', 'brittle_iron'], loot: ['Rime-Glass Spearhead', 'Frostbound Amulet'], note: 'Shatters ordinary iron; vulnerable to Valyrian steel.', introVerb: 'steps forth on silent frost as the warmth drains from the room', attackVerb: 'slashes with a razor-clear shard of living ice', defeatVerb: 'cracks like frozen glass and explodes into glittering snow' },
  { name: 'Dementor', tier: 3, ac: 14, hp: 52, atk: '+6 (psychic drain)', dmg: '2d6+2 psychic', speed: 40, row: 'back', xp: 900, gold: [0, 15], traits: ['dread', 'floating', 'radiant_weak'], loot: ['Frozen Tear Gem', 'Torn Shroud Ribbon'], note: 'Chills air; weak to radiant Patronus light.', introVerb: 'drifts down from the rafters, frost blooming across every stone', attackVerb: 'pulls deep, drawing light and breath from the air itself', defeatVerb: 'dissolves into a howling ribbon of bitter winter mist' },
  { name: 'Vampire Spawn', tier: 3, ac: 15, hp: 82, atk: '+6 (2d6+3)', dmg: '2d6+3 necrotic', speed: 30, row: 'front', xp: 1800, gold: [35, 80], traits: ['undead', 'regenerates'], loot: ['Velvet Noble Signet', 'Ruby Goblet', 'Crimson Vial'], note: 'Swift night hunter with unnatural grip and bite.', introVerb: 'drops silently to the flagstones with a pale, hungry grin', attackVerb: 'strikes faster than the eye can follow with bared fangs', defeatVerb: 'arch-backs in silent fury before crumbling into gray cinder' },
  { name: 'Stone Golem', tier: 3, ac: 17, hp: 118, atk: '+8 (2d8+5)', dmg: '2d8+5 bludgeoning', speed: 25, row: 'front', xp: 2000, gold: [30, 70], traits: ['construct', 'armored'], loot: ['Runed Granite Core', 'Gilded Inlay Plate'], note: 'Implacable guardian carved from ancient temple rock.', introVerb: 'wakes with a grinding groan as twin runes blaze beneath its brow', attackVerb: 'swings a pillar-thick stone arm with inexorable weight', defeatVerb: 'fractures down the chest and tumbles into quiet rubble' },
  { name: 'Fire Elemental', tier: 3, ac: 13, hp: 96, atk: '+7 (2d6+4)', dmg: '2d6+4 fire', speed: 45, row: 'back', xp: 1800, gold: [12, 35], traits: ['elemental', 'burning'], loot: ['Cinder-Core Ember', 'Fused Brass Ring'], note: 'Living furnace that sears everything within arm’s reach.', introVerb: 'erupts upward in a roaring column of gold and crimson flame', attackVerb: 'whips out a searing lash of white-hot fire', defeatVerb: 'sputters out in a sudden hiss of glowing sparks and dark smoke' },

  // --- TIER 4: Mini-Bosses / Bosses ---
  { name: 'Young Dragon', tier: 4, ac: 18, hp: 178, atk: '+10 (2d10+6)', dmg: '2d10+6 fire', speed: 40, row: 'front', xp: 5900, gold: [120, 260], traits: ['dragon', 'boss', 'breath_weapon'], loot: ['Crimson Dragon Scale', 'Dragonfire Amber', 'Ancient Sovereign Crown'], note: 'Breath weapon on recharge 5–6.', introVerb: 'unfolds colossal wings as heat rolls over the chamber in waves', attackVerb: 'rakes across the stone with furnace-hot claws and fangs', defeatVerb: 'crashes down in a thunderous cascade of splintered stone and embers' },
  { name: 'Lich Adept', tier: 4, ac: 17, hp: 135, atk: '+9 (3d6+5)', dmg: '3d6+5 necrotic', speed: 30, row: 'back', xp: 5200, gold: [100, 240], traits: ['undead', 'boss', 'caster'], loot: ['Phylactery Fragment', 'Spell-Bound Staff', 'Astral Scroll Case'], note: 'Undying arch-scholar wielding ruinous necromancy.', introVerb: 'floats over the ash in tattered finery, cold stars burning in hollow sockets', attackVerb: 'unleashes a spiraling lance of grave-cold sorcery', defeatVerb: 'unravels with an echoing shriek as dark runes flare and die' },
  { name: 'Ironclad Warlord', tier: 4, ac: 18, hp: 148, atk: '+9 (2d8+6)', dmg: '2d8+6 slashing', speed: 30, row: 'front', xp: 4800, gold: [90, 210], traits: ['boss', 'tactical', 'armored'], loot: ['Warlord Greatblade', 'Plumed Steel Helm', 'Campaign War-Chest'], note: 'Battle-hardened conqueror draped in blackened plate.', introVerb: 'plants a towering greaves-clad boot forward, visor gleaming dimly', attackVerb: 'drives a crushing two-handed sweep through steel and shield', defeatVerb: 'drops heavily to both knees, greatblade buried upright in the stone' },
  { name: 'Basilisk Matriarch', tier: 4, ac: 16, hp: 126, atk: '+8 (2d8+5)', dmg: '2d8+5 piercing', speed: 25, row: 'front', xp: 4500, gold: [70, 160], traits: ['monstrosity', 'boss', 'petrifying'], loot: ['Jade Basilisk Eye', 'Venom-Etched Fang', 'Petrified Relic'], note: 'Ancient scaled queen whose stare stiffens living bone.', introVerb: 'slithers around the broken pillar, pale emerald eyes fixing on its prey', attackVerb: 'snaps forward with venom-slick jaws and crushing coils', defeatVerb: 'spasms once against the cold floor before stiffening into stone' },

  // --- MIDDLE-EARTH NAMED BOSSES, TROLLS & GOBLIN RANKS ---
  { name: 'Goblin Scrapper', tier: 1, ac: 12, hp: 10, atk: '+3 (1d4+1)', dmg: '1d4+1 slashing', speed: 30, row: 'front', xp: 35, gold: [2, 8], traits: ['nimble'], loot: ['Jagged Dagger', 'Goblin Ears'], note: 'Scrawny cave scavenger that fights in noisy packs.', introVerb: 'scampers out of the cleft with a notched cleaver', attackVerb: 'slashes wildly at shin height', defeatVerb: 'yelps once and crumples beneath its ragged cloak' },
  { name: 'Goblin Archer', tier: 1, ac: 13, hp: 14, atk: '+4 (1d6+2)', dmg: '1d6+2 piercing', speed: 30, row: 'back', xp: 55, gold: [3, 10], traits: ['ranged'], loot: ['Fletched Arrows (10)', 'Goblin Coin Pouch'], note: 'Skulks on ledges and peppers the line with crooked shafts.', introVerb: 'crouches along the rock lip, bow creaking taut', attackVerb: 'looses a barbed black-feathered arrow', defeatVerb: 'topples off the ledge as its bow clatters down' },
  { name: 'Goblin Soldier', tier: 1, ac: 13, hp: 18, atk: '+4 (1d6+2)', dmg: '1d6+2 slashing', speed: 30, row: 'front', xp: 65, gold: [5, 14], traits: ['humanoid'], loot: ['Notched Shortsword', 'Goblin Coin Pouch'], note: 'Armored tunnel fighter forming the bulk of the goblin host.', introVerb: 'marches forward hammering spear against battered shield', attackVerb: 'lunges in with a crude iron blade', defeatVerb: 'clatters to the wet stone in a tangle of bent iron' },
  { name: 'Hill Troll', tier: 2, ac: 13, hp: 58, atk: '+6 (2d6+4)', dmg: '2d6+4 bludgeoning', speed: 30, row: 'front', xp: 550, gold: [18, 46], traits: ['giant', 'brute'], loot: ['Moss-Crusted Club', 'Troll-Blood Vial'], note: 'Lumbering mountain giant swinging an uprooted trunk.', introVerb: 'thunders out of the gloom dragging a massive timber club', attackVerb: 'swings a boulder-heavy club in a bone-rattling arc', defeatVerb: 'crashes down hard enough to shake dust from the cavern roof' },
  { name: 'Stone Troll', tier: 3, ac: 14, hp: 68, atk: '+7 (2d6+4)', dmg: '2d6+4 bludgeoning', speed: 30, row: 'front', xp: 750, gold: [24, 60], traits: ['giant', 'brute'], loot: ['Moss-Crusted Club', 'Crude Gold Torque'], note: 'Thick-hided Troll hardened against blade and arrow.', introVerb: 'lumbers into the firelight with a rumbling growl', attackVerb: 'brings a tree-trunk club slamming downward', defeatVerb: 'topples sideways with a hollow boom against the turf' },
  { name: 'Tom', tier: 2, ac: 13, hp: 56, atk: '+6 (2d6+4)', dmg: '2d6+4 bludgeoning', speed: 30, row: 'front', xp: 520, gold: [16, 44], traits: ['giant', 'brute'], loot: ['Moss-Crusted Club', 'Troll-Blood Vial'], note: 'Burly Troll with a heavy fist and a sour temper.', introVerb: 'shambles toward the fire wiping soot across its snout', attackVerb: 'swings a thick knobby fist straight for the line', defeatVerb: 'collapses flat on its back with a wheezing groan' },
  { name: 'Bert', tier: 2, ac: 13, hp: 52, atk: '+6 (2d6+4)', dmg: '2d6+4 bludgeoning', speed: 30, row: 'front', xp: 500, gold: [16, 44], traits: ['giant', 'brute'], loot: ['Moss-Crusted Club', 'Troll-Blood Vial'], note: 'Snarling Troll cook wielding a fire-blackened skewer.', introVerb: 'snorts loud and hefts a soot-black iron club', attackVerb: 'heaves a sweeping blow across the clearing', defeatVerb: 'crashes into the bracken without another word' },
  { name: 'William', tier: 3, ac: 14, hp: 64, atk: '+7 (2d6+4)', dmg: '2d6+4 bludgeoning', speed: 30, row: 'front', xp: 680, gold: [20, 56], traits: ['giant', 'brute'], loot: ['Crude Gold Torque', 'Troll-Blood Vial'], note: 'Meanest of the trio, broad-shouldered and relentless.', introVerb: 'stalks around the pot glaring down with small fierce eyes', attackVerb: 'drives a crushing two-handed slam straight down', defeatVerb: 'falls motionless into the cold ashes of the camp' },
  { name: 'Great Goblin', tier: 3, ac: 15, hp: 95, atk: '+7 (2d6+4)', dmg: '2d6+4 bludgeoning', speed: 30, row: 'front', xp: 1100, gold: [55, 130], traits: ['boss', 'brute', 'humanoid'], loot: ['Crude Gold Torque', 'Warlord Greatblade', 'Dragonfire Amber'], note: 'Huge tyrannical ruler of Goblin-town towering over his guards.', introVerb: 'heaves his vast scarred bulk off the bone throne with a booming sneer', attackVerb: 'swings a jagged notched mace with crushing authority', defeatVerb: 'crashes down in a thunder of broken iron as his hall erupts in panic' },
  { name: 'Goblin King', tier: 3, ac: 15, hp: 98, atk: '+7 (2d6+4)', dmg: '2d6+4 bludgeoning', speed: 30, row: 'front', xp: 1150, gold: [60, 140], traits: ['boss', 'brute', 'humanoid'], loot: ['Crude Gold Torque', 'Warlord Greatblade', 'Ancient Sovereign Crown'], note: 'Colossal goblin sovereign commanding legions beneath the Misty Mountains.', introVerb: 'leers down from the timber bridge, crown glinting over jagged tusks', attackVerb: 'brings a monstrous flanged staff hammering down', defeatVerb: 'topples backward off the scaffold into echoing dark' },
  { name: 'Warg Chieftain', tier: 3, ac: 14, hp: 78, atk: '+7 (2d6+4)', dmg: '2d6+4 piercing', speed: 50, row: 'front', xp: 850, gold: [18, 45], traits: ['boss', 'beast', 'pack'], loot: ['Thick Dire Hide', 'Curved Fang'], note: 'Scarred white alpha wolf leading the goblin pack.', introVerb: 'bares blood-stained fangs and circles low along the flank', attackVerb: 'springs across the gap with bone-crushing jaws', defeatVerb: 'drops hard into the pine needles, pack howling in retreat' },
  { name: 'Uruk-hai Captain', tier: 3, ac: 16, hp: 86, atk: '+7 (1d10+4)', dmg: '1d10+4 slashing', speed: 30, row: 'front', xp: 950, gold: [28, 70], traits: ['boss', 'armored', 'tactical'], loot: ['Tempered Longsword', 'Steel Signet'], note: 'Broad-bladed champion forged for relentless daylight battle.', introVerb: 'raises a broad cleaving blade painted with the White Hand', attackVerb: 'drives a ruthless armored cut straight through the guard', defeatVerb: 'falls to one knee in iron fury before collapsing' },
  { name: 'Bolg', tier: 3, ac: 16, hp: 108, atk: '+8 (2d6+4)', dmg: '2d6+4 slashing', speed: 35, row: 'front', xp: 1600, gold: [45, 110], traits: ['boss', 'armored', 'brute'], loot: ['Warlord Greatblade', 'Plumed Steel Helm'], note: 'Iron-bound spawn of Azog leading the northern war-host.', introVerb: 'steps out of the dust clad in riveted dark iron', attackVerb: 'sweeps a spiked mace in a brutal, punishing arc', defeatVerb: 'drops heavily across the broken shields and lies still' },
  { name: 'Azog', tier: 4, ac: 17, hp: 142, atk: '+9 (2d8+5)', dmg: '2d8+5 slashing', speed: 35, row: 'front', xp: 3400, gold: [85, 190], traits: ['boss', 'armored', 'brute'], loot: ['Warlord Greatblade', 'Ancient Sovereign Crown'], note: 'The Pale Orc, ruthless destroyer of kings.', introVerb: 'raises a jagged steel claw-blade with a cold guttural laugh', attackVerb: 'drives a merciless iron strike forged in hatred', defeatVerb: 'sinks beneath the ice-gray stone as his banner falls' },
  { name: 'Shelob', tier: 4, ac: 16, hp: 154, atk: '+8 (2d8+5)', dmg: '2d8+5 piercing', speed: 35, row: 'front', xp: 3900, gold: [50, 120], traits: ['boss', 'monstrosity', 'venom'], loot: ['Sticky Silk Gland', 'Venom Sac', 'Dragonfire Amber'], note: 'Ancient bloated spider queen haunting the dark tunnels of Cirith Ungol.', introVerb: 'drops from the web-choked vault, eight glittering eyes fixed on you', attackVerb: 'strikes with venom-slick stinger and crushing fangs', defeatVerb: 'recoils shrieking into the dark, wounded beyond return' },
  { name: 'Witch-king', tier: 4, ac: 18, hp: 168, atk: '+9 (2d8+5)', dmg: '2d8+5 necrotic', speed: 35, row: 'front', xp: 4600, gold: [90, 220], traits: ['boss', 'undead', 'dread'], loot: ['Cursed Morgul Shard', 'Dark Silver Ring', 'Ancient Sovereign Crown'], note: 'Lord of the Nazgûl, crowned in iron shadow.', introVerb: 'lifts an iron-spiked crown as dread rolls silently across the field', attackVerb: 'whirls a massive black flail wreathed in pale frost', defeatVerb: 'implodes into an empty helm and sighing ribbon of dust' },
  { name: 'Smaug', tier: 4, ac: 18, hp: 240, atk: '+10 (2d10+6)', dmg: '2d10+6 fire', speed: 45, row: 'front', xp: 5000, gold: [400, 900], traits: ['dragon', 'boss', 'breath_weapon'], loot: ['Crimson Dragon Scale', 'Dragonfire Amber', 'Arkenstone'], note: 'Colossal golden-red fire-drake guarding the hoard of Erebor.', introVerb: 'uncoils across mountains of gold as furnace smoke curls from his jaws', attackVerb: 'batters the stone with colossal claws and a roar of white-hot fire', defeatVerb: 'crashes down in a blinding storm of embers and shattered coin' },
  { name: 'Balrog', tier: 4, ac: 19, hp: 260, atk: '+11 (2d12+7)', dmg: '2d12+7 fire', speed: 40, row: 'front', xp: 6500, gold: [180, 420], traits: ['boss', 'elemental', 'burning'], loot: ['Cinder-Core Ember', 'Dragonfire Amber', 'Crimson Dragon Scale'], note: 'Shadow and flame awakened from the deep roots of the world.', introVerb: 'unfurls wings of living smoke as a whip of fire cracks across the chasm', attackVerb: 'drives a blazing sword straight down through stone and steel', defeatVerb: 'plunges into the abyss in a roaring flare of vanishing flame' },

  // --- WESTEROS, WIZARDING, KINGDOM KEEPERS & HUNGER GAMES NAMED BOSSES ---
  { name: 'The Mountain', tier: 4, ac: 18, hp: 162, atk: '+9 (2d8+6)', dmg: '2d8+6 slashing', speed: 30, row: 'front', xp: 3600, gold: [80, 180], traits: ['boss', 'armored', 'brute'], loot: ['Valyrian Greatsword', 'Plumed Steel Helm'], note: 'Towering knight in impossibly thick blackened plate.', introVerb: 'stalks forward like a walking wall of iron', attackVerb: 'swings a six-foot greatsword with effortless brutality', defeatVerb: 'topples backward with an earth-shaking crash of steel' },
  { name: 'Night King', tier: 4, ac: 18, hp: 195, atk: '+10 (2d8+6)', dmg: '2d8+6 cold', speed: 35, row: 'front', xp: 5200, gold: [120, 280], traits: ['boss', 'undead', 'cold'], loot: ['Rime-Glass Spearhead', 'Frostbound Amulet', 'Longclaw'], note: 'Ancient ice sovereign commanding the endless winter dead.', introVerb: 'raises a crystalline blade as blue frost spiders across the ground', attackVerb: 'strikes with piercing glacial silence', defeatVerb: 'shatters into a blinding cascade of sparkling winter glass' },
  { name: 'Death Eater', tier: 2, ac: 13, hp: 36, atk: '+5 (1d8+3)', dmg: '1d8+3 necrotic', speed: 30, row: 'back', xp: 260, gold: [12, 32], traits: ['caster'], loot: ['Silver Mask Shard', 'Blackthorn Wand'], note: 'Masked dark wizard firing spiteful green curses.', introVerb: 'apparaties into view in a swirl of black robes and silver mask', attackVerb: 'lashes a blistering hex straight across the room', defeatVerb: 'crumples onto the flagstones as its wand rolls away' },
  { name: 'Bellatrix', tier: 3, ac: 15, hp: 92, atk: '+7 (2d6+4)', dmg: '2d6+4 necrotic', speed: 30, row: 'back', xp: 1400, gold: [40, 95], traits: ['boss', 'caster'], loot: ['Blackthorn Wand', 'Obsidian Bead'], note: 'Unpredictable, vicious duelist laughing through flying sparks.', introVerb: 'twirls a curved wand with a wild, triumphant laugh', attackVerb: 'slashes a razor-sharp jet of emerald curse-light', defeatVerb: 'drops wide-eyed beneath a fading cloud of smoke' },
  { name: 'Basilisk', tier: 4, ac: 16, hp: 165, atk: '+9 (2d10+5)', dmg: '2d10+5 piercing', speed: 35, row: 'front', xp: 4400, gold: [90, 210], traits: ['boss', 'monstrosity', 'venom'], loot: ['Jade Basilisk Eye', 'Venom-Etched Fang'], note: 'Monstrous serpent of the Chamber whose fangs carry lethal venom.', introVerb: 'slithers from the dark statue towering like a living pillar', attackVerb: 'snaps forward with dripping venomous jaws', defeatVerb: 'thrashes violently across the flooded stone before going still' },
  { name: 'Voldemort', tier: 4, ac: 17, hp: 175, atk: '+10 (3d6+5)', dmg: '3d6+5 necrotic', speed: 35, row: 'back', xp: 5600, gold: [150, 340], traits: ['boss', 'caster'], loot: ['Elder Wand', 'Phylactery Fragment'], note: 'The Dark Lord wielding unmatched forbidden sorcery.', introVerb: 'glides forward barefoot, yew wand whispering cold green fire', attackVerb: 'unleashes a blistering lance of deathly emerald magic', defeatVerb: 'fractures silently into drifting ash carried on the wind' },
  { name: 'Overtaker', tier: 2, ac: 14, hp: 38, atk: '+5 (1d8+3)', dmg: '1d8+3 necrotic', speed: 35, row: 'front', xp: 280, gold: [12, 30], traits: ['shadow'], loot: ['Encoded Access Chip', 'Obsidian Pin'], note: 'Shadow-bound villain foot soldier prowling after dark.', introVerb: 'steps clear of the ride facade trailing crackling shadow', attackVerb: 'strikes with an arc of cold stolen magic', defeatVerb: 'flickers once and dissolves into blue static' },
  { name: 'Evil Queen', tier: 3, ac: 15, hp: 88, atk: '+7 (2d6+4)', dmg: '2d6+4 necrotic', speed: 30, row: 'back', xp: 1300, gold: [45, 110], traits: ['boss', 'caster'], loot: ['Fractured DHI Prism', 'Ancient Sovereign Crown'], note: 'Vain, dangerous sorceress cloaked in mirror magic.', introVerb: 'raises a jeweled goblet brimming with bitter green smoke', attackVerb: 'flings a jagged shard of cursed mirror-light', defeatVerb: 'shatters back into a whirlwind of dark glass' },
  { name: 'Maleficent', tier: 4, ac: 17, hp: 190, atk: '+10 (2d10+5)', dmg: '2d10+5 fire', speed: 40, row: 'back', xp: 5200, gold: [130, 300], traits: ['boss', 'caster', 'dragon'], loot: ['Sorcerer\'s Ember', 'Crimson Dragon Scale'], note: 'Mistress of All Evil commanding emerald flame and shadow.', introVerb: 'sweeps across the stone courtyard wrapped in emerald fire', attackVerb: 'calls down a towering pillar of green dragonfire', defeatVerb: 'vanishes into swirling thorns and dying ember-glow' },
  { name: 'Chernabog', tier: 4, ac: 18, hp: 225, atk: '+10 (2d12+6)', dmg: '2d12+6 necrotic', speed: 40, row: 'front', xp: 6000, gold: [160, 380], traits: ['boss', 'dread', 'burning'], loot: ['Sorcerer\'s Ember', 'Starlight Aegis'], note: 'Colossal winged shadow looming over Bald Mountain.', introVerb: 'spreads vast bat-like wings blotting out the night sky', attackVerb: 'slams a burning shadow-claw down across the line', defeatVerb: 'folds back inside the mountain peak as dawn breaks' },
  { name: 'Wolf Muttation', tier: 2, ac: 14, hp: 42, atk: '+6 (2d6+3)', dmg: '2d6+3 piercing', speed: 45, row: 'front', xp: 340, gold: [6, 18], traits: ['beast', 'pack'], loot: ['Silvered Wolf Pelt', 'Curved Fang'], note: 'Engineered arena predator built to hunt down tributes.', introVerb: 'bounds up the steep slope on muscular, unnatural legs', attackVerb: 'snaps forward with razor-sharp mutt jaws', defeatVerb: 'tumbles back down the rocks in silence' },
  { name: 'Cato', tier: 3, ac: 15, hp: 68, atk: '+7 (1d10+4)', dmg: '1d10+4 slashing', speed: 35, row: 'front', xp: 900, gold: [30, 75], traits: ['boss', 'armored', 'tactical'], loot: ['Carbon-Edge Blade', 'Reinforced Riot Shield'], note: 'Fierce District 2 champion draped in arena armor.', introVerb: 'locks a bloodied broadsword tight against his chest', attackVerb: 'charges in with desperate, lethal arena force', defeatVerb: 'collapses silently beneath the booming cannon signal' }
];

const findBestiaryEntry = (name = '') => {
  const needle = String(name || '').toLowerCase();
  if (!needle) return null;
  return BESTIARY.find((b) => needle === b.name.toLowerCase())
    || BESTIARY.find((b) => needle.includes(b.name.toLowerCase()) || b.name.toLowerCase().includes(needle))
    || null;
};


/**
 * 50 balanced generic human (31) & animal/beast (19) enemy archetypes tailored
 * to the 5 built-in WORLD_PACKS novels: Middle-earth (lotr), Westeros (got),
 * Wizarding World (hp), Kingdom Keepers (kk), and The Hunger Games (hg).
 */
const ENEMY_ARCHETYPES = [
  // === HUMAN / HUMANOID ARCHETYPES (31) ===
  // Middle-earth (LotR) — 7
  { id: 'brigand_footpad', name: 'Brigand Footpad', category: 'human', role: 'skirmisher', tier: 1, worlds: ['lotr', 'got'], keywords: ['brigand', 'footpad', 'bandit', 'cutpurse', 'ruffian', 'outlaw', 'highwayman', 'thief', 'bree'], hp: 14, ac: 12, atk: '+4 (1d6+2)', dmg: '1d6+2 piercing', speed: 30, row: 'front', xp: 50, gold: [4, 14], traits: ['ambush'], loot: ['Worn Dagger', 'Leather Pouch'], introVerb: 'steps out from the roadside shadows, steel bare', attackVerb: 'darts in with a cheap, stinging thrust', defeatVerb: 'drops its blade and slumps into the mud' },
  { id: 'ranger_scout', name: 'Ranger Scout', category: 'human', role: 'marksman', tier: 2, worlds: ['lotr', 'got', 'hg'], keywords: ['scout', 'tracker', 'ranger', 'lookout', 'huntsman', 'poacher', 'archer'], hp: 28, ac: 14, atk: '+5 (1d8+3)', dmg: '1d8+3 piercing', speed: 35, row: 'back', xp: 200, gold: [8, 22], traits: ['ranged', 'keen'], loot: ['Weathered Bow', 'Oil-Skin Cloak'], introVerb: 'lowers a dark hood and draws an arrow to the ear', attackVerb: 'looses a swift shaft straight through the gloom', defeatVerb: 'collapses silently beside its fallen quiver' },
  { id: 'haradrim_archer', name: 'Haradrim Archer', category: 'human', role: 'marksman', tier: 2, worlds: ['lotr'], keywords: ['haradrim', 'southron', 'desert', 'archer', 'bowman', 'mumak'], hp: 24, ac: 13, atk: '+5 (1d8+3)', dmg: '1d8+3 piercing', speed: 30, row: 'back', xp: 175, gold: [10, 26], traits: ['ranged', 'poison_tip'], loot: ['Scarlet Sash', 'Curved Horn Bow'], introVerb: 'raises a scarlet-wrapped bow from the ridge', attackVerb: 'fires a dark-feathered arrow whistling across the line', defeatVerb: 'falls face-down, crimson cloth pooling in the dust' },
  { id: 'easterling_halberdier', name: 'Easterling Halberdier', category: 'human', role: 'soldier', tier: 3, worlds: ['lotr'], keywords: ['easterling', 'halberdier', 'pikeman', 'spearman', 'phalanx', 'rhun'], hp: 48, ac: 16, atk: '+6 (1d10+4)', dmg: '1d10+4 slashing', speed: 30, row: 'front', xp: 450, gold: [18, 42], traits: ['reach', 'armored'], loot: ['Gilded Halberd', 'Bronzed Helm'], introVerb: 'sets a gilded polearm across its shoulder in tight formation', attackVerb: 'sweeps a gleaming halberd edge in a wide arc', defeatVerb: 'clangs to the flagstones beneath heavy plated scales' },
  { id: 'dunlending_raider', name: 'Dunlending Raider', category: 'human', role: 'brute', tier: 2, worlds: ['lotr', 'got'], keywords: ['dunlending', 'raider', 'barbarian', 'wildman', 'marauder', 'hillman'], hp: 34, ac: 13, atk: '+5 (1d10+3)', dmg: '1d10+3 slashing', speed: 30, row: 'front', xp: 200, gold: [6, 18], traits: ['fierce'], loot: ['Notched Handaxe', 'Fur Mantle'], introVerb: 'roars down the slope with iron raised high', attackVerb: 'hacks downward in a furious, reckless chop', defeatVerb: 'hits the stones hard with a final snarling breath' },
  { id: 'corsair_deckhand', name: 'Corsair Deckhand', category: 'human', role: 'skirmisher', tier: 2, worlds: ['lotr', 'got'], keywords: ['corsair', 'pirate', 'reaver', 'sailor', 'ironborn', 'deckhand', 'raider'], hp: 26, ac: 13, atk: '+5 (1d6+3)', dmg: '1d6+3 slashing', speed: 30, row: 'front', xp: 150, gold: [12, 30], traits: ['nimble'], loot: ['Curved Cutlass', 'Salt-Stained Coin'], introVerb: 'leaps clear of the rigging with a curved blade gleaming', attackVerb: 'slashes swiftly from a low, rolling stance', defeatVerb: 'sprawls backwards as its blade skitters away' },
  { id: 'dark_cult_zealot', name: 'Dark Cult Zealot', category: 'human', role: 'caster', tier: 3, worlds: ['lotr', 'hp'], keywords: ['cultist', 'zealot', 'acolyte', 'dark servant', 'fanatic', 'worshipper'], hp: 40, ac: 13, atk: '+6 (2d6+3)', dmg: '2d6+3 necrotic', speed: 30, row: 'back', xp: 450, gold: [14, 34], traits: ['caster'], loot: ['Blackened Sigil', 'Charred Scroll'], introVerb: 'chants low and feverish beneath a torn hood', attackVerb: 'flings a jagged bolt of bitter shadow', defeatVerb: 'crumples mid-incantation into quiet ash' },

  // Westeros (GoT) — 8
  { id: 'sellsword_mercenary', name: 'Sellsword Mercenary', category: 'human', role: 'soldier', tier: 2, worlds: ['got'], keywords: ['sellsword', 'mercenary', 'frey', 'lannister', 'bolton', 'man-at-arms', 'guard', 'soldier'], hp: 32, ac: 15, atk: '+5 (1d8+3)', dmg: '1d8+3 slashing', speed: 30, row: 'front', xp: 200, gold: [10, 28], traits: ['tactical'], loot: ['Steel Longsword', 'Silver Stag Pouch'], introVerb: 'tests the balance of a scarred sword with a cold smirk', attackVerb: 'presses forward with practiced, ruthless steel', defeatVerb: 'drops heavily, paid service finally at an end' },
  { id: 'hedge_knight', name: 'Hedge Knight', category: 'human', role: 'soldier', tier: 2, worlds: ['got', 'lotr'], keywords: ['hedge knight', 'knight', 'ser', 'tourney', 'lancer', 'paladin'], hp: 42, ac: 16, atk: '+6 (1d8+3)', dmg: '1d8+3 slashing', speed: 30, row: 'front', xp: 350, gold: [18, 45], traits: ['armored'], loot: ['Dented Greathelm', 'Kite Shield'], introVerb: 'drops a scarred visor and spurs into battle stance', attackVerb: 'drives a heavy broadsword squarely at your guard', defeatVerb: 'crashes down in a thunder of dented plate' },
  { id: 'city_watchman', name: 'City Watchman', category: 'human', role: 'soldier', tier: 1, worlds: ['got', 'kk'], keywords: ['watchman', 'gold cloak', 'guard', 'constable', 'sentry', 'patrol', 'policeman'], hp: 18, ac: 14, atk: '+4 (1d6+2)', dmg: '1d6+2 bludgeoning', speed: 30, row: 'front', xp: 75, gold: [6, 16], traits: ['formation'], loot: ['Iron Cudgel', 'Watch Lantern'], introVerb: 'blows a warning whistle and advances with baton raised', attackVerb: 'swings hard to crack through your defense', defeatVerb: 'staggers back and collapses beside a spilled lantern' },
  { id: 'northern_clansman', name: 'Northern Clansman', category: 'human', role: 'brute', tier: 2, worlds: ['got'], keywords: ['clansman', 'northman', 'hill tribe', 'highlander', 'berserker', 'mountain'], hp: 38, ac: 13, atk: '+6 (1d12+4)', dmg: '1d12+4 slashing', speed: 30, row: 'front', xp: 250, gold: [8, 20], traits: ['fierce'], loot: ['Heavy Greataxe', 'Wolf-Fur Cloak'], introVerb: 'snarls through frost-flecked beard and hefts a broad axe', attackVerb: 'whips a two-handed swing aimed to cleave wood and bone', defeatVerb: 'drops hard into the dirt, breath steaming in the cold' },
  { id: 'free_folk_raider', name: 'Free Folk Raider', category: 'human', role: 'skirmisher', tier: 1, worlds: ['got'], keywords: ['wildling', 'free folk', 'thenn', 'raider', 'spearwife', 'north'], hp: 16, ac: 12, atk: '+4 (1d6+2)', dmg: '1d6+2 piercing', speed: 35, row: 'front', xp: 60, gold: [2, 10], traits: ['nimble'], loot: ['Bone Spear', 'Stitched Hide Vest'], introVerb: 'vaults low over the ridge with bone-tipped spear poised', attackVerb: 'jabs swiftly from an unexpected angle', defeatVerb: 'falls motionless into the drifting snow' },
  { id: 'dothraki_screamer', name: 'Dothraki Screamer', category: 'human', role: 'skirmisher', tier: 3, worlds: ['got'], keywords: ['dothraki', 'screamer', 'arakh', 'rider', 'khalasar', 'horseman'], hp: 52, ac: 14, atk: '+7 (1d10+4)', dmg: '1d10+4 slashing', speed: 40, row: 'front', xp: 600, gold: [18, 48], traits: ['fast', 'fierce'], loot: ['Curved Arakh', 'Braided War-Bell'], introVerb: 'gallops free of the dust with a wicked arakh raised overhead', attackVerb: 'whirls a crescent blade in a whistling lethal arc', defeatVerb: 'drops hard as its bronze war-bell falls silent' },
  { id: 'faceless_assassin', name: 'Faceless Assassin', category: 'human', role: 'skirmisher', tier: 4, worlds: ['got'], keywords: ['faceless', 'assassin', 'spy', 'cutthroat', 'braavos', 'shadowblade'], hp: 78, ac: 16, atk: '+8 (2d6+5)', dmg: '2d6+5 piercing', speed: 35, row: 'front', xp: 1800, gold: [40, 110], traits: ['ambush', 'boss'], loot: ['Poisoned Stiletto', 'Iron Coin'], introVerb: 'wears a stranger’s quiet smile as twin steel flashes free', attackVerb: 'strikes without a sound for the narrowest seam in armor', defeatVerb: 'melts silently back into the hush of the chamber' },
  { id: 'armored_knight_captain', name: 'Armored Knight-Captain', category: 'human', role: 'boss', tier: 4, worlds: ['got', 'lotr'], keywords: ['captain', 'commander', 'kingsguard', 'warlord', 'lord', 'general', 'champion'], hp: 112, ac: 18, atk: '+8 (2d8+5)', dmg: '2d8+5 slashing', speed: 30, row: 'front', xp: 2900, gold: [65, 160], traits: ['boss', 'armored'], loot: ['Masterwork Greatsword', 'Crested Plate'], introVerb: 'marches forward as lesser soldiers part in hushed awe', attackVerb: 'drives a crushing steel arc with veteran command', defeatVerb: 'drops to one knee in iron silence before toppling' },

  // Wizarding World (HP) — 5
  { id: 'dark_wizard_duelist', name: 'Dark Wizard Duelist', category: 'human', role: 'caster', tier: 3, worlds: ['hp'], keywords: ['death eater', 'dark wizard', 'witch', 'warlock', 'duelist', 'malfo', 'voldemort'], hp: 46, ac: 14, atk: '+7 (2d8+3)', dmg: '2d8+3 necrotic', speed: 30, row: 'back', xp: 700, gold: [20, 55], traits: ['caster'], loot: ['Blackthorn Wand', 'Silver Mask Shard'], introVerb: 'snaps a polished wand upright, emerald sparks dancing at its tip', attackVerb: 'slashes a blistering curse straight across the hall', defeatVerb: 'falls breathless as its wand skitters across the stone' },
  { id: 'snatcher_tracker', name: 'Snatcher Tracker', category: 'human', role: 'skirmisher', tier: 2, worlds: ['hp'], keywords: ['snatcher', 'bounty', 'smuggler', 'tracker', 'scavenger'], hp: 28, ac: 13, atk: '+5 (1d8+3)', dmg: '1d8+3 force', speed: 30, row: 'front', xp: 200, gold: [12, 30], traits: ['ambush'], loot: ['Tarnished Galleon Pouch', 'Worn Cloak'], introVerb: 'grins through crooked teeth while circling closer with wand drawn', attackVerb: 'fires a harsh stinging hex from the hip', defeatVerb: 'trips hard over its coat and lies motionless' },
  { id: 'ministry_auror_hunter', name: 'Ministry Auror-Hunter', category: 'human', role: 'caster', tier: 3, worlds: ['hp'], keywords: ['auror', 'ministry', 'enforcer', 'mage hunter', 'inquisitor', 'wizard'], hp: 54, ac: 15, atk: '+7 (2d6+4)', dmg: '2d6+4 force', speed: 30, row: 'back', xp: 850, gold: [25, 65], traits: ['caster', 'tactical'], loot: ['Brass Spell-Compass', 'Enchanted Badge'], introVerb: 'plants a steady boot and raises a shield-warded wand', attackVerb: 'unleashes a crisp bolt of stunning force', defeatVerb: 'crashes back beneath a dying burst of blue sparks' },
  { id: 'cursed_artifact_smuggler', name: 'Cursed-Artifact Smuggler', category: 'human', role: 'skirmisher', tier: 1, worlds: ['hp', 'kk'], keywords: ['smuggler', 'borgin', 'burkes', 'fence', 'dealer', 'peddler'], hp: 18, ac: 12, atk: '+4 (1d6+2)', dmg: '1d6+2 necrotic', speed: 30, row: 'back', xp: 75, gold: [10, 26], traits: ['cunning'], loot: ['Curios Tin', 'Dusty Relic'], introVerb: 'clutches a wrapped parcel and whips a jittery hex across the room', attackVerb: 'hurls a crackling trinket of spiteful hex-fire', defeatVerb: 'sprawls amidst spilled oddities and smoke' },
  { id: 'rogue_potions_alchemist', name: 'Rogue Potions Alchemist', category: 'human', role: 'caster', tier: 2, worlds: ['hp', 'lotr'], keywords: ['alchemist', 'potions', 'apothecary', 'brewer', 'chemist'], hp: 26, ac: 12, atk: '+5 (2d4+3)', dmg: '2d4+3 acid', speed: 30, row: 'back', xp: 200, gold: [14, 34], traits: ['caster'], loot: ['Fizzing Vial', 'Glass Stopper'], introVerb: 'uncorks a smoking flask with wide, manic eyes', attackVerb: 'lobs a searing splash of stinging brew', defeatVerb: 'falls into a cloud of sour green vapor' },

  // Kingdom Keepers (KK) — 5
  { id: 'park_security_enforcer', name: 'Park Security Enforcer', category: 'human', role: 'soldier', tier: 1, worlds: ['kk'], keywords: ['security', 'guard', 'night watch', 'staff', 'cast member', 'officer'], hp: 20, ac: 13, atk: '+4 (1d6+2)', dmg: '1d6+2 bludgeoning', speed: 30, row: 'front', xp: 75, gold: [6, 18], traits: ['formation'], loot: ['Heavy Flashlight Baton', 'Keycard Lanyard'], introVerb: 'flicks on a blinding beam and steps out into the corridor', attackVerb: 'swings a heavy steel baton straight toward you', defeatVerb: 'tumbles down as the flashlight rolls spinning away' },
  { id: 'overtaker_operative', name: 'Overtaker Operative', category: 'human', role: 'skirmisher', tier: 2, worlds: ['kk'], keywords: ['overtaker', 'maleficent', 'jafar', 'cruella', 'villain', 'operative', 'agent'], hp: 36, ac: 14, atk: '+5 (1d8+3)', dmg: '1d8+3 necrotic', speed: 35, row: 'front', xp: 300, gold: [12, 32], traits: ['shadow'], loot: ['Encoded Access Chip', 'Obsidian Pin'], introVerb: 'steps out from behind a glittering facade with an icy grin', attackVerb: 'lashes out with a crackling arc of stolen power', defeatVerb: 'flickers out of focus and collapses on the pavement' },
  { id: 'hijacked_drone_tech', name: 'Hijacked Maintenance Tech', category: 'human', role: 'marksman', tier: 2, worlds: ['kk', 'hg'], keywords: ['tech', 'mechanic', 'engineer', 'operator', 'hacker', 'technician'], hp: 28, ac: 13, atk: '+5 (1d8+2)', dmg: '1d8+2 lightning', speed: 30, row: 'back', xp: 200, gold: [10, 28], traits: ['ranged'], loot: ['Spool of Copper Wire', 'Diagnostic Pad'], introVerb: 'raises a sparking tool rig beneath humming floodlights', attackVerb: 'discharges a jagged snap of blue static', defeatVerb: 'falls beside a fizzing, blackened pack' },
  { id: 'cloaked_saboteur', name: 'Cloaked Saboteur', category: 'human', role: 'skirmisher', tier: 3, worlds: ['kk', 'hp'], keywords: ['saboteur', 'infiltrator', 'shadow', 'phantom', 'stalker'], hp: 44, ac: 15, atk: '+6 (2d6+3)', dmg: '2d6+3 piercing', speed: 35, row: 'front', xp: 550, gold: [20, 50], traits: ['ambush'], loot: ['Silent Grappling Reel', 'Black Gloves'], introVerb: 'drops silently off the catwalk into the neon gloom', attackVerb: 'strikes fast and slips back toward the dark', defeatVerb: 'hits the tile with a muffled clatter of gear' },
  { id: 'shadow_corrupted_captain', name: 'Shadow-Corrupted Captain', category: 'human', role: 'boss', tier: 4, worlds: ['kk'], keywords: ['overtaker leader', 'dark captain', 'hologram king', 'warden', 'boss'], hp: 98, ac: 17, atk: '+8 (2d8+5)', dmg: '2d8+5 necrotic', speed: 30, row: 'front', xp: 2600, gold: [55, 130], traits: ['boss', 'shadow'], loot: ['Fractured DHI Prism', 'Master Park Key'], introVerb: 'towers beneath flickering spotlights as dark static crackles around it', attackVerb: 'drives a crushing shock-arc straight across the plaza', defeatVerb: 'shatters into a fading storm of glowing blue pixels' },

  // The Hunger Games (HG) — 6
  { id: 'career_tribute', name: 'Career Tribute', category: 'human', role: 'soldier', tier: 2, worlds: ['hg'], keywords: ['career', 'tribute', 'cato', 'clove', 'district 1', 'district 2', 'district 4', 'gladiator'], hp: 34, ac: 14, atk: '+5 (1d8+3)', dmg: '1d8+3 slashing', speed: 30, row: 'front', xp: 250, gold: [8, 22], traits: ['tactical'], loot: ['Arena Survival Knife', 'Sponsor Bandage'], introVerb: 'steps clear of the Cornucopia with cold, trained eyes', attackVerb: 'lunges with brutal arena speed and steel', defeatVerb: 'collapses silently onto the blood-dark earth' },
  { id: 'district_tracker', name: 'District Tracker', category: 'human', role: 'marksman', tier: 1, worlds: ['hg'], keywords: ['district', 'hunter', 'survivor', 'sling', 'trapper'], hp: 18, ac: 13, atk: '+4 (1d8+2)', dmg: '1d8+2 piercing', speed: 35, row: 'back', xp: 75, gold: [4, 14], traits: ['ranged'], loot: ['Coiled Snare Wire', 'Water Flask'], introVerb: 'kneels motionless in the brush with weapon leveled', attackVerb: 'fires a sharp, desperate shot through the leaves', defeatVerb: 'slumps back into the ferns without a sound' },
  { id: 'peacekeeper_trooper', name: 'Peacekeeper Trooper', category: 'human', role: 'soldier', tier: 2, worlds: ['hg'], keywords: ['peacekeeper', 'trooper', 'capitol', 'enforcer', 'white armor'], hp: 32, ac: 15, atk: '+5 (1d8+3)', dmg: '1d8+3 piercing', speed: 30, row: 'front', xp: 225, gold: [10, 26], traits: ['armored'], loot: ['Standard Baton', 'Ration Tin'], introVerb: 'advances behind white-plated armor in clipped step', attackVerb: 'drives forward with crisp, unforgiving force', defeatVerb: 'crashes down in a clatter of white plating' },
  { id: 'arena_trapper', name: 'Arena Trapper', category: 'human', role: 'skirmisher', tier: 2, worlds: ['hg', 'got'], keywords: ['trapper', 'ambusher', 'sapper', 'miner', 'saboteur'], hp: 24, ac: 13, atk: '+5 (1d6+3)', dmg: '1d6+3 piercing', speed: 30, row: 'back', xp: 175, gold: [6, 18], traits: ['ambush'], loot: ['Tripwire Spool', 'Flint Striker'], introVerb: 'smiles grimly from the trees, cord wrapped around its fist', attackVerb: 'springs a biting strike out of the undergrowth', defeatVerb: 'tumbles forward into its own tangled snare' },
  { id: 'capitol_riot_enforcer', name: 'Capitol Riot-Enforcer', category: 'human', role: 'brute', tier: 3, worlds: ['hg'], keywords: ['riot', 'heavy', 'shock', 'guard', 'capitol elite'], hp: 56, ac: 16, atk: '+6 (2d6+4)', dmg: '2d6+4 bludgeoning', speed: 25, row: 'front', xp: 550, gold: [18, 44], traits: ['armored'], loot: ['Reinforced Riot Shield', 'Emergency Medkit'], introVerb: 'locks a towering riot shield into place and presses ahead', attackVerb: 'slams forward with jarring mechanical weight', defeatVerb: 'topples backward with a heavy metallic crash' },
  { id: 'arena_champion', name: 'Arena Champion', category: 'human', role: 'boss', tier: 4, worlds: ['hg'], keywords: ['victor', 'champion', 'finalist', 'alpha', 'gladiator'], hp: 96, ac: 16, atk: '+8 (2d8+5)', dmg: '2d8+5 slashing', speed: 35, row: 'front', xp: 2400, gold: [40, 100], traits: ['boss', 'tactical'], loot: ['Golden Mockingjay Pin', 'Carbon-Edge Blade'], introVerb: 'circles you steadily, every movement sharpened by survival', attackVerb: 'strikes with fierce, relentless precision', defeatVerb: 'drops at last beneath the echoing hush of the arena' },

  // === ANIMAL / BEAST / CREATURE ARCHETYPES (19) ===
  // Middle-earth (LotR) — 5
  { id: 'warg_stalker', name: 'Warg Stalker', category: 'animal', role: 'predator', tier: 2, worlds: ['lotr'], keywords: ['warg', 'wolf', 'hound', 'lupine', 'pack'], hp: 32, ac: 13, atk: '+5 (2d6+3)', dmg: '2d6+3 piercing', speed: 50, row: 'front', xp: 200, gold: [0, 6], traits: ['fast', 'pack'], loot: ['Coarse Warg Pelt', 'Jagged Canine'], introVerb: 'pads low across the stone, yellow eyes gleaming with malice', attackVerb: 'leaps forward in a snapping lunge for the throat', defeatVerb: 'rolls heavily in a snarling heap and lies still' },
  { id: 'giant_spider', name: 'Giant Spider', category: 'animal', role: 'predator', tier: 2, worlds: ['lotr', 'hp'], keywords: ['spider', 'shelob', 'mirkwood', 'aragog', 'arachnid', 'weaver'], hp: 34, ac: 14, atk: '+5 (1d8+3)', dmg: '1d8+3 piercing', speed: 30, row: 'front', xp: 250, gold: [2, 10], traits: ['venom', 'climb'], loot: ['Sticky Silk Gland', 'Venom Sac'], introVerb: 'descends on silent legs from the shrouded canopy above', attackVerb: 'jabs glistening black fangs straight through cloth and leather', defeatVerb: 'curls its spindly legs tight in silent stillness' },
  { id: 'fell_bat_swarm', name: 'Fell-Bat Swarm', category: 'animal', role: 'swarm', tier: 1, worlds: ['lotr', 'hp'], keywords: ['bat', 'bats', 'swarm', 'crebain', 'flock', 'ravens'], hp: 22, ac: 12, atk: '+4 (2d4+1)', dmg: '2d4+1 slashing', speed: 35, row: 'back', xp: 100, gold: [0, 4], traits: ['flying', 'swarm'], loot: ['Glossy Black Feather'], introVerb: 'explodes downward in a screeching whirl of beating wings', attackVerb: 'slashes past in a frantic cloud of claws and teeth', defeatVerb: 'scatters wildly into the dark rafters' },
  { id: 'cave_bear', name: 'Cave Bear', category: 'animal', role: 'brute', tier: 3, worlds: ['lotr', 'got'], keywords: ['bear', 'grizzly', 'beast', 'brute', 'beorn'], hp: 62, ac: 13, atk: '+7 (2d8+4)', dmg: '2d8+4 slashing', speed: 40, row: 'front', xp: 600, gold: [0, 8], traits: ['brute'], loot: ['Heavy Bear Hide', 'Curved Claws'], introVerb: 'rears inside the narrow pass, thunder rolling from its throat', attackVerb: 'sweeps an enormous paw across the front line', defeatVerb: 'slumps heavily against the rock face with a fading groan' },
  { id: 'mountain_wyrm', name: 'Mountain Wyrm', category: 'animal', role: 'boss', tier: 4, worlds: ['lotr', 'got'], keywords: ['wyrm', 'drake', 'serpent', 'worm', 'cold-drake', 'beast'], hp: 118, ac: 16, atk: '+8 (2d10+5)', dmg: '2d10+5 piercing', speed: 35, row: 'front', xp: 2800, gold: [40, 120], traits: ['boss', 'armored'], loot: ['Thick Wyrm Scale', 'Shattered Horn'], introVerb: 'coils out of the fissure, pale scales grating across cold rock', attackVerb: 'strikes forward like a collapsing timber beam', defeatVerb: 'thrashes once against the gravel before falling silent' },

  // Westeros (GoT) — 4
  { id: 'direwolf', name: 'Direwolf', category: 'animal', role: 'predator', tier: 2, worlds: ['got'], keywords: ['direwolf', 'nymeria', 'grey wind', 'ghost', 'summer', 'shaggydog', 'wolf'], hp: 38, ac: 14, atk: '+5 (2d6+3)', dmg: '2d6+3 piercing', speed: 50, row: 'front', xp: 250, gold: [0, 4], traits: ['fast', 'pack'], loot: ['Silvered Dire Fur'], introVerb: 'steps smoothly into the clearing, jaws parted in silent warning', attackVerb: 'charges straight in with crushing jaws', defeatVerb: 'drops sideways into the snow, flanks heaving once' },
  { id: 'shadowcat', name: 'Shadowcat', category: 'animal', role: 'predator', tier: 2, worlds: ['got'], keywords: ['shadowcat', 'panther', 'cat', 'cougar', 'lynx', 'vale'], hp: 30, ac: 14, atk: '+5 (1d10+3)', dmg: '1d10+3 slashing', speed: 45, row: 'front', xp: 200, gold: [0, 4], traits: ['ambush', 'fast'], loot: ['Striped Shadow Pelt'], introVerb: 'uncoils from a high ledge without a single pebble falling', attackVerb: 'pounces in a blur of dark striped fur and claws', defeatVerb: 'tumbles slack onto the rocky ledge' },
  { id: 'wild_boar', name: 'Wild Boar', category: 'animal', role: 'brute', tier: 1, worlds: ['got', 'lotr'], keywords: ['boar', 'pig', 'tusk', 'hog', 'charger', 'kingswood'], hp: 20, ac: 12, atk: '+4 (1d6+2)', dmg: '1d6+2 piercing', speed: 40, row: 'front', xp: 75, gold: [0, 2], traits: ['charge'], loot: ['Curved Ivory Tusk'], introVerb: 'lowers coarse tusks and paws the dirt furiously', attackVerb: 'barrels headlong across the clearing', defeatVerb: 'skids hard onto its side with a breathless grunt' },
  { id: 'armored_warhorse', name: 'Armored Warhorse', category: 'animal', role: 'mount', tier: 2, worlds: ['got', 'lotr'], keywords: ['horse', 'warhorse', 'stallion', 'steed', 'destrier', 'charger'], hp: 36, ac: 14, atk: '+6 (2d6+4)', dmg: '2d6+4 bludgeoning', speed: 50, row: 'front', xp: 200, gold: [0, 10], traits: ['charge'], loot: ['Iron Horseshoe', 'Leather Barding'], introVerb: 'rears high with iron-shod hooves striking sparks off stone', attackVerb: 'drives forward with thunderous trampling weight', defeatVerb: 'stumbles hard to its knees and falls breathless' },

  // Wizarding World (HP) — 4
  { id: 'blast_ended_skrewt', name: 'Blast-Ended Skrewt', category: 'animal', role: 'brute', tier: 3, worlds: ['hp'], keywords: ['skrewt', 'crab', 'scorpion', 'fire', 'chitin'], hp: 48, ac: 15, atk: '+6 (2d6+3)', dmg: '2d6+3 fire', speed: 30, row: 'front', xp: 500, gold: [0, 8], traits: ['armored', 'fire'], loot: ['Scorched Carapace Shard'], introVerb: 'clicks forward on pale armor, sparks popping from its tail', attackVerb: 'whips a blasting jet of flame straight across the floor', defeatVerb: 'flips over with a final sputtering hiss of smoke' },
  { id: 'acromantula_broodling', name: 'Acromantula Broodling', category: 'animal', role: 'predator', tier: 2, worlds: ['hp'], keywords: ['acromantula', 'spider', 'broodling', 'forbidden forest'], hp: 30, ac: 13, atk: '+5 (1d8+3)', dmg: '1d8+3 piercing', speed: 35, row: 'front', xp: 225, gold: [0, 6], traits: ['venom'], loot: ['Venom Vial'], introVerb: 'scuttles rapidly over fallen leaves, clicking menacingly', attackVerb: 'snaps forward with glistening black pincers', defeatVerb: 'folds silent beneath the mossy undergrowth' },
  { id: 'fierce_hippogriff', name: 'Fierce Hippogriff', category: 'animal', role: 'predator', tier: 3, worlds: ['hp'], keywords: ['hippogriff', 'buckbeak', 'griffin', 'eagle', 'winged'], hp: 58, ac: 14, atk: '+7 (2d8+4)', dmg: '2d8+4 slashing', speed: 50, row: 'front', xp: 650, gold: [0, 10], traits: ['flying', 'fast'], loot: ['Iron-Grey Plume'], introVerb: 'flares massive grey wings and stamps sharp talons across the turf', attackVerb: 'sweeps downward with beak and razor-sharp claws', defeatVerb: 'drops heavily onto folded wings, stunned and spent' },
  { id: 'rogue_chimera_hound', name: 'Rogue Chimera-Hound', category: 'animal', role: 'boss', tier: 4, worlds: ['hp'], keywords: ['fluffy', 'cerberus', 'three-headed', 'hound', 'chimera', 'hellhound'], hp: 108, ac: 15, atk: '+8 (2d8+5)', dmg: '2d8+5 piercing', speed: 40, row: 'front', xp: 2500, gold: [20, 60], traits: ['boss', 'multihead'], loot: ['Heavy Brass Chain Link'], introVerb: 'snarls across multiple gaping jaws, shaking the floorboards', attackVerb: 'snaps savagely from two sides at once', defeatVerb: 'slumps heavily into uneasy, snoring collapse' },

  // Kingdom Keepers (KK) — 3
  { id: 'rogue_animatronic_hound', name: 'Rogue Animatronic Hound', category: 'animal', role: 'predator', tier: 2, worlds: ['kk'], keywords: ['animatronic', 'robot', 'mech', 'hound', 'dog', 'machine', 'metal'], hp: 34, ac: 15, atk: '+5 (1d8+3)', dmg: '1d8+3 slashing', speed: 40, row: 'front', xp: 250, gold: [4, 14], traits: ['armored', 'construct'], loot: ['Servo Coil', 'Cracked Optic Lens'], introVerb: 'whirs awake with glowing red eyes and snapping steel jaws', attackVerb: 'lunges stiffly with motorized chrome fangs', defeatVerb: 'sparks loudly and locks up across the floor' },
  { id: 'lagoon_gator', name: 'Lagoon Gator', category: 'animal', role: 'brute', tier: 2, worlds: ['kk', 'hg'], keywords: ['gator', 'alligator', 'crocodile', 'reptile', 'swamp', 'river'], hp: 40, ac: 14, atk: '+5 (2d6+3)', dmg: '2d6+3 piercing', speed: 30, row: 'front', xp: 250, gold: [0, 4], traits: ['armored', 'ambush'], loot: ['Ridged Hide Scale'], introVerb: 'breaks the dark waterline with a silent ripple of armored back', attackVerb: 'whips upward with bone-crushing snapping jaws', defeatVerb: 'slips limp back beneath the dark surface' },
  { id: 'tunnel_rat_pack', name: 'Tunnel Rat-Pack', category: 'animal', role: 'swarm', tier: 1, worlds: ['kk', 'got'], keywords: ['rat', 'rats', 'swarm', 'rodent', 'sewer', 'tunnel'], hp: 18, ac: 11, atk: '+3 (2d4)', dmg: '2d4 piercing', speed: 30, row: 'front', xp: 60, gold: [0, 4], traits: ['swarm'], loot: ['Rusty Washer'], introVerb: 'spills out of a dark grate in a chittering grey tide', attackVerb: 'swarms around your boots in a flurry of sharp bites', defeatVerb: 'bolts back into the cracks beneath the wall' },

  // The Hunger Games (HG) — 3
  { id: 'tracker_jacker_swarm', name: 'Tracker Jacker Swarm', category: 'animal', role: 'swarm', tier: 2, worlds: ['hg'], keywords: ['tracker jacker', 'wasp', 'bee', 'hornet', 'swarm', 'hive', 'venom'], hp: 24, ac: 13, atk: '+5 (2d4+2)', dmg: '2d4+2 poison', speed: 40, row: 'back', xp: 200, gold: [0, 4], traits: ['flying', 'venom', 'swarm'], loot: ['Paper Nest Fragment'], introVerb: 'erupts from a hanging paper nest in a furious golden drone', attackVerb: 'stings fiercely with burning, hallucination-laced venom', defeatVerb: 'disperses in frantic drifting eddies through the trees' },
  { id: 'arena_muttation_wolf', name: 'Arena Muttation Wolf', category: 'animal', role: 'predator', tier: 3, worlds: ['hg'], keywords: ['mutt', 'muttation', 'wolf', 'hound', 'capitol beast'], hp: 48, ac: 14, atk: '+6 (2d6+4)', dmg: '2d6+4 piercing', speed: 45, row: 'front', xp: 550, gold: [0, 6], traits: ['fast', 'pack'], loot: ['Unnatural Silver Claw'], introVerb: 'bounds into view with eerie human-like eyes gleaming coldly', attackVerb: 'leaps for the throat with engineered, relentless jaws', defeatVerb: 'crashes down in a limp sprawl of matted fur' },
  { id: 'capitol_venom_viper', name: 'Capitol Venom Viper', category: 'animal', role: 'predator', tier: 1, worlds: ['hg', 'hp'], keywords: ['snake', 'viper', 'serpent', 'basilisk', 'nagini', 'cobra', 'adder'], hp: 16, ac: 13, atk: '+4 (1d6+2)', dmg: '1d6+2 poison', speed: 30, row: 'front', xp: 75, gold: [0, 4], traits: ['venom', 'ambush'], loot: ['Shed Emerald Skin'], introVerb: 'coils tightly beneath fallen leaves, hood flaring wide', attackVerb: 'strikes forward like a snapping whip of fangs', defeatVerb: 'uncoils lifelessly across the moss' }
];

/**
 * Smart enemy template resolver:
 *   Priority 1: Exact or normalized match inside BESTIARY
 *   Priority 2: Best keyword/novel match inside ENEMY_ARCHETYPES (keeps custom display name!)
 *   Priority 3: Graceful level-scaled fallback archetype (never flat/weak)
 */
const parseMobPhrase = (rawName = '') => {
  const text = String(rawName || '').trim();
  const lower = text.toLowerCase();
  const numMatch = lower.match(/^(\d{1,2})\s+(.+)$/);
  if (numMatch) {
    const n = Math.max(2, Math.min(20, Number(numMatch[1])));
    const rest = numMatch[2].replace(/s$/, '');
    const isSwarm = /rat|bat|spider|wasp|bee|hornet|snake|jacker|insect|crow|raven/.test(rest);
    return { count: n, unitType: isSwarm ? 'swarm' : n >= 8 ? 'army' : 'mob', baseName: rest };
  }
  const mobWord = lower.match(/^(?:a\s+)?(swarm|pack|mob|squad|band|warband|horde|vanguard|platoon|company|host|army)\s+(?:of\s+)?(.+)$/);
  if (mobWord) {
    const kw = mobWord[1];
    const unitType = (kw === 'swarm' || kw === 'pack') ? 'swarm' : (kw === 'army' || kw === 'host' || kw === 'vanguard' || kw === 'company') ? 'army' : 'mob';
    const count = unitType === 'army' ? 10 : unitType === 'swarm' ? 8 : 6;
    return { count, unitType, baseName: mobWord[2].replace(/s$/, '') };
  }
  const tailWord = lower.match(/^(.+?)\s+(swarm|pack|mob|squad|warband|horde|vanguard|army)$/);
  if (tailWord) {
    const kw = tailWord[2];
    const unitType = (kw === 'swarm' || kw === 'pack') ? 'swarm' : (kw === 'army' || kw === 'vanguard') ? 'army' : 'mob';
    const count = unitType === 'army' ? 10 : unitType === 'swarm' ? 8 : 6;
    return { count, unitType, baseName: tailWord[1].replace(/s$/, '') };
  }
  return { count: 1, unitType: 'single', baseName: lower };
};

const getLiveMobCount = (unit) => {
  if (!unit) return 0;
  if ((unit.hp ?? 0) <= 0) return 0;
  if ((unit.maxCount || 1) > 1 && (unit.hpPerUnit || 0) > 0) {
    return Math.max(1, Math.min(unit.maxCount, Math.ceil(unit.hp / unit.hpPerUnit)));
  }
  return 1;
};

/**
 * Splits large companion parties into:
 *   - Inner Circle (up to innerLimit named companions with individual turns & cards)
 *   - Allied Squad (overflow companions bundled into 1 collective draggable unit)
 */
const partitionAlliedCompany = (rawCompanions = [], innerLimit = 3, companyName = 'Allied Company') => {
  const list = Array.isArray(rawCompanions) ? rawCompanions : [];
  const explicitSquad = list.find((c) => c && c.unitType === 'allied_squad');
  if (explicitSquad) {
    const innerCircle = list.filter((c) => c && c.unitType !== 'allied_squad');
    return { innerCircle, alliedSquad: explicitSquad, combatList: [...innerCircle, explicitSquad] };
  }
  if (list.length <= innerLimit) {
    return { innerCircle: list, alliedSquad: null, combatList: list };
  }
  const innerCircle = list.slice(0, innerLimit);
  const overflow = list.slice(innerLimit);
  const avgLevel = Math.max(1, Math.round(overflow.reduce((s, c) => s + (c.level || 1), 0) / overflow.length));
  const hpPerUnit = Math.max(8, Math.round(overflow.reduce((s, c) => s + (c.maxHp || c.hp || 18), 0) / overflow.length * 0.55));
  const maxCount = overflow.length;
  const totalHp = hpPerUnit * maxCount;
  const alliedSquad = {
    id: 'allied-squad',
    name: companyName,
    role: 'Allied Company',
    archetype: 'Tank',
    unitType: 'allied_squad',
    members: overflow,
    count: maxCount,
    maxCount,
    hpPerUnit,
    hp: totalHp,
    maxHp: totalHp,
    ac: 14,
    level: avgLevel,
    stats: { str: 14, dex: 12, con: 14, int: 10, wis: 10, cha: 10 },
    gear: [{ name: 'Company Steel', category: 'Weapon', equipped: true, dmg: '1d8 slashing' }],
    stance: 'Protect Hero'
  };
  return { innerCircle, alliedSquad, combatList: [...innerCircle, alliedSquad] };
};

const HOBBIT_DWARF_COMPANY_NAMES = [
  'Balin', 'Dwalin', 'Kili', 'Fili', 'Dori', 'Nori',
  'Ori', 'Oin', 'Gloin', 'Bifur', 'Bofur', 'Bombur'
];

const shouldIncludeHobbitDwarfCompany = (campObj) => {
  if (!campObj) return false;
  if (campObj.worldId !== 'lotr' || String(campObj.title || '').trim() !== 'The Hobbit') return false;
  const comps = Array.isArray(campObj.companions) ? campObj.companions : [];
  if (comps.some(c => c && c.unitType === 'allied_squad')) return false;
  const hasCoreParty = comps.some(c => {
    const nm = (typeof c === 'string' ? c : (c?.name || '')).toLowerCase();
    return nm.includes('thorin') || nm.includes('bilbo') || nm.includes('gandalf');
  });
  const recentText = (campObj.messages || []).slice(-6).map(m => String(m?.text || '')).join(' ').toLowerCase();
  const proseMentionsDwarves = /\b(?:thorin(?:'s|’s)?\s+company|company\s+of\s+dwarves|the\s+dwarves|remaining\s+dwarves|dwarven\s+company)\b/i.test(recentText);
  return hasCoreParty || proseMentionsDwarves;
};

const ensureAlliedCompanySquad = (rawCompanions = [], campObj = null) => {
  const isHobbit = campObj?.worldId === 'lotr' && String(campObj?.title || '').trim() === 'The Hobbit';
  const companyLabel = isHobbit ? 'Company of Dwarves' : 'Allied Company';
  const partitioned = partitionAlliedCompany(rawCompanions, 3, companyLabel);
  if (partitioned.alliedSquad) return partitioned;
  if (!shouldIncludeHobbitDwarfCompany(campObj)) return partitioned;

  const innerKeys = new Set(partitioned.innerCircle.map(c => getCanonicalCompanionKey(typeof c === 'string' ? c : (c?.name || ''))));
  const members = HOBBIT_DWARF_COMPANY_NAMES
    .filter(n => !innerKeys.has(getCanonicalCompanionKey(n)))
    .map((n, i) => ({
      id: `dwarf-${i + 1}`,
      name: n,
      role: 'Thorin’s Company',
      archetype: 'Tank',
      level: Math.max(1, Number(campObj?.character?.level) || 1),
      hp: 18,
      maxHp: 18
    }));
  if (members.length === 0) return partitioned;

  const avgLevel = Math.max(1, Number(campObj?.character?.level) || 1);
  const hpPerUnit = 8;
  const maxCount = members.length;
  const totalHp = hpPerUnit * maxCount;
  const alliedSquad = {
    id: 'allied-squad',
    name: companyLabel,
    role: 'Thorin’s Company',
    archetype: 'Tank',
    unitType: 'allied_squad',
    members,
    count: maxCount,
    maxCount,
    hpPerUnit,
    hp: totalHp,
    maxHp: totalHp,
    ac: 14,
    level: avgLevel,
    stats: { str: 14, dex: 11, con: 14, int: 10, wis: 10, cha: 10 },
    gear: [{ name: 'Dwarven Axes & Shields', category: 'Weapon', equipped: true, dmg: '1d8 slashing' }],
    stance: 'Protect Hero'
  };
  return {
    innerCircle: partitioned.innerCircle,
    alliedSquad,
    combatList: [...partitioned.innerCircle, alliedSquad]
  };
};

const resolveEnemyTemplate = (rawName, options = {}) => {
  const { heroLevel = 1, world = null, bestiary = BESTIARY } = options || {};
  const cleanName = String(rawName || 'Unknown Foe').trim() || 'Unknown Foe';
  const mobInfo = parseMobPhrase(cleanName);
  const needle = (mobInfo.count > 1 ? mobInfo.baseName : cleanName).toLowerCase();

  // Priority 1: Dedicated BESTIARY match (exact name first, then longest substring match)
  const exactBestiary = (bestiary || []).find((b) => b.name.toLowerCase() === needle)
    || (bestiary || [])
      .filter((b) => needle.includes(b.name.toLowerCase()) || b.name.toLowerCase().includes(needle))
      .sort((a, b) => b.name.length - a.name.length)[0];
  if (exactBestiary && mobInfo.count === 1) {
    return { ...exactBestiary, name: cleanName, count: 1, maxCount: 1, unitType: 'single', hpPerUnit: exactBestiary.hp, source: 'bestiary' };
  }

  // Detect boss/rank keywords so unseen bosses NEVER fall back to weak minion stats
  const isBossRankName = /\b(great|king|queen|chieftain|chief|captain|boss|lord|overlord|elder|alpha|dragon|wyrm|general|master|giant|brute|matriarch|patriarch|monarch|emperor|empress|warlord|champion|commander|prince|princess)\b/i.test(needle);

  // Priority 2: Best keyword + active novel match across ENEMY_ARCHETYPES
  let bestArch = null;
  let bestScore = 0;
  const words = needle.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  for (const arch of ENEMY_ARCHETYPES) {
    let score = 0;
    if (arch.name.toLowerCase() === needle) score += 10;
    for (const kw of (arch.keywords || [])) {
      if (needle.includes(kw)) score += 3;
      else if (words.some((w) => kw.includes(w) || w.includes(kw))) score += 1;
    }
    if (score > 0 && world && Array.isArray(arch.worlds) && arch.worlds.includes(world)) {
      score += 1.5;
    }
    if (score > bestScore) {
      bestScore = score;
      bestArch = arch;
    }
  }

  // Priority 3: Smart boss/level-scaled fallback (never drop a boss down to Brigand Footpad)
  const defaultBossBase = {
    name: cleanName,
    tier: 3,
    ac: 15,
    hp: 72,
    atk: '+7 (2d6+4)',
    dmg: '2d6+4 slashing',
    speed: 30,
    row: 'front',
    xp: 900,
    gold: [40, 100],
    traits: ['boss'],
    loot: ['Warlord Greatblade', 'Crude Gold Torque']
  };
  const chosen = bestArch || (isBossRankName ? defaultBossBase : ENEMY_ARCHETYPES[0]);
  const targetTier = heroLevel >= 9 ? 4 : heroLevel >= 5 ? 3 : heroLevel >= 3 ? 2 : 1;
  const baseTier = chosen.tier || 1;
  const promoteBoss = isBossRankName && mobInfo.count === 1;
  const effectiveTier = promoteBoss ? Math.min(4, Math.max(baseTier + 1, targetTier)) : baseTier;
  const tierDiff = Math.max(targetTier, effectiveTier) - baseTier;
  let scaleHp = tierDiff > 0 ? Math.round(chosen.hp * (1 + tierDiff * 0.35)) : chosen.hp;
  const atkMatch = String(chosen.atk || '+4 (1d6+2)').match(/^\+?(-?\d+)\s*(\(.*\))?$/);
  const baseHit = atkMatch ? Number(atkMatch[1]) : 4;
  const dmgPart = atkMatch && atkMatch[2] ? ` ${atkMatch[2]}` : '';
  let scaledHit = baseHit + (tierDiff > 0 ? tierDiff : 0);
  let scaledAc = chosen.ac || 13;
  let scaledXp = Math.max(25, Math.round((chosen.xp || 50) * (tierDiff > 0 ? 1 + tierDiff * 0.4 : 1)));
  let scaledGold = Array.isArray(chosen.gold) ? [...chosen.gold] : [6, 16];
  let traits = Array.isArray(chosen.traits) ? [...chosen.traits] : [];

  if (promoteBoss) {
    scaleHp = Math.max(60, Math.round(Math.max(chosen.hp, 32) * 1.85));
    scaledHit = Math.max(6, scaledHit + 2);
    scaledAc = Math.min(19, Math.max(14, scaledAc + 1));
    scaledXp = Math.max(600, Math.round(scaledXp * 2.4));
    scaledGold = [Math.round(scaledGold[0] * 2.5), Math.round(scaledGold[1] * 2.5)];
    if (!traits.includes('boss')) traits.push('boss');
  }

  if (mobInfo.count > 1) {
    const unitSource = exactBestiary || chosen;
    const perUnitHp = Math.max(2, Math.min(8, Math.round((unitSource.hp || 12) / (mobInfo.unitType === 'swarm' ? 4 : 3))));
    const totalHp = perUnitHp * mobInfo.count;
    return {
      ...unitSource,
      name: cleanName,
      count: mobInfo.count,
      maxCount: mobInfo.count,
      unitType: mobInfo.unitType,
      hpPerUnit: perUnitHp,
      hp: totalHp,
      maxHp: totalHp,
      atk: `+${Math.max(3, scaledHit)}${dmgPart}`,
      xp: Math.max(40, Math.round((unitSource.xp || 50) * Math.min(4, mobInfo.count * 0.45))),
      source: exactBestiary ? 'bestiary_mob' : bestArch ? 'archetype_mob' : 'fallback_mob'
    };
  }

  return {
    ...chosen,
    name: cleanName,
    tier: effectiveTier,
    ac: scaledAc,
    traits,
    gold: scaledGold,
    count: 1,
    maxCount: 1,
    unitType: 'single',
    hpPerUnit: Math.max(8, scaleHp),
    hp: Math.max(8, scaleHp),
    maxHp: Math.max(8, scaleHp),
    atk: `+${scaledHit}${dmgPart}`,
    xp: scaledXp,
    ...(promoteBoss ? { isBoss: true } : {}),
    source: bestArch ? (promoteBoss ? 'archetype_boss' : 'archetype') : (promoteBoss ? 'boss_fallback' : 'fallback')
  };
};

const computeEncounterRewards = (allFoes = [], opts = {}) => {
  const { worldId = '', heroLevel = 1 } = opts || {};
  let xp = 0;
  let gold = 0;
  let enemyMaxTier = 1;
  let hasBoss = false;
  const lootPool = [];
  allFoes.forEach((foe, idx) => {
    const entry = resolveEnemyTemplate(foe?.name, { heroLevel, world: worldId }) || findBestiaryEntry(foe?.name);
    if (entry) {
      xp += entry.xp || 50;
      const eTier = Math.max(1, Math.min(4, Number(entry.tier) || 1));
      enemyMaxTier = Math.max(enemyMaxTier, eTier);
      if (entry.isBoss || (Array.isArray(entry.traits) && entry.traits.includes('boss')) || eTier >= 4) {
        hasBoss = true;
      }
      const [minG, maxG] = Array.isArray(entry.gold) ? entry.gold : [4, 12];
      gold += minG + Math.floor(Math.random() * Math.max(1, maxG - minG + 1));
      if (Array.isArray(entry.loot) && entry.loot.length > 0 && (idx % 2 === 0 || entry.isBoss || (Array.isArray(entry.traits) && entry.traits.includes('boss')))) {
        lootPool.push(entry.loot[Math.floor(Math.random() * entry.loot.length)]);
      }
    } else {
      xp += 50;
      gold += 8;
    }
  });
  // Drive thematic drop rarity strictly from defeated enemies' own tier (NOT player level!)
  const desiredCount = hasBoss ? 3 : 2;
  if (typeof pickThematicDrops === 'function' && lootPool.length < desiredCount) {
    const extra = pickThematicDrops({ worldId, tier: enemyMaxTier, count: desiredCount - lootPool.length, exclude: lootPool, isBoss: hasBoss && enemyMaxTier >= 4 });
    lootPool.push(...extra);
  }
  return { xp, gold, loot: [...new Set(lootPool)].slice(0, 3) };
};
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
const LAST_CHAR_TEMPLATE_KEY = 'phoenix_dnd_last_char_template_v1';

const DEFAULT_BUILDER_STATE = {
  name: '',
  worldId: 'lotr',
  selectedBook: 'The Fellowship of the Ring',
  customBookTitle: '',
  ancestry: 'Human',
  charClass: 'Fighter',
  fightingStyle: '',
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
};

const loadLastCharTemplate = (fallbackChar = null) => {
  try {
    const raw = localStorage.getItem(LAST_CHAR_TEMPLATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          ...DEFAULT_BUILDER_STATE,
          ...parsed,
          stats: { ...DEFAULT_BUILDER_STATE.stats, ...(parsed.stats || {}) },
          starterItemIds: Array.isArray(parsed.starterItemIds) ? [...parsed.starterItemIds] : [...DEFAULT_BUILDER_STATE.starterItemIds],
          selectedFeats: Array.isArray(parsed.selectedFeats) ? [...parsed.selectedFeats] : [],
          cantrips: Array.isArray(parsed.cantrips) ? [...parsed.cantrips] : [],
          spells: Array.isArray(parsed.spells) ? [...parsed.spells] : [],
          rogueExpertise: Array.isArray(parsed.rogueExpertise) ? [...parsed.rogueExpertise] : []
        };
      }
    }
  } catch {}
  if (fallbackChar && typeof fallbackChar === 'object') {
    return {
      ...DEFAULT_BUILDER_STATE,
      name: fallbackChar.name || '',
      ancestry: fallbackChar.ancestry || DEFAULT_BUILDER_STATE.ancestry,
      charClass: fallbackChar.charClass || DEFAULT_BUILDER_STATE.charClass,
      fightingStyle: fallbackChar.fightingStyle || '',
      background: fallbackChar.background || DEFAULT_BUILDER_STATE.background,
      alignment: fallbackChar.alignment || DEFAULT_BUILDER_STATE.alignment,
      backstory: fallbackChar.backstory || '',
      stats: { ...DEFAULT_BUILDER_STATE.stats, ...(fallbackChar.stats || {}) },
      selectedFeats: Array.isArray(fallbackChar.feats) ? [...fallbackChar.feats] : [],
      cantrips: Array.isArray(fallbackChar.cantrips) ? [...fallbackChar.cantrips] : [],
      spells: Array.isArray(fallbackChar.spells) ? [...fallbackChar.spells] : []
    };
  }
  return { ...DEFAULT_BUILDER_STATE, stats: { ...DEFAULT_BUILDER_STATE.stats } };
};

const saveLastCharTemplate = (builderState) => {
  try {
    if (builderState && typeof builderState === 'object') {
      localStorage.setItem(LAST_CHAR_TEMPLATE_KEY, JSON.stringify(builderState));
    }
  } catch {}
};

const buildTemplateFromCharacter = (ch = null, baseTpl = null) => {
  const base = baseTpl && typeof baseTpl === 'object' ? baseTpl : DEFAULT_BUILDER_STATE;
  const saved = ch?.builderTemplate && typeof ch.builderTemplate === 'object' ? ch.builderTemplate : null;
  const merged = {
    ...DEFAULT_BUILDER_STATE,
    ...base,
    ...(saved || {})
  };
  if (ch && typeof ch === 'object') {
    if (ch.name) merged.name = ch.name;
    if (ch.ancestry) merged.ancestry = ch.ancestry;
    if (ch.charClass) merged.charClass = ch.charClass;
    if (typeof ch.fightingStyle === 'string' && ch.fightingStyle) merged.fightingStyle = ch.fightingStyle;
    if (ch.background) merged.background = ch.background;
    if (ch.alignment) merged.alignment = ch.alignment;
    if (ch.appearance && !saved?.appearance) merged.appearance = ch.appearance;
    if (ch.backstory && !saved?.backstory) merged.backstory = ch.backstory;
    if (ch.hiddenOrigin) merged.hiddenOrigin = ch.hiddenOrigin;
    if (ch.stats && !saved?.stats) merged.stats = { ...DEFAULT_BUILDER_STATE.stats, ...ch.stats };
    if (Array.isArray(ch.feats) && ch.feats.length > 0 && !saved?.selectedFeats?.length) {
      merged.selectedFeats = [...ch.feats];
    }
    if (Array.isArray(ch.cantrips) && ch.cantrips.length > 0 && !saved?.cantrips?.length) {
      merged.cantrips = [...ch.cantrips];
    }
    if (Array.isArray(ch.spells) && ch.spells.length > 0 && !saved?.spells?.length) {
      merged.spells = [...ch.spells];
    }
  }
  merged.stats = { ...DEFAULT_BUILDER_STATE.stats, ...(merged.stats || {}) };
  merged.starterItemIds = Array.isArray(merged.starterItemIds) ? [...merged.starterItemIds] : [...DEFAULT_BUILDER_STATE.starterItemIds];
  merged.selectedFeats = Array.isArray(merged.selectedFeats) ? [...merged.selectedFeats] : [];
  merged.cantrips = Array.isArray(merged.cantrips) ? [...merged.cantrips] : [];
  merged.spells = Array.isArray(merged.spells) ? [...merged.spells] : [];
  merged.rogueExpertise = Array.isArray(merged.rogueExpertise) ? [...merged.rogueExpertise] : [];
  return merged;
};

const DEFAULT_PRESTIGE = {
  points: 0,
  runsCompleted: 0,
  totalEarned: 0,
  upgrades: {}
};

const PRESTIGE_CATEGORIES = ['All', 'Infinite', 'Stats', 'Vitality', 'Fortune', 'Combat', 'Lore', 'Relics', 'Class', 'Subclass', 'Race'];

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

const INFINITE_PRESTIGE_UPGRADES = [
  {
    id: 'inf_vitality', category: 'Infinite', infinite: true, max: Infinity,
    name: 'Endless Vitality',
    desc: '+1 starting Max HP per rank (infinite scaling)',
    baseCost: 5, costGrowth: 1.42, hpGain: 1
  },
  {
    id: 'inf_xp', category: 'Infinite', infinite: true, max: Infinity,
    name: 'Scholar’s Ember',
    desc: '+3% XP gained per rank (infinite scaling)',
    baseCost: 6, costGrowth: 1.45, xpPctGain: 3
  },
  {
    id: 'inf_rest', category: 'Infinite', infinite: true, max: Infinity,
    name: 'Ash-Forged Grit',
    desc: '+1 Short Rest healing bonus per rank (infinite scaling)',
    baseCost: 5, costGrowth: 1.45, restHealGain: 1
  },
  {
    id: 'inf_gold', category: 'Infinite', infinite: true, max: Infinity,
    name: 'Gilded Pouch',
    desc: '+8 starting Gold per rank (infinite scaling)',
    baseCost: 4, costGrowth: 1.40, goldGain: 8
  },
  {
    id: 'inf_temper', category: 'Infinite', infinite: true, max: Infinity,
    name: 'Veteran’s Temper',
    desc: '+1 Weapon Damage every 3 ranks & +1 Attack every 5 ranks (infinite)',
    baseCost: 9, costGrowth: 1.50, dmgEvery: 3, atkEvery: 5
  },
  {
    id: 'inf_ward', category: 'Infinite', infinite: true, max: Infinity,
    name: 'Phoenix Ward',
    desc: '+1 AC every 8 ranks (infinite)',
    baseCost: 14, costGrowth: 1.55, acEvery: 8
  }
];

const getPrestigeUpgradeCost = (upg, currentRank = 0) => {
  const rank = Math.max(0, Number(currentRank) || 0);
  if (upg?.infinite || upg?.max === Infinity) {
    return Math.round((upg.baseCost || 5) * Math.pow(upg.costGrowth || 1.45, rank));
  }
  return (upg?.baseCost || 1) * (rank + 1);
};

const getInfiniteNextMilestone = (upg, currentRank = 0) => {
  if (!upg?.infinite) return null;
  const r = Math.max(0, Number(currentRank) || 0);
  if (upg.id === 'inf_temper') {
    const nextDmg = Math.ceil((r + 0.01) / 3) * 3;
    const nextAtk = Math.ceil((r + 0.01) / 5) * 5;
    return `Next: +1 Dmg at Rank ${nextDmg} • +1 Atk at Rank ${nextAtk}`;
  }
  if (upg.id === 'inf_ward') {
    const nextAc = Math.ceil((r + 0.01) / 8) * 8;
    return `Next: +1 AC at Rank ${nextAc}`;
  }
  if (upg.hpGain) return `Next: +${upg.hpGain} Max HP`;
  if (upg.xpPctGain) return `Next: +${upg.xpPctGain}% XP`;
  if (upg.restHealGain) return `Next: +${upg.restHealGain} Rest Heal`;
  if (upg.goldGain) return `Next: +${upg.goldGain} Starting gp`;
  return null;
};

const PRESTIGE_SHOP = [
  ...INFINITE_PRESTIGE_UPGRADES,
  ...BASE_PRESTIGE_SHOP,
  ...CLASS_PRESTIGE_UPGRADES,
  ...SUBCLASS_PRESTIGE_UPGRADES,
  ...RACE_PRESTIGE_UPGRADES
];

const PRESTIGE_MAX_LEVEL = XP_TABLE.length;

const getPrestigeRankInfo = (runsCompleted = 0) => {
  const runs = Math.max(0, Number(runsCompleted) || 0);
  if (runs >= 10) return { tier: 5, title: 'Eternal Flame', badge: 'Rank V' };
  if (runs >= 5) return { tier: 4, title: 'Phoenix Herald', badge: 'Rank IV' };
  if (runs >= 3) return { tier: 3, title: 'Cinder Knight', badge: 'Rank III' };
  if (runs >= 2) return { tier: 2, title: 'Emberborn', badge: 'Rank II' };
  if (runs >= 1) return { tier: 1, title: 'Spark of Ash', badge: 'Rank I' };
  return { tier: 0, title: 'Unascended', badge: 'Rank 0' };
};

const summarizePrestigeBonuses = (prestigeObj, heroMeta = null) => {
  const upgrades = prestigeObj?.upgrades || {};
  const statBonuses = {
    str: upgrades.stat_str || 0,
    dex: upgrades.stat_dex || 0,
    con: upgrades.stat_con || 0,
    int: upgrades.stat_int || 0,
    wis: upgrades.stat_wis || 0,
    cha: upgrades.stat_cha || 0
  };
  let hpBonus = 0;
  let goldBonus = 0;
  let combatRanks = 0;
  let loreRanks = 0;
  let relicRanks = 0;
  let classRanks = 0;
  let subclassRanks = 0;
  let raceRanks = 0;
  let infiniteRanks = 0;
  let xpBonusPct = 0;
  let restHealBonus = 0;
  let atkBonus = 0;
  let dmgBonus = 0;
  let acBonus = 0;
  let initBonus = 0;
  let totalRanksSpent = 0;
  const relicItems = [];
  const ownedUpgrades = [];
  const activeTagNotes = [];

  PRESTIGE_SHOP.forEach(u => {
    const rank = upgrades[u.id] || 0;
    if (rank <= 0) return;
    totalRanksSpent += rank;
    if (u.hpGain) hpBonus += u.hpGain * rank;
    if (u.goldGain) goldBonus += u.goldGain * rank;
    if (u.xpPctGain) xpBonusPct += u.xpPctGain * rank;
    if (u.restHealGain) restHealBonus += u.restHealGain * rank;
    if (u.dmgEvery) dmgBonus += Math.floor(rank / u.dmgEvery);
    if (u.atkEvery) atkBonus += Math.floor(rank / u.atkEvery);
    if (u.acEvery) acBonus += Math.floor(rank / u.acEvery);
    if (u.infinite) infiniteRanks += rank;

    if (u.category === 'Combat') combatRanks += rank;
    if (u.category === 'Lore') {
      loreRanks += rank;
      xpBonusPct += 5 * rank;
    }
    if (u.category === 'Relics') {
      relicRanks += rank;
      relicItems.push({
        id: `prestige_${u.id}`,
        name: u.name,
        category: u.name.toLowerCase().includes('dagger') ? 'Weapon' : u.name.toLowerCase().includes('buckler') ? 'Shield' : 'Gear',
        qty: 1,
        equipped: false,
        rarity: u.baseCost >= 18 ? 'Rare' : 'Uncommon',
        damage: u.name.toLowerCase().includes('dagger') ? '1d4 piercing' : undefined,
        acBonus: u.name.toLowerCase().includes('buckler') ? 1 : undefined,
        desc: `Prestige heirloom: ${u.desc}`
      });
    }
    if (u.category === 'Class') {
      classRanks += rank;
      if (!heroMeta?.charClass || u.targetClass === heroMeta.charClass) {
        if (u.name.endsWith('Discipline') || u.name.endsWith('Saving Grace') || u.name.endsWith('Signature Edge')) {
          activeTagNotes.push(`${u.name} (+${rank})`);
        }
      }
    }
    if (u.category === 'Subclass') {
      subclassRanks += rank;
      if (!heroMeta?.subclass || u.targetSubclass === heroMeta.subclass) {
        activeTagNotes.push(`${u.name} (+${rank})`);
      }
    }
    if (u.category === 'Race') {
      raceRanks += rank;
      if (!heroMeta?.ancestry || u.targetRace === heroMeta.ancestry) {
        if (u.name.endsWith('Stride')) initBonus += Math.ceil(rank / 2);
        activeTagNotes.push(`${u.name} (+${rank})`);
      }
    }
    ownedUpgrades.push({
      id: u.id, name: u.name, category: u.category, rank,
      max: u.infinite ? Infinity : u.max, infinite: Boolean(u.infinite), desc: u.desc
    });
  });

  // Combat ranks grant real gentle Initiative scaling (+1 per 3 Combat ranks)
  initBonus += Math.floor(combatRanks / 3);
  return {
    statBonuses, hpBonus, goldBonus, combatRanks, loreRanks, relicRanks,
    classRanks, subclassRanks, raceRanks, infiniteRanks,
    xpBonusPct, restHealBonus, atkBonus, dmgBonus, acBonus, initBonus,
    relicItems, totalRanksSpent, ownedUpgrades, activeTagNotes
  };
};


// ============================================================
// HELPERS
// ============================================================

const formatMod = (mod) => (mod >= 0 ? `+${mod}` : `${mod}`);
const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];
const getWeaponRangeType = (weapon) => getWeaponProperties(weapon).rangeType;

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
  stripTacticalMapLeak(String(text))
    .replace(/\[(HP|XP|GOLD|PET_HP):\s*[+-]?\d+\]/gi, '')
    .replace(/\[(BATTLE_START|COMBAT_START|COMBAT|BATTLE_END|SHORT_REST|LONG_REST|BOOK_END|STORY_END|CAMPAIGN_END|CHAPTER_ADVANCE|ADVANCE_CHAPTER|SHOP_OPEN|SHOP_CLOSE|PET_REMOVE)\]/gi, '')
    .replace(/\[(BATTLE_START|COMBAT_START|COMBAT|ENEMY|PET_ADD|COMP_JOIN|COMP_LEAVE|COMPANION_JOIN|COMPANION_LEAVE|COMPANION_DEPART|COMPANION_SEPARATE|PARTY_LEAVE|COMPANION_RETURN|COMPANION_REJOIN|COMPANION_ARRIVE|COMPANION_EVOLVE|RESOLVE|HEROIC_RESOLVE|SURGE_RESOLVE|HEROIC_SURGE|COMP_GEAR_ADD|COMP_GEAR_REMOVE|COMP_GOLD|ITEM_ADD|ADD_ITEM|ITEM_GAIN|GAIN_ITEM|LOOT|ITEM_REMOVE|REMOVE_ITEM|ITEM_UPGRADE|UPGRADE_ITEM|CHAPTER|LOCATION|MOVE):[^\]]+\]/gi, '')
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
    level: 7, charClass: 'Wizard', fightingStyle: '',
    hp: 68, maxHp: 68, ac: 12, gold: 40,
    stats: { str: 10, dex: 12, con: 14, int: 18, wis: 17, cha: 16 },
    skills: ['Arcana', 'History', 'Insight', 'Persuasion'],
    feats: ['War Caster', 'Alert', 'Magic Initiate'],
    appearance: 'Tall elder draped in travel-worn grey robes, a pointed blue-grey hat, long silver beard, and piercing, knowing eyes.',
    background: 'A wandering Maia sent to guide the Free Peoples against the growing shadow of Mordor. Wise, patient, and secretly fierce.',
    gear: ["Wizard's Staff", 'Glamdring (Elven Sword)', 'Pipe & Longbottom Leaf', 'Narya (Ring of Fire)', 'Scrolls & Lore Notes']
  },
  'Thorin Oakenshield': {
    role: 'Dwarf King • Leader',
    level: 5, charClass: 'Fighter', fightingStyle: 'Dueling',
    hp: 49, maxHp: 49, ac: 17, gold: 45,
    stats: { str: 16, dex: 11, con: 16, int: 12, wis: 12, cha: 14 },
    skills: ['Athletics', 'Intimidation', 'History', 'Survival'],
    feats: ['Tough', 'Heavy Armor Master'],
    appearance: 'Broad-shouldered Dwarf lord in fur-trimmed indigo cloak and silver-shot beard, wearing a proud, battle-worn frown.',
    background: 'Exiled heir of Durin leading the company of Dwarves eastward to reclaim Erebor from Smaug.',
    gear: ['Orcrist (Elven Sword)', 'Chain Mail', 'Heavy Oak Shield', 'Dwarven Map & Key', 'Blue Hooded Cloak']
  },
  'Bilbo Baggins': {
    role: 'Hobbit Burglar • Scout',
    level: 4, charClass: 'Rogue', fightingStyle: '',
    hp: 31, maxHp: 31, ac: 14, gold: 30,
    stats: { str: 9, dex: 16, con: 14, int: 13, wis: 14, cha: 12 },
    skills: ['Stealth', 'Sleight of Hand', 'Perception', 'Insight'],
    feats: ['Lucky', 'Alert'],
    appearance: 'Small, tidy Hobbit in a brass-buttoned waistcoat and weathered travelling cloak, surprisingly quiet on bare feet.',
    background: 'Reluctant Baggins of Bag End recruited by Gandalf as the company’s burglar—cleverer and braver than even he knows.',
    gear: ['Sting (Elven Shortsword)', 'Leather Armor', 'Handkerchiefs (Missing)', 'Brass Buttons & Pack', 'Travel Rations']
  },
  Aragorn: {
    role: 'Dúnedain Ranger • Guide',
    level: 6, charClass: 'Ranger', fightingStyle: 'Dueling',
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
    level: 6, charClass: 'Fighter', fightingStyle: 'Great Weapon Fighting',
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
    level: 3, charClass: 'Rogue', fightingStyle: '',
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
    level: 5, charClass: 'Barbarian', fightingStyle: '',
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
    level: 8, charClass: 'Wizard', fightingStyle: '',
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
    level: 3, charClass: 'Rogue', fightingStyle: '',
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
    level: 4, charClass: 'Wizard', fightingStyle: '',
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
    level: 4, charClass: 'Fighter', fightingStyle: 'Dueling',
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
    level: 5, charClass: 'Ranger', fightingStyle: 'Archery',
    hp: 42, maxHp: 42, ac: 15, gold: 10,
    stats: { str: 12, dex: 17, con: 14, int: 11, wis: 15, cha: 11 },
    skills: ['Survival', 'Perception', 'Stealth', 'Nature'],
    feats: ['Sharpshooter', 'Alert'],
    appearance: 'Lean, determined teenager with dark hair in a single braid down her back, grey eyes, and a dark hunting jacket.',
    background: 'Self-reliant provider from District 12 whose instincts with a bow and deep loyalty make her a formidable survivor.',
    gear: ['Recurve Bow & Arrows', 'Hunting Knife', 'Mockingjay Pin', 'Leather Game Bag', 'Snare Wire']
  }
};


const COMPANION_KITS = {
  Gandalf: {
    maxSpellSlots: 4,
    cantrips: [
      { name: 'Fire Bolt', unlockLevel: 1, dmgExpr: '1d10', dmgType: 'fire', desc: 'Free bolt of crackling flame that spends no spell slots.' },
      { name: 'Light of Valinor', unlockLevel: 1, dmgExpr: '1d6', dmgType: 'radiant', desc: 'A piercing shaft of starlight that sears dark foes.' }
    ],
    spells: [
      { name: 'Healing Word', unlockLevel: 1, kind: 'heal', healExpr: '1d8', healBonus: 3, spellLevel: 1, desc: 'Quiet Istari word that mends an injured ally from afar.' },
      { name: 'Shield of Narya', unlockLevel: 3, kind: 'ward', spellLevel: 1, desc: 'Warm protective aura granting a guarded stance against incoming blows.' },
      { name: 'Fireball', unlockLevel: 5, kind: 'aoe', dmgExpr: '3d6', dmgType: 'fire', spellLevel: 3, desc: 'Roaring sphere of fire that scorches every foe in view.' }
    ],
    signatureSkill: {
      name: 'Flame of Anor', unlockLevel: 1, upgradeLevel: 5, kind: 'aoe_ward', maxUses: 1, resetOn: 'long',
      dmgExpr: '2d8', dmgType: 'radiant',
      desc: 'Unleashes the Secret Fire across all enemies while veiling allies in protective resolve.',
      prose: (comp) => `${comp.name} raises staff and ring, crying out as the Flame of Anor breaks across the field in white-gold light—searing the foe and steadying every ally!`
    }
  },
  'Thorin Oakenshield': {
    maxSpellSlots: 0,
    cantrips: [],
    spells: [],
    signatureSkill: {
      name: 'Rally the Line', unlockLevel: 1, upgradeLevel: 5, kind: 'buff_party', maxUses: 2, resetOn: 'short',
      desc: 'Steadies the company with royal Dwarf courage, sharpening ally strikes and bolstering their guard.',
      prose: (comp) => `${comp.name} slams Orcrist against his oak shield with a fierce war-cry, rallying the company to hold the line!`
    }
  },
  'Bilbo Baggins': {
    maxSpellSlots: 0,
    cantrips: [
      { name: 'Stone Toss', unlockLevel: 1, dmgExpr: '1d4', dmgType: 'bludgeoning', desc: 'A quick, unerringly aimed Shire stone thrown from cover.' }
    ],
    spells: [],
    signatureSkill: {
      name: 'Second Breakfast', unlockLevel: 1, upgradeLevel: 5, kind: 'heal', maxUses: 2, resetOn: 'short',
      healExpr: '2d6', healBonus: 2,
      desc: 'Shares warm bread, cheese, and calm Shire cheer to restore an injured ally’s vitality.',
      prose: (comp, target) => `${comp.name} darts behind cover and presses warm bread, cheese, and a flask into ${target.name}’s hands—a proper Second Breakfast that puts fresh heart back into them!`
    }
  },
  Aragorn: {
    maxSpellSlots: 3,
    cantrips: [],
    spells: [
      { name: 'Cure Wounds', unlockLevel: 3, kind: 'heal', healExpr: '1d8', healBonus: 3, spellLevel: 1, desc: 'Steady hands and Ranger’s grace mend wounds on an injured ally.' },
      { name: 'Hunter’s Mark', unlockLevel: 2, kind: 'buff_self', spellLevel: 1, desc: 'Marks a quarry with relentless tracking focus for sharper strikes.' }
    ],
    signatureSkill: {
      name: 'Kingsfoil Poultice', unlockLevel: 1, upgradeLevel: 5, kind: 'heal_cleanse', maxUses: 2, resetOn: 'short',
      healExpr: '2d6', healBonus: 3,
      desc: 'Crushed Athelas leaves restore vitality and draw venom or sickness out of an ally.',
      prose: (comp, target) => `${comp.name} crushes a sprig of Athelas between his palms, filling the air with sweet, sharp fragrance as ${target.name}’s wounds knit closed and shadow lifts from their breath.`
    }
  },
  'Eddard Stark': {
    maxSpellSlots: 0,
    cantrips: [],
    spells: [],
    signatureSkill: {
      name: 'Northern Resolve', unlockLevel: 1, upgradeLevel: 5, kind: 'buff_party', maxUses: 2, resetOn: 'short',
      desc: 'Stern Winterfell discipline bolsters allies’ morale and steadies every shield.',
      prose: (comp) => `${comp.name} lifts Ice in a grim, unwavering guard, steadying every ally with the quiet resolve of the North.`
    }
  },
  'Tyrion Lannister': {
    maxSpellSlots: 1,
    cantrips: [
      { name: 'Clever Taunt', unlockLevel: 1, dmgExpr: '1d4', dmgType: 'psychic', desc: 'A razor-sharp remark that rattles an enemy’s composure.' }
    ],
    spells: [
      { name: 'Wildfire Flask', unlockLevel: 3, kind: 'aoe', dmgExpr: '2d6', dmgType: 'fire', spellLevel: 2, desc: 'A volatile green flask lobbed cleanly into the enemy ranks.' }
    ],
    signatureSkill: {
      name: 'Masterstroke Plan', unlockLevel: 1, upgradeLevel: 5, kind: 'buff_party', maxUses: 2, resetOn: 'short',
      desc: 'Calls out the flaw in the enemy formation, granting allies sharper openings.',
      prose: (comp) => `${comp.name} snaps his fingers with a wry grin, calling the exact opening his allies need to turn the tide.`
    }
  },
  'Rubeus Hagrid': {
    maxSpellSlots: 1,
    cantrips: [],
    spells: [
      { name: 'Rock Cake Toss', unlockLevel: 2, dmgExpr: '1d8', dmgType: 'bludgeoning', spellLevel: 1, desc: 'Hurls one of his notoriously granite-hard rock cakes.' }
    ],
    signatureSkill: {
      name: 'Giant’s Shield', unlockLevel: 1, upgradeLevel: 5, kind: 'heal', maxUses: 2, resetOn: 'short',
      healExpr: '1d8', healBonus: 3,
      desc: 'Steps between danger and an injured friend while sharing a bracing flask from his overcoat.',
      prose: (comp, target) => `${comp.name} steps squarely in front of ${target.name}, slipping them a hearty restorative from his enormous moleskin pocket.`
    }
  },
  'Albus Dumbledore': {
    maxSpellSlots: 5,
    cantrips: [
      { name: 'Stupefy', unlockLevel: 1, dmgExpr: '1d8', dmgType: 'force', desc: 'Crisp scarlet stunning jet cast without spending a slot.' },
      { name: 'Lumos Maxima', unlockLevel: 1, dmgExpr: '1d6', dmgType: 'radiant', desc: 'Brilliant flare of wand-light driving back shadows.' }
    ],
    spells: [
      { name: 'Episkey', unlockLevel: 1, kind: 'heal', healExpr: '1d8', healBonus: 4, spellLevel: 1, desc: 'Swift mending charm that closes cuts and eases bruising.' },
      { name: 'Protego', unlockLevel: 3, kind: 'ward', spellLevel: 1, desc: 'Shimmering shield charm deflecting incoming danger.' },
      { name: 'Fiendfyre Lance', unlockLevel: 5, kind: 'aoe', dmgExpr: '3d6', dmgType: 'fire', spellLevel: 3, desc: 'Masterful sweep of controlled flame across all foes.' }
    ],
    signatureSkill: {
      name: 'Fawkes’ Tear', unlockLevel: 1, upgradeLevel: 7, kind: 'heal_cleanse', maxUses: 1, resetOn: 'long',
      healExpr: '3d6', healBonus: 4,
      desc: 'A single pearly phoenix tear restores deep wounds and purges poison.',
      prose: (comp, target) => `${comp.name} holds a shimmering phoenix tear over ${target.name}; golden warmth rushes through their veins as wounds vanish cleanly.`
    }
  },
  'Finn Whitman': {
    maxSpellSlots: 0,
    cantrips: [
      { name: 'Flashlight Blind', unlockLevel: 1, dmgExpr: '1d4', dmgType: 'radiant', desc: 'Quick high-beam flash that throws an attacker off balance.' }
    ],
    spells: [],
    signatureSkill: {
      name: 'DHI Signal', unlockLevel: 1, upgradeLevel: 5, kind: 'buff_party', maxUses: 2, resetOn: 'short',
      desc: 'Coordinates the party over comms to exploit the shadows and move as one.',
      prose: (comp) => `${comp.name} taps his DHI wristband, signaling the exact flank so every ally moves in sharp sync.`
    }
  },
  'Wayne Kresky': {
    maxSpellSlots: 2,
    cantrips: [
      { name: 'Blueprint Spark', unlockLevel: 1, dmgExpr: '1d6', dmgType: 'lightning', desc: 'Clever electrical arc triggered from improvised park gear.' }
    ],
    spells: [
      { name: 'Quick Patch', unlockLevel: 2, kind: 'heal', healExpr: '1d6', healBonus: 2, spellLevel: 1, desc: 'Practical field patch-up that gets an ally back on their feet.' },
      { name: 'Lockdown Ward', unlockLevel: 3, kind: 'ward', spellLevel: 1, desc: 'Triggers a protective barrier buying breathing room.' }
    ],
    signatureSkill: {
      name: 'Imagineer’s Gambit', unlockLevel: 1, upgradeLevel: 5, kind: 'aoe_ward', maxUses: 1, resetOn: 'short',
      dmgExpr: '2d6', dmgType: 'lightning',
      desc: 'Springs a hidden park mechanism that jolts foes and shields allies.',
      prose: (comp) => `${comp.name} flips a concealed service latch—lights flash, sparks snap across the enemy line, and a metal partition buys the party cover!`
    }
  },
  'Haymitch Abernathy': {
    maxSpellSlots: 1,
    cantrips: [],
    spells: [
      { name: 'Sponsor Vial', unlockLevel: 2, kind: 'heal', healExpr: '1d8', healBonus: 2, spellLevel: 1, desc: 'Fast-acting Capitol medicine kept for desperate moments.' }
    ],
    signatureSkill: {
      name: 'Sponsor Parachute', unlockLevel: 1, upgradeLevel: 5, kind: 'heal_cleanse', maxUses: 1, resetOn: 'long',
      healExpr: '2d8', healBonus: 2,
      desc: 'Emergency silver parachute delivering healing salve and antidote.',
      prose: (comp, target) => `A tiny silver chute drifts down at ${comp.name}’s call—${target.name} applies the cool salve inside and breathes easier as poison and pain fade.`
    }
  },
  'Katniss Everdeen': {
    maxSpellSlots: 2,
    cantrips: [
      { name: 'Quick Shaft', unlockLevel: 1, dmgExpr: '1d6', dmgType: 'piercing', desc: 'Fast hunting arrow loosed without hesitation.' }
    ],
    spells: [
      { name: 'Herbal Compress', unlockLevel: 2, kind: 'heal', healExpr: '1d6', healBonus: 2, spellLevel: 1, desc: 'Forest-foraged poultice soothing battered limbs.' },
      { name: 'Pinning Volley', unlockLevel: 5, kind: 'aoe', dmgExpr: '2d6', dmgType: 'piercing', spellLevel: 2, desc: 'Rapid pair of arrows driving enemies back into cover.' }
    ],
    signatureSkill: {
      name: 'Tracker’s True Shot', unlockLevel: 3, upgradeLevel: 7, kind: 'burst_single', maxUses: 2, resetOn: 'short',
      dmgExpr: '3d6', dmgType: 'piercing',
      desc: 'Draws to the cheek in dead silence and looses an arrow straight into a lethal opening.',
      prose: (comp, target) => `${comp.name} exhales softly, draws her recurve to full tension, and looses a true arrow straight into ${target.name}’s weak point!`
    }
  }
};


const applyCompanionXpToList = (companions = [], amount = 0) => {
  if (!amount || amount <= 0) return { nextCompanions: companions, levelUps: [] };
  const levelUps = [];
  const nextCompanions = companions.map(raw => {
    const rich = getRichCompanion(raw);
    const startLvl = rich.level || 1;
    const baseXp = typeof raw.xp === 'number' ? raw.xp : (XP_TABLE[Math.max(0, startLvl - 1)] || 0);
    let nextXp = baseXp + amount;
    let nextLvl = startLvl;
    let bonusHp = 0;
    const hd = CLASSES_DB[rich.charClass]?.hitDie || 8;
    const avgDie = Math.floor(hd / 2) + 1;
    const conMod = Math.max(0, calcMod(rich.stats?.con ?? 12));
    while (nextLvl < XP_TABLE.length && nextXp >= XP_TABLE[nextLvl]) {
      nextLvl += 1;
      bonusHp += avgDie + conMod;
    }
    if (nextLvl > startLvl) {
      levelUps.push({ name: rich.name, from: startLvl, to: nextLvl, hpGain: bonusHp });
    }
    const nextMaxHp = (rich.maxHp || 28) + bonusHp;
    const nextHp = nextLvl > startLvl ? Math.min(nextMaxHp, (rich.hp ?? rich.maxHp ?? 28) + bonusHp) : (rich.hp ?? rich.maxHp ?? 28);
    return {
      ...raw,
      level: nextLvl,
      xp: nextXp,
      maxHp: nextMaxHp,
      hp: nextHp
    };
  });
  return { nextCompanions, levelUps };
};

const applyReturnCatchUpXp = (companion, hero, activeCompanions = []) => {
  if (!companion) return { companion, leveledUp: false, fromLevel: 1, toLevel: 1, gainedXp: 0 };
  const rich = getRichCompanion(companion);
  const startLvl = rich.level || 1;
  const curXp = typeof companion.xp === 'number' ? companion.xp : (XP_TABLE[Math.max(0, startLvl - 1)] || 0);

  const heroLvl = Math.max(1, Number(hero?.level) || 1);
  const heroXp = typeof hero?.xp === 'number' ? hero.xp : (XP_TABLE[Math.max(0, heroLvl - 1)] || 0);
  const activeNonSquad = (activeCompanions || []).filter(c => c && c.unitType !== 'allied_squad' && (c.id !== companion.id));
  const teamAvgLvl = activeNonSquad.length > 0
    ? Math.round(activeNonSquad.reduce((s, c) => s + (Number(c.level) || 1), 0) / activeNonSquad.length)
    : heroLvl;
  const targetLevel = Math.max(1, heroLvl, teamAvgLvl);
  const targetFloorXp = Math.max(heroXp, XP_TABLE[Math.min(XP_TABLE.length - 1, Math.max(0, targetLevel - 1))] || 0);

  // Never downgrade a returning companion who is already equal or higher level/XP
  if (curXp >= targetFloorXp || startLvl >= targetLevel) {
    return { companion: rich, leveledUp: false, fromLevel: startLvl, toLevel: startLvl, gainedXp: 0 };
  }

  const gain = targetFloorXp - curXp;
  const { nextCompanions, levelUps } = applyCompanionXpToList([rich], gain);
  const updated = nextCompanions[0] || rich;
  const lu = levelUps[0] || null;
  return {
    companion: updated,
    leveledUp: Boolean(lu && lu.to > startLvl),
    fromLevel: startLvl,
    toLevel: updated.level || startLvl,
    gainedXp: gain
  };
};

const getRichCompanion = (c) => {
  const base = typeof c === 'string' ? { id: `comp-${c}`, name: c } : c;
  const profile = COMPANION_PROFILES[base.name];
  if (!profile) {
    return {
      ...base,
      role: base.role || 'Canonical Companion',
      level: base.level || 1,
      xp: typeof base.xp === 'number' ? base.xp : (XP_TABLE[Math.max(0, (base.level || 1) - 1)] || 0),
      charClass: base.charClass || '',
      fightingStyle: base.fightingStyle || '',
      hp: base.hp ?? 28,
      maxHp: base.maxHp ?? 28,
      ac: base.ac ?? 14,
      gold: base.gold ?? 15,
      stats: base.stats || { str: 12, dex: 12, con: 12, int: 10, wis: 12, cha: 10 },
      skills: base.skills || ['Perception', 'Survival'],
      feats: base.feats || ['Alert'],
      appearance: base.appearance || 'Travel-worn ally whose details are revealed as the story unfolds.',
      background: base.background || 'A trusted companion traveling at your side.',
      gear: base.gear || [],
      cantrips: base.cantrips || [],
      spells: base.spells || [],
      maxSpellSlots: base.maxSpellSlots ?? 0,
      signatureSkill: base.signatureSkill || null
    };
  }
  return {
    ...profile,
    ...base,
    role: base.role || profile.role,
    level: base.level ?? profile.level ?? 1,
    xp: typeof base.xp === 'number' ? base.xp : (XP_TABLE[Math.max(0, (base.level ?? profile.level ?? 1) - 1)] || 0),
    charClass: base.charClass ?? profile.charClass ?? '',
    fightingStyle: base.fightingStyle ?? profile.fightingStyle ?? '',
    hp: base.hp === 28 && profile.hp !== 28 ? profile.hp : (base.hp ?? profile.hp),
    maxHp: base.maxHp === 28 && profile.maxHp !== 28 ? profile.maxHp : (base.maxHp ?? profile.maxHp),
    ac: base.ac === 14 && profile.ac !== 14 ? profile.ac : (base.ac ?? profile.ac),
    gold: base.gold ?? profile.gold,
    stats: base.stats || profile.stats,
    skills: base.skills || profile.skills,
    feats: base.feats || profile.feats,
    appearance: base.appearance || profile.appearance,
    background: base.background || profile.background,
    gear: (base.gear && base.gear.length > 0) ? base.gear : profile.gear,
    cantrips: base.cantrips || COMPANION_KITS[base.name]?.cantrips || [],
    spells: base.spells || COMPANION_KITS[base.name]?.spells || [],
    maxSpellSlots: base.maxSpellSlots ?? COMPANION_KITS[base.name]?.maxSpellSlots ?? 0,
    signatureSkill: base.signatureSkill || COMPANION_KITS[base.name]?.signatureSkill || null
  };
};

const createNewCampaign = (worldId = 'lotr', customTitle = '') => {
  const pack = WORLD_PACKS[worldId] || WORLD_PACKS.lotr;
  const guideNames = getBookGuideNames(worldId, customTitle || pack.book);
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


// ============================================================
// STORYBOOK TEXT-BATTLE PROSE & HEALTH STATE HELPERS
// (Hidden rolls strictly enforced: zero dice, rolls, or AC numbers)
// ============================================================

const getHealthState = (hp = 0, maxHp = 1) => {
  if (hp <= 0) return { label: 'Fallen', tone: 'text-rose-400' };
  const pct = (hp / Math.max(1, maxHp)) * 100;
  if (pct <= 20) return { label: 'Near Fall', tone: 'text-rose-300' };
  if (pct <= 45) return { label: 'Bloodied', tone: 'text-amber-400' };
  if (pct <= 70) return { label: 'Wounded', tone: 'text-amber-200' };
  if (pct < 100) return { label: 'Scratched', tone: 'text-stone-300' };
  return { label: 'Unscathed', tone: 'text-emerald-300/90' };
};

const pickProse = (arr, seed) => arr[Math.abs(seed) % arr.length];

/**
 * Transforms an array of hidden-roll combat outcome objects into varied,
 * punchy fantasy novel prose lines with subtle semantic tone tags.
 * Never mentions dice, d20 results, modifiers, or AC numbers.
 */
const narrateOutcomeProse = (outcomes = [], roundNumber = 1) => {
  const critVerbs = [
    'finds a brutal seam and drives through',
    'unleashes a thunderous, telling blow against',
    'catches the guard wide open and tears into',
    'delivers a devastating strike across'
  ];
  const hitVerbs = [
    'presses the line and cuts into',
    'closes fast and lands a solid blow on',
    'answers with steel, striking',
    'steps inside the guard and wounds'
  ];
  const missVerbs = [
    'slashes wide as the foe twists clear of the edge',
    'commits to the strike, only for steel to ring off air',
    'lunges hard, but the opening vanishes in a heartbeat',
    'presses forward, yet the attack glances harmlessly past'
  ];
  const healVerbs = [
    'draws a steady breath and feels strength return',
    'calls forth warm relief that knits torn flesh',
    'rallies through the pain as vigor floods back'
  ];
  const defeatVerbs = [
    'crashes to the stone and moves no more',
    'staggers back once, then collapses in defeat',
    'falls silent beneath the weight of the blow'
  ];

  return outcomes.map((o, idx) => {
    const seed = roundNumber * 17 + idx * 7 + (o.actorName || '').length;
    if (o.type === 'crit') {
      return {
        tone: 'crit',
        text: `${o.actorName} ${pickProse(critVerbs, seed)} ${o.text.replace(/^[^ ]+\s+/, '').replace(/\.$/, '')}.`
      };
    }
    if (o.type === 'hit') {
      return {
        tone: 'hit',
        text: o.text || `${o.actorName} ${pickProse(hitVerbs, seed)}.`
      };
    }
    if (o.type === 'graze') {
      return { tone: 'hit', text: o.text };
    }
    if (o.type === 'miss') {
      return {
        tone: 'miss',
        text: `${o.actorName} ${pickProse(missVerbs, seed)}.`
      };
    }
    if (o.type === 'heal') {
      return {
        tone: 'heal',
        text: o.text || `${o.actorName} ${pickProse(healVerbs, seed)}.`
      };
    }
    if (o.type === 'defeat') {
      return {
        tone: 'defeat',
        text: o.text || `${o.actorName} ${pickProse(defeatVerbs, seed)}.`
      };
    }
    if (o.type === 'status' || o.type === 'move' || o.type === 'death_save') {
      return { tone: 'status', text: o.text };
    }
    return { tone: 'plain', text: o.text };
  });
};

export default function App() {
  const [screen, setScreen] = useState('title'); // 'title' | 'builder' | 'game'
  const [activeTab, setActiveTab] = useState('story'); // 'story' | 'sheet' | 'gear' | 'dice' | 'saves'
  const [toast, setToast] = useState(null);
  const [dramaticArrival, setDramaticArrival] = useState(null);
  const resolveTriggeredRef = useRef(new Set());
  const triggerDramaticArrival = (label, flashType = 'radiant') => {
    setDramaticArrival({ id: Date.now(), label, flashType });
    setTimeout(() => setDramaticArrival(prev => (prev && prev.label === label ? null : prev)), flashType === 'radiant' ? 1250 : 950);
  };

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
  const [spellSlots, setSpellSlots] = useState(() => getSpellSlotsForLevel(campaign?.character?.charClass, campaign?.character?.level));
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
    { id: 'foe1', label: 'R1', name: 'Raider 1', type: 'enemy', x: 6, y: 3 },
    { id: 'foe2', label: 'R2', name: 'Raider 2', type: 'enemy', x: 3, y: 2 },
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
  const [builder, setBuilder] = useState(() => loadLastCharTemplate(campaign?.character));
  const [lockedHeroName, setLockedHeroName] = useState(() => String(loadLastCharTemplate(campaign?.character).name || '').trim());
  const [showPrepareSpellsModal, setShowPrepareSpellsModal] = useState(false);
  const [rewardPopup, setRewardPopup] = useState(null);
  const [selectedRewardItem, setSelectedRewardItem] = useState(null);
  const [partyCommands, setPartyCommands] = useState({});
  const [battleModalMinimized, setBattleModalMinimized] = useState(false);
  const [partyRows, setPartyRows] = useState({ hero: 'front' });
  const [companionStances, setCompanionStances] = useState({});
  const [combatResources, setCombatResources] = useState({
    secondWindUsed: 0, actionSurgeUsed: 0, rageUsed: 0,
    echoActive: false, echoRow: 'front', unleashUsed: 0,
    superiorityUsed: 0, bardicUsed: 0, channelUsed: 0,
    wildShapeUsed: 0, wildShapeForm: null, wildShapeHp: 0,
    luckUsed: 0,
    companionHealingUses: {}
  });
  const [roundNumber, setRoundNumber] = useState(1);
  const [combatOutcomes, setCombatOutcomes] = useState([]);
  const [tagWarnings, setTagWarnings] = useState([]);
  const [dragPartyId, setDragPartyId] = useState(null);
  const [hoverRowZone, setHoverRowZone] = useState(null);
  const [showSquadRoster, setShowSquadRoster] = useState(false);
  const [sheetInspector, setSheetInspector] = useState(null);
  const [showBattleEntryTear, setShowBattleEntryTear] = useState(false);
  const prevInBattleRef = useRef(false);
  const formationRectRefs = useRef({});
  const playbackSkipRef = useRef(false);
  const [displayHpById, setDisplayHpById] = useState(null);
  const playbackHpRef = useRef(null);
  const playbackTimerRef = useRef(null);
  const [turnPlayback, setTurnPlayback] = useState({
    active: false,
    activeActorId: null,
    slamState: null,
    impactState: null,
    pulseState: null,
    effectState: null,
    projectileState: null
  });
  const [battleCat, setBattleCat] = useState('strike');
  const [turnResources, setTurnResources] = useState(() => getInitialTurnResources(campaign?.character));
  const [selectedBonusAction, setSelectedBonusAction] = useState(null);
  const [selectedMainAction, setSelectedMainAction] = useState(null);
  const [selectedAtlasChapter, setSelectedAtlasChapter] = useState(null);

  // Keep currentLocation, chapterIndex & Atlas pin synced from location OR recent DM story prose (including legacy saves stuck on "Opening Location")
  useEffect(() => {
    const chList = getChaptersForCampaign(campaign);
    const curCh = campaign?.chapterIndex || 0;
    const locName = String(currentLocation?.name || '').trim();
    const isPlaceholderLoc = !locName || locName.toLowerCase() === 'opening location';

    let targetCh = inferChapterIndexForLocation(locName, currentLocation?.desc, campaign?.worldId, campaign?.title);
    if (isPlaceholderLoc || typeof targetCh !== 'number' || targetCh <= curCh) {
      const fromMsgs = inferSceneAndChapterFromMessages(campaign?.messages || [], campaign?.worldId, campaign?.title, curCh);
      if (fromMsgs) {
        if (isPlaceholderLoc) {
          setCurrentLocation({ name: fromMsgs.name, desc: fromMsgs.desc });
          setDiscoveredLocations(prev => {
            if (prev.some(l => l.name.toLowerCase() === fromMsgs.name.toLowerCase())) return prev;
            const next = [...prev, { name: fromMsgs.name, desc: fromMsgs.desc }];
            setSelectedLocationIdx(next.length - 1);
            return next;
          });
        }
        if (fromMsgs.chapterIdx > (typeof targetCh === 'number' ? targetCh : curCh)) {
          targetCh = fromMsgs.chapterIdx;
        }
      }
    }

    if (typeof targetCh !== 'number' || targetCh < 0 || targetCh >= chList.length) return;
    if (targetCh > curCh) {
      const chLabel = chList[targetCh] || `Ch. ${targetCh + 1}`;
      const note = `Reached ${chLabel}.`;
      setCampaign(prev => {
        if ((prev.chapterIndex || 0) >= targetCh) return prev;
        const hasNote = (prev.history || []).includes(note);
        return {
          ...prev,
          chapterIndex: targetCh,
          history: hasNote ? prev.history : [note, ...(prev.history || [])]
        };
      });
      setSelectedAtlasChapter(null);
    }
  }, [currentLocation?.name, currentLocation?.desc, campaign?.worldId, campaign?.title, campaign?.chapterIndex, campaign?.messages?.length]);
  // Auto-deduplicate canonical companion aliases in existing saves (e.g. Gandalf + Gandalf the Grey)
  useEffect(() => {
    const rawComps = campaign?.companions;
    if (!Array.isArray(rawComps) || rawComps.length <= 1) return;
    const deduped = dedupeCompanions(rawComps);
    if (deduped.length < rawComps.length) {
      setCampaign(prev => ({ ...prev, companions: dedupeCompanions(prev.companions || []) }));
    }
  }, [campaign?.companions?.length]);

  // Clear transient battle UI/enemy state cleanly when ending or leaving battle
  const resetBattleTransientState = (clearEnemies = true) => {
    setConditions(prev => (prev || []).filter(c => c.name !== 'resolve'));
    resolveTriggeredRef.current = new Set();
    setDisplayHpById(null);
    playbackHpRef.current = null;
    setTurnPlayback({ active: false, activeActorId: null, slamState: null, impactState: null, pulseState: null, effectState: null, projectileState: null });
    setCombatOutcomes([]);
    setTurnMoveUsed(0);
    setRoundNumber(1);
    setTurnResources(getInitialTurnResources(campaign?.character));
    setSelectedBonusAction(null);
    setSelectedMainAction(null);
    setPartyCommands(prev => {
      if (!prev?.hero) return prev;
      return { ...prev, hero: { ...prev.hero, targetId: null, target: '' } };
    });
    if (clearEnemies) {
      setMapTokens(prev => prev.filter(t => t.type !== 'enemy'));
    }
  };

  // Defensive guard: if battle opens and all candidate enemies are dead (0 HP / Fallen), spawn a fresh living roster
  useEffect(() => {
    if (!inBattle) return;
    setTurnResources(prev => (prev && prev.attacksMax >= 1 ? prev : getInitialTurnResources(char)));
    const enemies = (mapTokens || []).filter(t => t.type === 'enemy');
    const allDead = enemies.length > 0 && enemies.every(e => (e.hp ?? 0) <= 0);
    if (!allDead) return;
    const lastDm = [...(campaign?.messages || [])].reverse().find(m => m && m.role === 'assistant' && !isCombatPromptLeak(m.text));
    const names = resolveBattleEnemyNames({ prose: lastDm?.text || '', existingEnemies: [] });
    const fresh = names.map((nm, idx) => buildFreshEnemyToken(nm, idx, { heroLevel: campaign?.character?.level || 1, world: campaign?.worldId }));
    setMapTokens(prev => [...prev.filter(t => t.type !== 'enemy'), ...fresh]);
    setDisplayHpById(null);
    playbackHpRef.current = null;
    setCombatOutcomes([]);
    setRoundNumber(1);
  }, [inBattle]);

  const [storybookEntries, setStorybookEntries] = useState([]);
  const storybookEndRef = useRef(null);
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
  const [confirmPrestige, setConfirmPrestige] = useState(false);
  const [confirmRewindMsgId, setConfirmRewindMsgId] = useState(null);
  const [bookRewardBanner, setBookRewardBanner] = useState(null);
  const [victoryModal, setVictoryModal] = useState(null);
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
  const chapters = getChaptersForCampaign(campaign);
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

  const calculateAC = () => calculateActorAC({ ...char, isHero: true }, coverBonus || 0);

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
    const allF = [...(char.feats || []), ...(selectedFeats || [])].map(f => String(f || '').toLowerCase());
    const conMod = calcMod(char.stats.con);
    const chaMod = calcMod(char.stats.cha);
    const rawDie = rollDie(classInfo.hitDie);
    const dieVal = allF.some(f => f.includes('durable')) ? Math.max(rawDie, Math.max(2, conMod * 2)) : rawDie;
    const healerBonus = allF.some(f => f.includes('healer')) ? (rollDie(6) + 4 + (char.level || 1)) : 0;
    const chefBonus = allF.some(f => f.includes('chef')) ? rollDie(8) : 0;
    const pRestBonus = summarizePrestigeBonuses(prestige, char).restHealBonus;
    const heal = Math.max(1, dieVal + conMod + healerBonus + chefBonus + pRestBonus);
    adjustHp(heal);
    if (allF.some(f => f.includes('inspiring_leader') || f.includes('inspiring leader'))) {
      const gainedTemp = (char.level || 1) + Math.max(0, chaMod);
      setTempHp(prev => Math.max(prev, gainedTemp));
    }
    const extraNotes = [healerBonus ? 'Healer' : '', chefBonus ? 'Chef' : '', allF.some(f => f.includes('durable')) ? 'Durable' : ''].filter(Boolean).join(', ');
    setCampaign(prev => ({
      ...prev,
      companions: (prev.companions || []).map(cmp => {
        const rich = getRichCompanion(cmp);
        const hd = CLASSES_DB[rich.charClass]?.hitDie || 8;
        const avgDie = Math.floor(hd / 2) + 1;
        const cCon = Math.max(0, calcMod(rich.stats?.con ?? 12));
        const cHeal = Math.max(1, avgDie + cCon);
        const maxH = rich.maxHp || 28;
        const curH = rich.hp ?? maxH;
        return { ...cmp, maxHp: maxH, hp: Math.min(maxH, curH + cHeal) };
      }),
      history: [`Took a short rest (+${heal} HP${extraNotes ? ` • ${extraNotes}` : ''}; allies tended wounds).`, ...(prev.history || [])]
    }));
    setCombatResources(prev => ({
      ...prev,
      secondWindUsed: Math.max(0, (prev.secondWindUsed || 0) - 1),
      actionSurgeUsed: 0,
      superiorityUsed: 0,
      channelUsed: 0,
      wildShapeUsed: 0,
      bardicUsed: (char.level || 1) >= 5 ? 0 : (prev.bardicUsed || 0),
      companionSigUses: Object.fromEntries(
        Object.entries(prev.companionSigUses || {}).filter(([cid]) => {
          const cmp = (campaign.companions || []).find(x => x.id === cid);
          const k = cmp ? (cmp.signatureSkill || COMPANION_KITS[cmp.name]?.signatureSkill) : null;
          return k?.resetOn === 'long';
        })
      )
    }));
    showToast(`Short Rest: recovered +${heal} HP!`);
  };

  const longRest = () => {
    setCampaign(prev => ({
      ...prev,
      character: { ...prev.character, hp: prev.character.maxHp },
      companions: (prev.companions || []).map(cmp => {
        const rich = getRichCompanion(cmp);
        const maxH = rich.maxHp || 28;
        return { ...cmp, maxHp: maxH, hp: maxH };
      }),
      history: ['Took a long rest (party HP, resources & spells restored).', ...(prev.history || [])]
    }));
    setSpellSlots(prev => {
      const next = {};
      Object.entries(prev).forEach(([lvl, s]) => { next[lvl] = { ...s, used: 0 }; });
      return next;
    });
    setCombatResources({
      secondWindUsed: 0, actionSurgeUsed: 0, rageUsed: 0,
      echoActive: false, echoRow: 'front', unleashUsed: 0,
      superiorityUsed: 0, bardicUsed: 0, channelUsed: 0,
      wildShapeUsed: 0, wildShapeForm: null, wildShapeHp: 0,
      luckUsed: 0,
      companionHealingUses: {},
      companionSpellSlotsUsed: {},
      companionSigUses: {}
    });
    const allFL = [...(char.feats || []), ...(selectedFeats || [])].map(f => String(f || '').toLowerCase());
    const longTemp = Math.max(
      allFL.some(f => f.includes('chef')) ? getProfBonus(char.level || 1) : 0,
      allFL.some(f => f.includes('inspiring_leader') || f.includes('inspiring leader')) ? ((char.level || 1) + Math.max(0, calcMod(char.stats.cha))) : 0
    );
    if (longTemp > 0) setTempHp(prev => Math.max(prev, longTemp));
    setConditions([]);
    setDeathSaves({ success: 0, fail: 0 });
    showToast('Long Rest: HP, resources & spell slots restored!');
  };

  const addXp = (amount) => {
    let leveledMsgs = [];
    setCampaign(prev => {
      const { nextCompanions, levelUps } = applyCompanionXpToList(prev.companions || [], amount);
      leveledMsgs = levelUps.map(u => `${u.name} reaches Level ${u.to}!`);
      return {
        ...prev,
        character: { ...prev.character, xp: (prev.character.xp || 0) + amount },
        companions: nextCompanions,
        history: leveledMsgs.length > 0 ? [...leveledMsgs, ...(prev.history || [])] : prev.history
      };
    });
    showToast(leveledMsgs.length > 0 ? `+${amount} XP! ${leveledMsgs.join(' ')}` : `+${amount} XP gained!`);
  };

  const advanceChapter = () => {
    const maxIdx = Math.max(0, chapters.length - 1);
    if ((campaign.chapterIndex || 0) >= maxIdx) {
      if (!campaign.bookRewardClaimed) {
        claimBookCompletionReward(`Completed ${campaign.title || 'the book'}`);
      } else {
        showToast('Book already completed & Phoenix Points claimed!');
      }
      return;
    }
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
    const finalHeroName = (lockedHeroName || builder.name || '').trim();
    const syncedBuilder = { ...builder, name: finalHeroName };
    saveLastCharTemplate(syncedBuilder);
    if (finalHeroName) setLockedHeroName(finalHeroName);
    const pack = WORLD_PACKS[builder.worldId] || WORLD_PACKS.lotr;
    const title = builder.worldId === 'custom' && builder.customBookTitle.trim()
      ? builder.customBookTitle.trim()
      : (builder.selectedBook || pack.book);
    const guideNames = getBookGuideNames(builder.worldId, title);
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

    const prestigeRelics = summarizePrestigeBonuses(prestige, { charClass: builder.charClass, ancestry: builder.ancestry }).relicItems;
    const starterInventory = [...builder.starterItemIds
      .map(id => GEAR_CATALOG.find(item => item.id === id))
      .filter(Boolean)
      .map(item => ({
        ...item,
        qty: 1,
        equipped: item.category === 'Weapon' || item.category === 'Armor' || item.category === 'Shield'
      })), ...prestigeRelics];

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
      companions: guideNames.map((n, i) => getRichCompanion({ id: `comp-${i}`, name: n })),
      npcs: guideNames.map((n, i) => ({ id: `npc-${i}`, name: n, trust: 2, note: 'Canonical guide' })),
      history: [`Adventure begun in ${title} (Chapter 1) as ${builder.name.trim() || 'Adventurer'}.`],
      checkpoints: [{ id: 'cp-0', chapter: 'Ch. 1', label: 'Opening Scene', msgCount: 1 }],
      stats: { nat20s: 0, nat1s: 0, rolls: 0, lootFound: 0, damageDealt: 0 },
      travel: { rations: 5, water: 5, exhaustion: 0 },
      character: {
        rosterId: reusingHeroId || `hero-${Date.now()}`,
        name: (lockedHeroName || builder.name || '').trim() || 'Aria Ashford',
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
        builderTemplate: syncedBuilder,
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
      builderTemplate: syncedBuilder,
      activeCampaign: newCamp,
      inProgress: true,
      updatedAt: new Date().toISOString()
    };

    if (reusingHeroId) {
      const oldEntry = roster.find(r => r.id === reusingHeroId);
      if (oldEntry?.activeCampaign?.messages?.length > 0) {
        setSaves(prev => [
          { id: `save-${Date.now()}`, label: `${oldEntry.name} • ${oldEntry.activeCampaign.title}`, savedAt: new Date().toISOString(), campaign: oldEntry.activeCampaign },
          ...prev
        ]);
      }
      setRoster(prev => prev.map(r => (r.id === reusingHeroId ? rosterEntry : r)));
      setReusingHeroId(null);
    } else {
      setRoster(prev => [rosterEntry, ...prev]);
    }
    setCampaign(newCamp);
    setSpellSlots(getSpellSlotsForLevel(newCamp.character.charClass, newCamp.character.level));
    setVictoryModal(null);
    setSelectedFeats(builder.selectedFeats || []);
    setScreen('game');
    setActiveTab('story');
    showToast(`Saved ${newCamp.character.name} to Roster & began ${title}!`);
  };

  const openReuseHeroBuilder = (entry) => {
    const ch = entry.character || entry.activeCampaign?.character || {};
    const tplBase = entry.builderTemplate || loadLastCharTemplate(ch);
    const fullTpl = buildTemplateFromCharacter(
      { ...ch, name: ch.name || entry.name || '', ancestry: ch.ancestry || entry.ancestry || 'Human', charClass: ch.charClass || entry.charClass || 'Fighter' },
      tplBase
    );
    setReusingHeroId(entry.id);
    setBuilder(fullTpl);
    setLockedHeroName(String(fullTpl.name || '').trim());
    saveLastCharTemplate(fullTpl);
    setShowRosterModal(false);
    setSelectedRosterHero(null);
    setScreen('builder');
    showToast(`Loaded ${fullTpl.name || entry.name}’s full build! Pick a new Series & Book.`);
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
      const tpl = buildTemplateFromCharacter(entry.activeCampaign.character, entry.builderTemplate || loadLastCharTemplate(entry.activeCampaign.character));
      saveLastCharTemplate(tpl);
      setBuilder(tpl);
      setLockedHeroName(String(tpl.name || '').trim());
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

  const MAX_TURN_SNAPSHOTS = 25;
  const cloneSnapshotVal = (val) => {
    try { return JSON.parse(JSON.stringify(val)); } catch { return val; }
  };
  const pruneMessageSnapshots = (msgs = [], maxKeep = MAX_TURN_SNAPSHOTS) => {
    let seen = 0;
    const out = [...msgs];
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i]?.snapshot) {
        seen += 1;
        if (seen > maxKeep) {
          const { snapshot: _drop, ...rest } = out[i];
          out[i] = rest;
        }
      }
    }
    return out;
  };
  const buildTurnSnapshot = (campObj) => cloneSnapshotVal({
    character: campObj?.character || null,
    companions: campObj?.companions || [],
    chapterIndex: campObj?.chapterIndex || 0,
    history: (campObj?.history || []).slice(0, 40),
    bookCompleted: Boolean(campObj?.bookCompleted),
    bookRewardClaimed: Boolean(campObj?.bookRewardClaimed),
    bookRewardAmount: campObj?.bookRewardAmount || 0,
    selectedFeats,
    skillRanks,
    spellSlots,
    combatResources,
    conditions,
    deathSaves,
    tempHp,
    inBattle,
    partyRows,
    mapTokens
  });

  const rewindToMessage = (msgId) => {
    if (isSending) {
      showToast('Wait for the current AI reply to finish before rewinding.');
      return;
    }
    const msgs = campaign.messages || [];
    const idx = msgs.findIndex(m => m.id === msgId);
    if (idx < 0) return;
    const targetMsg = msgs[idx];
    const snap = targetMsg?.snapshot || null;
    setConfirmRewindMsgId(null);
    setVictoryModal(null);
    setShowLevelUpModal(false);

    if (snap) {
      setCampaign(prev => ({
        ...prev,
        character: snap.character ? cloneSnapshotVal(snap.character) : prev.character,
        companions: Array.isArray(snap.companions) ? cloneSnapshotVal(snap.companions) : prev.companions,
        chapterIndex: typeof snap.chapterIndex === 'number' ? snap.chapterIndex : prev.chapterIndex,
        history: Array.isArray(snap.history) ? cloneSnapshotVal(snap.history) : prev.history,
        bookCompleted: Boolean(snap.bookCompleted),
        bookRewardClaimed: Boolean(snap.bookRewardClaimed),
        bookRewardAmount: snap.bookRewardAmount || 0,
        messages: prev.messages.slice(0, idx + 1),
        updatedAt: new Date().toISOString()
      }));
      if (Array.isArray(snap.selectedFeats)) setSelectedFeats(cloneSnapshotVal(snap.selectedFeats));
      if (snap.skillRanks) setSkillRanks(cloneSnapshotVal(snap.skillRanks));
      if (snap.spellSlots) setSpellSlots(cloneSnapshotVal(snap.spellSlots));
      if (snap.combatResources) setCombatResources(cloneSnapshotVal(snap.combatResources));
      if (Array.isArray(snap.conditions)) setConditions(cloneSnapshotVal(snap.conditions));
      if (snap.deathSaves) setDeathSaves(cloneSnapshotVal(snap.deathSaves));
      if (typeof snap.tempHp === 'number') setTempHp(snap.tempHp);
      if (typeof snap.inBattle === 'boolean') setInBattle(snap.inBattle);
      if (snap.partyRows) setPartyRows(cloneSnapshotVal(snap.partyRows));
      if (Array.isArray(snap.mapTokens)) setMapTokens(cloneSnapshotVal(snap.mapTokens));
      showToast('Rewound story & stats to this turn.');
    } else {
      setCampaign(prev => ({
        ...prev,
        messages: prev.messages.slice(0, idx + 1),
        updatedAt: new Date().toISOString()
      }));
      showToast('Rewound messages (no stat snapshot saved for this earlier turn).');
    }
  };

  const retryLastTurn = () => {
    if (isSending) return;
    const msgs = campaign.messages || [];
    const lastUserIdx = [...msgs].reverse().findIndex(m => m.role === 'user');
    if (lastUserIdx < 0) {
      showToast('Nothing to retry yet.');
      return;
    }
    const realIdx = msgs.length - 1 - lastUserIdx;
    const lastUserMsg = msgs[realIdx];
    const cleanBase = msgs.slice(0, realIdx);
    sendStoryMessage(lastUserMsg.text, { baseMessagesOverride: cleanBase, rawUserMessage: true });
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
    const prevDraconic = getDraconicHpBonus(char.level, char.charClass, prevSubclasses[char.charClass] || char.subclass);
    const nextDraconic = getDraconicHpBonus(nextLevel, targetClass, grantsSubclass ? levelUpSubclass : (prevSubclasses[targetClass] || char.subclass));
    const draconicBonus = Math.max(0, nextDraconic - prevDraconic);

    // 4. Hit die for the chosen class + new CON mod + retroactive bonuses
    const baseGain = levelUpHpMode === 'roll'
      ? Math.max(1, rollDie(targetClassInfo.hitDie) + nextConMod)
      : Math.max(1, Math.floor(targetClassInfo.hitDie / 2) + 1 + nextConMod);
    const hpGain = baseGain + retroConHp + toughBonus + draconicBonus;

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
    if (grantsAsi && levelUpChoiceMode === 'feat' && levelUpFeatId) {
      setSelectedFeats(nextFeats);
    }
    const nextSlots = getSpellSlotsForLevel(targetClass, nextClassLevel);
    if (Object.keys(nextSlots).length > 0) {
      setSpellSlots(prev => {
        const merged = { ...prev };
        Object.entries(nextSlots).forEach(([lvl, s]) => {
          const prevUsed = merged[lvl]?.used || 0;
          merged[lvl] = { used: Math.min(prevUsed, s.max), max: Math.max(merged[lvl]?.max || 0, s.max) };
        });
        return merged;
      });
    }
    setShowLevelUpModal(false);
    showToast(`${logNote}!`);
  };

  const calcPrestigeReward = () =>
    Math.max(1, ((char.level || 1) - 1) * 4 + Math.min(25, Math.floor(Math.sqrt(Math.max(0, char.xp || 0)) / 15)) + Math.min(15, Math.floor((char.gold || 0) / 100)));

  const buyPrestigeUpgrade = (upg) => {
    const rank = prestige.upgrades[upg.id] || 0;
    const isMaxed = !upg.infinite && rank >= upg.max;
    const cost = getPrestigeUpgradeCost(upg, rank);
    if (isMaxed || prestige.points < cost) return;
    setPrestige(prev => ({
      ...prev,
      points: prev.points - cost,
      upgrades: { ...prev.upgrades, [upg.id]: rank + 1 }
    }));
    showToast(`Upgraded ${upg.name}!`);
  };

  const canPrestige = (char.level || 1) >= PRESTIGE_MAX_LEVEL || Boolean(campaign.bookCompleted);

  const calcBookCompletionReward = () =>
    Math.max(5, (char.level || 1) * 3 + Math.floor(((campaign.chapterIndex || 0) + 1) * 2) + Math.min(25, Math.floor(Math.sqrt(Math.max(0, char.xp || 0)) / 15)) + Math.min(15, Math.floor((char.gold || 0) / 100)));

  const claimBookCompletionReward = (reason = 'Book Completed') => {
    if (campaign.bookRewardClaimed) return 0;
    const reward = calcBookCompletionReward();
    setPrestige(prev => ({
      ...prev,
      points: (prev.points || 0) + reward,
      totalEarned: (prev.totalEarned || 0) + reward,
      runsCompleted: (prev.runsCompleted || 0) + 1
    }));
    setCampaign(prev => ({
      ...prev,
      bookCompleted: true,
      bookRewardClaimed: true,
      bookRewardAmount: reward,
      history: [`${reason}! Earned +${reward} Phoenix Points.`, ...(prev.history || [])]
    }));
    setBookRewardBanner({ title: campaign.title || 'Story Complete', reward, reason });
    showToast(`Book Complete! Earned +${reward} Phoenix Points.`);
    return reward;
  };

  const triggerPrestige = (openBuilder = false) => {
    if (!canPrestige) {
      showToast(`Reach Level ${PRESTIGE_MAX_LEVEL} or complete this book to Prestige (currently Lv.${char.level || 1}).`);
      setConfirmPrestige(false);
      return;
    }
    const alreadyRewarded = Boolean(campaign.bookRewardClaimed);
    const reward = alreadyRewarded ? 0 : calcPrestigeReward();
    if (reward > 0) {
      setPrestige(prev => ({
        ...prev,
        points: (prev.points || 0) + reward,
        totalEarned: (prev.totalEarned || 0) + reward,
        runsCompleted: (prev.runsCompleted || 0) + 1
      }));
    }
    setCampaign(prev => ({ ...prev, bookCompleted: true, bookRewardClaimed: true }));
    setConfirmPrestige(false);
    setShowPrestigeModal(false);
    setBookRewardBanner(null);
    showToast(reward > 0 ? `Ascended! Earned +${reward} Phoenix Points.` : 'Prestige confirmed! Launching your next book.');
    if (openBuilder) {
      const nextTpl = loadLastCharTemplate(campaign?.character);
      saveLastCharTemplate(builder);
      setBuilder(nextTpl);
      setLockedHeroName(String(nextTpl.name || '').trim());
      setScreen('builder');
    }
  };

  const sendRollToStory = (roll) => {
    const text = `[Dice Roll: ${roll.label}] Rolled **${roll.total}** (die: ${roll.chosen}${roll.bonus !== 0 ? ` ${formatMod(roll.bonus)}` : ''})`;
    setActiveTab('story');
    sendStoryMessage(text);
  };

  const rollDiceExpr = (expr = '1d8') => rollDiceExprCore(expr).total;

  const getTokenDistFt = (tok) => {
    const heroTok = mapTokens.find(t => t.id === 'hero') || { x: 2, y: 8 };
    if (!tok) return 0;
    return Math.max(Math.abs(tok.x - heroTok.x), Math.abs(tok.y - heroTok.y)) * 5;
  };

  const getSkillMod = (skillName, actor) => getSkillModCore(skillName, actor || char, skillRanks);

  useEffect(() => {
    if (inBattle && !battleModalMinimized) {
      storybookEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [storybookEntries.length, inBattle, battleModalMinimized]);

  // Dramatic encounter transition: darken pulse + jagged book-page tear on battle entry
  useEffect(() => {
    const wasInBattle = prevInBattleRef.current;
    prevInBattleRef.current = inBattle;
    if (inBattle && !wasInBattle) {
      setShowBattleEntryTear(true);
      const timer = setTimeout(() => setShowBattleEntryTear(false), 950);
      return () => clearTimeout(timer);
    }
    if (!inBattle) {
      setShowBattleEntryTear(false);
    }
  }, [inBattle]);

  const cancelPlaybackTimer = () => {
    if (playbackTimerRef.current) {
      clearTimeout(playbackTimerRef.current.id);
      const done = playbackTimerRef.current.resolve;
      playbackTimerRef.current = null;
      if (typeof done === 'function') done();
    }
  };

  const sleepMs = (ms) => new Promise((resolve) => {
    if (playbackSkipRef.current || ms <= 0) {
      resolve();
      return;
    }
    const id = setTimeout(() => {
      playbackTimerRef.current = null;
      resolve();
    }, ms);
    playbackTimerRef.current = { id, resolve };
  });

  const hasShieldEquipped = (targetId) => {
    if (!targetId) return false;
    if (targetId === 'hero') {
      return (char?.inventory || []).some(i =>
        i && i.equipped && (
          i.category === 'Shield'
          || i.slot === 'shield'
          || /\b(?:shield|buckler|aegis|targe)\b/i.test(String(i.name || ''))
        )
      );
    }
    const comp = (campaign?.companions || []).find(c => c && c.id === targetId);
    if (!comp) return false;
    const gearList = Array.isArray(comp.gear) ? comp.gear : [];
    const hasShieldItem = gearList.some(g => /\b(?:shield|buckler|aegis|targe)\b/i.test(typeof g === 'string' ? g : String(g?.name || '')));
    return hasShieldItem || comp.archetype === 'Tank';
  };

  const classifyBeatEffect = (outcome, opts = {}) => {
    if (!outcome || typeof outcome !== 'object') {
      return { kind: 'neutral', effect: null, label: null, isHeavy: false, critFlash: false, extraDelayMs: 0 };
    }
    const t = outcome.type;
    const txt = String(outcome.text || '');
    const actionText = `${outcome.damageType || ''} ${outcome.weapon || ''} ${outcome.spell || ''} ${outcome.action || ''} ${opts.actorWeaponType || ''} ${opts.actorWeaponName || ''} ${txt}`.toLowerCase();
    const targetMaxHp = Math.max(1, Number(opts.targetMaxHp) || 30);
    const targetHasShield = Boolean(opts.targetHasShield);

    // 1) Healing spells & items
    if (t === 'heal' || (t !== 'hit' && t !== 'crit' && t !== 'graze' && /\b(?:second wind|healing potion|cure wounds|kingsfoil|poultice|restore[sd]?|regain(?:s|ed)?|heal(?:s|ing)?)\b/i.test(actionText))) {
      return { kind: 'heal', effect: 'healSparkle', label: null, isHeavy: false, critFlash: false, extraDelayMs: 60 };
    }

    // 2) Protection & buffs
    if (t === 'status' || t === 'resource' || (t !== 'hit' && t !== 'crit' && t !== 'graze' && t !== 'miss' && /\b(?:protection|shield of faith|protect|rally|ward(?:s|ed)?|defend|hold ground|bless|inspire)\b/i.test(actionText))) {
      return { kind: 'buff', effect: 'protectSparkle', label: null, isHeavy: false, critFlash: false, extraDelayMs: 40 };
    }

    // 3) Shield Block on miss/deflect
    if (t === 'miss') {
      if (targetHasShield) {
        return { kind: 'shieldBlock', effect: 'shieldBlock', label: 'Blocked', isHeavy: false, critFlash: false, extraDelayMs: 50 };
      }
      return { kind: 'whiff', effect: null, label: null, isHeavy: false, critFlash: false, extraDelayMs: 0 };
    }

    // 4) Damaging attacks & spells
    if (t === 'hit' || t === 'crit' || t === 'graze') {
      let dmg = Number(outcome.damage);
      if (!Number.isFinite(dmg) || dmg <= 0) {
        const m = txt.match(/\bfor\s+(\d+)\s+damage\b/i) || txt.match(/\b(\d+)\s+(?:[a-z]+\s+)?damage\b/i);
        dmg = m ? parseInt(m[1], 10) : 0;
      }
      const isCrit = t === 'crit' || Boolean(outcome.isCrit);
      const isHeavy = dmg >= Math.max(12, Math.ceil(targetMaxHp * 0.25)) || Boolean(outcome.isHeavy);
      const critFlash = isCrit;
      const extraDelayMs = isCrit ? 380 : (isHeavy ? 300 : 0);

      let effect = 'slash';
      if (/\b(?:lightning|thunder|witch bolt|storm|spark|shock|lightning bolt)\b/i.test(actionText)) effect = 'lightning';
      else if (/\b(?:cold|frost|ice|freezing|blizzard|chill|ray of frost|cone of cold|ice knife)\b/i.test(actionText)) effect = 'cold';
      else if (/\b(?:radiant|holy|anor|smite|sunbeam|sunlight|dawn|luminous|sacred flame|guiding bolt)\b/i.test(actionText)) effect = 'radiant';
      else if (/\b(?:fire|fireball|fire bolt|flame|ember|burn|inferno|meteor|scorching|burning hands|ignition|flare)\b/i.test(actionText)) effect = 'fire';
      else if (/\b(?:necrotic|shadow|wither|blight|toll the dead|chill touch|soul|drain)\b/i.test(actionText)) effect = 'necrotic';
      else if (/\b(?:poison|acid|venom|toxic|corrod|acid splash|poison spray)\b/i.test(actionText)) effect = 'poison';
      else if (/\b(?:force|psychic|arcane|magic missile|eldritch|eldritch blast|chaos bolt|telekin)\b/i.test(actionText)) effect = 'arcane';
      else if (/\b(?:pierc|rapier|dagger|spear|lance|pike|bow|longbow|shortbow|arrow|crossbow|sling|javelin|stiletto|sting|fang|bite|dart|thrust|stab)\b/i.test(actionText)) effect = 'pierce';
      else if (/\b(?:bludgeon|club|hammer|warhammer|mace|maul|flail|boulder|rock|fist|slam|crush|stomp|bash|quarterstaff|tree-branch|branch|cudgel)\b/i.test(actionText)) effect = 'blunt';
      else if (/\b(?:slash|sword|longsword|shortsword|greatsword|scimitar|blade|axe|handaxe|battleaxe|greataxe|cleaver|halberd|glaive|claw|talon|reap|rend|slice)\b/i.test(actionText)) effect = 'slash';

      const isEchoMelee = Boolean(outcome.isEcho) || outcome.actorId === 'echo';
      const isRangedWeapon = !isEchoMelee && (
        opts.actorWeaponRangeType === 'ranged'
        || /\b(?:longbow|shortbow|crossbow|bow|arrow|sling|stone toss|hurls a stone|pebble|thrown\s+(?:rock|stone|dagger|handaxe|spear)|dart|javelin)\b/i.test(actionText)
      );
      const isSpellProjectile = !isEchoMelee && (
        ['fire', 'cold', 'lightning', 'radiant', 'arcane', 'necrotic', 'poison'].includes(effect)
        || /\b(?:fireball|fire bolt|flame of anor|scorching ray|burning hands|ice knife|ray of frost|cone of cold|lightning bolt|witch bolt|thunderwave|eldritch blast|magic missile|sacred flame|guiding bolt|chill touch|toll the dead|acid splash|poison spray|chaos bolt)\b/i.test(actionText)
      );
      const delivery = (isSpellProjectile || isRangedWeapon) ? 'projectile' : 'melee';
      const projectileType = delivery === 'projectile'
        ? (isRangedWeapon && !isSpellProjectile ? 'arrow' : effect)
        : null;

      return { kind: 'damage', effect, delivery, projectileType, label: isCrit ? 'CRIT!' : null, isHeavy, critFlash, extraDelayMs };
    }

    return { kind: 'neutral', effect: null, label: null, isHeavy: false, critFlash: false, extraDelayMs: 0 };
  };

  const extractOutcomeHpDelta = (outcome) => {
    if (!outcome || typeof outcome !== 'object') return null;
    const t = outcome.type;
    const txt = String(outcome.text || '');
    if (t === 'hit' || t === 'crit' || t === 'graze') {
      const targetId = outcome.targetId;
      if (!targetId) return null;
      let dmg = Number(outcome.damage);
      if (!Number.isFinite(dmg) || dmg <= 0) {
        const m = txt.match(/\bfor\s+(\d+)\s+damage\b/i) || txt.match(/\b(\d+)\s+(?:[a-z]+\s+)?damage\b/i);
        dmg = m ? parseInt(m[1], 10) : 0;
      }
      if (dmg > 0) return { targetId, delta: -dmg };
      return null;
    }
    if (t === 'heal') {
      const targetId = outcome.targetId || outcome.actorId;
      if (!targetId) return null;
      let amt = Number(outcome.heal ?? outcome.amount);
      if (!Number.isFinite(amt) || amt <= 0) {
        const m = txt.match(/(?:restores?|heals?|recovers?|regains?)\s+\+?(\d+)\s*(?:HP)?|\+(\d+)\s*HP/i);
        amt = m ? parseInt(m[1] || m[2], 10) : 0;
      }
      if (amt > 0) return { targetId, delta: amt };
      return null;
    }
    return null;
  };

  const classifyPlaybackBeat = (outcome) => {
    if (!outcome || typeof outcome !== 'object') return 'neutral';
    const actorId = outcome.actorId;
    const targetId = outcome.targetId;
    const distinctPair = Boolean(actorId && targetId && actorId !== targetId);
    const t = outcome.type;
    if ((t === 'hit' || t === 'crit' || t === 'graze') && distinctPair) {
      const hpChange = extractOutcomeHpDelta(outcome);
      if (hpChange && hpChange.delta < 0) return 'slam';
      return 'neutral';
    }
    if (t === 'miss' && distinctPair) return 'whiff';
    if (t === 'heal') return 'heal';
    if (t === 'status' || t === 'resource') return 'buff';
    return 'neutral';
  };

  const playTurnSequence = async (outcomesList = [], roundNum = 1, victoryEntry = null, preRoundHpMap = null, maxHpMap = null) => {
    const proseLines = narrateOutcomeProse(outcomesList, roundNum);
    const entryId = `rnd-${Date.now()}-${roundNum}`;
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    playbackSkipRef.current = false;

    // Seed per-hit playback HP overlay from pre-round HP so rectangles step down one hit at a time!
    if (preRoundHpMap && typeof preRoundHpMap === 'object') {
      const seeded = { ...preRoundHpMap };
      playbackHpRef.current = seeded;
      setDisplayHpById(seeded);
    }

    const applyHpStep = (hpChange) => {
      if (!hpChange || !playbackHpRef.current) return;
      const { targetId, delta } = hpChange;
      if (typeof playbackHpRef.current[targetId] !== 'number') return;
      const maxHp = (maxHpMap && typeof maxHpMap[targetId] === 'number') ? maxHpMap[targetId] : 9999;
      const nextVal = Math.max(0, Math.min(maxHp, playbackHpRef.current[targetId] + delta));
      const nextMap = { ...playbackHpRef.current, [targetId]: nextVal };
      playbackHpRef.current = nextMap;
      setDisplayHpById(nextMap);
    };

    setStorybookEntries(prev => [...prev, { id: entryId, round: roundNum, lines: [] }]);
    setTurnPlayback({ active: true, activeActorId: null, slamState: null, impactState: null, pulseState: null, effectState: null });

    const appendLineToRound = (lineObj) => {
      setStorybookEntries(prev => prev.map(e => (e.id === entryId ? { ...e, lines: [...e.lines, lineObj] } : e)));
    };

    for (let i = 0; i < outcomesList.length; i++) {
      if (playbackSkipRef.current) {
        const rest = proseLines.slice(i);
        if (rest.length > 0) {
          setStorybookEntries(prev => prev.map(e => (e.id === entryId ? { ...e, lines: [...e.lines, ...rest] } : e)));
        }
        break;
      }
      const o = outcomesList[i];
      const lineObj = proseLines[i] || { tone: 'hit', text: o.text };
      const actorId = o.actorId;
      const targetId = o.targetId;
      const beatKind = classifyPlaybackBeat(o);
      const hpChange = extractOutcomeHpDelta(o);
      const targetMaxHp = (targetId && maxHpMap && typeof maxHpMap[targetId] === 'number') ? maxHpMap[targetId] : 30;
      const heroEquippedWep = actorId === 'hero' ? (char?.inventory || []).find(it => it && it.equipped && it.category === 'Weapon') : null;
      const heroWepProps = heroEquippedWep ? getWeaponProperties(heroEquippedWep) : null;
      const beatFx = classifyBeatEffect(o, {
        targetMaxHp,
        targetHasShield: hasShieldEquipped(targetId),
        actorWeaponType: heroEquippedWep?.damageType || '',
        actorWeaponName: heroEquippedWep?.name || '',
        actorWeaponRangeType: heroWepProps?.rangeType || ''
      });
      const fxPayload = beatFx.effect || beatFx.critFlash
        ? { targetId: targetId || actorId, effect: beatFx.effect, label: beatFx.label, isHeavy: beatFx.isHeavy, critFlash: beatFx.critFlash }
        : null;
      const actorEl = actorId ? formationRectRefs.current[actorId] : null;
      const targetEl = targetId ? formationRectRefs.current[targetId] : null;

      setTurnPlayback({ active: true, activeActorId: actorId || null, slamState: null, impactState: null, pulseState: null, effectState: null, projectileState: null });

      if (beatKind === 'slam' && beatFx.delivery === 'projectile' && actorEl && targetEl && !reducedMotion) {
        // Spell / ranged projectile: caster stays planted, emits glowing projectile/beam over 420ms, HP drops on arrival!
        const aRect = actorEl.getBoundingClientRect();
        const tRect = targetEl.getBoundingClientRect();
        const fromX = aRect.left + aRect.width / 2;
        const fromY = aRect.top + aRect.height / 2;
        const toX = tRect.left + tRect.width / 2;
        const toY = tRect.top + tRect.height / 2;
        setTurnPlayback({
          active: true,
          activeActorId: actorId,
          slamState: null,
          impactState: null,
          pulseState: { actorId, tone: 'buff' },
          effectState: null,
          projectileState: { fromX, fromY, toX, toY, type: beatFx.projectileType || 'arcane' }
        });
        await sleepMs(420);
        if (!playbackSkipRef.current) {
          const impactTone = (beatFx.critFlash || o.type === 'crit') ? 'crit' : (beatFx.isHeavy ? 'heavy' : 'hit');
          applyHpStep(hpChange);
          setTurnPlayback({
            active: true,
            activeActorId: actorId,
            slamState: null,
            impactState: { targetId, tone: impactTone },
            pulseState: null,
            effectState: fxPayload,
            projectileState: null
          });
          appendLineToRound(lineObj);
          await sleepMs(480 + (beatFx.extraDelayMs || 0));
        } else {
          appendLineToRound(lineObj);
        }
      } else if (beatKind === 'slam' && actorEl && targetEl && !reducedMotion) {
        // Slower, weightier melee lunge-and-slam (~900ms base + hitstop/crit pause)
        const aRect = actorEl.getBoundingClientRect();
        const tRect = targetEl.getBoundingClientRect();
        const rawDx = (tRect.left + tRect.width / 2) - (aRect.left + aRect.width / 2);
        const rawDy = (tRect.top + tRect.height / 2) - (aRect.top + aRect.height / 2);
        const dx = Math.round(Math.max(-280, Math.min(280, rawDx * 0.82)));
        const dy = Math.round(Math.max(-220, Math.min(220, rawDy * 0.82)));

        setTurnPlayback({ active: true, activeActorId: actorId, slamState: { actorId, dx, dy }, impactState: null, pulseState: null, effectState: null, projectileState: null });
        await sleepMs(240);
        if (!playbackSkipRef.current) {
          const impactTone = (beatFx.critFlash || o.type === 'crit') ? 'crit' : (beatFx.isHeavy ? 'heavy' : 'hit');
          applyHpStep(hpChange);
          setTurnPlayback({ active: true, activeActorId: actorId, slamState: { actorId, dx, dy }, impactState: { targetId, tone: impactTone }, pulseState: null, effectState: fxPayload, projectileState: null });
          appendLineToRound(lineObj);
          await sleepMs(240 + (beatFx.isHeavy || beatFx.critFlash ? 100 : 0));
          setTurnPlayback({ active: true, activeActorId: actorId, slamState: null, impactState: { targetId, tone: impactTone }, pulseState: null, effectState: fxPayload, projectileState: null });
          await sleepMs(420 + (beatFx.extraDelayMs || 0));
        } else {
          appendLineToRound(lineObj);
        }
      } else if (beatKind === 'slam') {
        const impactTone = (beatFx.critFlash || o.type === 'crit') ? 'crit' : (beatFx.isHeavy ? 'heavy' : 'hit');
        applyHpStep(hpChange);
        setTurnPlayback({ active: true, activeActorId: actorId || null, slamState: null, impactState: targetId ? { targetId, tone: impactTone } : null, pulseState: null, effectState: fxPayload, projectileState: null });
        appendLineToRound(lineObj);
        await sleepMs(reducedMotion ? 90 : (620 + (beatFx.extraDelayMs || 0)));
      } else if (beatKind === 'whiff') {
        const isBlocked = beatFx.effect === 'shieldBlock';
        setTurnPlayback({
          active: true,
          activeActorId: actorId || null,
          slamState: null,
          impactState: targetId ? { targetId, tone: isBlocked ? 'block' : 'whiff' } : null,
          pulseState: actorId ? { actorId, tone: 'whiff' } : null,
          effectState: isBlocked ? { targetId, effect: 'shieldBlock', label: 'Blocked', isHeavy: false, critFlash: false } : null,
          projectileState: null
        });
        appendLineToRound(lineObj);
        await sleepMs(reducedMotion ? 80 : (520 + (beatFx.extraDelayMs || 0)));
      } else if (beatKind === 'heal') {
        const healTarget = hpChange?.targetId || targetId || actorId;
        applyHpStep(hpChange);
        setTurnPlayback({
          active: true,
          activeActorId: actorId || null,
          slamState: null,
          impactState: null,
          pulseState: healTarget ? { actorId: healTarget, tone: 'heal' } : null,
          effectState: healTarget ? { targetId: healTarget, effect: 'healSparkle', label: null, isHeavy: false, critFlash: false } : null,
          projectileState: null
        });
        appendLineToRound(lineObj);
        await sleepMs(reducedMotion ? 90 : 580);
      } else if (beatKind === 'buff') {
        const buffTarget = targetId || actorId;
        setTurnPlayback({
          active: true,
          activeActorId: actorId || null,
          slamState: null,
          impactState: null,
          pulseState: buffTarget ? { actorId: buffTarget, tone: 'buff' } : null,
          effectState: buffTarget ? { targetId: buffTarget, effect: 'protectSparkle', label: null, isHeavy: false, critFlash: false } : null,
          projectileState: null
        });
        appendLineToRound(lineObj);
        await sleepMs(reducedMotion ? 80 : 480);
      } else {
        appendLineToRound(lineObj);
        await sleepMs(reducedMotion ? 70 : 380);
      }
    }

    if (victoryEntry) {
      setStorybookEntries(prev => [...prev, victoryEntry]);
    }
    playbackHpRef.current = null;
    setDisplayHpById(null);
    setTurnPlayback({ active: false, activeActorId: null, slamState: null, impactState: null, pulseState: null, effectState: null, projectileState: null });
  };

  const executeCombatRound = async (override = null, overrideTurnRes = null) => {
    const foes = mapTokens.filter(t => t.type === 'enemy' && (t.hp ?? 1) > 0);
    const equippedWeapon = (char.inventory || []).find(i => i.equipped && i.category === 'Weapon');
    const defaultAction = equippedWeapon ? `Weapon: ${equippedWeapon.name}` : 'Attack';
    const baseCmd = partyCommands.hero || {
      action: defaultAction,
      target: foes[0]?.name || '',
      targetId: foes[0]?.id || null,
      shift: 'Hold',
      stance: 'Normal'
    };
    const rawCmd = override ? { ...baseCmd, ...override } : baseCmd;
    const matchedFoe = foes.find(f => f.id === rawCmd.targetId || f.name === rawCmd.target) || foes[0] || null;
    const heroCommand = {
      ...rawCmd,
      targetId: matchedFoe?.id || null,
      target: matchedFoe?.name || ''
    };

    const mergedSkills = [...new Set([
      ...(char.skills || []),
      ...Object.keys(skillRanks || {}).filter(k => (skillRanks[k] || 0) > 0)
    ])];
    const mergedExpertise = [...new Set([
      ...(char.rogueExpertise || []),
      ...Object.keys(skillRanks || {}).filter(k => (skillRanks[k] || 0) >= 2)
    ])];
    const heroWithFeats = {
      ...char,
      skills: mergedSkills,
      rogueExpertise: mergedExpertise,
      skillRanks: { ...(char.skillRanks || {}), ...(skillRanks || {}) },
      feats: [...new Set([...(char.feats || []), ...(selectedFeats || [])])]
    };

    const baseRichComps = dedupeCompanions((companions || []).map(getRichCompanion));
    const activeComps = ensureAlliedCompanySquad(baseRichComps, campaign).combatList;
    const activeTurnRes = overrideTurnRes || turnResources || getInitialTurnResources(char);
    const ecoCost = getActionEconomyCost(heroCommand.action);
    const ecoCheck = applyTurnResourceSpend(activeTurnRes, ecoCost);
    if (ecoCheck.error) {
      showToast(ecoCheck.error);
      return;
    }
    const shouldEndTurnNow = ecoCheck.shouldAutoEndTurn;
    const result = resolveCombatRound({
      hero: heroWithFeats,
      companions: activeComps,
      companionStances,
      heroCommand,
      mapTokens,
      partyRows,
      spellSlots,
      resources: combatResources,
      conditions,
      deathSaves,
      moveRemainingFt,
      bestiary: BESTIARY,
      roundNumber,
      skipPhase2And3: !shouldEndTurnNow
    });

    // Snapshot pre-round HP so Formation Rectangles step down per hit during playback
    const preRoundHpMap = { hero: char.hp ?? char.maxHp ?? 10 };
    const maxHpMap = { hero: char.maxHp ?? 10 };
    (campaign.companions || []).forEach(c => {
      if (c && c.id) {
        preRoundHpMap[c.id] = c.hp ?? c.maxHp ?? 28;
        maxHpMap[c.id] = c.maxHp ?? 28;
      }
    });
    (mapTokens || []).filter(t => t.type === 'enemy').forEach(f => {
      preRoundHpMap[f.id] = f.hp ?? f.maxHp ?? 20;
      maxHpMap[f.id] = f.maxHp ?? 20;
    });

    // Apply deterministic client-side state updates immediately
    setCampaign(prev => ({
      ...prev,
      character: { ...prev.character, hp: result.hero.hp },
      companions: result.companions
    }));
    setMapTokens(result.mapTokens);
    setPartyRows(result.partyRows);
    setSpellSlots(result.spellSlots);
    setCombatResources(result.resources);
    setConditions(result.conditions);
    setDeathSaves(result.deathSaves);
    setTurnMoveUsed(result.turnMoveUsed);
    setCombatOutcomes(result.outcomes);

    // Build optional Chapter Victory closing passage and play turns sequentially in initiative order
    let victoryEntry = null;
    let pendingVictoryModal = null;
    let preVictorySnap = null;
    if (result.battleEnded && result.victory) {
      // Snapshot BEFORE victory payout mutates XP, gold, or inventory so Rewind rolls back cleanly (zero dupes!)
      preVictorySnap = buildTurnSnapshot(campaign);
      const defeatedFoes = (result.mapTokens || []).filter(t => t.type === 'enemy');
      const rewards = computeEncounterRewards(defeatedFoes, { worldId: campaign?.worldId || '', heroLevel: char?.level || 1 });
      const pBonus = summarizePrestigeBonuses(prestige, char);
      const xpPct = pBonus.xpBonusPct || 0;
      const totalXp = Math.round((rewards.xp || 0) * (1 + xpPct / 100));
      const lootNames = Array.isArray(rewards.loot) ? rewards.loot.filter(Boolean) : [];
      const lootLine = lootNames.length > 0 ? ` Among the fallen you claim: ${lootNames.join(', ')}.` : '';
      const defeatedList = defeatedFoes.map(f => ({
        name: f.name || f.label || 'Fallen Foe',
        count: (f.unitType === 'mob' || f.unitType === 'swarm' || f.unitType === 'army') ? (f.maxCount || f.count || 1) : 1
      }));
      const lootItemsToAdd = lootNames.map((nm, idx) =>
        hydrateLootItem({
          id: `loot-${Date.now()}-${idx}`,
          name: nm,
          qty: 1,
          equipped: false
        })
      );
      let compLevelUps = [];
      setCampaign(prev => {
        const compXpRes = totalXp > 0
          ? applyCompanionXpToList(prev.companions || [], totalXp)
          : { nextCompanions: prev.companions || [], levelUps: [] };
        compLevelUps = compXpRes.levelUps || [];
        const prevInv = Array.isArray(prev.character?.inventory) ? prev.character.inventory : [];
        return {
          ...prev,
          character: {
            ...prev.character,
            xp: (prev.character.xp || 0) + totalXp,
            gold: (prev.character.gold || 0) + (rewards.gold || 0),
            inventory: lootItemsToAdd.length > 0 ? [...prevInv, ...lootItemsToAdd] : prevInv
          },
          companions: compXpRes.nextCompanions,
          history: [
            ...compLevelUps.map(u => `${u.name} reaches Level ${u.to}!`),
            `Victory! Earned ${totalXp} XP and ${rewards.gold || 0} gold.${lootLine}`,
            ...(prev.history || [])
          ]
        };
      });
      victoryEntry = {
        id: `vic-${Date.now()}`,
        round: 0,
        isVictory: true,
        lines: [{
          tone: 'crit',
          text: `Chapter Victory — silence settles over the field as the last foe falls. You earn ${totalXp} XP and ${rewards.gold || 0} gold.${lootLine}`
        }]
      };
      pendingVictoryModal = {
        xp: totalXp,
        baseXp: rewards.xp || 0,
        xpPct,
        gold: rewards.gold || 0,
        loot: lootNames,
        defeated: defeatedList,
        companionCount: (campaign.companions || []).length,
        companionLevelUps: compLevelUps
      };
    }
    await playTurnSequence(result.outcomes, roundNumber, victoryEntry, preRoundHpMap, maxHpMap);
    if (pendingVictoryModal) {
      setVictoryModal(pendingVictoryModal);
    }

    setMapTokens(result.mapTokens);
    setPartyRows(result.partyRows);
    setSpellSlots(result.spellSlots);
    setCombatResources(result.resources);
    setConditions(result.conditions);
    setDeathSaves(result.deathSaves);
    setTurnMoveUsed(result.turnMoveUsed);
    setCombatOutcomes(result.outcomes);

    if (!result.battleEnded && result.hero) {
      const heroHpPct = (result.hero.hp || 0) / Math.max(1, result.hero.maxHp || 1);
      if (heroHpPct > 0 && heroHpPct < 0.30) {
        const loyal = (result.companions || []).find(c => c && (c.hp ?? 1) > 0 && c.unitType !== 'allied_squad' && !resolveTriggeredRef.current.has(c.id));
        if (loyal) {
          resolveTriggeredRef.current.add(loyal.id);
          setConditions(prev => applyResolveToConditions(prev, loyal.id, { rounds: 3, reason: 'Protecting you in dire peril', level: loyal.level || char?.level || 1 }).conditions);
          setStorybookEntries(prev => [...prev, { id: `res-${Date.now()}`, round: roundNumber, lines: [{ tone: 'crit', text: `Seeing you staggered, ${loyal.name} steps forward — fueled by fierce resolve!` }] }]);
          triggerDramaticArrival(`✦ ${loyal.name} Finds Their Resolve! ✦`, 'shimmer');
        }
      }
    }

    if (result.battleEnded) {
      setRoundNumber(1);
      setTurnResources(getInitialTurnResources(result.hero || char));
      setSelectedBonusAction(null);
      setSelectedMainAction(null);
      setInBattle(false);
      setBattleModalMinimized(false);
      setMapMode('world');
      resetBattleTransientState(true);
      await sendStoryMessage(result.dmPrompt, preVictorySnap ? { preTurnSnapOverride: preVictorySnap } : undefined);
      return { battleEnded: true, nextTurnRes: null };
    }
    if (result.turnPartial || result.grantExtraAction) {
      setTurnResources(ecoCheck.next);
      return { battleEnded: false, turnEnded: false, nextTurnRes: ecoCheck.next };
    }
    const freshNext = getInitialTurnResources(result.hero || char);
    setTurnResources(freshNext);
    setSelectedBonusAction(null);
    setSelectedMainAction(null);
    setRoundNumber(r => r + 1);
    // Send ONLY semantic outcomes (zero dice, d20s, modifiers, or AC numbers) to AI DM
    await sendStoryMessage(result.dmPrompt, preVictorySnap ? { preTurnSnapOverride: preVictorySnap } : undefined);
    return { battleEnded: false, turnEnded: true, nextTurnRes: freshNext };
  };

  // ============================================================
  // AI DUNGEON MASTER LOOP
  // ============================================================

  const buildSystemPrompt = () => {
    const gearNames = char.inventory.map(i => `${i.name}${i.equipped ? ` (equipped${i.slot ? ` in ${i.slot}` : ''})` : ''}`).join(', ');
    const compNames = companions.map(c => (typeof c === 'object' ? `${c.name} (${c.hp}/${c.maxHp} HP)` : c)).join(', ');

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
${buildActivePerksContext(char, FEATS_DB, selectedFeats)}${(() => {
  const ps = summarizePrestigeBonuses(prestige);
  const pr = getPrestigeRankInfo(prestige.runsCompleted);
  if ((prestige.runsCompleted || 0) === 0 && ps.totalRanksSpent === 0) return '';
  return `\nPRESTIGE LEGACY: ${pr.title} (${pr.badge}, ${prestige.runsCompleted || 0} ascensions, ${ps.totalRanksSpent} Shrine ranks; +${ps.hpBonus} starting HP, +${ps.goldBonus} starting gp, ${ps.combatRanks} Combat ranks, ${ps.loreRanks} Lore ranks). Honor veteran poise and relic lore subtly in prose without mentioning dice, rolls, or AC.`;
})()}
- SECRET HIDDEN ORIGIN: ${char.hiddenOrigin || 'Story Traveler'} (Keep this strictly SECRET from NPCs and characters in the story! They do not know the hero came from outside the book.)
${char.appearance ? `- Appearance: ${char.appearance}\n` : ''}${char.backstory ? `- Backstory/Origin: ${char.backstory}\n` : ''}- HP: ${char.hp}/${char.maxHp}${tempHp > 0 ? ` (+${tempHp} Temp HP)` : ''} | AC: ${calculateAC()} | Gold: ${char.gold} gp | XP: ${char.xp}
- Equipped & Carried Gear: ${gearNames || 'None'}
${currentPack.gearMask ? `WORLD-FITTING GEAR MASKING RULE:\n- ${currentPack.gearMask}\n` : ''}Keep responses vivid, concise (2-3 paragraphs), and end with a clear prompt or dice check request.${petLine}${loreBlock}
PACING (TOKEN-SAVER): Resolve minor actions smoothly in one punchy beat instead of dragging out small back-and-forths, and offer 2-3 clear choices when appropriate.
COMBAT NARRATION RULE (HIDDEN ROLLS — CLIENT-RESOLVED):
- When a fight starts or an ambush occurs, include [BATTLE_START: Real Creature Names] in your reply (e.g., [BATTLE_START: Hill Troll, Hill Troll] or [BATTLE_START: Orc, Orc, Goblin]) — ALWAYS use the real creature/enemy names, NEVER generic "Foe", "Foe 1", "Enemy", or "Creature". Never output map coordinates, grid positions, or "[X ft from ...]" text anywhere in your narration.
- All combat resolution (attacks, damage, AI companions, enemy turns, conditions, and death saves) happens deterministically on the client.
- When you receive a [Combat Round ... — Narrate Outcomes Only] message, write 2–3 punchy, vivid story sentences describing ONLY the verified outcomes provided.
- STRICT RULE: NEVER mention dice, die rolls, d20 results, modifiers, saving throws, difficulty numbers, or AC values anywhere in your narration.
- Do NOT emit [HP:] tags during active client-resolved combat (HP is already updated on the client).
- When combat concludes, include [BATTLE_END].
COMPANION BALANCE & TRADE RULES:
- Companions have extra plot-armor HP so they aren't easily killed early, but they MUST act in support/flanking roles at the player's level—NEVER overshadow or one-shot encounters.
- CANON COMPANION PRESENCE & EVOLUTION (honor novel departures, rescues & transformations!):
  - If a canonical character joins fresh, emit [COMP_JOIN: FullName | ShortRole] (e.g., [COMP_JOIN: Bilbo Baggins | Burglar • Hobbit]).
  - If a companion departs, falls, tumbles down a chasm, gets captured, swept away, or separated from the group (e.g., Bilbo falling or getting separated in Goblin-town, or Gandalf leaving before Mirkwood), emit [COMPANION_LEAVE: FullName | brief reason] so they are removed from the Companions tab and active battle while their level/XP remain silently saved for their return.
  - If a departed companion rejoins quietly in the story, emit [COMPANION_RETURN: FullName] (and when they found an iconic item while away, include item=Exact Item Name, e.g., [COMPANION_RETURN: Bilbo Baggins | item=The One Ring]).
  - If a companion bursts in for a dramatic mid-battle rescue (e.g., Gandalf rescuing the party against the Great Goblin), emit [COMPANION_ARRIVE: FullName | heal=N | flash] (or omit heal if none) — triggers a blazing white-gold flash and drops them straight into battle!
  - If a companion canonically transforms/evolves (e.g., Gandalf the Grey -> Gandalf the White after the Balrog), emit [COMPANION_EVOLVE: Old Name -> New Name | brief note] — updates them in place with radiant power and a bright flash.
- If the player gives or trades an item/gold with a companion, include [COMP_GEAR_ADD: CompanionName | ItemName], [COMP_GEAR_REMOVE: CompanionName | ItemName], or [COMP_GOLD: CompanionName | +/-amount].
- HEROIC RESOLVE (clutch narrative surges): When a character finds fierce courage in a pivotal moment (e.g., Thorin charging Azog the Pale Orc, Bilbo stepping in to defend Thorin, or the hero rallying against overwhelming odds), emit [RESOLVE: Name | brief reason | rounds=3] so they receive a temporary battle surge and golden shimmer banner (zero dice/modifier leaks in prose!).
- LOCATION & CHAPTER TRACKING: Whenever the party arrives at a new town, building, landmark, or area, emit [LOCATION: LocationName | Short 1-2 sentence description]. Whenever the party enters a new chapter region of the book, also emit [CHAPTER: N] (1-based chapter number matching the book's chapter path) so the header, World Atlas pin, and Chronicle stay in sync.
AUTO-SHEET SYNC RULES:
- Whenever the player takes damage, heals, earns XP, gains/spends gold, receives, loses, crafts, tempers, or enchants an item, you MUST emit concrete tags (never just narrate it in prose!): [HP: -6] (or +6), [XP: +50], [GOLD: +12] (or -10), [ITEM_ADD: Exact Item Name], [ITEM_REMOVE: Exact Item Name], or [ITEM_UPGRADE: Old Name -> New Name | effect] (e.g., [ITEM_UPGRADE: Steel Shield -> Elven-Tempered Steel Shield | +1 AC ward, lighter weight]). NEVER emit placeholder letters like N, X, or ? inside any tag.
- Only when the final chapter/climax of the book truly concludes and the story ends, emit [BOOK_END] so the player automatically earns their Phoenix Points.
- When the party takes a safe ~1-hour breather to bandage up and catch their breath outside battle, emit [SHORT_REST]. When the party camps overnight, sleeps at an inn, or rests until dawn, emit [LONG_REST]. Do NOT also emit a positive [HP: +5] tag alongside [SHORT_REST] or [LONG_REST] (the client automatically restores HP, spell slots, and abilities).

STRICT BOOK CANON & POV SHIFTING:
- Keep the plot, chapter events, locations, timeline, and character voices as faithful to the selected book's canon as possible. Do not veer into unrelated generic fantasy detours or kill off/sideline canon characters early unless the player's direct actions force a major turning point.
- Whenever the book naturally switches POV (between characters, factions, or distant locations), smoothly trigger a reality-shift narrative bridge that pulls the player's hero straight into the new POV scene (e.g., a flash of shadow, dream-walk, banner horn, or turning page) so the hero always experiences the canonical story firsthand with zero timeline drift.
- PETS, FAMILIARS & CLASS COMPANIONS: If the player buys, tames, or summons a pet/familiar/animal companion (e.g., Find Familiar, Ranger Beast Master, Warlock Pact of the Chain), emit [PET_ADD: Name | Type] (e.g., [PET_ADD: Fang | Wolf] or [PET_ADD: Pip | Imp]). To damage/heal it emit [PET_HP: -4] or [PET_HP: +4]. To dismiss/lose it emit [PET_REMOVE].
UNIQUENESS + CANON RULE: Every playthrough must feel unique and reactive to ${char.name}'s class (${char.charClass}), ancestry (${char.ancestry}), backstory, and past choices—introduce fresh encounters, personal dialogue, and dynamic side-moments while still keeping the novel's core canonical plot, locations, and major outcomes faithful.`;
  };

  const sendStoryMessage = async (overrideText, options = {}) => {
    const { baseMessagesOverride = null, rawUserMessage = false, preTurnSnapOverride = null } = options || {};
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
    const text = (rawUserMessage || rawText.startsWith('[Dice Roll')) ? rawText : `${speakerPrefix}${modeFormatted}`;
    const preTurnSnap = preTurnSnapOverride || buildTurnSnapshot(campaign);
    const userMsg = { id: `u-${Date.now()}`, role: 'user', text, snapshot: preTurnSnap };
    const baseMsgs = Array.isArray(baseMessagesOverride) ? baseMessagesOverride : (campaign.messages || []);
    const updatedMsgs = pruneMessageSnapshots([...baseMsgs, userMsg]);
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
        messages: pruneMessageSnapshots([
          ...prev.messages,
          { id: `a-${Date.now()}`, role: 'assistant', text: reply, snapshot: preTurnSnapOverride || buildTurnSnapshot(prev) }
        ]),
        updatedAt: new Date().toISOString()
      }));

      // Strict tag parser with validation & warnings (defensive sync)
      const { actions: parsedActions, warnings: parsedWarnings } = parseStoryTags(reply, {
        mapSize: MAP_SIZE,
        inBattle
      });
      if (parsedWarnings.length > 0) {
        console.warn('[Phoenix_DnD Tag Warnings]', parsedWarnings);
        setTagWarnings(parsedWarnings);
      }

      if (parsedActions.battleStart) {
        const resolvedNames = resolveBattleEnemyNames({
          taggedNames: parsedActions.battleEnemies,
          prose: reply,
          existingEnemies: []
        });
        const freshEnemies = resolvedNames.map((nm, idx) =>
          buildFreshEnemyToken(nm, idx, { heroLevel: char?.level || 1, world: campaign?.worldId })
        );
        setMapTokens(prev => [...prev.filter(t => t.type !== 'enemy'), ...freshEnemies]);
        setDisplayHpById(null);
        playbackHpRef.current = null;
        setTurnPlayback({ active: false, activeActorId: null, slamState: null, impactState: null, pulseState: null, effectState: null, projectileState: null });
        setPartyCommands(prev => ({
          ...prev,
          hero: { ...(prev?.hero || {}), targetId: freshEnemies[0]?.id || null, target: freshEnemies[0]?.name || '' }
        }));
        setInBattle(true);
        setBattleModalMinimized(false);
        setMapMode('battle');
        setTurnMoveUsed(0);
        setRoundNumber(1);
        setCombatOutcomes([]);
        setTurnResources(getInitialTurnResources(char));
        setSelectedBonusAction(null);
        setSelectedMainAction(null);
        setStorybookEntries([{ id: `start-${Date.now()}`, round: 0, isOpening: true, lines: [{ tone: 'dm', text: 'The moment breaks into open conflict. Choose your next move below.' }] }]);
      } else if (parsedActions.battleEnd) {
        const clientLivingEnemies = (mapTokens || []).filter(t => t.type === 'enemy' && (t.hp ?? 0) > 0);
        if (inBattle && clientLivingEnemies.length > 0) {
          // Client combat engine is sole authority on battle completion — ignore premature AI [BATTLE_END]
          console.warn('[Phoenix_DnD] Ignored premature [BATTLE_END]; living enemies remain:', clientLivingEnemies.length);
        } else {
          setInBattle(false);
          setBattleModalMinimized(false);
          setMapMode('world');
          resetBattleTransientState(true);
        }
      }
      if (parsedActions.shopOpen) {
        setShopOpen(true);
        showToast('A merchant is now available in the Gear tab!');
      } else if (parsedActions.shopClose) {
        setShopOpen(false);
      }

      const aiRestType = !inBattle
        ? (parsedActions.longRest ? 'long' : (parsedActions.shortRest ? 'short' : null))
        : null;
      if (aiRestType === 'long') longRest();
      else if (aiRestType === 'short') shortRest();
      const hpDelta = (aiRestType && parsedActions.hpDelta > 0) ? 0 : parsedActions.hpDelta;
      const pBonusForXp = summarizePrestigeBonuses(prestige, char);
      const xpDelta = parsedActions.xpDelta > 0
        ? Math.round(parsedActions.xpDelta * (1 + (pBonusForXp.xpBonusPct || 0) / 100))
        : parsedActions.xpDelta;
      if (parsedActions.bookEnd && !campaign.bookRewardClaimed) {
        claimBookCompletionReward(`Completed ${campaign.title || 'the story'}`);
      }
      const goldDelta = parsedActions.goldDelta;
      if (hpDelta || xpDelta || goldDelta) {
        setCampaign(prev => {
          const compXpRes = xpDelta > 0
            ? applyCompanionXpToList(prev.companions || [], xpDelta)
            : { nextCompanions: prev.companions || [], levelUps: [] };
          if (compXpRes.levelUps.length > 0) {
            setTimeout(() => showToast(compXpRes.levelUps.map(u => `${u.name} reaches Level ${u.to}!`).join(' ')), 350);
          }
          return {
            ...prev,
            character: {
              ...prev.character,
              hp: Math.max(0, Math.min(prev.character.maxHp, (prev.character.hp || 0) + hpDelta)),
              xp: Math.max(0, (prev.character.xp || 0) + xpDelta),
              gold: Math.max(0, (prev.character.gold || 0) + goldDelta)
            },
            companions: compXpRes.nextCompanions,
            history: compXpRes.levelUps.length > 0
              ? [...compXpRes.levelUps.map(u => `${u.name} reaches Level ${u.to}!`), ...(prev.history || [])]
              : prev.history
          };
        });
        const parts = [];
        if (hpDelta) parts.push(`HP ${hpDelta > 0 ? '+' : ''}${hpDelta}`);
        if (xpDelta) parts.push(`XP ${xpDelta > 0 ? '+' : ''}${xpDelta}`);
        if (goldDelta) parts.push(`Gold ${goldDelta > 0 ? '+' : ''}${goldDelta} gp`);
        if (parts.length) showToast(`Auto-updated: ${parts.join(', ')}`);
      }

      const invChangeNotes = [];
      const hydratedAddedItems = (parsedActions.itemsAdded || []).map((it, idx) =>
        hydrateLootItem({
          id: `rew-${Date.now()}-${idx}`,
          name: it.name,
          category: it.category && it.category !== 'Loot' ? it.category : undefined,
          desc: it.desc || 'Discovered during the adventure.'
        })
      );
      if (hydratedAddedItems.length > 0 || (parsedActions.itemsRemoved || []).length > 0 || (parsedActions.itemsUpgraded || []).length > 0) {
        setCampaign(prev => {
          let nextInv = [...(prev.character?.inventory || [])];
          const logNotes = [];
          hydratedAddedItems.forEach(it => {
            nextInv.push(it);
            invChangeNotes.push(`+ ${it.name}`);
            logNotes.push(`Acquired ${it.name}.`);
          });
          (parsedActions.itemsRemoved || []).forEach(remName => {
            const low = String(remName || '').toLowerCase();
            const idx = nextInv.findIndex(i => String(i?.name || '').toLowerCase() === low || String(i?.name || '').toLowerCase().includes(low));
            if (idx >= 0) {
              const removed = nextInv[idx];
              if ((removed.qty || 1) > 1) nextInv[idx] = { ...removed, qty: removed.qty - 1 };
              else nextInv.splice(idx, 1);
              invChangeNotes.push(`− ${removed.name}`);
              logNotes.push(`Lost ${removed.name}.`);
            }
          });
          (parsedActions.itemsUpgraded || []).forEach(upg => {
            const res = applyItemUpgradeToList(nextInv, upg, hydrateLootItem);
            if (res.upgradedItem) {
              nextInv = res.nextInventory;
              invChangeNotes.push(`↑ ${res.oldName} → ${res.upgradedItem.name}`);
              logNotes.push(`Upgraded ${res.oldName} to ${res.upgradedItem.name}!`);
            } else {
              const fallbackItem = hydrateLootItem({
                id: `upg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name: upg.newName || upg.oldName,
                effect: upg.effect || 'Enhanced by masterwork craft.',
                desc: upg.effect ? `Enhanced item: ${upg.effect}` : 'Enhanced item from your adventure.'
              });
              nextInv.push(fallbackItem);
              invChangeNotes.push(`↑ ${fallbackItem.name}`);
              logNotes.push(`Received upgraded ${fallbackItem.name}!`);
            }
          });
          const updatedMsgs = [...(prev.messages || [])];
          if (invChangeNotes.length > 0 && updatedMsgs.length > 0 && updatedMsgs[updatedMsgs.length - 1].role === 'assistant') {
            updatedMsgs[updatedMsgs.length - 1] = {
              ...updatedMsgs[updatedMsgs.length - 1],
              invChanges: [...(updatedMsgs[updatedMsgs.length - 1].invChanges || []), ...invChangeNotes]
            };
          }
          return {
            ...prev,
            character: { ...prev.character, inventory: nextInv },
            messages: updatedMsgs,
            history: logNotes.length > 0 ? [...logNotes, ...(prev.history || [])] : prev.history
          };
        });
        if (invChangeNotes.length > 0) {
          showToast(`Inventory updated: ${invChangeNotes.join(' • ')}`);
        }
      }
      if (goldDelta !== 0) {
        setCampaign(prev => {
          const updatedMsgs = [...(prev.messages || [])];
          if (updatedMsgs.length > 0 && updatedMsgs[updatedMsgs.length - 1].role === 'assistant') {
            updatedMsgs[updatedMsgs.length - 1] = {
              ...updatedMsgs[updatedMsgs.length - 1],
              invChanges: [...(updatedMsgs[updatedMsgs.length - 1].invChanges || []), `${goldDelta > 0 ? '+' : ''}${goldDelta} gp`]
            };
          }
          return { ...prev, messages: updatedMsgs };
        });
      }

      if (xpDelta > 0 || goldDelta > 0 || hydratedAddedItems.length > 0) {
        setRewardPopup({ xp: xpDelta > 0 ? xpDelta : 0, gold: goldDelta > 0 ? goldDelta : 0, items: hydratedAddedItems });
        setSelectedRewardItem(hydratedAddedItems[0] || null);
      }

      if (parsedActions.petAdded) {
        const pName = parsedActions.petAdded.name;
        const pType = parsedActions.petAdded.type;
        const matchedKey = Object.keys(PET_STATS_DB).find(k => k.toLowerCase() === pType.toLowerCase()) || 'Wolf';
        const base = PET_STATS_DB[matchedKey];
        setPet({ name: pName, type: matchedKey, hp: base.hp, maxHp: base.hp, note: '' });
        showToast(`Acquired ${pName} (${matchedKey})! Check Companions → Pet / Familiar.`);
      } else if (parsedActions.petHpDelta !== 0) {
        const d = parsedActions.petHpDelta;
        setPet(prev => prev.name ? { ...prev, hp: Math.max(0, Math.min(prev.maxHp, prev.hp + d)) } : prev);
      } else if (parsedActions.petRemoved) {
        setPet({ name: '', type: '', hp: 0, maxHp: 0, note: '' });
        setCompSubTab('party');
        showToast('Pet / Familiar dismissed.');
      }

      const addGearMatches = [...reply.matchAll(/\[COMP_GEAR_ADD:\s*([^|\]]+?)\s*\|\s*([^\]]+?)\s*\]/g)];
      const remGearMatches = [...reply.matchAll(/\[COMP_GEAR_REMOVE:\s*([^|\]]+?)\s*\|\s*([^\]]+?)\s*\]/g)];
      const goldMatches = [...reply.matchAll(/\[COMP_GOLD:\s*([^|\]]+?)\s*\|\s*([+-]?\d+)\s*\]/g)];
      if (
        parsedActions.companionsJoined.length ||
        parsedActions.companionsLeft.length ||
        parsedActions.companionsReturned.length ||
        parsedActions.companionsArrived.length ||
        parsedActions.companionsEvolved.length
      ) {
        const pendingArrivals = [];
        setCampaign(prev => {
          let nextComps = [...(prev.companions || [])];
          let nextDeparted = [...(prev.departedCompanions || [])];
          let nextHistory = [...(prev.history || [])];
          let nextHeroHp = prev.character?.hp;

          const findByKey = (arr, name) => {
            const k = getCanonicalCompanionKey(name) || String(name || '').toLowerCase();
            return arr.findIndex(c => {
              const nm = typeof c === 'string' ? c : c.name;
              return (getCanonicalCompanionKey(nm) || nm.toLowerCase()) === k;
            });
          };

          // Departures -> archive in departedCompanions preserving XP, level, HP, stance & reason
          parsedActions.companionsLeft.forEach(entry => {
            const [rawName, rawReason] = String(entry || '').split('|').map(s => s.trim());
            if (!rawName) return;
            const idx = findByKey(nextComps, rawName);
            if (idx >= 0) {
              const leaving = getRichCompanion(nextComps[idx]);
              nextComps.splice(idx, 1);
              const depIdx = findByKey(nextDeparted, leaving.name);
              const archived = { ...leaving, reason: rawReason || 'Parted ways in the story' };
              if (depIdx >= 0) nextDeparted[depIdx] = archived;
              else nextDeparted.push(archived);
              nextHistory.unshift(`${leaving.name} departed (${archived.reason}).`);
              showToast(`${leaving.name} left the party.`);
            }
          });

          // Fresh joins (checks departedCompanions first to avoid losing XP or duplicating)
          parsedActions.companionsJoined.forEach(entry => {
            const [rawName, rawRole] = String(entry || '').split('|').map(s => s.trim());
            if (!rawName) return;
            if (findByKey(nextComps, rawName) >= 0) return;
            const depIdx = findByKey(nextDeparted, rawName);
            if (depIdx >= 0) {
              const restored = { ...nextDeparted[depIdx] };
              delete restored.reason;
              nextDeparted.splice(depIdx, 1);
              nextComps.push(restored);
              nextHistory.unshift(`${restored.name} rejoined the party.`);
              pendingArrivals.push({ label: `✦ ${restored.name} Returns! ✦`, flashType: shouldTriggerRadiantFlash(restored.name) });
            } else {
              nextComps.push(getRichCompanion({
                id: `comp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name: rawName,
                role: rawRole || 'Canonical Companion'
              }));
              showToast(`${rawName} joined your party!`);
            }
          });

          // Returns -> restore exact saved XP, level, kit from departedCompanions (+ optional iconic item=...)
          parsedActions.companionsReturned.forEach(entry => {
            const { name: rawName, items: returnItems, forceFlash } = parseCompanionArrivalPayload(entry);
            if (!rawName) return;
            const existingIdx = findByKey(nextComps, rawName);
            let targetComp;
            if (existingIdx >= 0) {
              targetComp = attachSignatureItemsToCompanion(getRichCompanion(nextComps[existingIdx]), returnItems);
              nextComps[existingIdx] = targetComp;
            } else {
              const depIdx = findByKey(nextDeparted, rawName);
              const baseRestored = depIdx >= 0
                ? (() => { const r = { ...nextDeparted[depIdx] }; delete r.reason; nextDeparted.splice(depIdx, 1); return r; })()
                : getRichCompanion({ id: `comp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: rawName });
              const catchUp = applyReturnCatchUpXp(baseRestored, prev.character, nextComps);
              targetComp = attachSignatureItemsToCompanion(catchUp.companion, returnItems);
              targetComp._catchUpTo = catchUp.leveledUp ? catchUp.toLevel : null;
              nextComps.push(targetComp);
            }
            const lvlNote = targetComp._catchUpTo ? ` and has grown to Level ${targetComp._catchUpTo}!` : '';
            if (targetComp._catchUpTo) delete targetComp._catchUpTo;
            const itemNote = returnItems.length > 0 ? ` (bearing ${returnItems.join(', ')})` : '';
            nextHistory.unshift(`${targetComp.name} returned to the company${itemNote}${lvlNote || '.'}`);
            if (returnItems.length > 0 || lvlNote) showToast(`${targetComp.name} returns${itemNote}${lvlNote || '!'}`);
            pendingArrivals.push({ label: `✦ ${targetComp.name} Returns${itemNote}! ✦`, flashType: shouldTriggerRadiantFlash(targetComp.name, { forceFlash }) });
          });

          // Mid-battle dramatic rescues (+ optional iconic item=...)
          parsedActions.companionsArrived.forEach(entry => {
            const { name: rawName, heal, forceFlash, items: arriveItems } = parseCompanionArrivalPayload(entry);
            if (!rawName) return;
            const existingIdx = findByKey(nextComps, rawName);
            if (existingIdx >= 0) {
              nextComps[existingIdx] = attachSignatureItemsToCompanion(getRichCompanion(nextComps[existingIdx]), arriveItems);
            } else {
              const depIdx = findByKey(nextDeparted, rawName);
              const baseRestored = depIdx >= 0
                ? (() => { const r = { ...nextDeparted[depIdx] }; delete r.reason; nextDeparted.splice(depIdx, 1); return r; })()
                : getRichCompanion({ id: `comp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: rawName });
              const catchUp = applyReturnCatchUpXp(baseRestored, prev.character, nextComps);
              nextComps.push(attachSignatureItemsToCompanion(catchUp.companion, arriveItems));
              if (catchUp.leveledUp) {
                nextHistory.unshift(`${catchUp.companion.name} returned and has grown to Level ${catchUp.toLevel}!`);
              }
            }
            if (heal > 0) {
              nextHeroHp = Math.min(prev.character.maxHp, (prev.character.hp || 0) + heal);
              nextComps = nextComps.map(c => ({ ...c, hp: Math.min(c.maxHp ?? 28, (c.hp ?? 28) + heal) }));
            }
            const itemNote = arriveItems.length > 0 ? ` (bearing ${arriveItems.join(', ')})` : '';
            nextHistory.unshift(`${rawName} arrived dramatically${itemNote}${heal > 0 ? ` (+${heal} HP to allies)` : ''}!`);
            if (arriveItems.length > 0) showToast(`${rawName} arrives${itemNote}!`);
            pendingArrivals.push({ label: `✦ ${rawName} Arrives${itemNote}! ✦`, flashType: shouldTriggerRadiantFlash(rawName, { isArrive: true, forceFlash }) });
          });

          // Canon evolutions (e.g., Gandalf the Grey -> Gandalf the White | item=White Staff)
          parsedActions.companionsEvolved.forEach(entry => {
            const ev = parseCompanionEvolvePayload(entry);
            if (!ev) return;
            const idx = findByKey(nextComps, ev.oldName);
            if (idx >= 0) {
              const curBase = getRichCompanion(nextComps[idx]);
              const cur = applyReturnCatchUpXp(curBase, prev.character, nextComps).companion;
              const boostHp = Math.round((cur.maxHp || 36) * 0.25);
              const nextMaxHp = (cur.maxHp || 36) + boostHp;
              const evolved = {
                ...cur,
                name: ev.newName,
                maxHp: nextMaxHp,
                hp: nextMaxHp,
                ac: (cur.ac || 13) + 1,
                evolvedNote: ev.note || `Evolved from ${ev.oldName}`,
                stats: { ...(cur.stats || {}), wis: Math.min(20, (cur.stats?.wis || 14) + 2), cha: Math.min(20, (cur.stats?.cha || 14) + 2) }
              };
              nextComps[idx] = attachSignatureItemsToCompanion(evolved, ev.items || []);
              const itemNote = ev.items && ev.items.length > 0 ? ` (bearing ${ev.items.join(', ')})` : '';
              nextHistory.unshift(`${ev.oldName} returned as ${ev.newName}${itemNote}!`);
              pendingArrivals.push({ label: `✦ ${ev.newName} Returns${itemNote}! ✦`, flashType: 'radiant' });
            }
          });

          nextComps = dedupeCompanions(nextComps);
          return {
            ...prev,
            character: { ...prev.character, hp: nextHeroHp },
            companions: nextComps,
            departedCompanions: nextDeparted,
            history: nextHistory
          };
        });
        if (parsedActions.companionsLeft.length > 0) {
          const leftKeys = new Set(
            parsedActions.companionsLeft
              .map(entry => String(entry || '').split('|')[0].trim())
              .filter(Boolean)
              .map(nm => getCanonicalCompanionKey(nm) || nm.toLowerCase())
          );
          setMapTokens(prev => (prev || []).filter(t => {
            if (!t || t.id === 'hero' || t.type === 'enemy') return true;
            const nm = String(t.name || t.label || '');
            const tk = getCanonicalCompanionKey(nm) || nm.toLowerCase();
            return !leftKeys.has(tk);
          }));
        }
        if (pendingArrivals.length > 0) {
          const top = pendingArrivals[pendingArrivals.length - 1];
          triggerDramaticArrival(top.label, top.flashType);
        }
      }

      if (parsedActions.resolves && parsedActions.resolves.length > 0) {
        parsedActions.resolves.forEach(entry => {
          const { name: rawName, reason, rounds } = parseResolveTagPayload(entry);
          if (!rawName) return;
          const low = rawName.toLowerCase();
          const heroNameLow = String(char?.name || '').toLowerCase();
          let targetId = null;
          let displayName = rawName;
          let targetLevel = char?.level || 1;
          if (low === 'hero' || low === heroNameLow || (heroNameLow && low.includes(heroNameLow))) {
            targetId = 'hero';
            displayName = char?.name || 'Hero';
            targetLevel = char?.level || 1;
          } else {
            const key = getCanonicalCompanionKey(rawName) || low;
            const match = (companions || []).map(getRichCompanion).find(c =>
              (getCanonicalCompanionKey(c.name) || c.name.toLowerCase()) === key
            );
            if (match) {
              targetId = match.id;
              displayName = match.name;
              targetLevel = match.level || char?.level || 1;
            }
          }
          if (!targetId) return;
          const res = applyResolveToConditions(conditions, targetId, { rounds, reason, level: targetLevel });
          setConditions(prev => applyResolveToConditions(prev, targetId, { rounds, reason, level: targetLevel }).conditions);
          if (targetId === 'hero') setTempHp(prev => Math.max(prev, res.tempHp));
          resolveTriggeredRef.current.add(targetId);
          setCampaign(prev => ({
            ...prev,
            history: [`${displayName} found their resolve (${reason}).`, ...(prev.history || [])]
          }));
          triggerDramaticArrival(`✦ ${displayName} Finds ${displayName === char?.name ? 'Their' : 'Their'} Resolve! ✦`, 'shimmer');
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
      if (parsedActions.moves.length > 0) {
        setMapTokens(prev => {
          const next = [...prev];
          parsedActions.moves.forEach(({ id, x, y }) => {
            const idx = next.findIndex(t => t.id === id);
            if (idx >= 0) next[idx] = { ...next[idx], x, y };
          });
          return next;
        });
      }
      if (parsedActions.chapterTarget !== null && parsedActions.chapterTarget >= 0 && parsedActions.chapterTarget < chapters.length) {
        const targetIdx = parsedActions.chapterTarget;
        setCampaign(prev => {
          if ((prev.chapterIndex || 0) === targetIdx) return prev;
          const chLabel = chapters[targetIdx] || `Ch. ${targetIdx + 1}`;
          const note = `Reached ${chLabel}.`;
          const hasNote = (prev.history || []).includes(note);
          return {
            ...prev,
            chapterIndex: targetIdx,
            history: hasNote ? prev.history : [note, ...(prev.history || [])]
          };
        });
        setSelectedAtlasChapter(null);
      } else if (parsedActions.chapterAdvance) {
        setCampaign(prev => {
          const nextIdx = Math.min(Math.max(0, chapters.length - 1), (prev.chapterIndex || 0) + 1);
          if (nextIdx === (prev.chapterIndex || 0)) return prev;
          const chLabel = chapters[nextIdx] || `Ch. ${nextIdx + 1}`;
          const note = `Reached ${chLabel}.`;
          const hasNote = (prev.history || []).includes(note);
          return {
            ...prev,
            chapterIndex: nextIdx,
            history: hasNote ? prev.history : [note, ...(prev.history || [])]
          };
        });
        setSelectedAtlasChapter(null);
      }
      const locMatch = reply.match(/\[LOCATION:\s*([^|\]]+?)(?:\s*\|\s*([^\]]+?))?\s*\]/i);
      if (locMatch) {
        const locName = locMatch[1].trim();
        const locDesc = (locMatch[2] || `A notable location visited during ${currentChapter}.`).trim();
        if (locName) {
          setCurrentLocation({ name: locName, desc: locDesc });
          const inferredCh = inferChapterIndexForLocation(locName, locDesc, campaign?.worldId, campaign?.title);
          if (typeof inferredCh === 'number' && inferredCh >= 0 && inferredCh < chapters.length) {
            setCampaign(prev => {
              const cur = prev.chapterIndex || 0;
              if (inferredCh <= cur) return prev;
              const chLabel = chapters[inferredCh] || `Ch. ${inferredCh + 1}`;
              const note = `Reached ${chLabel}.`;
              const hasNote = (prev.history || []).includes(note);
              return {
                ...prev,
                chapterIndex: inferredCh,
                history: hasNote ? prev.history : [note, ...(prev.history || [])]
              };
            });
            setSelectedAtlasChapter(null);
          }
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
        // Fallback: infer active scene & chapter from the DM's latest prose (ignoring distant future mentions)
        const inferredScene = inferSceneAndChapterFromMessages(
          [...(campaign.messages || []), { role: 'assistant', text: reply }],
          campaign?.worldId,
          campaign?.title,
          campaign?.chapterIndex || 0
        );
        if (inferredScene) {
          setCurrentLocation({ name: inferredScene.name, desc: inferredScene.desc });
          setDiscoveredLocations(prev => {
            const existsIdx = prev.findIndex(l => l.name.toLowerCase() === inferredScene.name.toLowerCase());
            if (existsIdx >= 0) {
              setSelectedLocationIdx(existsIdx);
              return prev;
            }
            const next = [...prev, { name: inferredScene.name, desc: inferredScene.desc }];
            setSelectedLocationIdx(next.length - 1);
            return next;
          });
          if (typeof inferredScene.chapterIdx === 'number' && inferredScene.chapterIdx > (campaign?.chapterIndex || 0) && inferredScene.chapterIdx < chapters.length) {
            setCampaign(prev => {
              const cur = prev.chapterIndex || 0;
              if (inferredScene.chapterIdx <= cur) return prev;
              const chLabel = chapters[inferredScene.chapterIdx] || `Ch. ${inferredScene.chapterIdx + 1}`;
              const note = `Reached ${chLabel}.`;
              const hasNote = (prev.history || []).includes(note);
              return {
                ...prev,
                chapterIndex: inferredScene.chapterIdx,
                history: hasNote ? prev.history : [note, ...(prev.history || [])]
              };
            });
            setSelectedAtlasChapter(null);
          }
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
        messages: [{ id: `a-${Date.now()}`, role: 'assistant', text: reply, snapshot: buildTurnSnapshot(prev) }],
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
    setCampaign(prev => {
      const inv = prev.character.inventory || [];
      const targetRaw = inv.find(i => i.id === id);
      if (!targetRaw) return prev;
      const target = hydrateLootItem(targetRaw);
      const targetSlot = inferWearableSlot(target);
      const turningOn = !targetRaw.equipped;

      if (!turningOn) {
        return {
          ...prev,
          character: {
            ...prev.character,
            inventory: inv.map(i => i.id === id ? { ...i, equipped: false, equippedSlot: undefined } : i)
          }
        };
      }

      if (targetSlot === 'ring') {
        const ring1Taken = inv.some(i => i.id !== id && i.equipped && (i.equippedSlot === 'ring1' || (!i.equippedSlot && inferWearableSlot(hydrateLootItem(i)) === 'ring')));
        const ring2Taken = inv.some(i => i.id !== id && i.equipped && i.equippedSlot === 'ring2');
        const nextRingSlot = !ring1Taken ? 'ring1' : (!ring2Taken ? 'ring2' : 'ring1');
        return {
          ...prev,
          character: {
            ...prev.character,
            inventory: inv.map(i => {
              if (i.id === id) return { ...i, slot: 'ring', equipped: true, equippedSlot: nextRingSlot };
              if (i.equipped && (i.equippedSlot === nextRingSlot || (nextRingSlot === 'ring1' && !i.equippedSlot && inferWearableSlot(hydrateLootItem(i)) === 'ring'))) {
                return { ...i, equipped: false, equippedSlot: undefined };
              }
              return i;
            })
          }
        };
      }

      return {
        ...prev,
        character: {
          ...prev.character,
          inventory: inv.map(i => {
            if (i.id === id) return { ...i, ...(targetSlot ? { slot: targetSlot } : {}), equipped: true, ...(targetSlot ? { equippedSlot: targetSlot } : {}) };
            if (targetSlot && i.equipped && inferWearableSlot(hydrateLootItem(i)) === targetSlot) {
              return { ...i, equipped: false, equippedSlot: undefined };
            }
            return i;
          })
        }
      };
    });
  };

  const removeItem = (id) => {
    setCampaign(prev => ({
      ...prev,
      character: { ...prev.character, inventory: prev.character.inventory.filter(i => i.id !== id) }
    }));
  };

  const useConsumableItem = (id) => {
    const raw = (char.inventory || []).find(i => i.id === id);
    if (!raw) return;
    const item = hydrateLootItem(raw);
    const healExpr = item.healing || (/heal|potion|vial|elixir|salve|poultice|bandage|herb/i.test(item.name) ? '2d4+2' : '');
    let healAmt = 0;
    if (healExpr && typeof rollDiceExprCore === 'function') {
      healAmt = Math.max(1, rollDiceExprCore(healExpr));
    } else if (healExpr) {
      healAmt = 7;
    }
    setCampaign(prev => {
      const nextInv = (prev.character.inventory || [])
        .map(i => (i.id === id ? { ...i, qty: (i.qty || 1) - 1 } : i))
        .filter(i => (i.qty || 1) > 0);
      return {
        ...prev,
        character: {
          ...prev.character,
          hp: healAmt > 0 ? Math.min(prev.character.maxHp, (prev.character.hp || 0) + healAmt) : prev.character.hp,
          inventory: nextInv
        },
        history: [
          healAmt > 0 ? `Used ${item.name} (+${healAmt} HP).` : `Used ${item.name}.`,
          ...(prev.history || [])
        ]
      };
    });
    showToast(healAmt > 0 ? `Used ${item.name} — restored +${healAmt} HP!` : `Used ${item.name}!`);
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
    const pRank = getPrestigeRankInfo(prestige.runsCompleted);
    const showPrestigePill = (prestige.runsCompleted || 0) > 0 || (prestige.points || 0) > 0;
    const embers = [
      { left: '12%', delay: '0s', dur: '7s', size: 3 },
      { left: '24%', delay: '1.8s', dur: '8.5s', size: 2 },
      { left: '38%', delay: '3.2s', dur: '6.8s', size: 3 },
      { left: '52%', delay: '0.7s', dur: '9s', size: 2 },
      { left: '66%', delay: '2.5s', dur: '7.4s', size: 3 },
      { left: '78%', delay: '4.1s', dur: '8.2s', size: 2 },
      { left: '88%', delay: '1.1s', dur: '6.5s', size: 3 }
    ];
    return (
      <div className="min-h-screen bg-[#120c08] text-amber-50 flex flex-col items-center justify-center px-5 py-8 relative overflow-hidden">
        <style>{`
          @keyframes phoenixGlow {
            0%, 100% { transform: scale(1); opacity: 0.92; filter: drop-shadow(0 0 18px rgba(245, 158, 11, 0.48)); }
            50% { transform: scale(1.03); opacity: 1; filter: drop-shadow(0 0 30px rgba(251, 191, 36, 0.72)); }
          }
          @keyframes emberRise {
            0% { transform: translateY(0) translateX(0); opacity: 0; }
            18% { opacity: 0.75; }
            80% { opacity: 0.35; }
            100% { transform: translateY(-190px) translateX(12px); opacity: 0; }
          }
          .phoenix-emblem-anim { animation: phoenixGlow 4.6s ease-in-out infinite; transform-origin: center; }
          .phoenix-ember { animation: emberRise linear infinite; }
          @media (prefers-reduced-motion: reduce) {
            .phoenix-emblem-anim, .phoenix-ember { animation: none !important; }
          }
        `}</style>

        {/* Atmospheric Midnight-Espresso & Ember Backdrop */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,_rgba(245,158,11,0.24),_rgba(124,45,18,0.12)_38%,_transparent_70%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_92%,_rgba(153,27,27,0.22),_transparent_52%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,_rgba(18,12,8,0.2)_0%,_rgba(10,7,5,0.75)_100%)] pointer-events-none" />

        {/* Subtle Rising Ember Motes */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {embers.map((e, i) => (
            <span
              key={i}
              className="phoenix-ember absolute bottom-6 rounded-full bg-amber-300/80"
              style={{
                left: e.left,
                width: e.size,
                height: e.size,
                animationDelay: e.delay,
                animationDuration: e.dur,
                boxShadow: '0 0 8px rgba(251,191,36,0.7)'
              }}
            />
          ))}
        </div>

        <div className="relative z-10 w-full max-w-sm text-center space-y-5">
          {/* Sculpted Layered Inline SVG Phoenix Emblem */}
          <div className="relative mx-auto w-52 h-44 flex items-center justify-center">
            <div className="absolute w-44 h-44 rounded-full bg-[radial-gradient(circle,_rgba(251,191,36,0.26)_0%,_rgba(234,88,12,0.12)_42%,_transparent_72%)] pointer-events-none" />
            <svg
              viewBox="0 0 240 200"
              className="w-full h-full phoenix-emblem-anim"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-label="Rising Phoenix Emblem"
            >
              <defs>
                <radialGradient id="phxCore" cx="50%" cy="46%" r="50%">
                  <stop offset="0%" stopColor="#fff8d6" />
                  <stop offset="45%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="phxWingOuter" x1="120" y1="22" x2="120" y2="145" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fde68a" />
                  <stop offset="32%" stopColor="#f59e0b" />
                  <stop offset="72%" stopColor="#ea580c" />
                  <stop offset="100%" stopColor="#991b1b" />
                </linearGradient>
                <linearGradient id="phxWingInner" x1="120" y1="30" x2="120" y2="126" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fff8d6" />
                  <stop offset="48%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#c2410c" />
                </linearGradient>
                <linearGradient id="phxBody" x1="120" y1="18" x2="120" y2="188" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fff3c4" />
                  <stop offset="35%" stopColor="#f59e0b" />
                  <stop offset="74%" stopColor="#ea580c" />
                  <stop offset="100%" stopColor="#7f1d1d" />
                </linearGradient>
                <linearGradient id="phxTail" x1="120" y1="112" x2="120" y2="196" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fbbf24" />
                  <stop offset="55%" stopColor="#ea580c" />
                  <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0.92" />
                </linearGradient>
              </defs>

              {/* Soft Radiant Halo Behind Chest */}
              <circle cx="120" cy="88" r="56" fill="url(#phxCore)" opacity="0.4" />

              {/* Flowing Ribbon Tail Plumes */}
              <path
                d="M114 114 C104 136 86 156 68 176 C84 166 100 150 112 132 C108 152 102 170 92 186 C106 172 115 154 120 134 C125 154 134 172 148 186 C138 170 132 152 128 132 C140 150 156 166 172 176 C154 156 136 136 126 114 Z"
                fill="url(#phxTail)"
              />
              <path
                d="M120 118 C115 144 112 168 120 194 C128 168 125 144 120 118 Z"
                fill="#fde68a"
                opacity="0.9"
              />

              {/* Left Sweeping Primary Wing */}
              <path
                d="M116 96 C92 78 58 46 18 32 C28 50 40 62 56 68 C36 64 20 62 10 66 C26 78 44 82 64 82 C44 86 28 92 20 100 C38 104 58 100 76 92 C60 104 46 114 38 124 C60 120 82 110 102 96 Z"
                fill="url(#phxWingOuter)"
              />
              {/* Right Sweeping Primary Wing */}
              <path
                d="M124 96 C148 78 182 46 222 32 C212 50 200 62 184 68 C204 64 220 62 230 66 C214 78 196 82 176 82 C196 86 212 92 220 100 C202 104 182 100 164 92 C180 104 194 114 202 124 C180 120 158 110 138 96 Z"
                fill="url(#phxWingOuter)"
              />

              {/* Left Inner Layered Feathers */}
              <path
                d="M116 86 C94 68 68 48 40 44 C52 58 66 68 82 72 C64 74 52 78 44 84 C62 88 80 86 98 80 C84 92 72 102 64 110 C84 106 100 98 114 90 Z"
                fill="url(#phxWingInner)"
                opacity="0.92"
              />
              {/* Right Inner Layered Feathers */}
              <path
                d="M124 86 C146 68 172 48 200 44 C188 58 174 68 158 72 C176 74 188 78 196 84 C178 88 160 86 142 80 C156 92 168 102 176 110 C156 106 140 98 126 90 Z"
                fill="url(#phxWingInner)"
                opacity="0.92"
              />

              {/* Sculpted Secondary Upper Wing Tips */}
              <path
                d="M116 74 C98 54 78 36 58 26 C70 42 82 56 98 66 Z"
                fill="#fff3c4"
                opacity="0.88"
              />
              <path
                d="M124 74 C142 54 162 36 182 26 C170 42 158 56 142 66 Z"
                fill="#fff3c4"
                opacity="0.88"
              />

              {/* Graceful Body, Neck & Proud Head */}
              <path
                d="M120 32 C113 38 110 46 112 56 C106 68 104 86 111 106 C114 115 117 122 120 128 C123 122 126 115 129 106 C136 86 134 68 128 56 C130 46 127 38 120 32 Z"
                fill="url(#phxBody)"
              />
              {/* Glowing Golden Chest Heart */}
              <path
                d="M120 66 C113 76 113 92 120 106 C127 92 127 76 120 66 Z"
                fill="#fff8d6"
                opacity="0.85"
              />
              {/* Tri-Point Flame Crest */}
              <path d="M120 12 L115 29 L120 23 L125 29 Z" fill="#fff8d6" />
              <path d="M110 20 L114 34 L107 30 Z" fill="#fbbf24" />
              <path d="M130 20 L126 34 L133 30 Z" fill="#fbbf24" />
              {/* Subtle Beak & Bright Eye */}
              <path d="M120 34 L125 39 L120 42 L115 39 Z" fill="#fde68a" />
              <circle cx="117.5" cy="37.5" r="1.2" fill="#451a03" />
              <circle cx="122.5" cy="37.5" r="1.2" fill="#451a03" />

              {/* Crisp Spark Highlights */}
              <circle cx="48" cy="24" r="1.6" fill="#fef08a" opacity="0.8" />
              <circle cx="192" cy="24" r="1.6" fill="#fef08a" opacity="0.8" />
              <circle cx="120" cy="8" r="1.8" fill="#fff8d6" opacity="0.9" />
            </svg>
          </div>

          {/* Serif Metallic Gold Title & Ornamental Divider */}
          <div className="space-y-2">
            <h1
              className="text-4xl sm:text-5xl font-black tracking-tight bg-gradient-to-b from-[#fff5cc] via-[#fbbf24] to-[#c2410c] bg-clip-text text-transparent drop-shadow-[0_2px_12px_rgba(245,158,11,0.3)]"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              Phoenix D&amp;D
            </h1>
            <div className="flex items-center justify-center gap-3 text-amber-400/70">
              <span className="h-px w-12 bg-gradient-to-r from-transparent to-amber-500/60" />
              <span className="text-xs leading-none">✦</span>
              <span className="h-px w-12 bg-gradient-to-l from-transparent to-amber-500/60" />
            </div>
            <p className="text-xs sm:text-sm text-amber-100/65 tracking-wide">
              Storybook AI Dungeon Master • Canonical Worlds
            </p>
            {showPrestigePill && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => { setScreen('game'); setActiveTab('sheet'); setSheetSubTab('prestige'); }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/12 border border-amber-400/35 hover:border-amber-300/60 text-[11px] font-bold text-amber-200 transition"
                >
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  {pRank.title} ({pRank.badge}) • {prestige.points || 0} PP
                </button>
              </div>
            )}
          </div>

          {/* Clean Balanced Action Hierarchy */}
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => setScreen('game')}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 hover:brightness-105 text-[#1a1109] font-black text-base shadow-[0_6px_26px_rgba(245,158,11,0.32)] flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <BookOpen className="w-5 h-5" /> Continue: {char.name} (Lv.{char.level})
            </button>
            <button
              type="button"
              onClick={handleStartNewAdventure}
              className="w-full py-3 rounded-2xl bg-stone-900/75 hover:bg-stone-800/85 border border-amber-500/35 text-amber-200 font-bold text-sm backdrop-blur-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Sword className="w-4 h-4 text-amber-400" /> Start New Adventure
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setScreen('builder')}
                className="py-2.5 rounded-2xl bg-stone-950/70 hover:bg-stone-900/90 border border-stone-700/80 text-stone-200 font-semibold text-xs backdrop-blur-sm flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 text-amber-400" /> New Character
              </button>
              {roster.length > 0 ? (
                <button
                  type="button"
                  onClick={() => { setPendingStoryForRoster(false); setShowRosterModal(true); }}
                  className="py-2.5 rounded-2xl bg-stone-950/70 hover:bg-stone-900/90 border border-stone-700/80 text-stone-200 font-semibold text-xs backdrop-blur-sm flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-amber-400" /> Roster ({roster.length})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => { setScreen('game'); setActiveTab('settings'); }}
                  className="py-2.5 rounded-2xl bg-stone-950/70 hover:bg-stone-900/90 border border-stone-700/80 text-stone-200 font-semibold text-xs backdrop-blur-sm flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-amber-400" /> Settings
                </button>
              )}
            </div>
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
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-black text-amber-400">Character Builder</h1>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  try { localStorage.removeItem(LAST_CHAR_TEMPLATE_KEY); } catch {}
                  setBuilder({ ...DEFAULT_BUILDER_STATE, stats: { ...DEFAULT_BUILDER_STATE.stats }, selectedBook: WORLD_PACKS.lotr.books[1] });
                  setLockedHeroName('');
                  showToast('Character builder reset to defaults.');
                }}
                className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-amber-500/40 text-[11px] font-semibold text-slate-400 hover:text-amber-200"
              >
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={() => setScreen('title')}
                className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs text-slate-300"
              >
                Back
              </button>
            </div>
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
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400">Character Name</span>
                  {Boolean(reusingHeroId || lockedHeroName) && (
                    <span className="text-[10px] font-semibold text-amber-300/90">Locked from previous hero</span>
                  )}
                </div>
                <input
                  value={lockedHeroName || builder.name}
                  readOnly={Boolean(reusingHeroId || lockedHeroName)}
                  disabled={Boolean(reusingHeroId || lockedHeroName)}
                  onChange={e => { if (!lockedHeroName && !reusingHeroId) setBuilder(b => ({ ...b, name: e.target.value })); }}
                  placeholder="Character Name (e.g., Tav, Aria Ashford)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm disabled:opacity-65 disabled:cursor-not-allowed"
                />
              </div>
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
      <DramaticArrivalOverlay arrival={dramaticArrival} />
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
        {/* ================= CHARACTER SHEET TAB ================= */}
        {activeTab === 'sheet' && (() => {
          const stats = char.stats || { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
          const curLevel = char.level || 1;
          const nextLevelXp = XP_TABLE[curLevel] ?? XP_TABLE[XP_TABLE.length - 1];
          const prevLevelXp = XP_TABLE[Math.max(0, curLevel - 1)] ?? 0;
          const xpSpan = Math.max(1, nextLevelXp - prevLevelXp);
          const xpPct = Math.max(0, Math.min(100, Math.round((((char.xp || 0) - prevLevelXp) / xpSpan) * 100)));
          const hpPct = Math.max(0, Math.min(100, Math.round(((char.hp || 0) / Math.max(1, char.maxHp || 1)) * 100)));
          const equippedGear = (char.inventory || []).filter(i => i.equipped);
          const heroConditions = conditions.filter(c => c.targetId === 'hero');
          const secondWindLeft = Math.max(0, getMaxSecondWindUses(char) - (combatResources.secondWindUsed || 0));
          const actionSurgeLeft = Math.max(0, getMaxActionSurgeUses(char) - (combatResources.actionSurgeUsed || 0));
          const rageLeft = Math.max(0, getMaxRageUses(char) - (combatResources.rageUsed || 0));
          const heroFeats = [...new Set([...(char.feats || []), ...(selectedFeats || [])])];
          const heroSkills = [...new Set([...(char.skills || []), ...Object.keys(skillRanks || {}).filter(k => (skillRanks[k] || 0) > 0)])];
          const heroCantrips = (char.cantrips || []).map(s => ({ name: typeof s === 'string' ? s : s?.name || 'Cantrip', level: 0 }));
          const heroLeveled = (char.spells || []).map(s => ({ name: typeof s === 'string' ? s : s?.name || 'Spell', level: Math.max(1, Number(typeof s === 'object' ? s?.level : 1) || 1) }));
          const heroSpells = [...heroCantrips, ...heroLeveled];
          const gloomInit = hasSubclass(char, 'gloom stalker') ? Math.max(0, calcMod(stats.wis)) : 0;
          const initBonus = calcMod(stats.dex) + (heroFeats.some(f => String(f).toLowerCase().includes('alert')) ? 5 : 0) + gloomInit;

          const MASTERY_DESC = {
            cleave: 'On a hit, slice into a second nearby foe (extra splash damage against mobs/swarms).',
            graze: 'Even on a miss, your weapon glances for ability-modifier damage.',
            nick: 'Allows an extra light offhand follow-up strike in the same turn.',
            push: 'Drives a hit target backward on the battlefield.',
            sap: 'Throws the target off-balance, imposing disadvantage on their next attack.',
            slow: 'Reduces the target’s speed on a hit.',
            topple: 'Forces the target off its feet (knocked prone) on a failed balance check.',
            vex: 'Exposes a gap in the target’s defense, granting advantage on your next strike.'
          };
          const ABILITY_DESC = {
            str: 'Governs raw power, heavy melee weapon attacks and damage, grappling, shoving, and carrying capacity.',
            dex: 'Governs agility, finesse & ranged weapon attacks, Armor Class (unless wearing heavy armor), and Initiative order.',
            con: 'Governs toughness, maximum Hit Points, Short Rest healing, and resisting poison/exhaustion.',
            int: 'Governs memory, logic, arcane lore, investigation, and Wizard spellcasting.',
            wis: 'Governs intuition, awareness, healing, reading foes, and Cleric/Druid/Ranger spellcasting.',
            cha: 'Governs force of personality, persuasion, intimidation, deception, and Bard/Paladin/Sorcerer/Warlock spellcasting.'
          };
          const CONDITION_DESC = {
            prone: 'Melee attacks against you have advantage; ranged attacks have disadvantage. Your attacks suffer disadvantage.',
            poisoned: 'Disadvantage on attack rolls and ability checks.',
            restrained: 'Speed drops to 0. Attacks against you have advantage; your attacks have disadvantage.',
            frightened: 'Disadvantage on attack rolls and ability checks while the source is in sight.',
            sapped: 'Disadvantage on your next attack roll.',
            vexed: 'The next attack against this target has advantage.',
            slowed: 'Movement speed reduced by 10 ft.',
            dodge: 'Incoming attacks have disadvantage while you guard carefully.',
            hidden: 'Your next attack strikes with advantage; unseen by foes without Alert.',
            blinded: 'Attacks against you have advantage; your attacks have disadvantage.',
            bless: 'Add +1d4 to attack rolls.',
            bane: 'Subtract 1d4 from attack rolls.',
            raging: 'Barbarian Fury: Bonus melee damage (+2 L1–8, +3 L9–15, +4 L16+) and fierce combat presence.',
            unconscious: 'Helpless on the ground; attacks against you have advantage. Roll Death Saves each turn.',
            stabilized: 'No longer slipping toward death while at 0 HP.'
          };

          const getAcBreakdown = () => {
            const armor = equippedGear.find(i => i.category === 'Armor');
            const shield = equippedGear.find(i => i.category === 'Shield');
            const weapons = equippedGear.filter(i => i.category === 'Weapon');
            const dexMod = calcMod(stats.dex);
            const lines = [];
            if (armor) {
              const base = armor.baseAc || 10;
              const cap = typeof armor.dexCap === 'number' ? armor.dexCap : dexMod;
              const appliedDex = Math.min(dexMod, cap);
              lines.push({ label: `${armor.name}`, value: `${base}` });
              if (appliedDex !== 0) lines.push({ label: `DEX modifier (cap ${cap === 99 ? 'none' : cap})`, value: formatMod(appliedDex) });
              const mag = getItemMagicBonus(armor);
              if (mag) lines.push({ label: 'Magic armor bonus', value: `+${mag}` });
            } else if (char.charClass === 'Barbarian') {
              lines.push({ label: 'Unarmored Defense (10 + DEX + CON)', value: `${10 + dexMod + calcMod(stats.con)}` });
            } else if (char.charClass === 'Monk') {
              lines.push({ label: 'Unarmored Defense (10 + DEX + WIS)', value: `${10 + dexMod + calcMod(stats.wis)}` });
            } else if (hasSubclass(char, 'draconic')) {
              lines.push({ label: 'Draconic Resilience (13 + DEX)', value: `${13 + dexMod}` });
            } else {
              lines.push({ label: 'Base Unarmored', value: '10' });
              if (dexMod !== 0) lines.push({ label: 'DEX modifier', value: formatMod(dexMod) });
            }
            if (shield) {
              const sb = (shield.acBonus ?? 2) + getItemMagicBonus(shield);
              lines.push({ label: shield.name, value: `+${sb}` });
            }
            if (char.fightingStyle === 'Defense' && armor) lines.push({ label: 'Defense Fighting Style', value: '+1' });
            if (weapons.length >= 2 && heroFeats.some(f => String(f).toLowerCase().includes('dual'))) {
              lines.push({ label: 'Dual Wielder Feat', value: '+1' });
            }
            equippedGear.filter(i => i.category !== 'Armor' && i.category !== 'Shield' && i.category !== 'Weapon').forEach(acc => {
              const b = typeof acc.bonusAc === 'number' ? acc.bonusAc : getItemMagicBonus(acc);
              if (b) lines.push({ label: acc.name, value: `+${b}` });
            });
            return lines;
          };

          const openAbility = (ab) => {
            const score = stats[ab.key] ?? 10;
            const mod = calcMod(score);
            const linked = Object.entries(SKILL_ABILITY_MAP).filter(([, k]) => k === ab.key).map(([sk]) => sk);
            setSheetInspector({
              badge: 'Ability Score',
              title: `${ab.label} — ${score} (${formatMod(mod)})`,
              accent: 'text-amber-300',
              summary: ABILITY_DESC[ab.key] || 'Core character attribute.',
              stats: [
                { label: 'Score', value: `${score}` },
                { label: 'Modifier', value: formatMod(mod) },
                { label: 'Saving Throw', value: formatMod(mod) }
              ],
              details: linked.map(sk => {
                const prof = getActorSkillProfLevel(sk, char, skillRanks);
                return `${sk}: ${formatMod(getSkillMod(sk, char))} (${prof === 'expert' ? 'Expert' : prof === 'proficient' ? 'Trained' : 'Untrained'})`;
              })
            });
          };

          const getWeaponCombatSummary = (item, isOffhand = false) =>
            computeWeaponCombatSummary(item, { ...char, stats, level: curLevel, inventory: char.inventory || [] }, isOffhand, heroConditions);

          const openItem = (item, itemIdx = 0) => {
            const isWeapon = item.category === 'Weapon';
            const eqMelee = equippedGear.filter(i => i.category === 'Weapon' && getWeaponProperties(i).rangeType !== 'ranged');
            const isOffhand = isWeapon && item.equipped && getWeaponProperties(item).rangeType !== 'ranged' && eqMelee.length >= 2 && eqMelee[0]?.id !== item.id && eqMelee[0]?.name !== item.name;
            const wSum = isWeapon ? getWeaponCombatSummary(item, isOffhand) : null;
            const props = wSum?.props || null;
            const mag = getItemMagicBonus(item);
            const masteryKey = props?.masteryKey || (item.mastery ? String(item.mastery).toLowerCase() : null);
            const itemStats = [];
            if (item.category) itemStats.push({ label: 'Type', value: isOffhand ? 'Weapon (Offhand)' : item.category });
            if (wSum) {
              itemStats.push({ label: 'Attack Bonus', value: formatMod(wSum.totalAtk) });
              itemStats.push({ label: 'Total Damage', value: wSum.dmgFormula });
            } else if (item.dmg) {
              itemStats.push({ label: 'Damage', value: item.dmg });
            }
            if (item.baseAc) itemStats.push({ label: 'Base AC', value: `${item.baseAc}` });
            if (item.acBonus) itemStats.push({ label: 'AC Bonus', value: `+${item.acBonus}` });
            if (mag > 0) itemStats.push({ label: 'Magic Bonus', value: `+${mag}` });
            if (item.weightKg) itemStats.push({ label: 'Weight', value: `${item.weightKg} kg` });
            const details = [];
            if (wSum) {
              details.push(`To Hit: ${wSum.atkBreakdown}`);
              details.push(`Damage: ${wSum.dmgBreakdown}`);
              if (isOffhand && char.fightingStyle !== 'Two-Weapon Fighting') {
                details.push('Offhand rule: Ability modifier is only added to offhand damage with the Two-Weapon Fighting style.');
              }
              if (char.charClass === 'Barbarian' && props.rangeType !== 'ranged' && !heroConditions.some(c => c.name === 'raging')) {
                const rVal = curLevel >= 16 ? 4 : curLevel >= 9 ? 3 : 2;
                details.push(`Rage bonus: +${rVal} melee damage while raging.`);
              }
              details.push('Critical hits double weapon damage dice only (flat modifiers are added once).');
            }
            if (props) {
              const pList = [props.rangeType, props.twoHanded ? 'two-handed' : '', props.versatile ? 'versatile' : '', props.light ? 'light' : '', props.ability === 'finesse' ? 'finesse' : '', props.reachFt > 5 ? `reach ${props.reachFt} ft` : ''].filter(Boolean);
              if (pList.length) details.push(`Properties: ${pList.join(', ')}`);
              if (masteryKey && MASTERY_DESC[masteryKey]) {
                details.push(`Mastery (${masteryKey.toUpperCase()}): ${MASTERY_DESC[masteryKey]}`);
              }
            }
            if (item.effect) details.push(`Effect: ${item.effect}`);
            if (item.note) details.push(item.note);
            setSheetInspector({
              badge: item.equipped ? 'Equipped Item' : 'Inventory Item',
              title: item.name,
              accent: 'text-sky-300',
              summary: item.category === 'Weapon'
                ? 'Used in the Strike menu during combat. Attacks scale with your relevant ability modifier, proficiency, and fighting style.'
                : item.category === 'Consumable'
                  ? 'Usable from the Use Item tab during combat or directly in the story.'
                  : 'Contributes passively to your hero’s defenses and loadout.',
              stats: itemStats,
              details
            });
          };

          const openSkill = (sk) => {
            const abKey = SKILL_ABILITY_MAP[sk] || 'wis';
            const prof = getActorSkillProfLevel(sk, char, skillRanks);
            const tactics = TACTICAL_ACTIONS.filter(t => t.skill === sk);
            setSheetInspector({
              badge: 'Skill',
              title: `${sk} (${formatMod(getSkillMod(sk, char))})`,
              accent: 'text-emerald-300',
              summary: `Uses your ${abKey.toUpperCase()} modifier${prof === 'expert' ? ' plus double Proficiency Bonus (Expert).' : prof === 'proficient' ? ' plus Proficiency Bonus (Trained).' : '.'}`,
              stats: [
                { label: 'Governing Stat', value: abKey.toUpperCase() },
                { label: 'Total Bonus', value: formatMod(getSkillMod(sk, char)) },
                { label: 'Training', value: prof === 'expert' ? 'Expert' : prof === 'proficient' ? 'Trained' : 'Untrained' }
              ],
              details: tactics.length > 0
                ? tactics.map(t => `Unlocks battle tactic "${t.label}": ${t.summary}.`)
                : ['Used in story exploration, dialogue, and AI DM skill checks.'],
              skillToggle: sk
            });
          };

          const openSpell = (sp) => {
            const isCantrip = sp.level === 0;
            const castMod = getSpellcastingMod(char);
            const slotInfo = !isCantrip ? spellSlots[sp.level] : null;
            const left = slotInfo ? Math.max(0, (slotInfo.max || 0) - (slotInfo.used || 0)) : 0;
            setSheetInspector({
              badge: isCantrip ? 'Cantrip' : `Level ${sp.level} Spell`,
              title: sp.name,
              accent: 'text-sky-300',
              summary: isCantrip
                ? 'At-will spell. Never consumes a spell slot and stays available even when all slots are spent.'
                : `Prepared spell. Consumes 1 Level ${sp.level} spell slot per cast in battle.`,
              stats: [
                { label: 'Slot Cost', value: isCantrip ? 'None (At-Will)' : `Level ${sp.level}` },
                { label: 'Spell Attack', value: formatMod(castMod + profBonus) },
                ...(slotInfo ? [{ label: 'Slots Left', value: `${left}/${slotInfo.max || 0}` }] : [])
              ],
              details: ['Available inside the Cast Spell tab during combat.']
            });
          };

          return (
            <div className="space-y-3">
              {/* Sub-Tab Toggle */}
              <div className="flex gap-1.5 bg-slate-900/90 p-1 rounded-2xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setSheetSubTab('overview')}
                  className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition ${sheetSubTab === 'overview' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Overview
                </button>
                <button
                  type="button"
                  onClick={() => setSheetSubTab('achievements')}
                  className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition ${sheetSubTab === 'achievements' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  History
                </button>
                <button
                  type="button"
                  onClick={() => setSheetSubTab('prestige')}
                  className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 ${sheetSubTab === 'prestige' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <span>Prestige</span>
                  {(prestige.points > 0 || prestige.runsCompleted > 0 || canPrestige) && (
                    <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-black ${sheetSubTab === 'prestige' ? 'bg-slate-950/20 text-slate-950' : canPrestige ? 'bg-emerald-500/25 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                      {prestige.points || 0}
                    </span>
                  )}
                </button>
              </div>

              {sheetSubTab === 'overview' ? (
                <>
                  {/* Hero Identity & HP Card */}
                  <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-xl font-black text-amber-300">{char.name || 'Unnamed Hero'}</h2>
                        <div className="text-xs text-slate-400">
                          {char.ancestry} • {char.charClass}{char.subclass ? ` (${char.subclass})` : ''} • Level {curLevel}
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        <div className="font-bold text-amber-300 flex items-center justify-end gap-1">
                          <Coins className="w-3.5 h-3.5" /> {char.gold ?? 0} gp
                        </div>
                        <div className="text-[10px] text-slate-400">Proficiency {formatMod(profBonus)}</div>
                        <button
                          type="button"
                          onClick={() => setSheetSubTab('prestige')}
                          className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-bold transition ${
                            canPrestige
                              ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30'
                              : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
                          }`}
                        >
                          <Sparkles className="w-2.5 h-2.5" />
                          {canPrestige ? 'Prestige Ready' : `${getPrestigeRankInfo(prestige.runsCompleted).badge} • ${prestige.points || 0} PP`}
                        </button>
                      </div>
                    </div>

                    {/* HP Bar + Controls */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() => setSheetInspector({
                            badge: 'Vitality',
                            title: `Hit Points — ${char.hp}/${char.maxHp}`,
                            accent: 'text-emerald-300',
                            summary: 'Your hero’s remaining stamina and life force. At 0 HP you fall unconscious and must roll Death Saves each round.',
                            stats: [
                              { label: 'Current HP', value: `${char.hp}` },
                              { label: 'Maximum HP', value: `${char.maxHp}` },
                              { label: 'Hit Die', value: `d${classInfo?.hitDie || 8}` }
                            ],
                            details: ['Short Rest spends a Hit Die + CON mod to recover HP.', 'Long Rest restores full HP, resources, and all spell slots.']
                          })}
                          className="font-bold text-emerald-300 flex items-center gap-1 hover:underline"
                        >
                          <Heart className="w-3.5 h-3.5" /> HP {char.hp}/{char.maxHp}
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => adjustHp(-1)}
                            className="w-6 h-6 rounded-lg bg-slate-950 border border-slate-700 text-rose-300 font-black flex items-center justify-center"
                          >
                            -
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustHp(1)}
                            className="w-6 h-6 rounded-lg bg-slate-950 border border-slate-700 text-emerald-300 font-black flex items-center justify-center"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            onClick={shortRest}
                            className="px-2 py-1 rounded-lg bg-slate-950 border border-sky-500/40 text-[10px] font-bold text-sky-300"
                          >
                            Short Rest
                          </button>
                          <button
                            type="button"
                            onClick={longRest}
                            className="px-2 py-1 rounded-lg bg-slate-950 border border-emerald-500/40 text-[10px] font-bold text-emerald-300"
                          >
                            Long Rest
                          </button>
                        </div>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden">
                        <div
                          className={`h-full transition-all ${hpPct > 50 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-500' : 'bg-rose-500'}`}
                          style={{ width: `${hpPct}%` }}
                        />
                      </div>
                    </div>

                    {/* XP Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                        <span>XP: {char.xp || 0} / {nextLevelXp}</span>
                        <span>{xpPct}% to Level {curLevel + 1}</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                        <div className="h-full bg-amber-400 transition-all" style={{ width: `${xpPct}%` }} />
                      </div>
                      {curLevel < 20 && (char.xp || 0) >= nextLevelXp && (
                        <button
                          type="button"
                          data-testid="sheet-level-up-btn"
                          onClick={openLevelUpScreen}
                          className="w-full py-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 text-[#1a1109] font-black text-xs shadow-[0_0_18px_rgba(245,158,11,0.45)] hover:brightness-105 transition cursor-pointer"
                        >
                          ✦ Level Up to Level {curLevel + 1}! ✦
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Core Combat Stats (clickable for full breakdowns) */}
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[
                      {
                        label: 'Armor Class', value: calculateAC(), color: 'text-sky-300',
                        onClick: () => setSheetInspector({
                          badge: 'Derived Stat',
                          title: `Armor Class — ${calculateAC()}`,
                          accent: 'text-sky-300',
                          summary: 'How difficult you are to strike cleanly in battle. Calculated automatically from armor, shield, stats, feats, and fighting style.',
                          stats: getAcBreakdown(),
                          details: ['Standing in the Rear line behind a Front-line ally adds +2 cover AC against melee foes.']
                        })
                      },
                      {
                        label: 'Speed', value: `${heroBaseSpeed} ft`, color: 'text-emerald-300',
                        onClick: () => setSheetInspector({
                          badge: 'Movement',
                          title: `Speed — ${heroBaseSpeed} ft`,
                          accent: 'text-emerald-300',
                          summary: 'Distance your hero can cover each round on the tactical grid. Higher speed also boosts enemy initiative ordering.',
                          stats: [{ label: 'Base Speed', value: `${heroBaseSpeed} ft` }, { label: 'Grid Squares', value: `${Math.floor(heroBaseSpeed / 5)} sq` }],
                          details: ['Drag your card between Front and Rear rows freely inside the Formation Map.']
                        })
                      },
                      {
                        label: 'Initiative', value: formatMod(initBonus), color: 'text-amber-300',
                        onClick: () => setSheetInspector({
                          badge: 'Turn Order',
                          title: `Initiative — ${formatMod(initBonus)}`,
                          accent: 'text-amber-300',
                          summary: 'Determines who acts first during sequential turn playback each round.',
                          stats: [
                            { label: 'DEX Mod', value: formatMod(calcMod(stats.dex)) },
                            ...(heroFeats.some(f => String(f).toLowerCase().includes('alert')) ? [{ label: 'Alert Feat', value: '+5' }] : []),
                            ...(gloomInit > 0 ? [{ label: 'Gloom Stalker (WIS)', value: `+${gloomInit}` }] : []),
                            { label: 'Total', value: formatMod(initBonus) }
                          ],
                          details: ['Higher Initiative lets your rectangle slam into foes first!']
                        })
                      },
                      {
                        label: 'Hit Die', value: `d${classInfo?.hitDie || 8}`, color: 'text-rose-300',
                        onClick: () => setSheetInspector({
                          badge: 'Class Vitality',
                          title: `Hit Die — d${classInfo?.hitDie || 8}`,
                          accent: 'text-rose-300',
                          summary: `Class hit die for ${char.charClass || 'your hero'}. Used for Short Rest recovery and HP growth on level-up.`,
                          stats: [{ label: 'Die Size', value: `d${classInfo?.hitDie || 8}` }, { label: 'CON Mod', value: formatMod(calcMod(stats.con)) }],
                          details: ['Short Rest recovers 1 Hit Die + CON modifier HP.']
                        })
                      }
                    ].map(stat => (
                      <button
                        key={stat.label}
                        type="button"
                        onClick={stat.onClick}
                        className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-amber-400/60 transition cursor-pointer"
                      >
                        <div className={`text-lg font-black ${stat.color}`}>{stat.value}</div>
                        <div className="text-[10px] text-slate-400 font-semibold">{stat.label}</div>
                      </button>
                    ))}
                  </div>

                  {/* Ability Scores */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {ABILITY_META.map(ab => {
                      const score = stats[ab.key] ?? 10;
                      const mod = calcMod(score);
                      return (
                        <button
                          key={ab.key}
                          type="button"
                          onClick={() => openAbility(ab)}
                          className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-amber-400/60 text-center transition cursor-pointer"
                        >
                          <div className="text-[10px] font-bold text-slate-400 uppercase">{ab.label}</div>
                          <div className="text-lg font-black text-slate-100">{score}</div>
                          <div className="text-xs font-bold text-amber-300">{formatMod(mod)}</div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Conditions & Death Saves */}
                  {(heroConditions.length > 0 || char.hp <= 0) && (
                    <div className="p-3 rounded-2xl bg-slate-900 border border-violet-500/30 space-y-2 text-xs">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-violet-300">Active Status</div>
                      <div className="flex flex-wrap gap-1.5">
                        {heroConditions.map(c => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSheetInspector({
                              badge: 'Active Condition',
                              title: CONDITION_LABELS[c.name] || c.name,
                              accent: 'text-violet-300',
                              summary: CONDITION_DESC[c.name] || 'Active combat condition affecting this actor.',
                              stats: [{ label: 'Remaining Rounds', value: c.rounds === -1 ? 'Until cleared' : `${c.rounds}` }],
                              details: ['Conditions clear automatically as rounds pass or on a Long Rest.']
                            })}
                            className="px-2 py-0.5 rounded-lg bg-violet-500/20 border border-violet-500/40 hover:border-violet-300 text-violet-200 font-bold capitalize transition cursor-pointer"
                          >
                            {CONDITION_LABELS[c.name] || c.name}
                          </button>
                        ))}
                      </div>
                      {char.hp <= 0 && (
                        <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-[11px]">
                          <span className="font-bold text-rose-300">Death Saves</span>
                          <div className="flex gap-3">
                            <span className="text-emerald-300">Stable: {'●'.repeat(deathSaves.success || 0)}{'○'.repeat(Math.max(0, 3 - (deathSaves.success || 0)))}</span>
                            <span className="text-rose-400">Failing: {'●'.repeat(deathSaves.fail || 0)}{'○'.repeat(Math.max(0, 3 - (deathSaves.fail || 0)))}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Combat Resources */}
                  <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Combat Resources</div>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {char.charClass === 'Fighter' && (
                        <button
                          type="button"
                          onClick={() => setSheetInspector({
                            badge: 'Class Feature • Fighter',
                            title: 'Second Wind',
                            accent: 'text-amber-300',
                            summary: 'Bonus Action: Recover 1d10 + Fighter level HP mid-battle.',
                            stats: [{ label: 'Uses Left', value: `${secondWindLeft}/${getMaxSecondWindUses(char)}` }, { label: 'Reset', value: 'Short / Long Rest' }],
                            details: ['Available inside the Tactics tab during combat.']
                          })}
                          className="px-2.5 py-1 rounded-xl bg-slate-950 border border-amber-500/30 hover:border-amber-400 text-amber-300 font-bold transition cursor-pointer"
                        >
                          Second Wind: {secondWindLeft}/{getMaxSecondWindUses(char)}
                        </button>
                      )}
                      {char.charClass === 'Fighter' && curLevel >= 2 && (
                        <button
                          type="button"
                          onClick={() => setSheetInspector({
                            badge: 'Class Feature • Fighter L2+',
                            title: 'Action Surge',
                            accent: 'text-amber-200',
                            summary: 'Push past your limits to take an immediate extra action without letting enemies act first.',
                            stats: [{ label: 'Uses Left', value: `${actionSurgeLeft}/${getMaxActionSurgeUses(char)}` }, { label: 'Reset', value: 'Short / Long Rest' }],
                            details: ['Available inside the Tactics tab during combat.']
                          })}
                          className="px-2.5 py-1 rounded-xl bg-slate-950 border border-amber-400/30 hover:border-amber-300 text-amber-200 font-bold transition cursor-pointer"
                        >
                          Action Surge: {actionSurgeLeft}/{getMaxActionSurgeUses(char)}
                        </button>
                      )}
                      {char.charClass === 'Barbarian' && (
                        <button
                          type="button"
                          onClick={() => setSheetInspector({
                            badge: 'Class Feature • Barbarian',
                            title: 'Rage',
                            accent: 'text-rose-300',
                            summary: 'Enter primal battle-fury for bonus melee damage (+2 L1–8, +3 L9–15, +4 L16+) and fierce staying power.',
                            stats: [{ label: 'Uses Left', value: `${rageLeft}/${getMaxRageUses(char)}` }, { label: 'Reset', value: 'Long Rest' }],
                            details: ['Toggle on or off inside the Tactics tab during combat.']
                          })}
                          className="px-2.5 py-1 rounded-xl bg-slate-950 border border-rose-500/30 hover:border-rose-400 text-rose-300 font-bold transition cursor-pointer"
                        >
                          Rage: {rageLeft}/{getMaxRageUses(char)}
                        </button>
                      )}
                      {hasSubclass(char, 'echo knight') && curLevel >= 3 && (
                        <button
                          type="button"
                          onClick={() => setSheetInspector({
                            badge: 'Subclass Feature • Echo Knight',
                            title: 'Unleash Incarnation',
                            accent: 'text-indigo-300',
                            summary: 'Summon a spectral Echo on the Formation Map, swap positions with it, and unleash extra melee strikes from its square.',
                            stats: [{ label: 'Uses Left', value: `${Math.max(0, getMaxUnleashUses(char) - (combatResources.unleashUsed || 0))}/${getMaxUnleashUses(char)}` }, { label: 'Reset', value: 'Long Rest' }],
                            details: ['Echo status: ' + (combatResources.echoActive ? 'Manifested' : 'Inactive'), `Echo AC: ${getEchoAc(char.level || 1)} (14 + Prof)`, 'Echo HP: 1']
                          })}
                          className="px-2.5 py-1 rounded-xl bg-slate-950 border border-indigo-500/30 hover:border-indigo-400 text-indigo-300 font-bold transition cursor-pointer"
                        >
                          Echo: {Math.max(0, getMaxUnleashUses(char) - (combatResources.unleashUsed || 0))}/{getMaxUnleashUses(char)}
                        </button>
                      )}
                      {hasSubclass(char, 'battle master') && curLevel >= 3 && (
                        <button
                          type="button"
                          onClick={() => setSheetInspector({
                            badge: 'Subclass Feature • Battle Master',
                            title: 'Superiority Dice',
                            accent: 'text-sky-300',
                            summary: 'Fuel tactical maneuvers: Trip Attack (knock prone), Disarming Attack (impose disadvantage), and Riposte counter-strikes.',
                            stats: [{ label: 'Dice Left', value: `${Math.max(0, getMaxSuperiorityDice(char) - (combatResources.superiorityUsed || 0))}/${getMaxSuperiorityDice(char)}` }, { label: 'Die', value: `d${getSuperiorityDieSides(char)}` }],
                            details: ['Restored on a Short or Long Rest.']
                          })}
                          className="px-2.5 py-1 rounded-xl bg-slate-950 border border-sky-500/30 hover:border-sky-400 text-sky-300 font-bold transition cursor-pointer"
                        >
                          Superiority: {Math.max(0, getMaxSuperiorityDice(char) - (combatResources.superiorityUsed || 0))}/{getMaxSuperiorityDice(char)}
                        </button>
                      )}
                      {char.charClass === 'Bard' && (
                        <button
                          type="button"
                          onClick={() => setSheetInspector({
                            badge: 'Class Feature • Bard',
                            title: 'Bardic Inspiration',
                            accent: 'text-fuchsia-300',
                            summary: 'Grant an inspiration die (+d6 to +d12) boosting your next attack silently in battle.',
                            stats: [{ label: 'Uses Left', value: `${Math.max(0, getMaxBardicUses(char) - (combatResources.bardicUsed || 0))}/${getMaxBardicUses(char)}` }, { label: 'Die', value: `d${getBardicDieSides(char)}` }],
                            details: [curLevel >= 5 ? 'Restored on a Short or Long Rest.' : 'Restored on a Long Rest.']
                          })}
                          className="px-2.5 py-1 rounded-xl bg-slate-950 border border-fuchsia-500/30 hover:border-fuchsia-400 text-fuchsia-300 font-bold transition cursor-pointer"
                        >
                          Inspiration: {Math.max(0, getMaxBardicUses(char) - (combatResources.bardicUsed || 0))}/{getMaxBardicUses(char)}
                        </button>
                      )}
                      {char.charClass === 'Cleric' && curLevel >= 2 && (
                        <button
                          type="button"
                          onClick={() => setSheetInspector({
                            badge: 'Class Feature • Cleric',
                            title: 'Channel Divinity',
                            accent: 'text-yellow-300',
                            summary: 'Invoke divine power to Turn Undead or restore party vitality with Preserve Life.',
                            stats: [{ label: 'Uses Left', value: `${Math.max(0, getMaxChannelUses(char) - (combatResources.channelUsed || 0))}/${getMaxChannelUses(char)}` }, { label: 'Reset', value: 'Short / Long Rest' }],
                            details: ['Available inside the Tactics tab during combat.']
                          })}
                          className="px-2.5 py-1 rounded-xl bg-slate-950 border border-yellow-500/30 hover:border-yellow-400 text-yellow-300 font-bold transition cursor-pointer"
                        >
                          Channel: {Math.max(0, getMaxChannelUses(char) - (combatResources.channelUsed || 0))}/{getMaxChannelUses(char)}
                        </button>
                      )}
                      {getMaxLuckPoints(char) > 0 && (
                        <button
                          type="button"
                          onClick={() => setSheetInspector({
                            badge: 'Feat • Combat Wired',
                            title: 'Lucky',
                            accent: 'text-amber-200',
                            summary: 'Silently spend 1 Luck Point to reroll a missed attack under the hood during battle.',
                            stats: [{ label: 'Luck Left', value: `${Math.max(0, getMaxLuckPoints(char) - (combatResources.luckUsed || 0))}/${getMaxLuckPoints(char)}` }, { label: 'Reset', value: 'Long Rest' }],
                            details: ['Rerolls happen automatically on misses while hidden from battle narration.']
                          })}
                          className="px-2.5 py-1 rounded-xl bg-slate-950 border border-amber-400/30 hover:border-amber-300 text-amber-200 font-bold transition cursor-pointer"
                        >
                          Luck: {Math.max(0, getMaxLuckPoints(char) - (combatResources.luckUsed || 0))}/{getMaxLuckPoints(char)}
                        </button>
                      )}
                      {char.charClass === 'Druid' && curLevel >= 2 && (
                        <button
                          type="button"
                          onClick={() => setSheetInspector({
                            badge: 'Class Feature • Druid',
                            title: 'Wild Shape',
                            accent: 'text-emerald-300',
                            summary: 'Shift into a beast form with a temporary HP buffer that absorbs damage before your true HP.',
                            stats: [{ label: 'Uses Left', value: `${Math.max(0, getMaxWildShapeUses(char) - (combatResources.wildShapeUsed || 0))}/${getMaxWildShapeUses(char)}` }, { label: 'Active Form', value: combatResources.wildShapeForm || 'None' }],
                            details: ['Restored on a Short or Long Rest.']
                          })}
                          className="px-2.5 py-1 rounded-xl bg-slate-950 border border-emerald-500/30 hover:border-emerald-400 text-emerald-300 font-bold transition cursor-pointer"
                        >
                          Wild Shape: {Math.max(0, getMaxWildShapeUses(char) - (combatResources.wildShapeUsed || 0))}/{getMaxWildShapeUses(char)}
                        </button>
                      )}
                      {(() => {
                        const clsLevels = getClassLevelsMap(char);
                        const hasCasterLevel = Object.entries(clsLevels).some(([cName, cLvl]) => Object.keys(getSpellSlotsForLevel(cName, cLvl)).length > 0);
                        const canShowSlots = hasCasterLevel || (Array.isArray(char?.spells) && char.spells.length > 0);
                        if (!canShowSlots) return [];
                        return Object.entries(spellSlots || {}).filter(([, s]) => (s?.max || 0) > 0);
                      })().map(([lvl, s]) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setSheetInspector({
                            badge: 'Spellcasting Resource',
                            title: `Level ${lvl} Spell Slots`,
                            accent: 'text-sky-300',
                            summary: `Spent when casting Level ${lvl} spells. Cantrips never cost spell slots.`,
                            stats: [{ label: 'Remaining', value: `${Math.max(0, (s.max || 0) - (s.used || 0))}/${s.max || 0}` }, { label: 'Reset', value: 'Long Rest' }],
                            details: ['Restored fully on a Long Rest.']
                          })}
                          className="px-2.5 py-1 rounded-xl bg-slate-950 border border-sky-500/30 hover:border-sky-400 text-sky-300 font-bold transition cursor-pointer"
                        >
                          Tier {lvl} Slots: {Math.max(0, (s.max || 0) - (s.used || 0))}/{s.max || 0}
                        </button>
                      ))}
                      {char.fightingStyle && (
                        <button
                          type="button"
                          onClick={() => {
                            const fsObj = FIGHTING_STYLES.find(f => f.name === char.fightingStyle);
                            setSheetInspector({
                              badge: 'Fighting Style',
                              title: char.fightingStyle,
                              accent: 'text-emerald-300',
                              summary: fsObj?.desc || 'Specialized combat training applied automatically in battle.',
                              stats: [{ label: 'Type', value: 'Passive' }],
                              details: ['Always active during combat resolution.']
                            });
                          }}
                          className="px-2.5 py-1 rounded-xl bg-slate-950 border border-emerald-500/30 hover:border-emerald-400 text-emerald-300 font-bold transition cursor-pointer"
                        >
                          Style: {char.fightingStyle}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Equipped Loadout */}
                  <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Equipped Loadout</div>
                    {equippedGear.length > 0 ? (
                      <div className="space-y-1.5">
                        {equippedGear.map((item, idx) => {
                          const eqWeapons = equippedGear.filter(i => i.category === 'Weapon');
                          const isOff = item.category === 'Weapon' && eqWeapons.length >= 2 && eqWeapons[0]?.id !== item.id && eqWeapons[0]?.name !== item.name;
                          const displayRight = item.category === 'Weapon'
                            ? getWeaponCombatSummary(item, isOff).dmgFormula
                            : (item.baseAc ? `AC ${item.baseAc}` : item.acBonus ? `+${item.acBonus} AC` : '');
                          return (
                            <button
                              key={item.id || idx}
                              type="button"
                              onClick={() => openItem(item, idx)}
                              className="w-full flex items-center justify-between text-xs px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-400/60 transition cursor-pointer text-left"
                            >
                              <div>
                                <span className="font-bold text-slate-100">{item.name}</span>
                                <span className="ml-1.5 text-[10px] text-slate-400">{isOff ? 'Weapon • Offhand' : item.category}</span>
                              </div>
                              <span className="text-[10px] font-semibold text-amber-300">
                                {displayRight} ›
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 italic">No gear equipped. Equip items in the Gear tab.</div>
                    )}
                  </div>

                  {/* Skills, Feats & Spells */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Skills &amp; Feats</div>
                      {heroSkills.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {heroSkills.map(sk => (
                            <button
                              key={sk}
                              type="button"
                              onClick={() => openSkill(sk)}
                              className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-emerald-400/70 text-[10px] text-slate-200 font-semibold transition cursor-pointer"
                            >
                              {sk} {formatMod(getSkillMod(sk, char))}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500 italic">No trained skills listed yet.</div>
                      )}
                      {heroFeats.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {heroFeats.map(ft => {
                            const fObj = FEATS_DB.find(f => f.name.toLowerCase() === String(ft).toLowerCase() || f.id === String(ft).toLowerCase());
                            const wStatus = getFeatWiringStatus(fObj?.name || ft);
                            const fLow = String(fObj?.name || ft).toLowerCase();
                            const extraDetail = fLow.includes('observant')
                              ? `Passive Perception ${10 + getSkillModCore('Perception', char, skillRanks) + 5} • Passive Investigation ${10 + getSkillModCore('Investigation', char, skillRanks) + 5}`
                              : fLow.includes('war caster')
                                ? 'Advantage on concentration saves when damaged while concentrating.'
                                : fLow.includes('mage slayer')
                                  ? 'Disrupts enemy casters and pressures concentration.'
                                  : wStatus === 'Combat Wired'
                                    ? 'Enforced automatically in client-side combat math.'
                                    : wStatus === 'Rest / Sheet Wired'
                                      ? 'Applied automatically on Short/Long Rest or Character Sheet stats.'
                                      : 'Actively injected into the AI DM prompt for story, clues, and RP outcomes.';
                            return (
                              <button
                                key={ft}
                                type="button"
                                onClick={() => setSheetInspector({
                                  badge: `Feat • ${wStatus}`,
                                  title: fObj?.name || ft,
                                  accent: wStatus === 'Combat Wired' ? 'text-emerald-300' : wStatus === 'Rest / Sheet Wired' ? 'text-sky-300' : 'text-amber-300',
                                  summary: fObj?.bonus || 'Active character feat.',
                                  stats: [{ label: 'Status', value: 'Acquired' }, { label: 'Wiring', value: wStatus }],
                                  details: [extraDetail]
                                })}
                                className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 hover:border-amber-300 text-[10px] text-amber-300 font-semibold transition cursor-pointer"
                              >
                                {ft}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Passive Senses</span>
                      {(() => {
                        const obsBonus = heroFeats.some(f => String(f).toLowerCase().includes('observant')) ? 5 : 0;
                        const pPerc = 10 + getSkillModCore('Perception', char, skillRanks) + obsBonus;
                        const pInv = 10 + getSkillModCore('Investigation', char, skillRanks) + obsBonus;
                        return (
                          <span className="text-slate-200 font-semibold">
                            Perception <strong className="text-amber-300">{pPerc}</strong> • Investigation <strong className="text-amber-300">{pInv}</strong>
                            {obsBonus > 0 && <span className="ml-1.5 text-[10px] text-sky-300">(+5 Observant)</span>}
                          </span>
                        );
                      })()}
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Spells &amp; Cantrips</div>
                      {heroSpells.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {heroSpells.map(sp => (
                            <button
                              key={`${sp.level}-${sp.name}`}
                              type="button"
                              onClick={() => openSpell(sp)}
                              className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/30 hover:border-sky-300 text-[10px] text-sky-300 font-semibold transition cursor-pointer"
                            >
                              {sp.name}{sp.level === 0 ? ' •' : ''}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500 italic">No spells prepared.</div>
                      )}
                    </div>
                  </div>
                </>
              ) : sheetSubTab === 'achievements' ? (
                <div className="space-y-3">
                  {/* Character Notes */}
                  <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Character Notes</div>
                    <textarea
                      value={char.notes || ''}
                      onChange={e => setCampaign(prev => ({ ...prev, character: { ...prev.character, notes: e.target.value } }))}
                      placeholder="Track vows, clues, allies, and personal goals..."
                      className="w-full h-32 p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-amber-500/50"
                    />
                  </div>

                  {/* Adventure Log */}
                  <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Recent Milestones</div>
                    {(campaign.history || []).length > 0 ? (
                      <ul className="space-y-1 text-xs text-slate-300">
                        {(campaign.history || []).slice(0, 12).map((entry, idx) => (
                          <li key={idx} className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-800/80">{entry}</li>
                        ))}
                      </ul>
                    ) : (
                      <div className="text-xs text-slate-500 italic">No milestones recorded yet.</div>
                    )}
                  </div>
                </div>
              ) : (() => {
                const rankInfo = getPrestigeRankInfo(prestige.runsCompleted);
                const bonusSummary = summarizePrestigeBonuses(prestige);
                const rewardPreview = calcPrestigeReward();
                const levelPct = Math.min(100, Math.round(((char.level || 1) / PRESTIGE_MAX_LEVEL) * 100));
                const statEntries = Object.entries(bonusSummary.statBonuses).filter(([, v]) => v > 0);
                return (
                  <div className="space-y-3 text-xs">
                    {/* Prestige Header & Rank */}
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/15 via-slate-900 to-slate-900 border border-amber-500/40 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                            Phoenix Prestige
                          </div>
                          <h3 className="text-lg font-black text-amber-200 leading-tight">
                            {rankInfo.title} <span className="text-xs font-bold text-amber-400/80">({rankInfo.badge})</span>
                          </h3>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            {prestige.runsCompleted || 0} ascension{(prestige.runsCompleted || 0) === 1 ? '' : 's'} completed • {prestige.totalEarned || 0} total PP earned
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xl font-black text-amber-300">{prestige.points || 0}</div>
                          <div className="text-[10px] uppercase tracking-wider text-slate-400">PP Available</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowPrestigeModal(true)}
                        className="w-full py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 font-bold text-xs transition"
                      >
                        Open Prestige Shrine ({PRESTIGE_SHOP.length} Permanent Upgrades)
                      </button>
                    </div>

                    {/* Eligibility Progress Card */}
                    <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-300">
                          Ascension Eligibility
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${canPrestige ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                          {canPrestige ? 'Eligible Now' : `Lv. ${char.level || 1} / ${PRESTIGE_MAX_LEVEL}`}
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${canPrestige ? 'bg-emerald-400' : 'bg-amber-500'}`}
                          style={{ width: `${levelPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>
                          {canPrestige
                            ? 'Maximum level reached! Ready to ascend.'
                            : `Reach Level ${PRESTIGE_MAX_LEVEL} (${PRESTIGE_MAX_LEVEL - (char.level || 1)} left) or complete this book`}
                        </span>
                        <span className="text-amber-300 font-bold">+{rewardPreview} PP</span>
                      </div>

                      {!confirmPrestige ? (
                        <button
                          type="button"
                          disabled={!canPrestige}
                          onClick={() => setConfirmPrestige(true)}
                          className="w-full py-2.5 rounded-xl bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:border disabled:border-slate-700 text-slate-950 font-black text-xs transition"
                        >
                          {canPrestige
                            ? `Prestige & Ascend (+${rewardPreview} PP)`
                            : `Reach Lv.${PRESTIGE_MAX_LEVEL} or Finish Book`}
                        </button>
                      ) : (
                        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/50 space-y-2">
                          <div className="text-[11px] font-bold text-amber-200">
                            Confirm Ascension? You will earn <strong>+{rewardPreview} Phoenix Points</strong> and launch the hero builder for your next book.
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => triggerPrestige(true)}
                              className="flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs"
                            >
                              Confirm Prestige
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmPrestige(false)}
                              className="flex-1 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-300 font-bold text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Permanent Bonuses Earned */}
                    <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
                      <div className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                        Permanent Bonuses Earned ({bonusSummary.totalRanksSpent} Ranks)
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                          <div className="text-[10px] text-slate-500 uppercase">Starting Max HP</div>
                          <div className="font-black text-emerald-300">+{bonusSummary.hpBonus} HP</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                          <div className="text-[10px] text-slate-500 uppercase">Starting Gold</div>
                          <div className="font-black text-amber-300">+{bonusSummary.goldBonus} gp</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                          <div className="text-[10px] text-slate-500 uppercase">Combat Ranks</div>
                          <div className="font-black text-rose-300">{bonusSummary.combatRanks}</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                          <div className="text-[10px] text-slate-500 uppercase">Lore / XP Bonus</div>
                          <div className="font-black text-sky-300">+{bonusSummary.xpBonusPct}% XP</div>
                        </div>
                      </div>
                      {statEntries.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {statEntries.map(([k, v]) => (
                            <span key={k} className="px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold text-amber-200 uppercase">
                              +{v} {k}
                            </span>
                          ))}
                        </div>
                      )}
                      {bonusSummary.ownedUpgrades.length > 0 ? (
                        <div className="space-y-1 max-h-40 overflow-y-auto pt-1">
                          {bonusSummary.ownedUpgrades.map(u => (
                            <div key={u.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800/80 text-[11px]">
                              <span className="text-slate-200 font-semibold truncate">{u.name}</span>
                              <span className="text-amber-300 font-bold shrink-0">{u.rank}/{u.max}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500 italic">
                          No permanent Shrine upgrades purchased yet. Ascend at Level {PRESTIGE_MAX_LEVEL} to earn Phoenix Points.
                        </div>
                      )}
                    </div>

                    {/* What You Keep vs What Resets */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-3.5 rounded-2xl bg-emerald-500/5 border border-emerald-500/30 space-y-1.5">
                        <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">What You Keep</div>
                        <ul className="space-y-1 text-[11px] text-slate-300 list-disc pl-4">
                          <li>All Phoenix Points (PP) &amp; Shrine upgrades</li>
                          <li>Prestige Rank &amp; total runs completed</li>
                          <li>Hero Roster &amp; saved campaigns</li>
                          <li>Achievements &amp; unlocked custom books</li>
                        </ul>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-rose-500/5 border border-rose-500/30 space-y-1.5">
                        <div className="text-[10px] font-black uppercase tracking-wider text-rose-300">What Resets</div>
                        <ul className="space-y-1 text-[11px] text-slate-300 list-disc pl-4">
                          <li>Hero level resets to 1 &amp; XP to 0</li>
                          <li>Current campaign story &amp; chapter progress</li>
                          <li>Run-specific gold &amp; non-heirloom gear</li>
                          <li>Active companions &amp; battle state</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                );
              })()}

            </div>
          );
        })()}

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
                    <div>{renderStoryText(formatCombatRoundBubble(m.text) || stripHiddenTags(m.text))}</div>
                  )}
                  <div className="mt-2 pt-1.5 border-t border-slate-800/80 flex flex-wrap justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => { setEditingMsgId(m.id); setEditingText(m.text); }}
                      className="px-2 py-0.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300"
                    >
                      Edit
                    </button>
                    {confirmRewindMsgId === m.id ? (
                      <span className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isSending}
                          onClick={() => rewindToMessage(m.id)}
                          className="px-2 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-[10px] font-bold text-white"
                        >
                          Confirm Rewind
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRewindMsgId(null)}
                          className="px-1.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-[10px] font-bold text-slate-300"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isSending}
                        onClick={() => setConfirmRewindMsgId(m.id)}
                        className="px-2 py-0.5 rounded-lg bg-slate-950 hover:bg-slate-800 disabled:opacity-50 border border-slate-700 text-[10px] font-bold text-slate-300"
                      >
                        Rewind
                      </button>
                    )}
                    {(m.role === 'assistant' || m.id === campaign.messages[campaign.messages.length - 1]?.id) && (
                      <button
                        type="button"
                        disabled={isSending}
                        onClick={retryLastTurn}
                        className="px-2 py-0.5 rounded-lg bg-slate-950 hover:bg-slate-800 disabled:opacity-50 border border-slate-700 text-[10px] font-bold text-emerald-300"
                      >
                        {isSending ? 'Retrying...' : 'Retry'}
                      </button>
                    )}
                    {m.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => readAloud(m.text)}
                        className="px-2 py-0.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-amber-300 flex items-center gap-1"
                      >
                        <Volume2 className="w-3 h-3" /> {isSpeaking ? 'Speaking...' : 'Read'}
                      </button>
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
                    <strong>{currentChapter}</strong> of <em>{campaign.title}</em> alongside{' '}
                    {(() => {
                      const rawNames = (campaign.companions || []).map(c => c.name).filter(Boolean);
                      const isStaleHobbit = campaign.title === 'The Hobbit' && rawNames.length > 0 && rawNames.includes('Aragorn') && !rawNames.includes('Thorin Oakenshield');
                      const displayNames = isStaleHobbit ? getBookGuideNames(campaign.worldId, campaign.title) : (rawNames.length > 0 ? rawNames : getBookGuideNames(campaign.worldId, campaign.title));
                      return formatNameList(displayNames);
                    })()}.{' '}
                    {(campaign.history || []).length > 0
                      ? `Key recorded events: ${(campaign.history || []).slice(0, 3).map(h => String(h || '').trim().replace(/\.+$/, '')).filter(Boolean).join(' • ')}.`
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

            {storySubTab === 'map' && (() => {
              const atlas = WORLD_ATLAS_DATA[campaign.worldId] || WORLD_ATLAS_DATA.lotr;
              const atlasNodes = (campaign.title === 'The Hobbit' && atlas.hobbitNodes) ? atlas.hobbitNodes : atlas.nodes;
              const curIdx = Math.min(Math.max(0, campaign.chapterIndex || 0), atlasNodes.length - 1);
              const activePinIdx = selectedAtlasChapter !== null && atlasNodes[selectedAtlasChapter] ? selectedAtlasChapter : curIdx;
              const activeNode = atlasNodes[activePinIdx] || atlasNodes[0];
              const pathD = atlasNodes.map((n, i) => `${i === 0 ? 'M' : 'L'} ${n.x},${n.y}`).join(' ');
              const visitedPathD = atlasNodes.slice(0, curIdx + 1).map((n, i) => `${i === 0 ? 'M' : 'L'} ${n.x},${n.y}`).join(' ');

              return (
                <div className="space-y-3 text-xs">
                  {/* World Overview Atlas Map (Pure Inline SVG) */}
                  <div className="bg-[#18120c] border border-amber-500/35 rounded-2xl p-3.5 space-y-2.5 shadow-xl">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-400">
                          World Atlas
                        </div>
                        <div className="text-base font-black text-amber-100 leading-tight">
                          {atlas.title}
                        </div>
                        <div className="text-[10px] text-amber-200/60">{atlas.subtitle}</div>
                      </div>
                      <span className="px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-[10px] font-bold text-amber-300 whitespace-nowrap">
                        Ch. {curIdx + 1} / {chapters.length}
                      </span>
                    </div>

                    <div className="rounded-xl overflow-hidden border border-amber-900/60 bg-[#0f1722] relative">
                      <svg
                        viewBox="0 0 400 240"
                        className="w-full h-auto block select-none"
                        role="img"
                        aria-label={`${atlas.title} world map`}
                      >
                        <defs>
                          <radialGradient id="atlasSea" cx="50%" cy="45%" r="65%">
                            <stop offset="0%" stopColor="#1b2b3a" />
                            <stop offset="100%" stopColor="#0d1520" />
                          </radialGradient>
                          <linearGradient id="atlasLand" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#463726" />
                            <stop offset="55%" stopColor="#35281b" />
                            <stop offset="100%" stopColor="#261c12" />
                          </linearGradient>
                          <filter id="pinGlow" x="-60%" y="-60%" width="220%" height="220%">
                            <feGaussianBlur stdDeviation="3" result="blur" />
                            <feMerge>
                              <feMergeNode in="blur" />
                              <feMergeNode in="SourceGraphic" />
                            </feMerge>
                          </filter>
                        </defs>

                        {/* Ocean background */}
                        <rect width="400" height="240" fill="url(#atlasSea)" />

                        {/* Subtle ocean wave lines */}
                        {[38, 86, 134, 182, 218].map(y => (
                          <path
                            key={y}
                            d={`M 12,${y} Q 42,${y - 3} 72,${y} T 132,${y} T 192,${y} T 252,${y} T 312,${y} T 388,${y}`}
                            fill="none"
                            stroke="#6aa6c8"
                            strokeOpacity="0.08"
                            strokeWidth="1"
                          />
                        ))}



                        {/* Sea label */}
                        <text x="26" y="226" fill="#8bb9d4" fillOpacity="0.45" fontSize="7.5" fontStyle="italic">
                          {atlas.seaLabel}
                        </text>

                        {/* Landmasses */}
                        {atlas.landPaths.map((d, i) => (
                          <path
                            key={i}
                            d={d}
                            fill="url(#atlasLand)"
                            stroke="#b88d52"
                            strokeOpacity="0.55"
                            strokeWidth="1.6"
                          />
                        ))}

                        {/* Rivers */}
                        {(atlas.rivers || []).map((r, i) => (
                          <path
                            key={i}
                            d={r}
                            fill="none"
                            stroke="#4d82a3"
                            strokeOpacity="0.65"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                          />
                        ))}

                        {/* Forests */}
                        {(atlas.forests || []).map((f, i) => (
                          <circle
                            key={i}
                            cx={f.x}
                            cy={f.y}
                            r={f.r}
                            fill="#2d4c2f"
                            fillOpacity="0.55"
                            stroke="#4c7a49"
                            strokeOpacity="0.35"
                            strokeWidth="0.8"
                          />
                        ))}

                        {/* Mountain peaks */}
                        {(atlas.mountains || []).map((m, i) => (
                          <polygon
                            key={i}
                            points={`${m.x},${m.y - 9} ${m.x - 8},${m.y + 4} ${m.x + 8},${m.y + 4}`}
                            fill="#5f4e3d"
                            stroke="#b3936b"
                            strokeOpacity="0.45"
                            strokeWidth="0.7"
                          />
                        ))}

                        {/* Full Chapter Route (upcoming dashed) */}
                        <path
                          d={pathD}
                          fill="none"
                          stroke="#94a3b8"
                          strokeOpacity="0.45"
                          strokeWidth="1.8"
                          strokeDasharray="4 4"
                          strokeLinecap="round"
                        />

                        {/* Visited Chapter Route (warm gold) */}
                        {curIdx > 0 && (
                          <path
                            d={visitedPathD}
                            fill="none"
                            stroke="#f59e0b"
                            strokeOpacity="0.9"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                          />
                        )}

                        {/* Interactive Chapter Pins */}
                        {atlasNodes.map((node, idx) => {
                          const isCurrent = idx === curIdx;
                          const isVisited = idx < curIdx;
                          const isSelected = idx === activePinIdx;
                          const labelY = node.y < 60 ? node.y + 18 : node.y - 11;
                          return (
                            <g
                              key={node.label}
                              onClick={() => setSelectedAtlasChapter(idx)}
                              style={{ cursor: 'pointer' }}
                            >
                              {isCurrent && (
                                <>
                                  <circle cx={node.x} cy={node.y} r="11" fill="#f59e0b" fillOpacity="0.24" filter="url(#pinGlow)" />
                                  <circle cx={node.x} cy={node.y} r="7.5" fill="none" stroke="#fbbf24" strokeWidth="1.2" strokeOpacity="0.9" />
                                </>
                              )}
                              <circle
                                cx={node.x}
                                cy={node.y}
                                r={isCurrent ? 4.8 : isSelected ? 4.6 : 3.6}
                                fill={isCurrent ? '#fbbf24' : isVisited ? '#d97706' : '#334155'}
                                stroke={isSelected || isCurrent ? '#fff7ed' : '#cbd5e1'}
                                strokeWidth={isSelected || isCurrent ? 1.5 : 0.9}
                              />
                              <text
                                x={node.x}
                                y={labelY}
                                textAnchor="middle"
                                fill={isCurrent ? '#fde68a' : isVisited ? '#fcd34d' : '#cbd5e1'}
                                fontSize={isCurrent ? '7.5' : '6.5'}
                                fontWeight={isCurrent || isSelected ? 'bold' : 'normal'}
                                stroke="#0f1722"
                                strokeWidth="2.2"
                                paintOrder="stroke"
                              >
                                {node.label}
                              </text>
                              {isCurrent && (
                                <text
                                  x={node.x}
                                  y={node.y + 14}
                                  textAnchor="middle"
                                  fill="#fbbf24"
                                  fontSize="5.4"
                                  fontWeight="bold"
                                  letterSpacing="0.5"
                                  stroke="#0f1722"
                                  strokeWidth="1.8"
                                  paintOrder="stroke"
                                >
                                  YOU ARE HERE
                                </text>
                              )}
                            </g>
                          );
                        })}
                        {/* Compass Rose (layered cleanly above landmass) */}
                        <g transform="translate(364, 34)" opacity="0.92">
                          <circle r="16" fill="#0f1722" fillOpacity="0.78" stroke="#d4a45a" strokeWidth="0.9" />
                          <path d="M 0,-12.5 L 2.8,0 L 0,12.5 L -2.8,0 Z" fill="#d4a45a" fillOpacity="0.95" />
                          <path d="M -12.5,0 L 0,-2.8 L 12.5,0 L 0,2.8 Z" fill="#9a753f" fillOpacity="0.85" />
                          <text x="0" y="-18.5" textAnchor="middle" fill="#fde68a" fontSize="6.5" fontWeight="bold">N</text>
                        </g>
                      </svg>
                    </div>

                    {/* Selected Landmark Lore Card */}
                    {activeNode && (
                      <div className="p-3 rounded-xl bg-slate-950/90 border border-amber-500/30 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-amber-300 text-xs">
                            {activePinIdx === curIdx ? '📍 ' : activePinIdx < curIdx ? '✓ ' : '○ '}
                            {activeNode.label}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {activePinIdx === curIdx ? 'Current Location' : activePinIdx < curIdx ? 'Visited' : 'Ahead'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">{activeNode.note}</p>
                        {activePinIdx === curIdx && currentLocation?.name && currentLocation.name.toLowerCase() !== String(activeNode.label || '').toLowerCase() && (
                          <div className="text-[10px] text-emerald-300/90 font-semibold pt-0.5">
                            Scene: {currentLocation.name}
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 pt-1">
                          {chapters[activePinIdx] ? (
                            <div className="text-[10px] text-amber-200/70">{chapters[activePinIdx]}</div>
                          ) : <span />}
                          {activePinIdx !== curIdx && (
                            <button
                              type="button"
                              onClick={() => {
                                const targetLabel = chapters[activePinIdx] || `Ch. ${activePinIdx + 1}`;
                                const note = `Moved to ${targetLabel}.`;
                                setCampaign(prev => {
                                  if ((prev.chapterIndex || 0) === activePinIdx) return prev;
                                  const hasNote = (prev.history || []).includes(note);
                                  return {
                                    ...prev,
                                    chapterIndex: activePinIdx,
                                    history: hasNote ? prev.history : [note, ...(prev.history || [])]
                                  };
                                });
                                setCurrentLocation({ name: activeNode.label, desc: activeNode.note });
                                setDiscoveredLocations(prev => {
                                  const existsIdx = prev.findIndex(l => l.name.toLowerCase() === activeNode.label.toLowerCase());
                                  if (existsIdx >= 0) {
                                    setSelectedLocationIdx(existsIdx);
                                    return prev;
                                  }
                                  const next = [...prev, { name: activeNode.label, desc: activeNode.note }];
                                  setSelectedLocationIdx(next.length - 1);
                                  return next;
                                });
                                setSelectedAtlasChapter(null);
                                showToast(`Synced to ${targetLabel}`);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-[10px] font-black text-amber-200 whitespace-nowrap transition"
                            >
                              {activePinIdx > curIdx ? `Jump to Ch. ${activePinIdx + 1}` : 'Move Here'}
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Map Legend */}
                    <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-400 pt-0.5">
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> You are here</span>
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-600 inline-block" /> Visited</span>
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-700 border border-slate-400 inline-block" /> Upcoming</span>
                      <span className="ml-auto text-slate-500">Tap any landmark</span>
                    </div>
                  </div>

                  {/* Current Location Card */}
                  <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        Current Scene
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
              );
            })()}
          </div>
        )}

        {/* ================= GEAR & EQUIPMENT TAB ================= */}
        {activeTab === 'gear' && (() => {
          const inv = (char.inventory || []).map(hydrateLootItem);
          const slotOf = (it) => inferWearableSlot(it);
          const equippedBySlot = (s) => inv.find(i => i.equipped && slotOf(i) === s);
          const equippedWeapon = equippedBySlot('weapon');
          const equippedShield = equippedBySlot('shield');
          const equippedHead = equippedBySlot('head');
          const equippedArmor = equippedBySlot('armor');
          const equippedCloak = equippedBySlot('cloak');
          const equippedLegs = equippedBySlot('legs');
          const equippedBoots = equippedBySlot('boots');
          const equippedBelt = equippedBySlot('belt');
          const equippedHands = equippedBySlot('hands');
          const equippedWrists = equippedBySlot('wrists');
          const equippedNeck = equippedBySlot('neck');
          const equippedEarring = equippedBySlot('earring');
          const equippedRings = inv.filter(i => i.equipped && slotOf(i) === 'ring');
          const equippedRing1 = equippedRings.find(i => i.equippedSlot === 'ring1') || equippedRings[0] || null;
          const equippedRing2 = equippedRings.find(i => i.equippedSlot === 'ring2' && i.id !== equippedRing1?.id) || equippedRings.find(i => i.id !== equippedRing1?.id) || null;
          const equippedTrinket = equippedBySlot('trinket');
          const attunedCount = inv.filter(i => i.equipped && (i.rarity === 'Rare' || i.rarity === 'Very Rare' || i.rarity === 'Legendary' || (i.magicBonus || 0) > 0)).length;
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
            if (type === 'head') return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 13a7 7 0 0 1 14 0v4l-2 2h-3l-2-3-2 3H7l-2-2v-4z" /><path d="M9 12h6" />
              </svg>
            );
            if (type === 'legs') return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 4h10l-1 16h-3l-1-9-1 9H8L7 4z" />
              </svg>
            );
            if (type === 'boots') return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 4h5v9l5 3v4H6v-4l1-2V4z" />
              </svg>
            );
            if (type === 'belt') return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="9" width="18" height="6" rx="1.5" /><rect x="9.5" y="8" width="5" height="8" rx="1" />
              </svg>
            );
            if (type === 'hands') return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 11V5a1.5 1.5 0 0 1 3 0v5m0-4a1.5 1.5 0 0 1 3 0v4m0-3a1.5 1.5 0 0 1 3 0v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5v-3a1.5 1.5 0 0 1 3 0" />
              </svg>
            );
            if (type === 'wrists') return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="7" width="14" height="10" rx="3" /><path d="M9 7v10M15 7v10" />
              </svg>
            );
            if (type === 'earring') return (
              <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="7" r="2.5" /><path d="M12 9.5v3" /><path d="M12 12.5l3 4.5-3 3.5-3-3.5 3-4.5z" />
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
                onClick={() => { if (item) { setSelectedGearId(item.id); setSheetInspector(buildLootInspectorPayload(item, inv)); } else { setGearSubTab('inventory'); } }}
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
                <div className="space-y-3">
                  {attunedCount > 0 && (
                    <div className="flex items-center justify-end px-1 text-[10px] font-bold uppercase tracking-wider text-violet-300/90">
                      Attuned: {Math.min(3, attunedCount)} / 3
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">Weapons &amp; Hands</div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <SlotCard label="Main Hand" item={equippedWeapon} type="weapon" />
                      <SlotCard label="Off Hand / Shield" item={equippedShield} type="shield" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">Armor &amp; Body</div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <SlotCard label="Helmet / Head" item={equippedHead} type="head" />
                      <SlotCard label="Armor / Chest" item={equippedArmor} type="armor" />
                      <SlotCard label="Cloak / Back" item={equippedCloak} type="cloak" />
                      <SlotCard label="Legs / Greaves" item={equippedLegs} type="legs" />
                      <SlotCard label="Boots / Feet" item={equippedBoots} type="boots" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">Accessories</div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <SlotCard label="Belt / Waist" item={equippedBelt} type="belt" />
                      <SlotCard label="Gloves / Hands" item={equippedHands} type="hands" />
                      <SlotCard label="Bracers / Wrists" item={equippedWrists} type="wrists" />
                      <SlotCard label="Amulet / Neck" item={equippedNeck} type="neck" />
                      <SlotCard label="Earring / Ears" item={equippedEarring} type="earring" />
                      <SlotCard label="Ring 1" item={equippedRing1} type="ring" />
                      <SlotCard label="Ring 2" item={equippedRing2} type="ring" />
                      <SlotCard label="Trinket / Focus" item={equippedTrinket} type="trinket" />
                    </div>
                  </div>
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
                      onClick={() => {
                        setSelectedGearId(item.id);
                        setSheetInspector(buildLootInspectorPayload(item, inv));
                      }}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer transition hover:border-amber-400/50 ${
                        selectedGearId === item.id ? 'bg-amber-500/15 border-amber-400' : 'bg-slate-900 border-slate-800'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-100 break-words">
                          {item.equipped && <span className="text-emerald-400 mr-1">●</span>}
                          {item.name} {item.qty > 1 ? `×${item.qty}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {item.category} • {item.weightKg || 0} kg{item.dmg ? ` • ${item.dmg}` : item.baseAc ? ` • AC ${item.baseAc}` : item.acBonus ? ` • +${item.acBonus} AC` : ''}
                        </div>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        {item.category === 'Consumable' && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); useConsumableItem(item.id); }}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/20 text-sky-200 border border-sky-500/40 hover:bg-sky-500/30"
                          >
                            Use
                          </button>
                        )}
                        {item.category !== 'Consumable' && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); toggleEquip(item.id); }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${item.equipped ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-200'}`}
                          >
                            {item.equipped ? 'Unequip' : 'Equip'}
                          </button>
                        )}
                        <button
                          type="button"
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
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-3">
                    <div className="text-sm font-black text-slate-200">No Merchant Nearby</div>
                    <p className="text-xs text-slate-400">
                      Shops open automatically when the AI DM introduces one, or you can hail a traveling peddler anytime.
                    </p>
                    <button
                      type="button"
                      onClick={() => { setShopOpen(true); showToast('Traveling Merchant opened!'); }}
                      className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:brightness-105 transition cursor-pointer"
                    >
                      Open Traveling Merchant
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-center justify-between">
                      <span><strong>Merchant Stock</strong> (Limited Selection)</span>
                      <span className="font-black text-amber-300">{char.gold} gp</span>
                    </div>
                    {(() => {
                      const wId = campaign?.worldId || '';
                      const worldItems = ITEM_TEMPLATES.filter(t => t.world === wId && (t.valueGp || 0) <= 250).slice(0, 3);
                      const coreItems = ITEM_TEMPLATES.filter(t => !t.world && ['Healing Potion', 'Longsword', 'Shortbow', 'Leather Armor', 'Steel Shield', 'Fur Mantle', 'Thieves’ Tools', 'Lembas Bread'].includes(t.name));
                      const stockRaw = [...coreItems, ...worldItems];
                      const seen = new Set();
                      return stockRaw.filter(it => {
                        const k = it.name.toLowerCase();
                        if (seen.has(k)) return false;
                        seen.add(k);
                        return true;
                      }).slice(0, 8).map(it => hydrateLootItem({ ...it, id: `shop-${it.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` }));
                    })().map(item => {
                      const price = item.valueGp || item.cost || 5;
                      const canAfford = (char.gold || 0) >= price;
                      return (
                        <div
                          key={item.id}
                          onClick={() => {
                            setSelectedGearId(item.id);
                            setSheetInspector(buildLootInspectorPayload(item, inv));
                          }}
                          className={`p-3 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer transition hover:border-amber-400/50 ${
                            selectedGearId === item.id ? 'bg-amber-500/15 border-amber-400' : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-slate-100 break-words">{item.name}</div>
                            <div className="text-[11px] text-slate-400">{item.category} • {item.rarity || 'Common'} • {item.weightKg || 0} kg • {price} gp</div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!canAfford) {
                                showToast(`Not enough gold! Need ${price} gp (you have ${char.gold || 0} gp).`);
                                return;
                              }
                              const boughtItem = hydrateLootItem({
                                ...item,
                                id: `buy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                qty: 1,
                                equipped: false
                              });
                              setCampaign(prev => ({
                                ...prev,
                                character: {
                                  ...prev.character,
                                  gold: Math.max(0, (prev.character.gold || 0) - price),
                                  inventory: [...(prev.character.inventory || []), boughtItem]
                                },
                                history: [`Bought ${boughtItem.name} for ${price} gp.`, ...(prev.history || [])]
                              }));
                              showToast(`Bought ${boughtItem.name} (−${price} gp)!`);
                            }}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs shrink-0 cursor-pointer ${
                              canAfford ? 'bg-amber-500 text-slate-950 hover:brightness-105' : 'bg-slate-800 text-slate-500'
                            }`}
                          >
                            Buy ({price} gp)
                          </button>
                        </div>
                      );
                    })}

                    {/* Sell Items from Bag using real ITEM_TEMPLATES valueGp */}
                    {inv.filter(it => !it.equipped).length > 0 && (
                      <div className="pt-2 space-y-1.5">
                        <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300 px-1">Sell From Your Bag (50% Value)</div>
                        {inv.filter(it => !it.equipped).slice(0, 8).map(item => {
                          const sellPrice = Math.max(1, Math.floor((item.valueGp || item.cost || 2) * 0.5));
                          return (
                            <div key={`sell-${item.id}`} className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold text-slate-100 truncate">{item.name}{item.qty > 1 ? ` ×${item.qty}` : ''}</div>
                                <div className="text-[10px] text-slate-400">{item.category} • {item.rarity || 'Common'} • {item.weightKg || 0} kg</div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setCampaign(prev => {
                                    const nextInv = (prev.character.inventory || [])
                                      .map(i => (i.id === item.id ? { ...i, qty: (i.qty || 1) - 1 } : i))
                                      .filter(i => (i.qty || 1) > 0);
                                    return {
                                      ...prev,
                                      character: {
                                        ...prev.character,
                                        gold: (prev.character.gold || 0) + sellPrice,
                                        inventory: nextInv
                                      },
                                      history: [`Sold ${item.name} for ${sellPrice} gp.`, ...(prev.history || [])]
                                    };
                                  });
                                  showToast(`Sold ${item.name} for +${sellPrice} gp!`);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-[11px] font-bold hover:bg-emerald-500/30 shrink-0"
                              >
                                Sell +{sellPrice} gp
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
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
                            <button
                              type="button"
                              onClick={() => {
                                const cls = CLASSES_DB[activeComp.charClass];
                                const arch = activeComp.archetype || 'Skirmisher';
                                setSheetInspector({
                                  badge: 'Companion Class & Role',
                                  title: `${activeComp.name} — Lv.${activeComp.level || 1} ${activeComp.charClass || activeComp.role}`,
                                  accent: 'text-amber-300',
                                  summary: `Role: ${activeComp.role}. Archetype: ${arch}. Proficiency Bonus: ${formatMod(getProfBonus(activeComp.level || 1))}.`,
                                  stats: [
                                    ...(cls ? [{ label: 'Hit Die', value: `d${cls.hitDie}` }, { label: 'Primary', value: cls.primary }] : []),
                                    { label: 'HP / AC', value: `${activeComp.hp}/${activeComp.maxHp} • AC ${activeComp.ac}` },
                                    { label: 'Archetype', value: arch },
                                    { label: 'Stance', value: activeComp.stance || 'Protect Hero' }
                                  ],
                                  details: [
                                    'Protect: Prioritizes healing any injured party member (<60% HP) & raising wards/buffs.',
                                    'Aggressive: Spends signature bursts & leveled offensive spells; heals only in emergencies (<25%).',
                                    'Save: Conserves leveled slots & signature skills — uses free cantrips & weapon attacks only.'
                                  ]
                                });
                              }}
                              className="text-left text-[11px] text-slate-400 hover:text-amber-200 underline decoration-dotted underline-offset-2 cursor-pointer"
                            >
                              Lv.{activeComp.level || 1}{activeComp.charClass ? ` ${activeComp.charClass}` : ''} • {activeComp.role}
                            </button>
                            {activeComp.fightingStyle && (
                              <button
                                type="button"
                                onClick={() => setSheetInspector({
                                  badge: 'Fighting Style • Perk',
                                  title: activeComp.fightingStyle,
                                  accent: 'text-indigo-300',
                                  summary: activeComp.fightingStyle === 'Dueling'
                                    ? '+2 damage bonus when wielding a single one-handed melee weapon with no other weapon in the off hand.'
                                    : activeComp.fightingStyle === 'Archery'
                                    ? '+2 bonus to attack rolls made with ranged weapons.'
                                    : activeComp.fightingStyle === 'Defense'
                                    ? '+1 AC bonus while wearing armor.'
                                    : activeComp.fightingStyle === 'Two-Weapon Fighting'
                                    ? 'Adds ability modifier to off-hand melee weapon damage.'
                                    : activeComp.fightingStyle === 'Great Weapon Fighting'
                                    ? 'Rerolls 1s and 2s on two-handed melee damage dice.'
                                    : 'Specialized combat discipline applied automatically during battle.',
                                  stats: [{ label: 'Status', value: 'Combat Wired' }, { label: 'Companion', value: activeComp.name }],
                                  details: ['Calculated live inside weapon attacks and the Combat Engine.']
                                })}
                                className="inline-block mt-1 px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/35 hover:border-indigo-300 text-[10px] font-bold text-indigo-300 cursor-pointer"
                              >
                                Style: {activeComp.fightingStyle}
                              </button>
                            )}
                            {(() => {
                              const cLvl = activeComp.level || 1;
                              const cXp = activeComp.xp ?? (XP_TABLE[Math.max(0, cLvl - 1)] || 0);
                              const prevReq = XP_TABLE[Math.max(0, cLvl - 1)] || 0;
                              const nextReq = XP_TABLE[cLvl] ?? XP_TABLE[XP_TABLE.length - 1];
                              const pct = cLvl >= XP_TABLE.length ? 100 : Math.min(100, Math.max(0, Math.round(((cXp - prevReq) / Math.max(1, nextReq - prevReq)) * 100)));
                              return (
                                <div className="mt-1.5 w-44 space-y-0.5">
                                  <div className="flex justify-between text-[9px] text-slate-400 font-semibold">
                                    <span>XP</span>
                                    <span>{cLvl >= XP_TABLE.length ? 'MAX' : `${cXp.toLocaleString()}/${nextReq.toLocaleString()}`}</span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                                    <div className="h-full bg-amber-400 transition-all duration-300" style={{ width: `${pct}%` }} />
                                  </div>
                                </div>
                              );
                            })()}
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
                                <button
                                  key={ab.key}
                                  type="button"
                                  onClick={() => {
                                    const m = calcMod(sc);
                                    setSheetInspector({
                                      badge: `${activeComp.name} • Ability Score`,
                                      title: `${ab.name} (${ab.label}) — ${sc}`,
                                      accent: 'text-amber-300',
                                      summary: ab.key === 'str' ? 'Governs melee weapon strikes, athletics, and carrying power.'
                                        : ab.key === 'dex' ? 'Governs ranged & finesse weapons, initiative, AC, and stealth.'
                                        : ab.key === 'con' ? 'Governs maximum Hit Points and physical endurance.'
                                        : ab.key === 'int' ? 'Governs arcane lore, investigation, and memory.'
                                        : ab.key === 'wis' ? 'Governs perception, healing aid, insight, and survival.'
                                        : 'Governs persuasion, leadership, intimidation, and presence.',
                                      stats: [
                                        { label: 'Score', value: `${sc}` },
                                        { label: 'Modifier', value: formatMod(m) },
                                        { label: 'Save Bonus', value: formatMod(m) }
                                      ],
                                      details: ['Used live for companion attacks, saves, and healing power.']
                                    });
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-amber-500/50 transition cursor-pointer"
                                >
                                  <div className="text-[9px] text-slate-400 font-bold">{ab.label}</div>
                                  <div className="text-xs font-black text-amber-300">{sc}</div>
                                  <div className="text-[9px] text-slate-400">{formatMod(calcMod(sc))}</div>
                                </button>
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
                                    onClick={() => {
                                      setSelectedCompTrait({ type: 'skill', name: sk });
                                      const pb = getProfBonus(activeComp.level || 1);
                                      setSheetInspector({
                                        badge: `${activeComp.name} • Companion Skill`,
                                        title: sk,
                                        accent: 'text-emerald-300',
                                        summary: SKILL_DESCS[sk] || 'Specialized companion proficiency used for checks in the story.',
                                        stats: [
                                          { label: 'Proficiency', value: `Proficient (${formatMod(pb)})` },
                                          { label: 'Companion Level', value: `Lv.${activeComp.level || 1}` }
                                        ],
                                        details: ['Applied when this companion assists with narrative checks and tactical actions.']
                                      });
                                    }}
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
                                    onClick={() => {
                                      setSelectedCompTrait({ type: 'feat', name: ft });
                                      const featObj = FEATS_DB.find(f => f.name.toLowerCase() === ft.toLowerCase());
                                      const low = ft.toLowerCase();
                                      const status = /tough|heavy armor|great weapon|sharpshooter|sentinel|alert|lucky|savage|piercer|crusher|slasher|dual wielder|elven accuracy|war caster/.test(low)
                                        ? 'Combat Wired'
                                        : /durable|healer|chef|inspiring leader|observant/.test(low)
                                        ? 'Rest / Sheet Wired'
                                        : 'Story / DM Guided';
                                      setSheetInspector({
                                        badge: `${activeComp.name} • Feat • ${status}`,
                                        title: ft,
                                        accent: 'text-amber-300',
                                        summary: featObj?.bonus || 'Signature companion talent granting a special combat or story edge.',
                                        stats: [
                                          { label: 'Wiring Status', value: status },
                                          ...(featObj?.origin ? [{ label: 'Tier', value: 'Origin Feat' }] : [])
                                        ],
                                        details: [status === 'Combat Wired' ? 'Actively read by the combat engine during attacks, defense, or initiative.' : status === 'Rest / Sheet Wired' ? 'Applied automatically on rests and passive sheet stats.' : 'Honored narratively by the AI DM during scenes and skill checks.']
                                      });
                                    }}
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
                          {/* Book-Accurate Signature Skill, Cantrips & Spells */}
            {(() => {
              const kit = COMPANION_KITS[activeComp.name] || {};
              const sig = activeComp.signatureSkill || kit.signatureSkill;
              const cantrips = activeComp.cantrips || kit.cantrips || [];
              const spells = activeComp.spells || kit.spells || [];
              const maxSlots = activeComp.maxSpellSlots ?? kit.maxSpellSlots ?? 0;
              const slotsUsed = combatResources?.companionSpellSlotsUsed?.[activeComp.id] || 0;
              const slotsLeft = Math.max(0, maxSlots - slotsUsed);
              const sigUsed = combatResources?.companionSigUses?.[activeComp.id] || 0;
              const sigLeft = sig ? Math.max(0, (sig.maxUses || 1) - sigUsed) : 0;
              if (!sig && cantrips.length === 0 && spells.length === 0) return null;
              return (
                <div className="space-y-2 pt-1 pb-1 border-b border-slate-800/80">
                  {sig && (
                    <button
                      type="button"
                      onClick={() => {
                        const upgraded = sig.upgradeLevel && (activeComp.level || 1) >= sig.upgradeLevel;
                        setSheetInspector({
                          badge: `${activeComp.name} • Signature Skill`,
                          title: sig.name,
                          accent: 'text-amber-300',
                          summary: sig.desc,
                          stats: [
                            { label: 'Uses Remaining', value: `${sigLeft} / ${sig.maxUses || 1}` },
                            { label: 'Resets On', value: sig.resetOn === 'long' ? 'Long Rest' : 'Short Rest' },
                            ...(sig.healExpr ? [{ label: 'Healing', value: `${sig.healExpr}${sig.healBonus ? ` + ${sig.healBonus}` : ''} HP` }] : []),
                            ...(sig.dmgExpr ? [{ label: 'Damage', value: `${sig.dmgExpr} ${sig.dmgType || ''}`.trim() }] : []),
                            ...(sig.upgradeLevel ? [{ label: 'Upgrade Tier', value: upgraded ? `Upgraded (Lv.${sig.upgradeLevel}+)` : `Upgrades at Lv.${sig.upgradeLevel}` }] : [])
                          ],
                          details: [
                            `Unlocks at Lv.${sig.unlockLevel || 1} (currently Lv.${activeComp.level || 1}).`,
                            'Conserved automatically when stance is set to Save Resources.'
                          ]
                        });
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 hover:border-amber-300 space-y-1 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">Signature: {sig.name}</span>
                        <span className="text-[10px] font-bold text-amber-200">{sigLeft}/{sig.maxUses || 1} ({sig.resetOn === 'long' ? 'Long' : 'Short'} Rest)</span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">{sig.desc}</p>
                    </button>
                  )}
                  {cantrips.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Cantrips (Free • Used in Save Mode)</div>
                      <div className="flex flex-wrap gap-1.5">
                        {cantrips.map(c => (
                          <button
                            key={c.name}
                            type="button"
                            onClick={() => setSheetInspector({
                              badge: `${activeComp.name} • Cantrip`,
                              title: c.name,
                              accent: 'text-sky-300',
                              summary: c.desc,
                              stats: [
                                { label: 'Slot Cost', value: 'Free (0 slots)' },
                                ...(c.dmgExpr ? [{ label: 'Damage', value: `${c.dmgExpr} ${c.dmgType || ''}`.trim() }] : []),
                                { label: 'Unlocks', value: `Lv.${c.unlockLevel || 1}` }
                              ],
                              details: ['Always available — cast freely during Save mode to conserve leveled spell slots.']
                            })}
                            className="px-2 py-0.5 rounded-lg bg-slate-950 border border-sky-500/35 hover:border-sky-300 text-[10px] font-semibold text-sky-300 transition cursor-pointer"
                          >
                            {c.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {spells.length > 0 && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Spells</span>
                        <span className="text-[10px] font-bold text-indigo-300">{slotsLeft}/{maxSlots} slots</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {spells.map(sp => {
                          const locked = (activeComp.level || 1) < (sp.unlockLevel || 1);
                          return (
                            <button
                              key={sp.name}
                              type="button"
                              onClick={() => setSheetInspector({
                                badge: `${activeComp.name} • ${sp.spellLevel ? `Level ${sp.spellLevel} Spell` : 'Spell'}${locked ? ' • Locked' : ''}`,
                                title: sp.name,
                                accent: locked ? 'text-slate-300' : 'text-indigo-200',
                                summary: sp.desc,
                                stats: [
                                  { label: 'Slot Cost', value: '1 Companion Spell Slot' },
                                  { label: 'Slots Left', value: `${slotsLeft} / ${maxSlots}` },
                                  ...(sp.healExpr ? [{ label: 'Healing', value: `${sp.healExpr}${sp.healBonus ? ` + ${sp.healBonus}` : ''} HP` }] : []),
                                  ...(sp.dmgExpr ? [{ label: 'Damage', value: `${sp.dmgExpr} ${sp.dmgType || ''}`.trim() }] : []),
                                  { label: 'Status', value: locked ? `Locked (Unlocks Lv.${sp.unlockLevel})` : `Unlocked (Lv.${sp.unlockLevel || 1}+)` }
                                ],
                                details: [
                                  sp.kind === 'heal' ? 'Prioritized in Protect stance when an ally drops below 60% HP.'
                                    : sp.kind === 'aoe' ? 'Cast automatically in Aggressive stance to damage all foes.'
                                    : sp.kind === 'ward' ? 'Cast in Protect stance to guard the party against incoming attacks.'
                                    : 'Used strategically based on companion stance.',
                                  'Conserved strictly when stance is set to Save Resources.'
                                ]
                              })}
                              className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold transition cursor-pointer ${locked ? 'bg-slate-950/50 border-slate-800 text-slate-500 opacity-75 hover:opacity-100 hover:border-slate-600' : 'bg-slate-950 border-indigo-500/35 hover:border-indigo-300 text-indigo-200'}`}
                            >
                              {sp.name}{locked ? ` (Unlocks Lv.${sp.unlockLevel})` : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <div className="text-[10px] text-slate-500 leading-snug">
                    <strong className="text-slate-400">Protect:</strong> heals injured allies &amp; wards • <strong className="text-slate-400">Aggressive:</strong> bursts &amp; leveled spells • <strong className="text-slate-400">Save:</strong> free cantrips &amp; weapons only.
                  </div>
                </div>
              );
            })()}
            {Array.isArray(activeComp.signatureItems) && activeComp.signatureItems.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-1">
                {activeComp.signatureItems.map((si, siIdx) => {
                  const sigObj = typeof si === 'object' ? si : hydrateLootItem({ name: si });
                  return (
                    <button
                      key={`sig-${siIdx}`}
                      type="button"
                      onClick={() => setSheetInspector(buildLootInspectorPayload(sigObj, [sigObj]))}
                      className="px-2 py-0.5 rounded-full border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 text-[10px] font-bold text-amber-200 flex items-center gap-1 shadow-sm shadow-amber-500/15"
                      title={sigObj.effect || sigObj.description || 'Signature canon item'}
                    >
                      <span>✦</span>
                      <span>{sigObj.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Equipment &amp; Carrying (Tap to inspect)</div>
                          {(activeComp.gear || []).length === 0 ? (
                            <p className="text-slate-500 italic">No notable gear listed yet.</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {activeComp.gear.map((g, i) => {
                                const isSel = selectedCompItem === g;
                                const cwSum = computeWeaponCombatSummary(g, activeComp, false);
                                const label = typeof g === 'string' ? g : g?.name || 'Item';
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
                                    {label}
                                    {cwSum && (
                                      <span className="ml-1.5 text-[10px] font-bold text-rose-300">
                                        {formatMod(cwSum.totalAtk)} · {cwSum.dmgFormula.split(' ')[0]}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                          {selectedCompItem && activeComp.gear.includes(selectedCompItem) && (() => {
                            const cwSum = computeWeaponCombatSummary(selectedCompItem, activeComp, false);
                            const itemLabel = typeof selectedCompItem === 'string' ? selectedCompItem : selectedCompItem?.name || 'Item';
                            return (
                              <div className="p-2.5 rounded-xl bg-slate-900 border border-amber-500/40 text-[11px] text-slate-300 space-y-1.5">
                                <div>
                                  <strong className="text-amber-300">{itemLabel}:</strong>{' '}
                                  {COMPANION_ITEM_DESCS[itemLabel] || 'Signature companion gear maintained for the journey.'}
                                </div>
                                {cwSum && (
                                  <div className="pt-1.5 border-t border-slate-800 space-y-1">
                                    <div className="flex flex-wrap gap-2 text-[11px]">
                                      <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-200 font-bold">
                                        To Hit: {formatMod(cwSum.totalAtk)}
                                      </span>
                                      <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-200 font-bold">
                                        Damage: {cwSum.dmgFormula}
                                      </span>
                                    </div>
                                    <div className="text-[10px] text-slate-400">
                                      Hit breakdown: {cwSum.atkBreakdown}
                                    </div>
                                    <div className="text-[10px] text-slate-400">
                                      Damage breakdown: {cwSum.dmgBreakdown}
                                    </div>
                                    {cwSum.styleNotes.map((n, ni) => (
                                      <div key={ni} className="text-[10px] text-indigo-300">{n}</div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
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

      {/* Storybook Battle Victory Screen Modal (independent of inBattle!) */}
      {victoryModal && (
        <div
          data-testid="victory-modal"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setVictoryModal(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#18110b] border border-amber-400/55 shadow-[0_0_50px_rgba(245,158,11,0.28)] p-5 space-y-4 text-center"
            onClick={e => e.stopPropagation()}
          >
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase tracking-[0.26em] text-amber-400/90">
                Battle Concluded
              </div>
              <h3
                className="text-3xl font-black bg-gradient-to-b from-[#fff5cc] via-[#fbbf24] to-[#ea580c] bg-clip-text text-transparent"
                style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
              >
                ✦ Victory! ✦
              </h3>
            </div>

            {/* Defeated Foes */}
            {Array.isArray(victoryModal.defeated) && victoryModal.defeated.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200/70">Defeated Foes</div>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {victoryModal.defeated.map((f, idx) => (
                    <span key={idx} className="px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/35 text-[11px] font-semibold text-rose-200">
                      {f.name}{f.count > 1 ? ` ×${f.count}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* XP & Gold Cards */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-2xl bg-slate-950/90 border border-amber-500/35">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">XP Earned</div>
                <div className="text-xl font-black text-amber-300 mt-0.5">+{victoryModal.xp}</div>
                {victoryModal.xpPct > 0 && (
                  <div className="text-[9px] text-emerald-300 font-semibold mt-0.5">Incl. +{victoryModal.xpPct}% Prestige</div>
                )}
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/90 border border-amber-500/35">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Gold Found</div>
                <div className="text-xl font-black text-yellow-300 mt-0.5">+{victoryModal.gold} gp</div>
              </div>
            </div>

            {victoryModal.companionCount > 0 && (
              <div className="text-[11px] text-emerald-300 font-medium">
                Active companions also earned +{victoryModal.xp} XP!
                {Array.isArray(victoryModal.companionLevelUps) && victoryModal.companionLevelUps.length > 0 && (
                  <div className="mt-1 font-bold text-amber-200">
                    {victoryModal.companionLevelUps.map(u => `${u.name} reached Level ${u.to}!`).join(' • ')}
                  </div>
                )}
              </div>
            )}

            {/* Loot Claimed */}
            <div className="p-3 rounded-2xl bg-slate-950/90 border border-stone-800 space-y-1.5 text-left">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300/90 text-center">Items &amp; Loot Claimed</div>
              {Array.isArray(victoryModal.loot) && victoryModal.loot.length > 0 ? (
                <>
                  <div className="text-[10px] text-slate-400 text-center">Tap any item to inspect its stats</div>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {victoryModal.loot.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        data-testid={`victory-loot-item-${idx}`}
                        onClick={() => setSheetInspector(buildLootInspectorPayload(item, char?.inventory || []))}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 active:scale-[0.98] border border-amber-500/40 hover:border-amber-300/70 text-[11px] font-semibold text-amber-100 transition cursor-pointer"
                      >
                        <span>{typeof item === 'object' ? (item.name || 'Mystery Loot') : item}</span>
                        <span className="text-amber-300/80 text-xs leading-none" aria-hidden="true">›</span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-[11px] text-slate-500 italic text-center">No items found</div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setVictoryModal(null)}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 hover:brightness-105 text-[#1a1109] font-black text-sm shadow-[0_6px_22px_rgba(245,158,11,0.35)] transition cursor-pointer"
            >
              Continue Story
            </button>
          </div>
        </div>
      )}

      {/* Book Complete Reward Modal */}
      {bookRewardBanner && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-400/60 rounded-2xl p-5 w-full max-w-sm space-y-4 text-center shadow-2xl">
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">Book Complete!</div>
            <h3 className="text-xl font-black text-amber-200">{bookRewardBanner.title}</h3>
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40">
              <div className="text-2xl font-black text-emerald-300">+{bookRewardBanner.reward} Phoenix Points</div>
              <div className="text-[11px] text-slate-300 mt-0.5">{bookRewardBanner.reason}</div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { setBookRewardBanner(null); setShowPrestigeModal(true); }}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs"
              >
                Open Shrine
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextTpl = buildTemplateFromCharacter(campaign?.character, loadLastCharTemplate(campaign?.character));
                  saveLastCharTemplate(nextTpl);
                  setBuilder(nextTpl);
                  setLockedHeroName(String(nextTpl.name || '').trim());
                  setBookRewardBanner(null);
                  setScreen('builder');
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 font-bold text-xs"
              >
                Next Book
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clickable Character Sheet Detail Inspector Modal (matches Companions tab style) */}
      {sheetInspector && (
        <div
          data-testid="sheet-inspector-modal"
          className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSheetInspector(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  {sheetInspector.badge}
                </div>
                <h3 className={`text-lg font-black ${sheetInspector.accent || 'text-amber-300'}`}>
                  {sheetInspector.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSheetInspector(null)}
                className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-300 hover:text-white"
              >
                Close
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{sheetInspector.summary}</p>

            {Array.isArray(sheetInspector.stats) && sheetInspector.stats.length > 0 && (
              <div className="space-y-1 p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                {sheetInspector.stats.map((row, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">{row.label}</span>
                    <span className="font-bold text-slate-100">{row.value}</span>
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(sheetInspector.details) && sheetInspector.details.length > 0 && (
              <ul className="space-y-1 text-[11px] text-slate-300">
                {sheetInspector.details.map((d, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-amber-400 shrink-0">•</span>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            )}

            {sheetInspector.skillToggle && (
              <button
                type="button"
                onClick={() => {
                  const sk = sheetInspector.skillToggle;
                  setSkillRanks(prev => {
                    const cur = prev[sk] || 0;
                    const next = (cur + 1) % 3;
                    return { ...prev, [sk]: next };
                  });
                  setSheetInspector(null);
                }}
                className="w-full py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
              >
                Cycle Training (Untrained → Trained → Expert)
              </button>
            )}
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
            {!confirmPrestige ? (
              <button
                type="button"
                disabled={!canPrestige}
                onClick={() => setConfirmPrestige(true)}
                className="w-full py-2.5 rounded-xl bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:border disabled:border-slate-700 text-slate-950 font-black text-xs"
              >
                {canPrestige ? `Ascend & Start Next Book (+${calcPrestigeReward()} PP)` : `Requires Level ${PRESTIGE_MAX_LEVEL} (Currently Lv.${char.level || 1})`}
              </button>
            ) : (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/40 flex items-center gap-2">
                <button type="button" onClick={() => triggerPrestige(true)} className="flex-1 py-2 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs">
                  Confirm (+${calcPrestigeReward()} PP)
                </button>
                <button type="button" onClick={() => setConfirmPrestige(false)} className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-300 font-bold text-xs">
                  Cancel
                </button>
              </div>
            )}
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
              {filteredPrestige.slice(0, 80).map(upg => {
                const rank = prestige.upgrades[upg.id] || 0;
                const isMaxed = !upg.infinite && rank >= upg.max;
                const cost = getPrestigeUpgradeCost(upg, rank);
                const nextNote = getInfiniteNextMilestone(upg, rank);
                return (
                  <div key={upg.id} className={`p-2 rounded-xl bg-slate-950 border flex items-center justify-between text-xs gap-2 ${upg.infinite ? 'border-amber-500/40' : 'border-slate-800'}`}>
                    <div className="min-w-0">
                      <div className="font-bold truncate flex items-center gap-1.5">
                        <span>{upg.name}</span>
                        <span className="text-amber-300 text-[10px]">({rank}/{upg.infinite ? '∞' : upg.max})</span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{upg.desc}</div>
                      {nextNote && <div className="text-[10px] text-emerald-300/90 truncate">{nextNote}</div>}
                    </div>
                    <button
                      disabled={isMaxed || prestige.points < cost}
                      onClick={() => buyPrestigeUpgrade(upg)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold shrink-0"
                    >
                      {isMaxed ? 'MAX' : `${cost} PP`}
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
        const effDraconicSub = grantsSubclass ? levelUpSubclass : (prevSubclasses[targetClass] || char.subclass);
        const prevDracPreview = getDraconicHpBonus(char.level, char.charClass, prevSubclasses[char.charClass] || char.subclass);
        const nextDracPreview = getDraconicHpBonus(nextLevel, targetClass, effDraconicSub);
        const draconicPreview = Math.max(0, nextDracPreview - prevDracPreview);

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
                {draconicPreview > 0 && (
                  <div className="text-[11px] text-amber-300 font-semibold">
                    + Draconic Bloodline Bonus: +{draconicPreview} HP {prevDracPreview === 0 ? `(Retroactive for all ${nextLevel} levels!)` : '(+1/level)'}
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

      {/* Full-Screen Storybook Text-Battle Page (Book Aesthetic, Zero Sprites, Hidden Rolls) */}
      {inBattle && !battleModalMinimized && (() => {
        const foes = mapTokens.filter(t => t.type === 'enemy' && (t.hp ?? 1) > 0);
        const allFoes = mapTokens.filter(t => t.type === 'enemy');
        const equippedWeapons = (char.inventory || []).filter(i => i.equipped && i.category === 'Weapon');
        const equippedWeapon = equippedWeapons[0] || null;
        const offhandWeapon = getOffhandWeapon(char, equippedWeapon);
        const consumables = (char.inventory || []).filter(i => i.category === 'Consumable' && (i.qty ?? 1) > 0);
        const heroCantrips = (char.cantrips || []).map(sp => ({
          name: typeof sp === 'string' ? sp : sp?.name || 'Cantrip',
          level: 0,
          dmg: typeof sp === 'object' && sp?.dmg ? sp.dmg : '1d10'
        }));
        const heroLeveledSpells = (char.spells || []).map(sp => ({
          name: typeof sp === 'string' ? sp : sp?.name || 'Spell',
          level: Math.max(1, Number(typeof sp === 'object' ? sp?.level : 1) || 1),
          dmg: typeof sp === 'object' && sp?.dmg ? sp.dmg : undefined
        }));
        const heroSpells = [...heroCantrips, ...heroLeveledSpells];
        const hasSpells = heroSpells.length > 0;
        const heroWithSkills = {
          ...char,
          skills: [...new Set([
            ...(char.skills || []),
            ...Object.keys(skillRanks || {}).filter(k => (skillRanks[k] || 0) > 0)
          ])],
          rogueExpertise: [...new Set([
            ...(char.rogueExpertise || []),
            ...Object.keys(skillRanks || {}).filter(k => (skillRanks[k] || 0) >= 2)
          ])],
          skillRanks: { ...(char.skillRanks || {}), ...(skillRanks || {}) },
          feats: [...new Set([...(char.feats || []), ...(selectedFeats || [])])]
        };
        const heroFeatsLower = getActorFeats(heroWithSkills);
        const hasGWM = heroFeatsLower.some(f => f.includes('great weapon master') || f.includes('great_weapon_master') || f === 'gwm');
        const hasSS = heroFeatsLower.some(f => f.includes('sharpshooter') || f === 'ss');
        const heroWeaponProps = getWeaponProperties(equippedWeapon);
        const canPowerStrike = Boolean(equippedWeapon) && ((hasGWM && heroWeaponProps.rangeType !== 'ranged') || (hasSS && heroWeaponProps.rangeType === 'ranged'));
        const isBarbarian = char.charClass === 'Barbarian' || char.role === 'Barbarian';
        const isFighter = char.charClass === 'Fighter' || char.role === 'Fighter';
        const heroLevel = char.level || 1;
        const isRagingNow = hasCondition(conditions, 'hero', 'raging');

        const latestAiMsg = [...(campaign.messages || [])].reverse().find(m => m && m.role === 'assistant' && !isCombatPromptLeak(m.text) && stripStoryTags(m.text).length > 0);
        const richComps = ensureAlliedCompanySquad(dedupeCompanions((companions || []).map(getRichCompanion)), campaign).combatList;

        const heroRow = partyRows.hero || 'front';
        const heroDefaultAct = equippedWeapon ? `Weapon: ${equippedWeapon.name}` : 'Attack';
        const heroCmd = partyCommands.hero || { action: heroDefaultAct, target: foes[0]?.name || '', targetId: foes[0]?.id || null, shift: 'Hold', stance: 'Normal' };
        const selectedTarget = foes.find(f => f.id === heroCmd.targetId || f.name === heroCmd.target) || foes[0] || null;
        const secondWindLeft = Math.max(0, getMaxSecondWindUses(char) - (combatResources.secondWindUsed || 0));
        const actionSurgeLeft = Math.max(0, getMaxActionSurgeUses(char) - (combatResources.actionSurgeUsed || 0));
        const rageLeft = Math.max(0, getMaxRageUses(char) - (combatResources.rageUsed || 0));
        const totalSlotsLeft = Object.values(spellSlots).reduce((sum, s) => sum + Math.max(0, (s.max || 0) - (s.used || 0)), 0);
        const totalSlotsMax = Object.values(spellSlots).reduce((sum, s) => sum + (s.max || 0), 0);
        const heroHpPct = Math.max(0, Math.min(100, Math.round((char.hp / Math.max(1, char.maxHp)) * 100)));
        const heroState = getHealthState(char.hp, char.maxHp);

        const selectTarget = (foe) => {
          setPartyCommands(prev => ({
            ...prev,
            hero: { ...heroCmd, targetId: foe.id, target: foe.name }
          }));
        };

        const useConsumable = (item) => {
          const healAmt = /potion|heal/i.test(item.name) ? Math.max(4, rollDiceExpr('2d4+2')) : 6;
          adjustHp(healAmt);
          setCampaign(prev => ({
            ...prev,
            character: {
              ...prev.character,
              inventory: (prev.character.inventory || []).map(i =>
                i.id === item.id ? { ...i, qty: Math.max(0, (i.qty ?? 1) - 1) } : i
              ).filter(i => i.category !== 'Consumable' || (i.qty ?? 1) > 0)
            }
          }));
          const line = `${char.name} uncorks ${item.name} and drinks deep—warmth sweeps through tired limbs, restoring ${healAmt} HP.`;
          setStorybookEntries(prev => [...prev, { id: `item-${Date.now()}`, round: roundNumber, isItem: true, lines: [{ tone: 'heal', text: line }] }]);
        };

        const cycleCompStance = (comp) => {
          const cur = companionStances[comp.id] || 'Protect Hero';
          const next = COMPANION_STANCES[(COMPANION_STANCES.indexOf(cur) + 1) % COMPANION_STANCES.length];
          setCompanionStances(prev => ({ ...prev, [comp.id]: next }));
        };

        const activeBattleCat = battleCat === 'spell' && !hasSpells ? 'strike' : battleCat;

        const choices = (() => {
          if (activeBattleCat === 'strike') {
            const atkLeft = turnResources?.attacksRemaining ?? 1;
            const bonusLeft = turnResources?.bonusRemaining ?? 1;
            const mainEchoBadge = combatResources.echoActive ? (heroRow === 'front' ? '+ECHO' : 'VIA ECHO') : null;
            const strikeList = [
              {
                label: equippedWeapon ? `Attack with ${equippedWeapon.name}` : 'Unarmed Strike',
                echoBadge: mainEchoBadge,
                hint: `Action • ${atkLeft} left`,
                disabled: atkLeft <= 0,
                onClick: () => executeCombatRound({ action: equippedWeapon ? `Weapon: ${equippedWeapon.name}` : 'Attack', stance: 'Normal', targetId: selectedTarget?.id, target: selectedTarget?.name })
              }
            ];
            if (hasSubclass(char, 'echo knight') && heroLevel >= 3 && combatResources.echoActive) {
              const unleashLeft = Math.max(0, getMaxUnleashUses(char) - (combatResources.unleashUsed || 0));
              if (unleashLeft > 0 && selectedTarget) {
                strikeList.push({
                  label: 'Unleash Incarnation',
                  hint: `Free Extra • ${unleashLeft} left`,
                  onClick: () => executeCombatRound({ action: 'Unleash Incarnation', targetId: selectedTarget.id, target: selectedTarget.name })
                });
              }
            }
            if (isFighter && heroLevel >= 2 && actionSurgeLeft > 0) {
              strikeList.push({
                label: 'Action Surge',
                hint: `Free • +Action (${actionSurgeLeft} left)`,
                onClick: () => executeCombatRound({ action: 'Action Surge', targetId: selectedTarget?.id, target: selectedTarget?.name })
              });
            }
            if (offhandWeapon) {
              strikeList.push({
                label: `Off-hand Strike (${offhandWeapon.name})`,
                hint: bonusLeft > 0 ? 'Bonus' : 'Bonus spent',
                disabled: bonusLeft <= 0,
                onClick: () => executeCombatRound({ action: 'Bonus Attack', stance: 'Normal', targetId: selectedTarget?.id, target: selectedTarget?.name })
              });
            }
            if (canPowerStrike) {
              strikeList.push({
                label: hasGWM && heroWeaponProps.rangeType !== 'ranged' ? `All-out blow with ${equippedWeapon.name}` : `Aimed shot with ${equippedWeapon.name}`,
                hint: hasGWM && heroWeaponProps.rangeType !== 'ranged' ? 'Great Weapon Master' : 'Sharpshooter',
                onClick: () => executeCombatRound({ action: `Weapon: ${equippedWeapon.name}`, stance: 'GWM / SS (-5/+10)', targetId: selectedTarget?.id, target: selectedTarget?.name })
              });
            }
            if (isBarbarian && heroLevel >= 2) {
              strikeList.push({
                label: 'Press recklessly forward',
                hint: 'Reckless Attack',
                onClick: () => executeCombatRound({ action: heroDefaultAct, stance: 'Reckless Attack', targetId: selectedTarget?.id, target: selectedTarget?.name })
              });
            }
            if (equippedWeapon) {
              strikeList.push({
                label: heroRow === 'front' ? 'Step back to the rear line' : 'Advance into the front line',
                hint: 'Shift',
                onClick: () => executeCombatRound({ action: heroDefaultAct, shift: 'Shift', stance: 'Normal', targetId: selectedTarget?.id, target: selectedTarget?.name })
              });
            }
            return strikeList;
          }
          if (activeBattleCat === 'tactics') {
            const list = [];
            if (isFighter && secondWindLeft > 0) {
              list.push({
                label: 'Catch your breath (Second Wind)',
                hint: `Bonus • ${secondWindLeft} left`,
                disabled: (turnResources?.bonusRemaining ?? 1) <= 0,
                onClick: () => executeCombatRound({ action: 'Second Wind', targetId: selectedTarget?.id, target: selectedTarget?.name })
              });
            }
            if (isFighter && heroLevel >= 2 && actionSurgeLeft > 0) {
              list.push({
                label: 'Push beyond your limits (Action Surge)',
                hint: `${actionSurgeLeft} left`,
                onClick: () => executeCombatRound({ action: 'Action Surge', targetId: selectedTarget?.id, target: selectedTarget?.name })
              });
            }
            if (isBarbarian && (isRagingNow || rageLeft > 0)) {
              list.push({
                label: isRagingNow ? 'Calm your battle-fury (End Rage)' : 'Unleash primal fury (Rage)',
                hint: isRagingNow ? 'Active' : `Bonus • ${rageLeft} left`,
                disabled: !isRagingNow && (turnResources?.bonusRemaining ?? 1) <= 0,
                onClick: () => executeCombatRound({ action: 'Rage', targetId: selectedTarget?.id, target: selectedTarget?.name })
              });
            }
            if (hasSubclass(char, 'echo knight') && heroLevel >= 3) {
              if (!combatResources.echoActive) {
                list.push({
                  label: 'Manifest Spectral Echo',
                  hint: 'Bonus',
                  disabled: (turnResources?.bonusRemaining ?? 1) <= 0,
                  onClick: () => executeCombatRound({ action: 'Manifest Echo', targetId: selectedTarget?.id, target: selectedTarget?.name })
                });
              } else {
                list.push({
                  label: 'Swap Places with Echo',
                  hint: 'Bonus',
                  disabled: (turnResources?.bonusRemaining ?? 1) <= 0,
                  onClick: () => executeCombatRound({ action: 'Echo Swap', targetId: selectedTarget?.id, target: selectedTarget?.name })
                });
                const unleashLeft = Math.max(0, getMaxUnleashUses(char) - (combatResources.unleashUsed || 0));
                if (unleashLeft > 0 && selectedTarget) {
                  list.push({
                    label: 'Unleash Incarnation',
                    hint: `${unleashLeft} left`,
                    onClick: () => executeCombatRound({ action: 'Unleash Incarnation', targetId: selectedTarget.id, target: selectedTarget.name })
                  });
                }
              }
            }
            if (hasSubclass(char, 'battle master') && heroLevel >= 3) {
              const supLeft = Math.max(0, getMaxSuperiorityDice(char) - (combatResources.superiorityUsed || 0));
              if (supLeft > 0) {
                list.push(
                  { label: 'Trip Attack', hint: `${supLeft} dice`, onClick: () => executeCombatRound({ action: 'Trip Attack', targetId: selectedTarget?.id, target: selectedTarget?.name }) },
                  { label: 'Disarming Attack', hint: `${supLeft} dice`, onClick: () => executeCombatRound({ action: 'Disarming Attack', targetId: selectedTarget?.id, target: selectedTarget?.name }) },
                  { label: 'Riposte Stance', hint: `${supLeft} dice`, onClick: () => executeCombatRound({ action: 'Riposte', targetId: selectedTarget?.id, target: selectedTarget?.name }) }
                );
              }
            }
            if (char.charClass === 'Paladin' && heroLevel >= 2 && getLowestAvailableSlot(spellSlots) > 0 && selectedTarget) {
              list.push({
                label: 'Channel Divine Smite',
                hint: 'Radiant strike',
                onClick: () => executeCombatRound({ action: 'Divine Smite', targetId: selectedTarget.id, target: selectedTarget.name })
              });
            }
            if (char.charClass === 'Bard') {
              const bardLeft = Math.max(0, getMaxBardicUses(char) - (combatResources.bardicUsed || 0));
              if (bardLeft > 0) {
                list.push({
                  label: 'Bardic Inspiration',
                  hint: `${bardLeft} left`,
                  onClick: () => executeCombatRound({ action: 'Bardic Inspiration', targetId: selectedTarget?.id, target: selectedTarget?.name })
                });
              }
            }
            if (char.charClass === 'Cleric' && heroLevel >= 2) {
              const chLeft = Math.max(0, getMaxChannelUses(char) - (combatResources.channelUsed || 0));
              if (chLeft > 0) {
                list.push(
                  { label: 'Turn Undead', hint: `${chLeft} left`, onClick: () => executeCombatRound({ action: 'Turn Undead', targetId: selectedTarget?.id, target: selectedTarget?.name }) },
                  { label: 'Preserve Life', hint: `${chLeft} left`, onClick: () => executeCombatRound({ action: 'Preserve Life', targetId: selectedTarget?.id, target: selectedTarget?.name }) }
                );
              }
            }
            if (char.charClass === 'Druid' && heroLevel >= 2) {
              const wsLeft = Math.max(0, getMaxWildShapeUses(char) - (combatResources.wildShapeUsed || 0));
              if (combatResources.wildShapeForm || wsLeft > 0) {
                list.push({
                  label: combatResources.wildShapeForm ? `End Wild Shape (${combatResources.wildShapeForm})` : 'Shift Form (Wild Shape)',
                  hint: combatResources.wildShapeForm ? `${combatResources.wildShapeHp} HP buffer` : `${wsLeft} left`,
                  onClick: () => executeCombatRound({ action: 'Wild Shape', targetId: selectedTarget?.id, target: selectedTarget?.name })
                });
              }
            }
            TACTICAL_ACTIONS.forEach(t => {
              const profLevel = getActorSkillProfLevel(t.skill, heroWithSkills, skillRanks);
              if (profLevel === 'none') return;
              list.push({
                label: t.label,
                hint: `${t.skill} • ${profLevel === 'expert' ? 'Expert' : 'Trained'}`,
                onClick: () => executeCombatRound({ action: `Tactic: ${t.id}`, targetId: selectedTarget?.id, target: selectedTarget?.name })
              });
            });
            if (list.length === 0) {
              return [{
                label: 'No trained battlefield tactics yet — train a skill on your Character Sheet.',
                hint: '',
                disabled: true,
                onClick: () => {}
              }];
            }
            return list;
          }
          if (activeBattleCat === 'spell') {
            if (heroSpells.length === 0) {
              return [{ label: 'You have no spells prepared for this clash.', hint: '', disabled: true, onClick: () => {} }];
            }
            return heroSpells.map(sp => {
              const isCantrip = sp.level === 0;
              const slotInfo = spellSlots[sp.level];
              const left = slotInfo ? Math.max(0, (slotInfo.max || 0) - (slotInfo.used || 0)) : 0;
              return {
                label: `Cast ${sp.name}`,
                hint: isCantrip ? 'Cantrip' : left > 0 ? `${left} left` : 'No slots',
                disabled: !isCantrip && left <= 0,
                onClick: () => executeCombatRound({
                  action: `Spell: ${sp.name}`,
                  spellLevel: sp.level,
                  spellDmg: sp.dmg,
                  targetId: selectedTarget?.id,
                  target: selectedTarget?.name
                })
              };
            });
          }
          if (battleCat === 'defend') {
            return [
              { label: 'Raise your guard and watch for openings', hint: 'Dodge', onClick: () => executeCombatRound({ action: 'Dodge', targetId: selectedTarget?.id, target: selectedTarget?.name }) },
              { label: heroRow === 'front' ? 'Yield a pace and take cover behind allies' : 'Hold steady on the line', hint: 'Guard + Shift', onClick: () => executeCombatRound({ action: 'Dodge', shift: 'Shift', targetId: selectedTarget?.id, target: selectedTarget?.name }) }
            ];
          }
          if (battleCat === 'item') {
            if (consumables.length === 0) {
              return [{ label: 'Your pack holds no usable provisions.', hint: '', disabled: true, onClick: () => {} }];
            }
            return consumables.map(it => ({
              label: `Use ${it.name}`,
              hint: `×${it.qty ?? 1}`,
              onClick: () => useConsumable(it)
            }));
          }
          return [
            {
              label: 'Break away from the skirmish',
              hint: 'Retreat',
              onClick: () => { setInBattle(false); setBattleModalMinimized(false); setMapMode('world'); resetBattleTransientState(true); }
            }
          ];
        })();

        const serifFont = { fontFamily: "Georgia, 'Palatino Linotype', 'Book Antiqua', serif" };

        return (
          <div className="fixed inset-0 z-50 flex flex-col" style={{ background: 'linear-gradient(180deg, #12100d 0%, #1a1510 50%, #110e0b 100%)', color: '#ede4d3' }}>
            {/* Dramatic Battle-Entry Transition: Encounter Darken Pulse + Jagged Book-Page Tear */}
            {showBattleEntryTear && (
              <div
                data-testid="battle-entry-tear"
                className="battle-entry-tear fixed inset-0 z-[70] cursor-pointer overflow-hidden"
                onClick={() => setShowBattleEntryTear(false)}
                title="Tap to skip"
              >
                <style>{`
                  @keyframes battleDarkPulse {
                    0% { opacity: 0; }
                    12% { opacity: 0.92; }
                    24% { opacity: 0.35; }
                    36% { opacity: 0.98; }
                    72% { opacity: 0.72; }
                    100% { opacity: 0; }
                  }
                  @keyframes seamFlash {
                    0%, 16% { opacity: 0; transform: scaleY(0.15) rotate(-14deg); }
                    28% { opacity: 1; transform: scaleY(1) rotate(-14deg); }
                    56% { opacity: 0.65; transform: scaleY(1.04) rotate(-14deg); }
                    100% { opacity: 0; transform: scaleY(1.1) rotate(-14deg); }
                  }
                  @keyframes tearLeft {
                    0%, 30% { transform: translate(0, 0) rotate(0deg); opacity: 1; }
                    100% { transform: translate(-112%, -10%) rotate(-7deg); opacity: 0; }
                  }
                  @keyframes tearRight {
                    0%, 30% { transform: translate(0, 0) rotate(0deg); opacity: 1; }
                    100% { transform: translate(112%, 10%) rotate(7deg); opacity: 0; }
                  }
                  .tear-backdrop { animation: battleDarkPulse 920ms ease-out forwards; }
                  .tear-seam { animation: seamFlash 680ms ease-out forwards; }
                  .tear-half-left { animation: tearLeft 900ms cubic-bezier(0.22, 1, 0.36, 1) forwards; }
                  .tear-half-right { animation: tearRight 900ms cubic-bezier(0.22, 1, 0.36, 1) forwards; }
                  @media (prefers-reduced-motion: reduce) {
                    .tear-backdrop, .tear-seam, .tear-half-left, .tear-half-right {
                      animation-duration: 180ms !important;
                    }
                  }
                `}</style>
                {/* Beat 1: Deep ink encounter darken pulse */}
                <div className="tear-backdrop absolute inset-0" style={{ background: 'radial-gradient(circle at center, rgba(24,18,12,0.88) 0%, rgba(5,4,3,0.99) 75%)' }} />
                {/* Beat 2: Left jagged torn parchment half */}
                <div
                  className="tear-half-left absolute inset-0"
                  style={{
                    background: 'linear-gradient(135deg, #2a2117 0%, #1c150f 65%, #3a2d1f 100%)',
                    clipPath: 'polygon(0% 0%, 58% 0%, 54% 9%, 60% 18%, 51% 28%, 57% 39%, 48% 50%, 55% 61%, 46% 72%, 52% 83%, 44% 93%, 49% 100%, 0% 100%)',
                    boxShadow: '12px 0 36px rgba(0,0,0,0.85)'
                  }}
                />
                {/* Beat 2: Right jagged torn parchment half */}
                <div
                  className="tear-half-right absolute inset-0"
                  style={{
                    background: 'linear-gradient(315deg, #261d14 0%, #17120d 65%, #3a2c1e 100%)',
                    clipPath: 'polygon(58% 0%, 100% 0%, 100% 100%, 49% 100%, 44% 93%, 52% 83%, 46% 72%, 55% 61%, 48% 50%, 57% 39%, 51% 28%, 60% 18%, 54% 9%)',
                    boxShadow: '-12px 0 36px rgba(0,0,0,0.85)'
                  }}
                />
                {/* Amber ember seam flash */}
                <div
                  className="tear-seam absolute left-1/2 -top-[15%] w-[3px] h-[130%] -translate-x-1/2"
                  style={{
                    background: 'linear-gradient(180deg, transparent 0%, #f59e0b 25%, #fef3c7 50%, #f59e0b 75%, transparent 100%)',
                    boxShadow: '0 0 22px 4px rgba(245,158,11,0.75)'
                  }}
                />
              </div>
            )}
            {/* Top Book Chapter Bar */}
            <header className="shrink-0 max-w-2xl w-full mx-auto px-4 pt-3.5 pb-2.5 border-b border-amber-500/20 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-400/90">
                  Chapter Encounter
                </div>
                <h2 className="text-lg font-bold text-amber-100 truncate" style={serifFont}>
                  {currentLocation.name || currentChapter}
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {turnPlayback.active && (
                  <button
                    type="button"
                    onClick={() => { playbackSkipRef.current = true; cancelPlaybackTimer(); playbackHpRef.current = null; setDisplayHpById(null); setTurnPlayback({ active: false, activeActorId: null, slamState: null, impactState: null, pulseState: null, effectState: null, projectileState: null }); }}
                    className="px-2 py-1 rounded-md bg-amber-500/20 border border-amber-400/70 text-[10px] font-bold text-amber-200 hover:bg-amber-500/35"
                  >
                    Skip
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBattleModalMinimized(true)}
                  className="px-2 py-1 rounded-md bg-stone-900/80 border border-stone-700 hover:border-stone-500 text-[10px] font-semibold text-stone-300"
                >
                  Story
                </button>
                <button
                  type="button"
                  onClick={() => { setInBattle(false); setBattleModalMinimized(false); setMapMode('world'); resetBattleTransientState(true); }}
                  className="px-2 py-1 rounded-md bg-rose-950/60 border border-rose-500/40 hover:border-rose-400 text-[10px] font-semibold text-rose-200"
                >
                  End
                </button>
              </div>
            </header>

            <ProjectileFlightOverlay proj={turnPlayback.projectileState} />
            {/* Book-Margin Formation Map (Top: Enemies back↑/front↓ | Bottom: Party front↑/back↓) */}
            <section className="shrink-0 max-w-2xl w-full mx-auto px-3 py-2.5 border-b border-stone-800/90 space-y-1.5 overflow-visible relative z-20">
              <style>{`
                @keyframes rectShake {
                  0%, 100% { transform: translateX(0); }
                  20% { transform: translateX(-6px); }
                  45% { transform: translateX(6px); }
                  70% { transform: translateX(-3px); }
                }
                @keyframes rectDodge {
                  0%, 100% { transform: translateX(0); }
                  40% { transform: translateX(10px); }
                }
                @keyframes rectPulseHeal {
                  0%, 100% { box-shadow: 0 0 0 0 rgba(16,185,129,0); }
                  50% { box-shadow: 0 0 14px 3px rgba(16,185,129,0.55); }
                }
                @keyframes rectPulseBuff {
                  0%, 100% { box-shadow: 0 0 0 0 rgba(245,158,11,0); }
                  50% { box-shadow: 0 0 14px 3px rgba(245,158,11,0.5); }
                }
                .rect-impact-hit { animation: rectShake 260ms ease-out; border-color: rgba(244,63,94,0.9) !important; box-shadow: 0 0 14px rgba(244,63,94,0.45); }
                .rect-impact-crit { animation: rectShake 300ms ease-out; border-color: rgba(251,191,36,0.95) !important; box-shadow: 0 0 18px rgba(251,191,36,0.6); }
                .rect-impact-miss { animation: rectDodge 260ms ease-out; }
                .rect-pulse-heal { animation: rectPulseHeal 340ms ease-out; border-color: rgba(52,211,153,0.85) !important; }
                @keyframes critFlash {
                  0% { opacity: 0.95; }
                  45% { opacity: 0.45; }
                  100% { opacity: 0; }
                }
                @keyframes fxSlash {
                  0% { opacity: 0; transform: translate(-6px, 6px) scale(0.75); }
                  30% { opacity: 1; transform: translate(0, 0) scale(1.05); }
                  100% { opacity: 0; transform: translate(6px, -6px) scale(1.1); }
                }
                @keyframes fxPierce {
                  0% { opacity: 0; transform: translate(-10px, 4px) scale(0.8); }
                  35% { opacity: 1; transform: translate(2px, -1px) scale(1.05); }
                  100% { opacity: 0; transform: translate(8px, -3px) scale(1.15); }
                }
                @keyframes fxShockwave {
                  0% { opacity: 0.95; transform: scale(0.55); }
                  100% { opacity: 0; transform: scale(1.45); }
                }
                @keyframes fxBurst {
                  0% { opacity: 0; transform: scale(0.65); }
                  35% { opacity: 1; transform: scale(1.08); }
                  100% { opacity: 0; transform: scale(1.25); }
                }
                @keyframes fxLightning {
                  0%, 40%, 80% { opacity: 1; }
                  20%, 60%, 100% { opacity: 0.1; }
                }
                @keyframes fxShield {
                  0% { opacity: 0; transform: scale(0.7); }
                  30% { opacity: 1; transform: scale(1.1); }
                  100% { opacity: 0; transform: scale(1.0) translateY(-4px); }
                }
                @keyframes fxSparkle {
                  0% { opacity: 0; transform: translateY(6px) scale(0.85); }
                  40% { opacity: 1; transform: translateY(-2px) scale(1.05); }
                  100% { opacity: 0; transform: translateY(-10px) scale(1.1); }
                }
                @keyframes fxFloat {
                  0% { opacity: 0; transform: translateY(2px); }
                  30% { opacity: 1; transform: translateY(-2px); }
                  100% { opacity: 0; transform: translateY(-10px); }
                }
                .animate-crit-flash { animation: critFlash 320ms ease-out forwards; }
                .animate-fx-slash { animation: fxSlash 340ms ease-out forwards; }
                .animate-fx-pierce { animation: fxPierce 300ms ease-out forwards; }
                .animate-fx-shockwave { animation: fxShockwave 360ms ease-out forwards; }
                .animate-fx-burst { animation: fxBurst 360ms ease-out forwards; }
                .animate-fx-lightning { animation: fxLightning 320ms linear forwards; }
                .animate-fx-shield { animation: fxShield 420ms ease-out forwards; }
                .animate-fx-sparkle { animation: fxSparkle 420ms ease-out forwards; }
                @keyframes projFly {
                  0% { opacity: 0.9; transform: translate(0, 0) scale(0.8); }
                  80% { opacity: 1; transform: translate(calc(var(--pdx) * 0.95), calc(var(--pdy) * 0.95)) scale(1.1); }
                  100% { opacity: 0; transform: translate(var(--pdx), var(--pdy)) scale(1.3); }
                }
                @keyframes projBeam {
                  0% { opacity: 0; }
                  20% { opacity: 1; }
                  65% { opacity: 0.9; }
                  100% { opacity: 0; }
                }
                .animate-proj-fly { animation: projFly 420ms cubic-bezier(0.22, 0.61, 0.36, 1) forwards; }
                .animate-proj-beam { animation: projBeam 420ms ease-out forwards; }
                .animate-fx-float { animation: fxFloat 420ms ease-out forwards; }
                .rect-impact-heavy { animation: rectShake 360ms ease-out; border-color: rgba(244,63,94,0.95) !important; box-shadow: 0 0 20px rgba(244,63,94,0.6); }
                .rect-pulse-buff { animation: rectPulseBuff 340ms ease-out; border-color: rgba(251,191,36,0.85) !important; }
                @media (prefers-reduced-motion: reduce) {
                  .rect-impact-hit, .rect-impact-crit, .rect-impact-miss, .rect-pulse-heal, .rect-pulse-buff {
                    animation: none !important;
                  }
                }
              `}</style>
              {(() => {
                const enemyBack = allFoes.filter(f => (f.row || 'front') === 'back');
                const enemyFront = allFoes.filter(f => (f.row || 'front') !== 'back');
                const partyUnits = [
                  { id: 'hero', isHero: true, name: char.name || 'Hero', hp: (displayHpById && typeof displayHpById.hero === 'number') ? displayHpById.hero : char.hp, maxHp: char.maxHp, row: heroRow },
                  ...richComps.map(c => ({ id: c.id, isHero: false, comp: c, name: c.name, hp: (displayHpById && typeof displayHpById[c.id] === 'number') ? displayHpById[c.id] : (c.hp ?? 28), maxHp: c.maxHp ?? 28, row: partyRows[c.id] || (c.archetype === 'Tank' ? 'front' : 'back') }))
                ];
                const partyFront = partyUnits.filter(u => u.row === 'front');
                const partyBack = partyUnits.filter(u => u.row !== 'front');

                const renderEnemyRect = (foe, shiftPx) => {
                  const liveHp = (displayHpById && typeof displayHpById[foe.id] === 'number') ? displayHpById[foe.id] : (foe.hp ?? 20);
                  const foeDisp = { ...foe, hp: liveHp };
                  const st = getHealthState(liveHp, foe.maxHp ?? 20);
                  const isAlive = liveHp > 0;
                  const isTarget = selectedTarget?.id === foe.id && isAlive;
                  const liveCount = getLiveMobCount(foeDisp);
                  const isMob = (foe.maxCount || 1) > 1;
                  const hasCond = conditions.some(c => c.targetId === foe.id);
                  const isSlamming = turnPlayback.slamState?.actorId === foe.id;
                  const isActiveTurn = turnPlayback.activeActorId === foe.id;
                  const impactTone = turnPlayback.impactState?.targetId === foe.id ? turnPlayback.impactState.tone : null;
                  const pulseTone = turnPlayback.pulseState?.actorId === foe.id ? turnPlayback.pulseState.tone : null;
                  const rectStyle = isSlamming
                    ? { transform: `translate(${turnPlayback.slamState.dx}px, ${turnPlayback.slamState.dy}px) scale(1.06)`, transition: 'transform 240ms cubic-bezier(0.32, 0, 0.2, 1)', zIndex: 40, position: 'relative' }
                    : { transform: `translateY(${shiftPx}px)${isActiveTurn ? ' scale(1.04)' : ''}`, transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)', zIndex: isActiveTurn ? 30 : 1, position: 'relative' };
                  const fxClass = impactTone === 'crit' ? 'rect-impact-crit' : impactTone === 'heavy' ? 'rect-impact-heavy' : impactTone === 'hit' ? 'rect-impact-hit' : impactTone === 'block' ? 'ring-2 ring-amber-300/80' : impactTone === 'whiff' ? 'ring-1 ring-slate-400/50' : pulseTone === 'heal' ? 'rect-pulse-heal' : pulseTone === 'buff' ? 'rect-pulse-buff' : pulseTone === 'whiff' ? 'opacity-90' : isActiveTurn ? 'ring-1 ring-amber-400/80' : '';
                  return (
                    <button
                      key={foe.id}
                      ref={(el) => { if (el) formationRectRefs.current[foe.id] = el; else delete formationRectRefs.current[foe.id]; }}
                      data-actor-id={foe.id}
                      type="button"
                      disabled={!isAlive || turnPlayback.active}
                      onClick={() => selectTarget(foe)}
                      style={rectStyle}
                      className={`min-w-[82px] max-w-[148px] px-2 py-1 rounded border text-left transition flex flex-col gap-0.5 ${fxClass} ${
                        !isAlive
                          ? 'opacity-35 line-through border-stone-800 bg-stone-950/40 text-stone-500 cursor-default'
                          : isTarget
                            ? 'bg-amber-500/15 border-amber-400 text-amber-100 shadow-sm shadow-amber-500/15'
                            : 'bg-stone-900/70 border-stone-700/80 text-stone-200 hover:border-amber-500/50'
                      }`}
                    >
                      {turnPlayback.effectState?.targetId === foe.id && <BattleFxOverlay fx={turnPlayback.effectState} />}
                      <div className="flex items-center justify-between gap-1 text-[10px] font-semibold leading-tight">
                        <span className="truncate flex items-center gap-1">
                          {isTarget && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />}
                          {foe.name}
                        </span>
                        {isMob && isAlive && (
                          <span className="px-1 rounded bg-rose-900/70 border border-rose-500/40 text-[9px] text-rose-200 shrink-0">
                            ×{liveCount}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[9px] leading-none">
                        <span className={`italic ${st.tone}`}>{st.label}</span>
                        <span className="flex items-center gap-1">
                          {foe.maxHp > 0 && (
                            <span className="text-stone-400 font-medium">
                              {shouldHideEnemyHp(foeDisp) ? '???' : `${Math.max(0, liveHp)}/${foe.maxHp}`}
                            </span>
                          )}
                          {hasCond && <span className="w-1.5 h-1.5 rounded-full bg-violet-400" title="Afflicted" />}
                        </span>
                      </div>
                      {isAlive && foe.maxHp > 0 && !shouldHideEnemyHp(foeDisp) && (
                        <div className="w-full h-1 rounded-full bg-stone-800/90 overflow-hidden mt-0.5">
                          <div
                            className={`h-full transition-all ${liveHp / foe.maxHp > 0.5 ? 'bg-rose-500/80' : liveHp / foe.maxHp > 0.25 ? 'bg-amber-500/90' : 'bg-rose-400'}`}
                            style={{ width: `${Math.max(0, Math.min(100, Math.round((Math.max(0, liveHp) / foe.maxHp) * 100)))}%` }}
                          />
                        </div>
                      )}
                    </button>
                  );
                };

                const movePartyUnitToRow = (unitId, unitName, targetRow) => {
                  const curRow = partyRows[unitId] || (unitId === 'hero' ? 'front' : (richComps.find(c => c.id === unitId)?.archetype === 'Tank' ? 'front' : 'back'));
                  if (curRow === targetRow) return;
                  setPartyRows(prev => ({ ...prev, [unitId]: targetRow }));
                  const note = targetRow === 'front'
                    ? `${unitName} shifts forward to the line.`
                    : `${unitName} slips back behind the front.`;
                  showToast(note);
                  setStorybookEntries(prev => [
                    ...prev,
                    { id: `pos-${Date.now()}-${unitId}`, round: roundNumber, isPosition: true, lines: [{ tone: 'dm', text: note }] }
                  ]);
                };

                const findPartyUnitById = (uid) => partyUnits.find(x => x.id === uid) || null;

                const onPartyDragStart = (e, u) => {
                  setDragPartyId(u.id);
                  if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', u.id);
                  }
                };

                const onPartyDragEnd = () => {
                  setDragPartyId(null);
                  setHoverRowZone(null);
                };

                const onRowDrop = (e, targetRow) => {
                  e.preventDefault();
                  const uid = (e.dataTransfer && e.dataTransfer.getData('text/plain')) || dragPartyId;
                  const unit = findPartyUnitById(uid);
                  if (unit) movePartyUnitToRow(unit.id, unit.name, targetRow);
                  setDragPartyId(null);
                  setHoverRowZone(null);
                };

                const onPartyPointerDown = (e, u) => {
                  if (e.pointerType !== 'touch') return;
                  setDragPartyId(u.id);
                  const onMove = (mv) => {
                    const el = typeof document !== 'undefined' && document.elementFromPoint(mv.clientX, mv.clientY);
                    const zoneEl = el?.closest?.('[data-row-zone]');
                    setHoverRowZone(zoneEl ? zoneEl.getAttribute('data-row-zone') : null);
                  };
                  const onUp = (up) => {
                    const el = typeof document !== 'undefined' && document.elementFromPoint(up.clientX, up.clientY);
                    const zoneEl = el?.closest?.('[data-row-zone]');
                    const targetRow = zoneEl?.getAttribute('data-row-zone');
                    if (targetRow === 'front' || targetRow === 'back') {
                      movePartyUnitToRow(u.id, u.name, targetRow);
                    }
                    setDragPartyId(null);
                    setHoverRowZone(null);
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                  };
                  window.addEventListener('pointermove', onMove);
                  window.addEventListener('pointerup', onUp);
                };

                const renderPartyRect = (u, shiftPx) => {
                  const st = getHealthState(u.hp, u.maxHp);
                  const isDragging = dragPartyId === u.id;
                  const dragClass = isDragging ? 'opacity-60 scale-105 ring-1 ring-amber-400/80' : '';
                  const isSlamming = turnPlayback.slamState?.actorId === u.id;
                  const isActiveTurn = turnPlayback.activeActorId === u.id;
                  const impactTone = turnPlayback.impactState?.targetId === u.id ? turnPlayback.impactState.tone : null;
                  const pulseTone = turnPlayback.pulseState?.actorId === u.id ? turnPlayback.pulseState.tone : null;
                  const partyRectStyle = isSlamming
                    ? { transform: `translate(${turnPlayback.slamState.dx}px, ${turnPlayback.slamState.dy}px) scale(1.06)`, transition: 'transform 240ms cubic-bezier(0.32, 0, 0.2, 1)', zIndex: 40, position: 'relative' }
                    : { transform: `translateY(${shiftPx}px)${isActiveTurn ? ' scale(1.04)' : ''}`, transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)', zIndex: isActiveTurn ? 30 : 1, position: 'relative' };
                  const resolveCond = (conditions || []).find(c => c.targetId === u.id && c.name === 'resolve');
                  const resolveRingClass = resolveCond ? 'ring-2 ring-amber-300/85 shadow-[0_0_12px_rgba(251,191,36,0.45)]' : '';
                  const partyFxClass = (impactTone === 'crit' ? 'rect-impact-crit' : impactTone === 'heavy' ? 'rect-impact-heavy' : impactTone === 'hit' ? 'rect-impact-hit' : impactTone === 'block' ? 'ring-2 ring-amber-300/80' : impactTone === 'whiff' ? 'ring-1 ring-slate-400/50' : pulseTone === 'heal' ? 'rect-pulse-heal' : pulseTone === 'buff' ? 'rect-pulse-buff' : pulseTone === 'whiff' ? 'opacity-90' : isActiveTurn ? 'ring-1 ring-amber-400/80' : '') + (resolveRingClass ? ` ${resolveRingClass}` : '');
                  if (u.isHero) {
                    return (
                      <div
                        key="hero"
                        ref={(el) => { if (el) formationRectRefs.current.hero = el; else delete formationRectRefs.current.hero; }}
                        data-actor-id="hero"
                        draggable={!turnPlayback.active}
                        data-party-id="hero"
                        onDragStart={(e) => onPartyDragStart(e, u)}
                        onDragEnd={onPartyDragEnd}
                        onPointerDown={(e) => onPartyPointerDown(e, u)}
                        style={partyRectStyle}
                        className={`min-w-[106px] max-w-[175px] px-2 py-1 rounded border border-amber-500/55 bg-amber-950/25 flex flex-col gap-0.5 cursor-grab active:cursor-grabbing select-none transition ${dragClass} ${partyFxClass}`}
                        title="Drag up/down between Front and Rear rows"
                      >
                        {turnPlayback.effectState?.targetId === 'hero' && <BattleFxOverlay fx={turnPlayback.effectState} />}
                        <div className="flex items-center justify-between gap-1.5 text-[10px] leading-tight">
                          <span className="font-bold text-amber-200 truncate">⋮⋮ {u.name}</span>
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => { e.stopPropagation(); movePartyUnitToRow('hero', u.name, heroRow === 'front' ? 'back' : 'front'); }}
                            className="px-1 rounded bg-stone-900/90 border border-amber-500/40 text-[8px] font-bold uppercase tracking-wider text-amber-200 hover:bg-amber-500/20 shrink-0"
                            title="Tap or drag to shift Front / Back row"
                          >
                            {heroRow}
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-1.5 text-[9px] leading-none">
                          <span className="flex items-center gap-1">
                            <span className={`italic ${st.tone}`}>{st.label}</span>
                            {resolveCond && (
                              <span
                                className="px-1 py-0.2 rounded bg-amber-400/25 border border-amber-300/70 text-[7px] font-black uppercase tracking-wider text-amber-200 animate-pulse"
                                title={`Resolve (${resolveCond.rounds} round${resolveCond.rounds === 1 ? '' : 's'} left)${resolveCond.reason ? ` — ${resolveCond.reason}` : ''}`}
                              >
                                Resolve
                              </span>
                            )}
                          </span>
                          <span className="text-stone-300 font-medium">{u.hp}/{u.maxHp}</span>
                        </div>
                        <div className="w-full h-1 rounded-full bg-stone-800/90 overflow-hidden mt-0.5">
                          <div
                            className={`h-full transition-all ${u.hp / Math.max(1, u.maxHp) > 0.5 ? 'bg-emerald-500/85' : u.hp / Math.max(1, u.maxHp) > 0.25 ? 'bg-amber-500/90' : 'bg-rose-500'}`}
                            style={{ width: `${Math.max(0, Math.min(100, Math.round((u.hp / Math.max(1, u.maxHp)) * 100)))}%` }}
                          />
                        </div>
                      </div>
                    );
                  }
                  const isSquad = u.comp?.unitType === 'allied_squad';
                  const squadCount = isSquad ? getLiveMobCount(u.comp) : 1;
                  const stance = (companionStances[u.id] || u.comp?.stance || 'Protect Hero').replace(' Hero', '').replace(' Resources', '').replace('Aggressive', 'Aggro');
                  return (
                    <div
                      key={u.id}
                      ref={(el) => { if (el) formationRectRefs.current[u.id] = el; else delete formationRectRefs.current[u.id]; }}
                      data-actor-id={u.id}
                      draggable={!turnPlayback.active}
                      data-party-id={u.id}
                      onDragStart={(e) => onPartyDragStart(e, u)}
                      onDragEnd={onPartyDragEnd}
                      onPointerDown={(e) => onPartyPointerDown(e, u)}
                      style={partyRectStyle}
                      className={`min-w-[110px] max-w-[215px] px-2 py-1 rounded border flex flex-col gap-0.5 cursor-grab active:cursor-grabbing select-none transition ${
                        isSquad
                          ? 'border-sky-500/50 bg-sky-950/30'
                          : 'border-stone-700/80 bg-stone-900/75'
                      } ${dragClass} ${partyFxClass}`}
                      title="Drag up/down between Front and Rear rows"
                    >
                      {turnPlayback.effectState?.targetId === u.id && <BattleFxOverlay fx={turnPlayback.effectState} />}
                      <div className="flex items-center justify-between gap-1 text-[10px] leading-tight">
                        <span className={`font-semibold truncate flex items-center gap-1 ${isSquad ? 'text-sky-200' : 'text-stone-200'}`}>
                          ⋮⋮ {u.name}
                          {isSquad && (
                            <span className="px-1 rounded bg-sky-900/80 border border-sky-400/40 text-[8px] text-sky-100 shrink-0">
                              {squadCount > 0 ? `×${squadCount}` : 'Broken'}
                            </span>
                          )}
                          {resolveCond && (
                            <span
                              className="px-1 rounded bg-amber-400/25 border border-amber-300/70 text-[7px] font-black uppercase tracking-wider text-amber-200 shrink-0 animate-pulse"
                              title={`Resolve (${resolveCond.rounds} round${resolveCond.rounds === 1 ? '' : 's'} left)${resolveCond.reason ? ` — ${resolveCond.reason}` : ''}`}
                            >
                              Resolve
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => { e.stopPropagation(); cycleCompStance(u.comp); }}
                          className="px-1 rounded bg-amber-500/15 border border-amber-500/35 text-[8px] font-bold uppercase text-amber-200 hover:bg-amber-500/30 shrink-0"
                          title="Tap to cycle AI companion stance"
                        >
                          {stance}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[9px] leading-none">
                        <span className={`italic ${st.tone}`}>{isSquad && squadCount <= 0 ? 'Broken' : st.label}</span>
                        <span className="text-stone-300 font-medium">{Math.max(0, u.hp ?? 0)}/{u.maxHp || 1}</span>
                        <div className="flex items-center gap-1.5">
                          {isSquad && Array.isArray(u.comp?.members) && u.comp.members.length > 0 && (
                            <button
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => { e.stopPropagation(); setShowSquadRoster(v => !v); }}
                              className="text-[8px] uppercase text-sky-300 underline hover:text-sky-100"
                              title="View or promote members into the Inner Circle"
                            >
                              Roster
                            </button>
                          )}
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => { e.stopPropagation(); movePartyUnitToRow(u.id, u.name, u.row === 'front' ? 'back' : 'front'); }}
                            className="text-[8px] uppercase text-stone-400 hover:text-amber-200"
                            title="Tap to shift Front / Rear row"
                          >
                            {u.row}
                          </button>
                        </div>
                      </div>
                      {(u.maxHp || 0) > 0 && (
                        <div className="w-full h-1 rounded-full bg-stone-800/90 overflow-hidden mt-0.5">
                          <div
                            className={`h-full transition-all ${(u.hp ?? 0) / u.maxHp > 0.5 ? (isSquad ? 'bg-sky-400/85' : 'bg-emerald-500/80') : (u.hp ?? 0) / u.maxHp > 0.25 ? 'bg-amber-500/90' : 'bg-rose-500'}`}
                            style={{ width: `${Math.max(0, Math.min(100, Math.round(((u.hp ?? 0) / u.maxHp) * 100)))}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                };

                const renderEchoRect = (shiftPx) => {
                  const isSlamming = turnPlayback.slamState?.actorId === 'echo';
                  const isActiveTurn = turnPlayback.activeActorId === 'echo';
                  const impactTone = turnPlayback.impactState?.targetId === 'echo' ? turnPlayback.impactState.tone : null;
                  const pulseTone = turnPlayback.pulseState?.actorId === 'echo' ? turnPlayback.pulseState.tone : null;
                  const echoStyle = isSlamming
                    ? {
                        transform: `translate(${turnPlayback.slamState.dx}px, ${turnPlayback.slamState.dy}px) scale(1.08)`,
                        transition: 'transform 240ms cubic-bezier(0.32, 0, 0.2, 1)',
                        willChange: 'transform',
                        zIndex: 45,
                        position: 'relative',
                        boxShadow: '0 0 20px rgba(129,140,248,0.8)'
                      }
                    : {
                        transform: `translateY(${shiftPx}px)${isActiveTurn ? ' scale(1.05)' : ''}`,
                        transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
                        willChange: 'transform',
                        zIndex: isActiveTurn ? 35 : 1,
                        position: 'relative'
                      };
                  const echoFxClass = impactTone === 'crit'
                    ? 'rect-impact-crit'
                    : impactTone === 'hit' || impactTone === 'heavy'
                      ? 'rect-impact-hit'
                      : impactTone === 'whiff'
                        ? 'ring-1 ring-indigo-300/60 opacity-90'
                        : isSlamming || isActiveTurn
                          ? 'ring-2 ring-indigo-300/90 bg-indigo-900/80'
                          : pulseTone === 'buff'
                            ? 'rect-pulse-buff'
                            : '';
                  return (
                    <div
                      key="echo"
                      ref={(el) => { if (el) formationRectRefs.current.echo = el; else delete formationRectRefs.current.echo; }}
                      data-actor-id="echo"
                      style={echoStyle}
                      className={`px-2 py-1 rounded border border-dashed border-indigo-400/80 bg-indigo-950/60 text-indigo-200 text-[10px] font-serif flex flex-col items-center justify-center min-w-[46px] shadow-[0_0_10px_rgba(99,102,241,0.3)] select-none ${echoFxClass}`}
                      title="Manifested Spectral Echo"
                    >
                      {turnPlayback.effectState?.targetId === 'echo' && <BattleFxOverlay fx={turnPlayback.effectState} />}
                      <span className="font-bold tracking-wide leading-tight">Echo</span>
                      <span className="text-[8px] text-indigo-300/80 uppercase tracking-wider">Spectral</span>
                    </div>
                  );
                };

                return (
                  <div className="space-y-1.5">
                    {/* ENEMIES (Back shifted UP, Front shifted DOWN) */}
                    {allFoes.length > 0 ? (
                      <div className="space-y-1 pt-0.5 pb-1">
                        {enemyBack.length > 0 && (
                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            <span className="text-[8px] uppercase tracking-widest text-stone-500 mr-0.5">Rear</span>
                            {enemyBack.map(f => renderEnemyRect(f, -4))}
                          </div>
                        )}
                        {enemyFront.length > 0 && (
                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            <span className="text-[8px] uppercase tracking-widest text-stone-500 mr-0.5">Front</span>
                            {enemyFront.map(f => renderEnemyRect(f, 3))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-center text-[11px] italic text-amber-300 py-1">All foes vanquished.</div>
                    )}

                    {/* Center Ink Divider */}
                    <div className="flex items-center gap-2">
                      <span className="flex-1 h-px bg-amber-500/25" />
                      <span className="text-[9px] text-amber-500/60 select-none">—</span>
                      <span className="flex-1 h-px bg-amber-500/25" />
                    </div>

                    {/* PARTY Drop-Zone Bands (Drag Hero or Allies ↑ Front / ↓ Rear) */}
                    <div className="space-y-1 pt-0.5 pb-1">
                      <div
                        data-row-zone="front"
                        onDragOver={(e) => { e.preventDefault(); setHoverRowZone('front'); }}
                        onDragLeave={() => setHoverRowZone(z => (z === 'front' ? null : z))}
                        onDrop={(e) => onRowDrop(e, 'front')}
                        className={`min-h-[38px] px-1.5 py-1 rounded border border-dashed flex flex-wrap items-center justify-center gap-1.5 transition ${
                          hoverRowZone === 'front'
                            ? 'border-amber-400/80 bg-amber-500/10'
                            : dragPartyId
                              ? 'border-stone-600/80 bg-stone-900/35'
                              : 'border-transparent'
                        }`}
                      >
                        <span className="text-[8px] uppercase tracking-widest text-stone-500 mr-0.5">
                          {dragPartyId ? '↑ Front' : 'Front'}
                        </span>
                        {partyFront.length > 0
                          ? partyFront.map(u => renderPartyRect(u, -3))
                          : <span className="text-[9px] italic text-stone-500">Drop here to advance</span>}
                        {combatResources.echoActive && (combatResources.echoRow || 'front') === 'front' && renderEchoRect(-3)}
                      </div>
                      <div
                        data-row-zone="back"
                        onDragOver={(e) => { e.preventDefault(); setHoverRowZone('back'); }}
                        onDragLeave={() => setHoverRowZone(z => (z === 'back' ? null : z))}
                        onDrop={(e) => onRowDrop(e, 'back')}
                        className={`min-h-[38px] px-1.5 py-1 rounded border border-dashed flex flex-wrap items-center justify-center gap-1.5 transition ${
                          hoverRowZone === 'back'
                            ? 'border-amber-400/80 bg-amber-500/10'
                            : dragPartyId
                              ? 'border-stone-600/80 bg-stone-900/35'
                              : 'border-transparent'
                        }`}
                      >
                        <span className="text-[8px] uppercase tracking-widest text-stone-500 mr-0.5">
                          {dragPartyId ? '↓ Rear' : 'Rear'}
                        </span>
                        {partyBack.length > 0
                          ? partyBack.map(u => renderPartyRect(u, 4))
                          : <span className="text-[9px] italic text-stone-500">Drop here to fall back</span>}
                        {combatResources.echoActive && combatResources.echoRow === 'back' && renderEchoRect(4)}
                      </div>
                    </div>

                    {/* Allied Squad Roster Swap Drawer (promote any member to Inner Circle) */}
                    {showSquadRoster && (() => {
                      const squadObj = richComps.find(c => c.unitType === 'allied_squad');
                      if (!squadObj || !Array.isArray(squadObj.members) || squadObj.members.length === 0) return null;
                      const promoteMember = (member) => {
                        const swapFn = (prevList) => {
                          const sqIdx = prevList.findIndex(c => c.unitType === 'allied_squad');
                          if (sqIdx < 0) return prevList;
                          const inner = prevList.filter((_, i) => i !== sqIdx);
                          const sq = prevList[sqIdx];
                          const demoted = inner.length > 0 ? inner[inner.length - 1] : null;
                          const nextInner = demoted ? [...inner.slice(0, -1), member] : [member];
                          const nextMembers = sq.members
                            .filter(m => (m.id || m.name) !== (member.id || member.name))
                            .concat(demoted ? [demoted] : []);
                          return [...nextInner, { ...sq, members: nextMembers }];
                        };
                        setCampaign(prev => ({ ...prev, companions: swapFn(prev.companions || []) }));
                        showToast(`${member.name} steps into the Inner Circle!`);
                      };
                      return (
                        <div className="mt-1 px-2.5 py-2 rounded-lg border border-sky-500/35 bg-stone-950/90 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-bold text-sky-200">{squadObj.name} Roster — tap to promote</span>
                            <button type="button" onClick={() => setShowSquadRoster(false)} className="text-stone-400 hover:text-stone-200">Close</button>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {squadObj.members.map(m => (
                              <button
                                key={m.id || m.name}
                                type="button"
                                onClick={() => promoteMember(m)}
                                className="px-2 py-0.5 rounded border border-sky-500/30 bg-sky-950/40 hover:bg-sky-800/50 text-[10px] text-sky-100 transition"
                              >
                                ↑ {m.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Compact Hero Resource Strip */}
                    <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-[10px] text-stone-400">
                      <div className="w-16 h-1 rounded-full bg-stone-800 overflow-hidden">
                        <div className={`h-full transition-all ${heroHpPct > 50 ? 'bg-emerald-500/85' : heroHpPct > 25 ? 'bg-amber-500/85' : 'bg-rose-500/85'}`} style={{ width: `${heroHpPct}%` }} />
                      </div>
                      {isFighter && <span className="text-amber-300/90">Second Wind {secondWindLeft}</span>}
                      {isFighter && heroLevel >= 2 && <span className="text-amber-200/90">Surge {actionSurgeLeft}</span>}
                      {isBarbarian && (
                        <span className={isRagingNow ? 'text-rose-300 font-semibold' : 'text-amber-300/90'}>
                          {isRagingNow ? 'Raging' : `Rage ${rageLeft}`}
                        </span>
                      )}
                      {totalSlotsMax > 0 && <span className="text-sky-300/90">Spells {totalSlotsLeft}/{totalSlotsMax}</span>}
                    </div>
                  </div>
                );
              })()}

              {/* Death Saves line (only if unconscious) */}
              {char.hp <= 0 && (
                <div className="text-[11px] text-rose-300 italic flex items-center gap-3 pt-0.5">
                  <span>Clinging to life —</span>
                  <span className="text-emerald-300">Steady: {'●'.repeat(deathSaves.success || 0)}{'○'.repeat(Math.max(0, 3 - (deathSaves.success || 0)))}</span>
                  <span className="text-rose-400">Slipping: {'●'.repeat(deathSaves.fail || 0)}{'○'.repeat(Math.max(0, 3 - (deathSaves.fail || 0)))}</span>
                </div>
              )}
            </section>

            {/* SCROLLING CHAPTER COMBAT PROSE */}
            <main className="flex-1 overflow-y-auto max-w-2xl w-full mx-auto px-5 py-4 space-y-4" style={{ ...serifFont, lineHeight: 1.75 }}>
              {storybookEntries.length === 0 && latestAiMsg && (
                <p className="text-[14px] italic text-stone-300/95 leading-relaxed">
                  {renderStoryText(stripStoryTags(latestAiMsg.text))}
                </p>
              )}

              {storybookEntries.map((entry) => (
                <article key={entry.id} className="space-y-2">
                  {entry.isVictory && (
                    <div className="flex items-center gap-3 text-[10px] tracking-[0.22em] uppercase text-amber-300 pt-2">
                      <span className="flex-1 h-px bg-amber-400/40" />
                      <span>✦ Chapter Victory ✦</span>
                      <span className="flex-1 h-px bg-amber-400/40" />
                    </div>
                  )}
                  {!entry.isOpening && !entry.isVictory && !entry.isPosition && entry.round > 0 && (
                    <div className="flex items-center gap-3 text-[10px] tracking-[0.2em] uppercase text-amber-500/70 pt-1">
                      <span className="flex-1 h-px bg-amber-500/20" />
                      <span>✦ Round {entry.round} ✦</span>
                      <span className="flex-1 h-px bg-amber-500/20" />
                    </div>
                  )}
                  <div className="space-y-1.5 text-[15px]">
                    {entry.lines.map((ln, idx) => (
                      <p
                        key={idx}
                        className={
                          ln.tone === 'crit' ? 'text-amber-300 font-semibold'
                            : ln.tone === 'defeat' ? 'text-rose-300 font-semibold'
                            : ln.tone === 'heal' ? 'text-emerald-300'
                            : ln.tone === 'miss' ? 'text-stone-400'
                            : ln.tone === 'dm' ? 'text-stone-300/95 italic'
                            : 'text-[#ede4d3]'
                        }
                      >
                        {ln.text}
                      </p>
                    ))}
                  </div>
                </article>
              ))}

              {/* Latest AI DM narrative beat (real battles only) */}
              {latestAiMsg && storybookEntries.length > 0 && (
                <p className="text-[14px] italic text-stone-300/90 border-l-2 border-amber-500/35 pl-3">
                  {renderStoryText(stripStoryTags(latestAiMsg.text))}
                </p>
              )}

              <div ref={storybookEndRef} />
            </main>

            {/* CHOOSE-YOUR-OWN-ADVENTURE BOTTOM CHOICES */}
            <footer className="shrink-0 max-w-2xl w-full mx-auto px-4 pt-2.5 pb-3 border-t border-amber-500/20 space-y-2" style={{ background: 'rgba(18, 15, 11, 0.96)' }}>
              {/* 5.5e Action Economy Dots (Green = Attacks, Blue = Bonus) */}
              <div className="flex items-center justify-between gap-2 pb-0.5 text-[10px]">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5" title="Attacks remaining this turn (Extra Attack / Action Surge)">
                    <span className="uppercase tracking-wider text-stone-400 font-semibold">Attacks</span>
                    <span className="flex items-center gap-1">
                      {Array.from({ length: Math.max(turnResources?.attacksMax || 1, turnResources?.attacksRemaining || 0) }).map((_, i) => {
                        const lit = i < (turnResources?.attacksRemaining || 0);
                        return (
                          <span
                            key={`atk-dot-${i}`}
                            className={`w-2.5 h-2.5 rounded-full border transition ${
                              lit
                                ? 'bg-emerald-400 border-emerald-200 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                                : 'bg-transparent border-emerald-700/70'
                            }`}
                          />
                        );
                      })}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5" title="Bonus Action remaining this turn (Second Wind, Manifest Echo, Rage, Off-hand)">
                    <span className="uppercase tracking-wider text-stone-400 font-semibold">Bonus</span>
                    <span
                      className={`w-2.5 h-2.5 rounded-full border transition ${
                        (turnResources?.bonusRemaining || 0) > 0
                          ? 'bg-sky-400 border-sky-200 shadow-[0_0_8px_rgba(56,189,248,0.8)]'
                          : 'bg-transparent border-sky-800/70'
                      }`}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isSending || turnPlayback.active}
                  onClick={() => executeCombatRound({ action: 'End Turn' })}
                  className="px-2.5 py-0.5 rounded-md border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-[10px] font-bold uppercase tracking-wider text-amber-200 transition disabled:opacity-40"
                >
                  End Turn
                </button>
              </div>

              {/* Category Tabs */}
              <div className="flex flex-wrap gap-1">
                {[
                  { id: 'strike', label: 'Attacks' },
                  { id: 'tactics', label: 'Tactics' },
                  ...(hasSpells ? [{ id: 'spell', label: 'Cast Spell' }] : []),
                  { id: 'defend', label: 'Hold Ground' },
                  { id: 'item', label: 'Use Item' },
                  { id: 'flee', label: 'Break Away' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBattleCat(tab.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition ${
                      activeBattleCat === tab.id
                        ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                        : 'bg-stone-900/70 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-600'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Queued Two-Slot Summary + Execute Button */}
              {(selectedBonusAction || selectedMainAction) && (() => {
                const execLabel = (selectedBonusAction && selectedMainAction)
                  ? `Execute (${selectedBonusAction.shortLabel} + ${selectedMainAction.shortLabel})`
                  : selectedBonusAction
                    ? `Execute Bonus: ${selectedBonusAction.shortLabel}`
                    : `Execute: ${selectedMainAction.shortLabel}`;
                const runQueued = async () => {
                  let latestRes = turnResources;
                  if (selectedBonusAction) {
                    const b = selectedBonusAction;
                    setSelectedBonusAction(null);
                    const bOut = await executeCombatRound(b.cmd, latestRes);
                    if (bOut?.battleEnded || bOut?.turnEnded) return;
                    if (bOut?.nextTurnRes) latestRes = bOut.nextTurnRes;
                  }
                  if (selectedMainAction) {
                    const m = selectedMainAction;
                    setSelectedMainAction(null);
                    await executeCombatRound(m.cmd, latestRes);
                  }
                };
                return (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-amber-500/45 bg-amber-950/35">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0 text-[10px]">
                      {selectedBonusAction && (
                        <button
                          type="button"
                          onClick={() => setSelectedBonusAction(null)}
                          className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/60 text-sky-200 font-semibold hover:bg-sky-500/30 truncate"
                          title="Tap to clear queued Bonus Action"
                        >
                          Bonus: {selectedBonusAction.shortLabel} ×
                        </button>
                      )}
                      {selectedMainAction && (
                        <button
                          type="button"
                          onClick={() => setSelectedMainAction(null)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 font-semibold hover:bg-emerald-500/30 truncate"
                          title="Tap to clear queued Attack / Action"
                        >
                          <span className="truncate">Action: {selectedMainAction.shortLabel}</span>
                          {combatResources.echoActive && /^weapon:|^attack$/i.test(String(selectedMainAction.cmd?.action || '')) && (
                            <span className="px-1 rounded bg-indigo-500/30 border border-indigo-300/50 text-[8px] font-bold uppercase text-indigo-100 shrink-0">
                              {heroRow === 'front' ? '+ECHO' : 'VIA ECHO'}
                            </span>
                          )}
                          <span className="shrink-0">×</span>
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isSending || turnPlayback.active}
                      onClick={runQueued}
                      className="px-3 py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-stone-950 text-[11px] font-black uppercase tracking-wider shrink-0 transition disabled:opacity-45"
                    >
                      {execLabel.length > 34 ? 'Execute' : execLabel}
                    </button>
                  </div>
                );
              })()}

              {/* Gamebook Choice Rows */}
              <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                {choices.map((ch, idx) => {
                  const hintStr = String(ch.hint || '');
                  const labelStr = String(ch.label || '');
                  const isFree = /free/i.test(hintStr) || /action surge|unleash incarnation/i.test(labelStr);
                  const isBonus = !isFree && (/\bbonus\b/i.test(hintStr) || /second wind|manifest echo|echo swap|rage|bardic inspiration|off-hand/i.test(labelStr));
                  const isQueuedBonus = isBonus && selectedBonusAction?.label === labelStr;
                  const isQueuedMain = !isFree && !isBonus && selectedMainAction?.label === labelStr;
                  const shortLabel = labelStr
                    .replace(/^(?:Attack with|Off-hand Strike \(|All-out blow with|Aimed shot with|Catch your breath \(|Push beyond your limits \(|Unleash primal fury \(|Manifest |Swap Places with )/, '')
                    .replace(/\)$/, '')
                    .slice(0, 18)
                    .trim() || labelStr.slice(0, 18);

                  const deriveCmdFromChoice = () => {
                    if (/second wind/i.test(labelStr)) return { action: 'Second Wind', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/manifest.*echo/i.test(labelStr)) return { action: 'Manifest Echo', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/swap places with echo/i.test(labelStr)) return { action: 'Echo Swap', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/end rage/i.test(labelStr) || /\brage\b/i.test(labelStr)) return { action: 'Rage', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/bardic inspiration/i.test(labelStr)) return { action: 'Bardic Inspiration', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/off-hand strike/i.test(labelStr)) return { action: 'Bonus Attack', stance: 'Normal', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/all-out blow|aimed shot/i.test(labelStr)) return { action: equippedWeapon ? `Weapon: ${equippedWeapon.name}` : 'Attack', stance: 'GWM / SS (-5/+10)', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/reckless/i.test(labelStr)) return { action: heroDefaultAct, stance: 'Reckless Attack', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/step back to the rear|advance into the front/i.test(labelStr)) return { action: heroDefaultAct, shift: 'Shift', stance: 'Normal', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/trip attack/i.test(labelStr)) return { action: 'Trip Attack', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/disarming attack/i.test(labelStr)) return { action: 'Disarming Attack', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/riposte/i.test(labelStr)) return { action: 'Riposte', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/divine smite/i.test(labelStr)) return { action: 'Divine Smite', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    if (/attack with|unarmed strike/i.test(labelStr)) return { action: equippedWeapon ? `Weapon: ${equippedWeapon.name}` : 'Attack', stance: 'Normal', targetId: selectedTarget?.id, target: selectedTarget?.name };
                    return null;
                  };

                  const handleRowClick = () => {
                    if (isFree) {
                      ch.onClick();
                      return;
                    }
                    const cmd = deriveCmdFromChoice();
                    if (!cmd) {
                      ch.onClick();
                      return;
                    }
                    if (isBonus) {
                      setSelectedBonusAction(prev => (prev?.label === labelStr ? null : { label: labelStr, shortLabel, cmd }));
                    } else {
                      setSelectedMainAction(prev => (prev?.label === labelStr ? null : { label: labelStr, shortLabel, cmd }));
                    }
                  };

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isSending || turnPlayback.active || ch.disabled}
                      onClick={handleRowClick}
                      className={`w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-[13px] text-[#ede4d3] transition disabled:opacity-45 ${
                        isQueuedBonus
                          ? 'border-sky-400/80 bg-sky-500/20 shadow-[0_0_10px_rgba(56,189,248,0.2)]'
                          : isQueuedMain
                            ? 'border-emerald-400/80 bg-emerald-500/20 shadow-[0_0_10px_rgba(52,211,153,0.2)]'
                            : 'border-stone-800 bg-stone-900/65 hover:bg-amber-500/10 hover:border-amber-400/50'
                      }`}
                      style={serifFont}
                    >
                      <span className="min-w-0 flex items-center gap-1.5">
                        <span className="truncate">
                          <span className={isQueuedBonus ? 'text-sky-300 mr-1.5' : isQueuedMain ? 'text-emerald-300 mr-1.5' : 'text-amber-400 mr-1.5'}>
                            {isQueuedBonus || isQueuedMain ? '●' : '›'}
                          </span>
                          {ch.label}
                        </span>
                        {ch.echoBadge && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/50 text-[8.5px] font-sans font-bold uppercase tracking-wider text-indigo-200 shrink-0">
                            {ch.echoBadge}
                          </span>
                        )}
                      </span>
                      {ch.hint && (
                        <span className={`text-[10px] font-sans uppercase tracking-wider shrink-0 ${
                          isBonus ? 'text-sky-300' : isFree ? 'text-amber-300' : 'text-stone-400'
                        }`}>
                          {ch.hint}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </footer>
          </div>
        );
      })()}
    </div>
  );
}