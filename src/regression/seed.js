import { getTodayString } from '../utils';

export function dayOffset(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return getTodayString(d);
}

export function seedStorage() {
  const today = dayOffset(0);
  const yesterday = dayOffset(-1);
  const meal = (id, date, category, name, weight, per100g) => {
    const k = weight / 100;
    const r1 = v => Math.round(v * 10) / 10;
    const totals = { calories: Math.round(per100g.calories * k), protein: r1(per100g.protein * k), fat: r1(per100g.fat * k), carbs: r1(per100g.carbs * k) };
    return {
      id, date, category, mealType: category, name, weight, servingGrams: weight,
      totals, ...totals,
      foodSnapshot: { id: 'food-' + id, name, per100g, source: 'local_db' },
      source: 'local_db',
      original: { ...per100g, weight: 100 },
      originalCalories: per100g.calories, originalProtein: per100g.protein, originalFat: per100g.fat, originalCarbs: per100g.carbs, originalWeight: 100,
    };
  };
  const oats = { calories: 366, protein: 12.3, fat: 6.1, carbs: 59.5 };
  const chicken = { calories: 113, protein: 23.6, fat: 1.9, carbs: 0.4 };
  const rice = { calories: 130, protein: 2.7, fat: 0.3, carbs: 28.2 };
  const meals = [
    meal('m1', today, 'Сніданок', 'Вівсянка', 60, oats),
    meal('m2', today, 'Обід', 'Куряче філе', 200, chicken),
    meal('m3', today, 'Обід', 'Рис варений', 150, rice),
    meal('m4', yesterday, 'Вечеря', 'Куряче філе', 150, chicken),
  ];
  localStorage.setItem('nutrisnap_meals', JSON.stringify(meals));
  localStorage.setItem('nutrisnap_water', JSON.stringify({ [today]: 750, [yesterday]: 1500 }));
  localStorage.setItem('nutrisnap_weight_log', JSON.stringify({ [dayOffset(-10)]: 82, [dayOffset(-3)]: 81.4, [today]: 81 }));
  localStorage.setItem('nutrisnap_show_water', 'true');
  localStorage.setItem('nutrisnap_custom_foods', JSON.stringify([{
    id: 'custom-1', name: 'Мій сирник', weight: 100, calories: 220, protein: 15, fat: 9, carbs: 20,
    per100g: { calories: 220, protein: 15, fat: 9, carbs: 20 }, defaultPortionGrams: 120
  }]));
  localStorage.setItem('nutrisnap_favorites', JSON.stringify([{
    id: 'fav-1', name: 'Куряче філе', servingGrams: 200, weight: 200,
    totals: { calories: 226, protein: 47.2, fat: 3.8, carbs: 0.8 },
    per100g: chicken
  }]));
  return { today, yesterday, oats, chicken, rice };
}
