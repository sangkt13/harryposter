import type {
  EnemyArchetype,
  GestureResult,
  Point2D,
  SpellDefinition,
  SpellId,
  WaveConfig,
} from './types';

export const TOTAL_WAVES = 4;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_MANA = 100;
export const MANA_REGEN_PER_SEC = 22;
export const SHIELD_MAX_ENERGY = 100;
export const SHIELD_DRAIN_PER_SEC = 38;
export const SHIELD_REGEN_PER_SEC = 26;
export const PARRY_WINDOW_SEC = 0.28;
export const COMBO_DURATION_SEC = 4.2;
export const ARENA_HALF_WIDTH = 7.2;
export const PLAYER_Z = 7.2;

export const SPELLS: Record<SpellId, SpellDefinition> = {
  stupefy: {
    id: 'stupefy',
    key: '1',
    latin: 'Stupefy',
    label: 'Choáng Ngất',
    effect: 'Tia nhanh · Đẩy lùi',
    gesture: 'flick',
    gestureLabel: 'Vẩy nhanh',
    color: '#ef4444',
    coreColor: '#fff2cc',
    manaCost: 12,
    cooldown: 0.26,
    speed: 34,
    damage: 24,
    radius: 0.42,
    breaksShield: false,
    aoeRadius: 0,
    slowDuration: 0,
    knockback: 2.8,
  },
  expelliarmus: {
    id: 'expelliarmus',
    key: '2',
    latin: 'Expelliarmus',
    label: 'Tước Vũ Khí',
    effect: 'Phá khiên · Phản đòn',
    gesture: 'slash',
    gestureLabel: 'Chém ngang',
    color: '#f97316',
    coreColor: '#fef3c7',
    manaCost: 22,
    cooldown: 0.62,
    speed: 30,
    damage: 32,
    radius: 0.52,
    breaksShield: true,
    aoeRadius: 0,
    slowDuration: 0,
    knockback: 4.5,
  },
  incendio: {
    id: 'incendio',
    key: '3',
    latin: 'Incendio',
    label: 'Hỏa Cầu',
    effect: 'Nổ lan · Sát thương lớn',
    gesture: 'circle',
    gestureLabel: 'Vẽ vòng',
    color: '#f59e0b',
    coreColor: '#fff9db',
    manaCost: 32,
    cooldown: 1.05,
    speed: 22,
    damage: 54,
    radius: 0.68,
    breaksShield: true,
    aoeRadius: 4.2,
    slowDuration: 0,
    knockback: 5.8,
  },
  glacius: {
    id: 'glacius',
    key: '4',
    latin: 'Glacius',
    label: 'Đóng Băng',
    effect: 'Làm chậm · Xuyên giáp',
    gesture: 'thrust',
    gestureLabel: 'Đâm thẳng',
    color: '#38bdf8',
    coreColor: '#e0f2fe',
    manaCost: 20,
    cooldown: 0.52,
    speed: 38,
    damage: 28,
    radius: 0.48,
    breaksShield: false,
    aoeRadius: 1.8,
    slowDuration: 3.4,
    knockback: 1.6,
  },
};

export const SPELL_ORDER: SpellId[] = ['stupefy', 'expelliarmus', 'incendio', 'glacius'];

export const WAVE_CONFIGS: WaveConfig[] = [
  {
    wave: 1,
    title: 'Đợt 1 · Khởi Đầu Sàn Đấu',
    enemies: [{ archetype: 'duelist', count: 2 }],
    attackTokenLimit: 1,
    enemySpeedMultiplier: 1.0,
    castRateMultiplier: 0.9,
  },
  {
    wave: 2,
    title: 'Đợt 2 · Bóng Ma Đại Sảnh',
    enemies: [
      { archetype: 'duelist', count: 2 },
      { archetype: 'wraith', count: 2 },
    ],
    attackTokenLimit: 2,
    enemySpeedMultiplier: 1.12,
    castRateMultiplier: 1.06,
  },
  {
    wave: 3,
    title: 'Đợt 3 · Tượng Đá Cổ Tự',
    enemies: [
      { archetype: 'gargoyle', count: 1 },
      { archetype: 'duelist', count: 2 },
      { archetype: 'wraith', count: 2 },
    ],
    attackTokenLimit: 3,
    enemySpeedMultiplier: 1.24,
    castRateMultiplier: 1.2,
  },
  {
    wave: 4,
    title: 'Đợt 4 · Đại Chiến Hắc Ám',
    enemies: [
      { archetype: 'gargoyle', count: 2 },
      { archetype: 'duelist', count: 2 },
      { archetype: 'wraith', count: 3 },
    ],
    attackTokenLimit: 3,
    enemySpeedMultiplier: 1.38,
    castRateMultiplier: 1.35,
  },
];

export interface ArchetypeStats {
  hp: number;
  shieldHp: number;
  speed: number;
  telegraphDuration: number;
  attackCooldown: number;
  projectileSpeed: number;
  damage: number;
  scoreValue: number;
  hitRadius: number;
}

export const ENEMY_STATS: Record<EnemyArchetype, ArchetypeStats> = {
  duelist: {
    hp: 68,
    shieldHp: 0,
    speed: 2.3,
    telegraphDuration: 0.62,
    attackCooldown: 2.3,
    projectileSpeed: 13.5,
    damage: 14,
    scoreValue: 180,
    hitRadius: 1.05,
  },
  wraith: {
    hp: 52,
    shieldHp: 0,
    speed: 3.6,
    telegraphDuration: 0.5,
    attackCooldown: 2.7,
    projectileSpeed: 15.2,
    damage: 16,
    scoreValue: 220,
    hitRadius: 0.95,
  },
  gargoyle: {
    hp: 135,
    shieldHp: 60,
    speed: 1.45,
    telegraphDuration: 0.78,
    attackCooldown: 2.9,
    projectileSpeed: 11.8,
    damage: 22,
    scoreValue: 420,
    hitRadius: 1.35,
  },
};

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt <= 0) return 0;
  return Math.min(rawDt, 0.05);
}

export function clampPlayerX(x: number): number {
  return Math.max(-ARENA_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH, x));
}

export function getWaveConfig(waveNumber: number): WaveConfig {
  const clamped = Math.max(1, Math.min(TOTAL_WAVES, Math.floor(waveNumber)));
  return WAVE_CONFIGS[clamped - 1];
}

export function calculateHitDamage(
  spell: SpellDefinition,
  enemyHp: number,
  enemyShieldHp: number,
  isCrit = false,
): {
  newHp: number;
  newShieldHp: number;
  shieldBroken: boolean;
  hpDamage: number;
  shieldDamage: number;
} {
  const rawDamage = isCrit ? Math.round(spell.damage * 1.4) : spell.damage;
  let newShieldHp = enemyShieldHp;
  let newHp = enemyHp;
  let shieldBroken = false;
  let shieldDamage = 0;
  let hpDamage = 0;

  if (enemyShieldHp > 0) {
    if (spell.breaksShield) {
      shieldDamage = enemyShieldHp;
      newShieldHp = 0;
      shieldBroken = true;
      hpDamage = Math.round(rawDamage * 0.6);
      newHp = Math.max(0, enemyHp - hpDamage);
    } else {
      const reduced = Math.max(4, Math.round(rawDamage * 0.45));
      shieldDamage = Math.min(enemyShieldHp, reduced);
      newShieldHp = Math.max(0, enemyShieldHp - shieldDamage);
      if (newShieldHp === 0) {
        shieldBroken = true;
      }
      hpDamage = Math.round(rawDamage * 0.15);
      newHp = Math.max(0, enemyHp - hpDamage);
    }
  } else {
    hpDamage = rawDamage;
    newHp = Math.max(0, enemyHp - hpDamage);
  }

  return { newHp, newShieldHp, shieldBroken, hpDamage, shieldDamage };
}

export function calculateScoreGain(baseValue: number, combo: number, isParry = false): number {
  const multiplier = 1 + Math.min(combo, 12) * 0.15;
  const parryBonus = isParry ? 120 : 0;
  return Math.round(baseValue * multiplier + parryBonus);
}

export function evaluateShieldHit(
  shieldActive: boolean,
  shieldElapsed: number,
  incomingDamage: number,
): { outcome: 'parry' | 'block' | 'hit'; damageTaken: number; energyDrain: number } {
  if (!shieldActive) {
    return { outcome: 'hit', damageTaken: incomingDamage, energyDrain: 0 };
  }
  if (shieldElapsed <= PARRY_WINDOW_SEC) {
    return { outcome: 'parry', damageTaken: 0, energyDrain: 6 };
  }
  return {
    outcome: 'block',
    damageTaken: Math.max(2, Math.round(incomingDamage * 0.2)),
    energyDrain: 24,
  };
}

/**
 * Classifies a 2D motion stroke (from mouse drag trail or Joy-Con gyro projection)
 * into a wizarding wand gesture mapped to a spell.
 */
export function classifyWandGesture(points: Point2D[], zThrust = 0): GestureResult {
  if (zThrust > 1.75) {
    return { gesture: 'thrust', spellId: 'glacius', strength: Math.min(1, zThrust / 3.2) };
  }

  if (points.length < 4) {
    return { gesture: null, spellId: null, strength: 0 };
  }

  let pathLength = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) {
      pathLength += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
    }
  }

  if (pathLength < 0.18) {
    return { gesture: null, spellId: null, strength: 0 };
  }

  const start = points[0];
  const end = points[points.length - 1];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const netDist = Math.hypot(dx, dy);
  const width = maxX - minX;
  const height = maxY - minY;
  const aspect = Math.min(width, height) / Math.max(0.001, Math.max(width, height));

  // Circular loop: long path length relative to start-end closure and balanced aspect ratio
  if (pathLength > 0.65 && netDist < pathLength * 0.48 && aspect > 0.45) {
    return {
      gesture: 'circle',
      spellId: 'incendio',
      strength: Math.min(1, pathLength / 1.4),
    };
  }

  // Upward vertical flick -> shield or stun
  if (Math.abs(dy) > Math.abs(dx) * 1.45 && dy < -0.22 && pathLength / Math.max(0.001, netDist) < 1.65) {
    return {
      gesture: 'shield',
      spellId: null,
      strength: Math.min(1, Math.abs(dy) / 0.6),
    };
  }

  // Wide horizontal slash -> Expelliarmus
  if (Math.abs(dx) > Math.abs(dy) * 1.5 && width > 0.28 && pathLength / Math.max(0.001, netDist) < 1.65) {
    return {
      gesture: 'slash',
      spellId: 'expelliarmus',
      strength: Math.min(1, width / 0.8),
    };
  }

  // Downward or diagonal quick flick -> Stupefy
  if (dy > 0.18 || netDist > 0.24) {
    return {
      gesture: 'flick',
      spellId: 'stupefy',
      strength: Math.min(1, netDist / 0.65),
    };
  }

  return { gesture: null, spellId: null, strength: 0 };
}

export function canCastSpell(
  mana: number,
  cooldownRemaining: number,
  spell: SpellDefinition,
): boolean {
  return cooldownRemaining <= 0.001 && mana >= spell.manaCost;
}

export function computeAccuracy(hits: number, casts: number): number {
  if (casts <= 0) return 0;
  return Math.min(100, Math.round((hits / casts) * 100));
}

export function loadBestScore(storage?: Pick<Storage, 'getItem'>): number {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return 0;
    const raw = store.getItem('duaphep_best_score');
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number, storage?: Pick<Storage, 'setItem'>): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return;
    store.setItem('duaphep_best_score', String(Math.max(0, Math.floor(score))));
  } catch {
    // ignore storage errors in restricted sandboxes
  }
}
