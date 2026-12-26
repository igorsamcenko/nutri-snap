// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';

vi.mock('./services/openFoodFactsService', () => ({
  getProductByBarcode: vi.fn().mockResolvedValue(null),
  searchCachedProductsByName: vi.fn().mockResolvedValue([]),
  searchProductsByName: vi.fn().mockResolvedValue([])
}));

const legacyProfile = {
  weight: 70,
  height: 170,
  age: 25,
  gender: 'male',
  activityLevel: 'moderate',
  goal: 'maintain',
  targetCalories: 2000,
  targetProtein: 150,
  targetFat: 55,
  targetCarbs: 225,
  targetWater: 2100
};

const openProfile = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Профіль', exact: true }));
};

beforeEach(() => {
  const values = new Map();
  vi.stubGlobal('localStorage', {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    clear: () => values.clear(),
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null
  });
  localStorage.setItem('nutrisnap_profile', JSON.stringify(legacyProfile));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('manual nutrition targets', () => {
  it('keeps manual calories, protein and fat, derives carbs from the remaining calories and persists it', async () => {
    render(<App />);
    openProfile();

    fireEvent.change(screen.getByLabelText('План калорій, ккал'), { target: { value: '2150' } });
    fireEvent.change(screen.getByLabelText('План білків, г'), { target: { value: '135' } });
    fireEvent.change(screen.getByLabelText('План жирів, г'), { target: { value: '70' } });
    fireEvent.change(screen.getByLabelText('Вага профілю, кг'), { target: { value: '80' } });

    // (2150 - 135*4 - 70*9) / 4 = 245
    expect(screen.getByLabelText('План калорій, ккал').value).toBe('2150');
    expect(screen.getByLabelText('План білків, г').value).toBe('135');
    expect(screen.getByLabelText('План жирів, г').value).toBe('70');
    expect(screen.getByLabelText('План вуглеводів, г').textContent).toBe('245');
    expect(screen.getByTestId('macro-kcal-check').textContent).toContain('= 2150 ккал');
    expect(screen.getByTestId('macro-per-kg').textContent).toContain('Білки 1.7 г/кг');

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem('nutrisnap_profile'))).toMatchObject({
        weight: '80',
        targetCalories: 2150,
        targetProtein: 135,
        targetFat: 70,
        targetCarbs: 245,
        targetsMode: 'manual'
      });
    });

    cleanup();
    render(<App />);
    openProfile();
    expect(screen.getByLabelText('План калорій, ккал').value).toBe('2150');
    expect(screen.getByLabelText('План білків, г').value).toBe('135');
    expect(screen.getByLabelText('План жирів, г').value).toBe('70');
    expect(screen.getByLabelText('План вуглеводів, г').textContent).toBe('245');
  });

  it('recalculates carbs when calories change and keeps protein and fat', async () => {
    render(<App />);
    openProfile();

    fireEvent.change(screen.getByLabelText('План білків, г'), { target: { value: '126' } });
    fireEvent.change(screen.getByLabelText('План жирів, г'), { target: { value: '63' } });
    fireEvent.change(screen.getByLabelText('План калорій, ккал'), { target: { value: '3900' } });

    // (3900 - 126*4 - 63*9) / 4 = 707.25 -> 707
    expect(screen.getByLabelText('План білків, г').value).toBe('126');
    expect(screen.getByLabelText('План жирів, г').value).toBe('63');
    expect(screen.getByLabelText('План вуглеводів, г').textContent).toBe('707');

    fireEvent.change(screen.getByLabelText('План калорій, ккал'), { target: { value: '2600' } });
    expect(screen.getByLabelText('План вуглеводів, г').textContent).toBe('382');

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem('nutrisnap_profile'))).toMatchObject({
        targetCalories: 2600,
        targetProtein: 126,
        targetFat: 63,
        targetCarbs: 382,
        targetsMode: 'manual'
      });
    });
  });

  it('warns and keeps carbs at 0 when protein and fat exceed the calories', () => {
    render(<App />);
    openProfile();

    fireEvent.change(screen.getByLabelText('План білків, г'), { target: { value: '200' } });
    fireEvent.change(screen.getByLabelText('План жирів, г'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('План калорій, ккал'), { target: { value: '1500' } });

    expect(screen.getByLabelText('План вуглеводів, г').textContent).toBe('0');
    expect(screen.getByRole('alert').textContent).toContain('1700 ккал');
    expect(screen.getByRole('alert').textContent).toContain('на 200 ккал більше');
  });

  it('brings a saved manual plan with stale carbs in line with its calories', () => {
    localStorage.setItem('nutrisnap_profile', JSON.stringify({
      ...legacyProfile,
      targetCalories: 3900,
      targetProtein: 126,
      targetFat: 63,
      targetCarbs: 391,
      targetsMode: 'manual'
    }));
    render(<App />);
    openProfile();

    expect(screen.getByLabelText('План калорій, ккал').value).toBe('3900');
    expect(screen.getByLabelText('План вуглеводів, г').textContent).toBe('707');
  });

  it('lets a target be cleared and retyped without a leftover 0', async () => {
    render(<App />);
    openProfile();
    const fat = screen.getByLabelText('План жирів, г');

    fireEvent.change(fat, { target: { value: '' } });
    expect(fat.value).toBe('');
    fireEvent.change(fat, { target: { value: '8' } });
    fireEvent.change(fat, { target: { value: '80' } });
    expect(fat.value).toBe('80');

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem('nutrisnap_profile'))).toMatchObject({ targetFat: 80, targetsMode: 'manual' });
    });

    fireEvent.change(fat, { target: { value: '' } });
    fireEvent.blur(fat);
    expect(fat.value).toBe('80');
    expect(JSON.parse(localStorage.getItem('nutrisnap_profile')).targetFat).toBe(80);
  });

  it('recalculates targets only after the explicit automatic action', async () => {
    render(<App />);
    openProfile();

    expect(screen.getByText(/Денні нормативи - власний план/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Розрахувати цілі за профілем' }));

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem('nutrisnap_profile'));
      expect(saved.targetsMode).toBe('auto');
      expect(saved.targetCalories).not.toBe(legacyProfile.targetCalories);
    });
    expect(screen.getByText(/Денні нормативи - автоматичний розрахунок/)).toBeTruthy();
  });

  it('shows every input used by the automatic formula and persists changes', async () => {
    render(<App />);
    openProfile();

    fireEvent.change(screen.getByLabelText('Вік профілю'), { target: { value: '34' } });
    fireEvent.change(screen.getByLabelText('Стать для розрахунку'), { target: { value: 'female' } });
    fireEvent.change(screen.getByLabelText('Рівень активності'), { target: { value: 'light' } });

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem('nutrisnap_profile'))).toMatchObject({
        age: '34',
        gender: 'female',
        activityLevel: 'light',
        targetsMode: 'manual'
      });
    });
  });

  it('switches a manual profile to automatic targets when weight recalculation is confirmed', async () => {
    render(<App />);
    openProfile();

    fireEvent.change(screen.getByLabelText('Вага для запису, кг'), { target: { value: '80' } });
    fireEvent.click(screen.getByRole('button', { name: 'Записати на сьогодні' }));
    fireEvent.click(screen.getByRole('button', { name: 'Перерахувати', exact: true }));

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem('nutrisnap_profile'));
      expect(saved.weight).toBe(80);
      expect(saved.targetsMode).toBe('auto');
      expect(saved.targetCalories).not.toBe(legacyProfile.targetCalories);
    });
  });
});

it('keeps the chosen targets across reload after declining a weight recalculation', () => {
  render(<App />);
  openProfile();
  fireEvent.click(screen.getByRole('button', { name: 'Розрахувати цілі за профілем' }));
  const before = JSON.parse(localStorage.getItem('nutrisnap_profile')).targetCalories;
  fireEvent.change(screen.getByLabelText('Вага для запису, кг'), { target: { value: '80,5' } });
  fireEvent.click(screen.getByText('Записати на сьогодні'));
  fireEvent.click(screen.getByRole('button', { name: 'Залишити цілі' }));
  cleanup();
  render(<App />);
  expect(JSON.parse(localStorage.getItem('nutrisnap_profile'))).toMatchObject({ weight: 80.5, targetCalories: before });
});

it('does not allocate more energy than the automatic target', () => {
  localStorage.setItem('nutrisnap_profile', JSON.stringify({ ...legacyProfile, weight: 120, height: 160, age: 60, gender: 'female', activityLevel: 'sedentary', goal: 'lose', targetsMode: 'auto' }));
  render(<App />);
  const p = JSON.parse(localStorage.getItem('nutrisnap_profile'));
  expect(Math.abs(4 * (p.targetProtein + p.targetCarbs) + 9 * p.targetFat - p.targetCalories)).toBeLessThanOrEqual(2);
  expect(p.targetCarbs).toBeGreaterThan(0);
});

it('keeps invalid profile drafts visible without committing a negative, empty or out-of-range value', () => {
  render(<App />);
  openProfile();
  const weight = screen.getByLabelText('Вага профілю, кг');
  const height = screen.getByLabelText('Зріст профілю, см');
  const age = screen.getByLabelText('Вік профілю');
  const before = JSON.parse(localStorage.getItem('nutrisnap_profile'));
  for (const [field, value] of [[weight, '-75'], [height, '50'], [age, '5'], [age, '30.5'], [age, '']]) {
    fireEvent.change(field, { target: { value } });
    expect(field.value).toBe(value);
    expect(field.getAttribute('aria-invalid')).toBe('true');
  }
  expect(JSON.parse(localStorage.getItem('nutrisnap_profile'))).toEqual(before);
  expect(screen.getByRole('button', { name: 'Розрахувати цілі за профілем' }).disabled).toBe(true);
  fireEvent.change(weight, { target: { value: '80' } });
  fireEvent.change(height, { target: { value: '180' } });
  fireEvent.change(age, { target: { value: '35' } });
  const after = JSON.parse(localStorage.getItem('nutrisnap_profile'));
  expect(after).toMatchObject({ weight: '80', height: '180', age: '35', targetsMode: 'manual', targetCalories: before.targetCalories });
  expect(screen.getByRole('button', { name: 'Розрахувати цілі за профілем' }).disabled).toBe(false);
});

it('rejects a negative weight journal entry and does not ask for confirmation', () => {
  render(<App />);
  openProfile();
  const field = screen.getByLabelText('Вага для запису, кг');
  fireEvent.change(field, { target: { value: '-75' } });
  fireEvent.click(screen.getByRole('button', { name: 'Записати на сьогодні' }));
  expect(field.value).toBe('-75');
  expect(field.getAttribute('aria-invalid')).toBe('true');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(JSON.parse(localStorage.getItem('nutrisnap_weight_log') || '{}')).toEqual({});
});
