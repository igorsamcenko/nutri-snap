import { calculateBMR, getActivityMultiplier } from './index';
import { reconcileManualTargets } from './macroTargets';

export const emptyProfile = {
  weight: '', height: '', age: '', gender: '', activityLevel: '', goal: 'maintain',
  targetCalories: '', targetProtein: '', targetFat: '', targetCarbs: '', targetWater: '',
  targetsMode: 'auto'
};
export function hasTargets(p) {
  return p?.targetCalories > 0 && p.targetProtein >= 0 && p.targetFat >= 0 &&
    p.targetCarbs >= 0 && Math.abs(p.targetCalories - p.targetProtein*4 - p.targetFat*9 - p.targetCarbs*4) <= 2;
}
export function automatic(p) {
  const weight = Number(p.weight);
  if (!(weight >= 30 && weight <= 350 && p.height >= 120 && p.height <= 230 &&
    p.age >= 18 && p.age <= 90 && ['male','female'].includes(p.gender) &&
    ['sedentary','light','moderate','active','veryActive'].includes(p.activityLevel))) return null;
  const bmr = calculateBMR(weight, p.height, p.age, p.gender);
  const tdee = Math.round(bmr * getActivityMultiplier(p.activityLevel));
  const lose = p.goal === 'lose';
  const targetCalories = lose ? Math.max(p.gender === 'male' ? 1500 : 1200, Math.round(tdee * .8)) :
    p.goal === 'gain' ? Math.round(tdee * 1.15) : tdee;
  // Bound both allocations before deriving the remaining grams.
  const targetProtein = Math.min(Math.round(weight * (lose ? 2 : 1.8)), Math.floor(targetCalories * .35 / 4));
  const targetFat = Math.min(Math.round(weight * .9), Math.floor(targetCalories * .35 / 9));
  const targetCarbs = Math.round((targetCalories - targetProtein*4 - targetFat*9)/4);
  return { bmr, tdee, targetCalories, targetProtein, targetFat, targetCarbs,
    targetWater: Math.round(weight*33), targetsMode: 'auto' };
}
export function restoreProfile(saved) {
  if (!saved) return emptyProfile;
  const p = { ...emptyProfile, ...saved };
  if (saved.targetsMode !== 'auto') return reconcileManualTargets({ ...p, targetsMode: 'manual' });
  if (hasTargets(p)) return p;
  return { ...p, ...automatic(p) };
}
