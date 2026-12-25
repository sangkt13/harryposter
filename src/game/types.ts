export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';

export type CameraMode = 'first' | 'third';

export type SpellId = 'stupefy' | 'expelliarmus' | 'incendio' | 'glacius';

export type EnemyArchetype = 'duelist' | 'wraith' | 'gargoyle';

export type MotionSource = 'pointer' | 'joycon' | 'gyro';

export interface SpellDefinition {
  id: SpellId;
  key: '1' | '2' | '3' | '4';
  latin: string;
  label: string;
  effect: string;
  gesture: 'flick' | 'slash' | 'circle' | 'thrust';
  gestureLabel: string;
  color: string;
  coreColor: string;
  manaCost: number;
  cooldown: number;
  speed: number;
  damage: number;
  radius: number;
  breaksShield: boolean;
  aoeRadius: number;
  slowDuration: number;
  knockback: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface GestureResult {
  gesture: 'flick' | 'slash' | 'circle' | 'thrust' | 'shield' | null;
  spellId: SpellId | null;
  strength: number;
}

export interface WaveConfig {
  wave: number;
  title: string;
  enemies: Array<{ archetype: EnemyArchetype; count: number }>;
  attackTokenLimit: number;
  enemySpeedMultiplier: number;
  castRateMultiplier: number;
}

export interface EnemyState {
  id: number;
  archetype: EnemyArchetype;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  slowTimer: number;
  hitFlashTimer: number;
  telegraphTimer: number;
  telegraphDuration: number;
  attackCooldown: number;
  hasToken: boolean;
  state: 'idle' | 'strafe' | 'windup' | 'attack' | 'recover' | 'ko';
  koTimer: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  phaseOffset: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  cameraMode: CameraMode;
  hp: number;
  maxHp: number;
  ghostHp: number;
  mana: number;
  maxMana: number;
  shieldActive: boolean;
  shieldEnergy: number;
  maxShieldEnergy: number;
  shieldParryReady: boolean;
  selectedSpell: SpellId;
  spellCooldowns: Record<SpellId, number>;
  wave: number;
  totalWaves: number;
  waveTitle: string;
  enemiesRemaining: number;
  score: number;
  bestScore: number;
  combo: number;
  comboTimer: number;
  parryCount: number;
  castsCount: number;
  hitsCount: number;
  damageTaken: number;
  elapsedTime: number;
  motionSource: MotionSource;
  joyconConnected: boolean;
  joyconName: string;
  joyconBattery: number | null;
  lastGesture: string;
  lastSpellFlash: string;
  bannerText: string;
  muted: boolean;
  pointerX: number;
  pointerY: number;
}

export interface RunSummary {
  outcome: 'victory' | 'defeat';
  score: number;
  bestScore: number;
  waveReached: number;
  totalWaves: number;
  elapsedTime: number;
  parryCount: number;
  damageTaken: number;
  accuracy: number;
  remainingBossHp: number;
}
