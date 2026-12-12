import { describe, expect, it } from 'vitest';
import {
  applyManualMacroTarget,
  calculateCarbsFromRemainder,
  gramsPerKg,
  reconcileManualTargets
} from './macroTargets';

describe('calculateCarbsFromRemainder', () => {
  it('fills carbs from the calories left after protein and fat', () => {
    const result = calculateCarbsFromRemainder({ calories: 3900, protein: 126, fat: 63 });
    expect(result.targetCarbs).toBe(707);
    expect(result.proteinKcal).toBe(504);
    expect(result.fatKcal).toBe(567);
    expect(result.totalKcal).toBe(3899);
    expect(result.excessKcal).toBe(0);
  });

  it('never goes negative and reports the excess', () => {
    const result = calculateCarbsFromRemainder({ calories: 1500, protein: 200, fat: 100 });
    expect(result.targetCarbs).toBe(0);
    expect(result.excessKcal).toBe(200);
  });

  it('treats empty or invalid values as 0 and rounds to whole grams', () => {
    expect(calculateCarbsFromRemainder({ calories: '2000', protein: '', fat: undefined }).targetCarbs).toBe(500);
    expect(calculateCarbsFromRemainder({ calories: 2001.6, protein: 100.4, fat: 'abc' }).targetCarbs).toBe(401);
  });
});

describe('applyManualMacroTarget', () => {
  const base = { targetCalories: 2000, targetProtein: 150, targetFat: 60, targetCarbs: 1, targetsMode: 'auto' };

  it('keeps protein and fat when calories change', () => {
    const next = applyManualMacroTarget(base, 'targetCalories', '2500');
    expect(next).toMatchObject({ targetCalories: 2500, targetProtein: 150, targetFat: 60, targetCarbs: 340, targetsMode: 'manual' });
  });

  it('recomputes carbs when protein or fat change', () => {
    expect(applyManualMacroTarget(base, 'targetProtein', 180).targetCarbs).toBe(185);
    expect(applyManualMacroTarget(base, 'targetFat', 80).targetCarbs).toBe(170);
  });

  it('ignores direct carb edits', () => {
    expect(applyManualMacroTarget(base, 'targetCarbs', 999)).toBe(base);
  });
});

describe('reconcileManualTargets', () => {
  it('fixes stale carbs only in manual mode', () => {
    const stale = { targetCalories: 3900, targetProtein: 126, targetFat: 63, targetCarbs: 391, targetsMode: 'manual' };
    expect(reconcileManualTargets(stale).targetCarbs).toBe(707);
    const auto = { ...stale, targetsMode: 'auto' };
    expect(reconcileManualTargets(auto)).toBe(auto);
  });

  it('returns the same object when already consistent', () => {
    const ok = { targetCalories: 2000, targetProtein: 150, targetFat: 60, targetCarbs: 215, targetsMode: 'manual' };
    expect(reconcileManualTargets(ok)).toBe(ok);
  });
});

describe('gramsPerKg', () => {
  it('rounds to one decimal and handles missing weight', () => {
    expect(gramsPerKg(126, 87)).toBe(1.4);
    expect(gramsPerKg(126, '87,5')).toBe(1.4);
    expect(gramsPerKg(126, '')).toBeNull();
  });
});
