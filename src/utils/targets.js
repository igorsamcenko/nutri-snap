import { plannedDay } from './menu';
import { getTodayString, getActivityMultiplier } from './index';
import { reconcileManualTargets } from './macroTargets';

export const emptyProfile = {
  weight: '', height: '', age: '', gender: '', activityLevel: '', goal: 'maintain',
  targetCalories: '', targetProtein: '', targetFat: '', targetCarbs: '', targetWater: '',
  targetsMode: 'auto'
};
export function hasTargets(p) {
  return p?.targetCalories > 0 && p.targetProtein >= 0 && p.targetFat >= 0 &&
    p.targetCarbs >= 0 && Math.abs(p.targetCalories - p.targetProtein*4 - p.targetFat*9 - p.targetCarbs*4) <= 4;
}
const profileRanges = { weight: [30, 350, 'кг'], height: [120, 230, 'см'], age: [18, 90, 'років'] };
export function validateProfileNumber(key, draft) {
  const range = profileRanges[key];
  if (!range) return '';
  const text = String(draft ?? '').trim();
  const value = Number(text);
  const [min, max, unit] = range;
  if (!/^\d+(?:\.\d*)?$/.test(text) || !Number.isFinite(value) || value < min || value > max || (key === 'age' && !Number.isInteger(value))) {
    return `Вкажіть число від ${min} до ${max} ${unit}${key === 'age' ? ' (цілі роки)' : ''}.`;
  }
  return '';
}

export function automatic(p) {
  const weight = Number(p.weight);
  if (!(Object.keys(profileRanges).every(key => !validateProfileNumber(key, p[key])) && ['male','female'].includes(p.gender) &&
    ['sedentary','light','moderate','active','veryActive'].includes(p.activityLevel))) return null;
  // Same default pace, reference weight and macro rules as the nutrition planner.
  // Imported plans have their own issued targets and never pass through this function.
  const male = p.gender === 'male';
  const bmr = 10*weight + 6.25*p.height - 5*p.age + (male ? 5 : -161);
  const tdee = bmr * getActivityMultiplier(p.activityLevel);
  const floor = male ? 1500 : 1200;
  const ref = 25*(p.height/100)**2;
  const adjusted = weight > ref ? ref + (weight-ref)*0.25 : weight;
  let energy = tdee;
  if (p.goal === 'lose') {
    if (weight/(p.height/100)**2 < 18.5) return null;
    energy = Math.max(floor,tdee-Math.min(tdee*.25,Math.min(.35,weight*.01)*7700/7));
    if (Math.round(energy)>=Math.round(tdee)) return null;
  } else if (p.goal === 'gain') {
    energy += Math.min(.22*tdee,.2*7700/7);
  }
  if (energy<floor || energy>10000) return null;
  const targetCalories = Math.round(energy);
  let targetProtein = Math.min(Math.round(adjusted*1.8),Math.floor(energy*.35/4));
  const targetFat = Math.max(40,Math.round(adjusted*.6),Math.round(energy*.27/9));
  const carbs = () => Math.round((energy - targetProtein*4 - targetFat*9)/4);
  const minCarbs = Math.max(50,Math.round(energy*.1/4));
  if (carbs()<minCarbs) targetProtein -= Math.min(minCarbs-carbs(),Math.max(0,targetProtein-Math.round(1.2*adjusted)));
  if (carbs()<0) return null;
  return { bmr:Math.round(bmr), tdee:Math.round(tdee), targetCalories, targetProtein, targetFat,
    targetCarbs:carbs(), targetFiber:Math.min(38,Math.max(25,Math.round(energy*.014))),
    targetWater: Math.round(weight*33), targetsMode: 'auto', formula:'mifflin-v1' };
}
export function restoreProfile(saved) {
  if (!saved) return emptyProfile;
  const p = { ...emptyProfile, ...saved };
  if (saved.targetsMode !== 'auto') return reconcileManualTargets({ ...p, targetsMode: 'manual' });
  if (hasTargets(p)) return p;
  return { ...p, ...automatic(p) };
}

export function targetsFor(journal,profile,date) {
  if(date<getTodayString() && journal.days?.[date]?.targets)return journal.days[date].targets;
  if(plannedDay(journal.menu,date))return journal.menu.targets;
  const since=Object.keys(journal.history||{}).filter(d=>d<=date).sort().at(-1);
  return since && date<getTodayString()?journal.history[since]:profile;
}
