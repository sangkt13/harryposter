import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_HALF_WIDTH,
  SPELLS,
  calculateHitDamage,
  calculateScoreGain,
  canCastSpell,
  clampDt,
  clampPlayerX,
  classifyWandGesture,
  computeAccuracy,
  evaluateShieldHit,
  getWaveConfig,
} from './rules';

test('clampDt caps large frame hiccups and rejects negative values', () => {
  assert.equal(clampDt(0.016), 0.016);
  assert.equal(clampDt(0.5), 0.05);
  assert.equal(clampDt(-1), 0);
  assert.equal(clampDt(Number.NaN), 0);
});

test('clampPlayerX constrains player inside dueling podium', () => {
  assert.equal(clampPlayerX(0), 0);
  assert.equal(clampPlayerX(99), ARENA_HALF_WIDTH);
  assert.equal(clampPlayerX(-99), -ARENA_HALF_WIDTH);
});

test('shield-breaking spells shatter Gargoyle armor in one strike', () => {
  const result = calculateHitDamage(SPELLS.expelliarmus, 120, 60);
  assert.equal(result.newShieldHp, 0);
  assert.equal(result.shieldBroken, true);
  assert.ok(result.newHp < 120);
});

test('non-shield-breaking spells deal reduced damage against shields', () => {
  const result = calculateHitDamage(SPELLS.stupefy, 120, 60);
  assert.ok(result.newShieldHp > 0);
  assert.equal(result.shieldBroken, false);
  assert.ok(result.hpDamage < SPELLS.stupefy.damage);
});

test('evaluateShieldHit distinguishes parry, block, and unblocked hit', () => {
  assert.equal(evaluateShieldHit(false, 0, 20).outcome, 'hit');
  assert.equal(evaluateShieldHit(true, 0.12, 20).outcome, 'parry');
  assert.equal(evaluateShieldHit(true, 0.12, 20).damageTaken, 0);
  const blocked = evaluateShieldHit(true, 0.7, 20);
  assert.equal(blocked.outcome, 'block');
  assert.ok(blocked.damageTaken < 20);
});

test('classifyWandGesture detects slash, circle, thrust, shield, and flick', () => {
  // Thrust via Z acceleration
  assert.equal(classifyWandGesture([], 2.3).spellId, 'glacius');

  // Horizontal slash -> Expelliarmus
  const slashPts = [
    { x: -0.45, y: 0 },
    { x: -0.15, y: 0.02 },
    { x: 0.15, y: -0.01 },
    { x: 0.45, y: 0.01 },
  ];
  assert.equal(classifyWandGesture(slashPts).spellId, 'expelliarmus');

  // Circular motion -> Incendio
  const circlePts = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 15) * Math.PI * 2;
    return { x: Math.cos(a) * 0.25, y: Math.sin(a) * 0.25 };
  });
  assert.equal(classifyWandGesture(circlePts).spellId, 'incendio');

  // Upward vertical flick -> Shield
  const upPts = [
    { x: 0, y: 0.2 },
    { x: 0.02, y: 0.05 },
    { x: -0.01, y: -0.12 },
    { x: 0.01, y: -0.28 },
  ];
  assert.equal(classifyWandGesture(upPts).gesture, 'shield');

  // Downward flick -> Stupefy
  const downPts = [
    { x: 0, y: -0.2 },
    { x: 0.03, y: -0.05 },
    { x: 0.02, y: 0.12 },
    { x: 0.04, y: 0.28 },
  ];
  assert.equal(classifyWandGesture(downPts).spellId, 'stupefy');
});

test('scoring scales with combo and parry bonus', () => {
  assert.equal(calculateScoreGain(100, 0, false), 100);
  assert.ok(calculateScoreGain(100, 5, false) > 100);
  assert.equal(calculateScoreGain(100, 0, true), 220);
});

test('wave config clamps out-of-range waves and gates casting properly', () => {
  assert.equal(getWaveConfig(0).wave, 1);
  assert.equal(getWaveConfig(99).wave, 4);
  assert.equal(canCastSpell(10, 0, SPELLS.stupefy), false);
  assert.equal(canCastSpell(50, 0.2, SPELLS.stupefy), false);
  assert.equal(canCastSpell(50, 0, SPELLS.stupefy), true);
  assert.equal(computeAccuracy(3, 4), 75);
  assert.equal(computeAccuracy(0, 0), 0);
});
