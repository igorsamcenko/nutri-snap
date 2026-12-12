// Ручні цілі КБЖВ: калорії, білки й жири задає користувач,
// вуглеводи завжди рахуються із залишку калорій.
// Енергетична цінність (коефіцієнти Етуотера): білки і вуглеводи 4 ккал/г, жири 9 ккал/г.

export const KCAL_PER_GRAM = Object.freeze({ protein: 4, fat: 9, carbs: 4 });

const toWholeNonNegative = value => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : 0;
};

// Повертає вуглеводи (цілі грами, не менше 0) і контроль калорій.
export function calculateCarbsFromRemainder({ calories, protein, fat }) {
  const targetCalories = toWholeNonNegative(calories);
  const targetProtein = toWholeNonNegative(protein);
  const targetFat = toWholeNonNegative(fat);

  const proteinKcal = targetProtein * KCAL_PER_GRAM.protein;
  const fatKcal = targetFat * KCAL_PER_GRAM.fat;
  const remainderKcal = targetCalories - proteinKcal - fatKcal;
  const targetCarbs = remainderKcal > 0 ? Math.round(remainderKcal / KCAL_PER_GRAM.carbs) : 0;
  const carbsKcal = targetCarbs * KCAL_PER_GRAM.carbs;

  return {
    targetCalories,
    targetProtein,
    targetFat,
    targetCarbs,
    proteinKcal,
    fatKcal,
    carbsKcal,
    totalKcal: proteinKcal + fatKcal + carbsKcal,
    // Скільки ккал білки й жири вже перевищують план (0, якщо не перевищують).
    excessKcal: remainderKcal < 0 ? -remainderKcal : 0
  };
}

// Нова ручна ціль: калорії, білки або жири. Вуглеводи перераховуються.
export function applyManualMacroTarget(profile, key, value) {
  if (!['targetCalories', 'targetProtein', 'targetFat'].includes(key)) return profile;

  const next = { ...profile, [key]: toWholeNonNegative(value), targetsMode: 'manual' };
  const { targetCarbs } = calculateCarbsFromRemainder({
    calories: next.targetCalories,
    protein: next.targetProtein,
    fat: next.targetFat
  });
  return { ...next, targetCarbs };
}

// Для збережених чи відновлених із копії ручних цілей:
// вуглеводи приводяться у відповідність до калорій, білків і жирів.
export function reconcileManualTargets(profile) {
  if (!profile || typeof profile !== 'object' || profile.targetsMode !== 'manual') return profile;
  const { targetCarbs } = calculateCarbsFromRemainder({
    calories: profile.targetCalories,
    protein: profile.targetProtein,
    fat: profile.targetFat
  });
  return Number(profile.targetCarbs) === targetCarbs ? profile : { ...profile, targetCarbs };
}

// Грами на кілограм ваги тіла, з одним знаком після коми. null, якщо ваги немає.
export function gramsPerKg(grams, weight) {
  const kg = Number(String(weight ?? '').replace(',', '.'));
  const g = Number(grams);
  if (!Number.isFinite(kg) || kg <= 0 || !Number.isFinite(g)) return null;
  return Math.round((g / kg) * 10) / 10;
}
