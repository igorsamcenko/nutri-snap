// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { installBrowserStubs, mealTotals, portionPreview, readJSON, readMeals, searchAndPick, setPortion } from './helpers';
import { dayOffset, seedStorage } from './seed';

vi.mock('../services/openFoodFactsService', () => ({
  getProductByBarcode: vi.fn().mockResolvedValue(null),
  searchCachedProductsByName: vi.fn().mockResolvedValue([]),
  searchProductsByName: vi.fn().mockResolvedValue([])
}));

beforeEach(() => {
  installBrowserStubs();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const summary = container => {
  const box = container.querySelector('.daily-summary');
  const eaten = box.querySelector('.daily-energy strong').textContent;
  const macros = [...box.querySelectorAll('.daily-macros strong')].map(s => s.firstChild.textContent.trim());
  return { eaten: eaten.replace(/\s/g, ''), macros, remaining: box.querySelector('.daily-remaining strong')?.textContent.replace(/\s/g, ''), ring: box.querySelector('.daily-ring span')?.textContent };
};
const meal = id => readMeals().find(m => m.id === id);

describe('dashboard totals', () => {
  it('day total = sum of entries (641 kcal; P58.7 F8 C78.8); lunch = 226+195 = 421', () => {
    seedStorage();
    localStorage.setItem('nutrisnap_profile', JSON.stringify({ weight: 70, height: 170, age: 25, gender: 'male', activityLevel: 'moderate', goal: 'maintain', targetCalories: 2000, targetProtein: 150, targetFat: 60, targetCarbs: 215, targetWater: 2000, targetsMode: 'manual' }));
    const { container } = render(<App />);
    const s = summary(container);
    expect(s.eaten).toBe('641ккал');
    expect(s.macros).toEqual(['58.7', '8', '78.8']);
    expect(s.remaining).toBe('1359ккал'); // 2000 - 641
    expect(s.ring).toBe('32%'); // 641 / 2000 = 32.05 %
    const lunch = [...container.querySelectorAll('.meal-category-card')].find(c => c.textContent.includes('Обід'));
    expect(lunch.querySelector('.category-total-cals').textContent).toBe('421 ккал');
  });

  it('date arrows: yesterday shows 170 kcal, back to today 641', () => {
    seedStorage();
    const { container } = render(<App />);
    fireEvent.click(screen.getByLabelText('Попередній день'));
    expect(summary(container).eaten).toBe('170ккал');
    fireEvent.click(screen.getByLabelText('Наступний день'));
    expect(summary(container).eaten).toBe('641ккал');
  });
});

describe('editing logged entries', () => {
  it('portion edit of a per-100 g entry: oats 60 g -> 100 g = 366/12.3/6.1/59.5', () => {
    seedStorage();
    render(<App />);
    fireEvent.click(screen.getByLabelText('Змінити порцію: Вівсянка'));
    const d = screen.getByRole('dialog');
    setPortion(d, 100);
    expect(portionPreview(d)).toEqual({ calories: 366, protein: 12.3, fat: 6.1, carbs: 59.5 });
    fireEvent.click(within(d).getByText('Зберегти зміни'));
    expect(mealTotals(meal('m1'))).toEqual({ calories: 366, protein: 12.3, fat: 6.1, carbs: 59.5 });
  });

  it('inline protein edit 7.4 -> 10 g keeps the label calories logic: kcal should grow by 2.6*4 = 10.4 (220 -> 230)', () => {
    seedStorage();
    const { container } = render(<App />);
    const row = [...container.querySelectorAll('.timeline-item')].find(r => r.textContent.includes('Вівсянка'));
    fireEvent.change(within(row).getByLabelText('Редагувати білки'), { target: { value: '10' } });
    // App result: 4*10 + 9*3.7 + 4*35.7 = 216.1 -> 216, i.e. LOWER than before although protein went up
    expect(mealTotals(meal('m1')).calories).toBe(230);
  });

  it('negative value typed into an inline macro must not wipe the whole entry from the day total', () => {
    seedStorage();
    const { container } = render(<App />);
    const row = [...container.querySelectorAll('.timeline-item')].find(r => r.textContent.includes('Вівсянка'));
    fireEvent.change(within(row).getByLabelText('Редагувати білки'), { target: { value: '-5' } });
    expect(Number(meal('m1').protein)).toBeGreaterThanOrEqual(0);
  });

  it('portion edit after inline macro edit scales the edited values: protein 10 g @60 g -> 20 g @120 g', () => {
    seedStorage();
    const { container } = render(<App />);
    const row = [...container.querySelectorAll('.timeline-item')].find(r => r.textContent.includes('Вівсянка'));
    fireEvent.change(within(row).getByLabelText('Редагувати білки'), { target: { value: '10' } });
    const kcalAfterEdit = mealTotals(meal('m1')).calories;
    fireEvent.click(screen.getByLabelText('Змінити порцію: Вівсянка'));
    const d = screen.getByRole('dialog');
    setPortion(d, 120);
    fireEvent.click(within(d).getByText('Зберегти зміни'));
    const t = mealTotals(meal('m1'));
    expect(t.protein).toBe(20);
    expect(t.fat).toBe(7.4);
    expect(t.carbs).toBe(71.4);
    expect(t.calories).toBe(kcalAfterEdit * 2);
  });

  it('delete + undo restores the entry; repeat (+) duplicates it', async () => {
    seedStorage();
    const { container } = render(<App />);
    const row = () => [...container.querySelectorAll('.timeline-item')].find(r => r.textContent.includes('Рис варений'));
    fireEvent.click(within(row()).getByTitle('Видалити'));
    expect(summary(container).eaten).toBe('446ккал'); // 641 - 195
    fireEvent.click(screen.getByText('Скасувати'));
    expect(summary(container).eaten).toBe('641ккал');
    fireEvent.click(within(row()).getByLabelText('Додати "Рис варений" ще раз'));
    expect(summary(container).eaten).toBe('836ккал'); // 641 + 195
  });

  it('copy dinner from yesterday adds 170 kcal to today', () => {
    seedStorage();
    const { container } = render(<App />);
    const dinner = [...container.querySelectorAll('.meal-category-card')].find(c => c.textContent.includes('Вечеря'));
    fireEvent.click(dinner.querySelector('.category-copy-btn'));
    fireEvent.click(dinner.querySelector('.copy-dropdown-item'));
    expect(summary(container).eaten).toBe('811ккал');
  });
});

describe('water', () => {
  it('+250 / -250 and the progress bar uses the personal water goal (2500 ml)', () => {
    seedStorage();
    localStorage.setItem('nutrisnap_profile', JSON.stringify({ weight: 70, height: 170, age: 25, gender: 'male', activityLevel: 'moderate', goal: 'maintain', targetCalories: 2000, targetProtein: 150, targetFat: 60, targetCarbs: 215, targetWater: 2500, targetsMode: 'manual' }));
    const { container } = render(<App />);
    fireEvent.click(screen.getByTitle('Додати 250мл'));
    expect(container.querySelector('.water-progress').textContent).toBe('1000 мл / 2500 мл');
    fireEvent.click(screen.getByTitle('Зменшити на 250мл'));
    expect(container.querySelector('.water-progress').textContent).toBe('750 мл / 2500 мл');
    // 750 / 2500 = 30 %
    expect(container.querySelector('.water-progress-fill').style.width).toBe('30%');
  });
});

describe('profile targets (Harris-Benedict revised, as used by the app)', () => {
  it('82 kg, 180 cm, 40 y, male, high activity, weight loss -> 2517 kcal, P164 F74 C299, water 2706', () => {
    const { container } = render(<App />);
    fireEvent.click([...container.querySelectorAll('.nav-item')].find(b => b.textContent.includes('Профіль')));
    fireEvent.change(screen.getByLabelText('Вага профілю, кг'), { target: { value: '82' } });
    fireEvent.change(screen.getByLabelText('Зріст профілю, см'), { target: { value: '180' } });
    fireEvent.change(screen.getByLabelText('Вік профілю'), { target: { value: '40' } });
    fireEvent.change(screen.getByLabelText('Стать для розрахунку'), { target: { value: 'male' } });
    fireEvent.change(screen.getByLabelText('Рівень активності'), { target: { value: 'active' } });
    fireEvent.change(screen.getByLabelText('Фітнес-ціль'), { target: { value: 'lose' } });
    const p = readJSON('nutrisnap_profile');
    // BMR = 88.362 + 13.397*82 + 4.799*180 - 5.677*40 = 1823.656 -> 1824
    // TDEE = 1824 * 1.725 = 3146.4 -> 3146 ; lose: 3146 * 0.8 = 2516.8 -> 2517
    // protein 2.0*82 = 164 ; fat 0.9*82 = 73.8 -> 74 ; carbs (2517 - 74*9 - 164*4)/4 = 298.75 -> 299
    expect({ bmr: p.bmr, tdee: p.tdee, kcal: p.targetCalories, pr: p.targetProtein, fat: p.targetFat, carbs: p.targetCarbs, water: p.targetWater })
      .toEqual({ bmr: 1824, tdee: 3146, kcal: 2517, pr: 164, fat: 74, carbs: 299, water: 2706 });
  });

  it('weight log: recording 80.5 kg saves it for today and recalculates targets after confirm', () => {
    const { container } = render(<App />);
    fireEvent.click([...container.querySelectorAll('.nav-item')].find(b => b.textContent.includes('Профіль')));
    fireEvent.change(screen.getByLabelText('Зріст профілю, см'), { target: { value: '170' } });
    fireEvent.change(screen.getByLabelText('Вік профілю'), { target: { value: '25' } });
    fireEvent.change(screen.getByLabelText('Стать для розрахунку'), { target: { value: 'male' } });
    fireEvent.change(screen.getByLabelText('Рівень активності'), { target: { value: 'moderate' } });
    fireEvent.change(screen.getByLabelText('Вага для запису, кг'), { target: { value: '80.5' } });
    fireEvent.click(screen.getByText(/Записати/));
    expect(readJSON('nutrisnap_weight_log')[dayOffset(0)]).toBe(80.5);
    expect(readJSON('nutrisnap_profile').targetProtein).toBe(145); // 1.8 * 80.5 = 144.9 -> 145
  });
});

describe('analytics', () => {
  it('7-day averages: kcal (641+170)/2 = 406, protein (58.7+35.4)/2 = 47.1, water (750+1500)/2 = 1125', () => {
    seedStorage();
    const { container } = render(<App />);
    fireEvent.click([...container.querySelectorAll('.nav-item')].find(b => b.textContent.includes('Аналітика')));
    const vals = [...container.querySelectorAll('.analytics-stat-val')].map(v => v.textContent);
    expect(vals.slice(0, 4)).toEqual(['406', '47.1г', '1125', '2/7']);
  });
});
