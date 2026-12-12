import { expect, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

export const readMeals = () => JSON.parse(localStorage.getItem('nutrisnap_meals') || '[]');
export const readJSON = key => JSON.parse(localStorage.getItem(key) || 'null');

export function installBrowserStubs() {
  const values = new Map();
  vi.stubGlobal('localStorage', {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    clear: () => values.clear(),
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() { this.setAttribute('open', ''); } });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value() { this.removeAttribute('open'); } });
  return values;
}

export async function searchAndPick(container, query, exactName) {
  fireEvent.click(container.querySelector('.scan-fab'));
  fireEvent.change(screen.getByLabelText('Пошук продуктів'), { target: { value: query } });
  let row;
  await waitFor(() => {
    const rows = [...container.querySelectorAll('.search-food-item')];
    row = rows.find(r => r.textContent.includes(exactName));
    expect(row).toBeTruthy();
  }, { timeout: 8000 });
  fireEvent.click(row);
  return screen.getByRole('dialog');
}

export function setPortion(dialog, grams) {
  fireEvent.change(within(dialog).getByLabelText('Вага порції, г'), { target: { value: String(grams) } });
}

export function portionPreview(dialog) {
  const kcal = Number(dialog.querySelector('.portion-total strong').textContent.replace(/[^\d.,-]/g, '').replace(',', '.'));
  const macros = [...dialog.querySelectorAll('.portion-macros strong')].map(el => Number(el.textContent.replace(/[^\d.,-]/g, '').replace(',', '.')));
  return { calories: kcal, protein: macros[0], fat: macros[1], carbs: macros[2] };
}

export const mealTotals = meal => ({
  calories: meal.totals?.calories ?? meal.calories,
  protein: meal.totals?.protein ?? meal.protein,
  fat: meal.totals?.fat ?? meal.fat,
  carbs: meal.totals?.carbs ?? meal.carbs,
});
