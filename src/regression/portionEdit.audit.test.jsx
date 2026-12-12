// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';
import { installBrowserStubs, mealTotals, portionPreview, readMeals, searchAndPick, setPortion } from './helpers';

vi.mock('../services/openFoodFactsService', () => ({
  getProductByBarcode: vi.fn().mockResolvedValue(null),
  searchCachedProductsByName: vi.fn().mockResolvedValue([]),
  searchProductsByName: vi.fn().mockResolvedValue([])
}));

beforeEach(() => { installBrowserStubs(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('catalog product: add and edit portion', () => {
  it('apple 150 g: 57/0.4/0.2/12.7 per 100 g -> 86 kcal, P0.6 F0.3 C19.1', async () => {
    const { container } = render(<App />);
    const dialog = await searchAndPick(container, 'Яблуко Голден', 'Яблуко Голден');
    setPortion(dialog, 150);
    expect(portionPreview(dialog)).toEqual({ calories: 86, protein: 0.6, fat: 0.3, carbs: 19.1 });
    fireEvent.click(within(dialog).getByText('Додати й завершити'));
    const [meal] = readMeals();
    expect(mealTotals(meal)).toEqual({ calories: 86, protein: 0.6, fat: 0.3, carbs: 19.1 });
    expect(meal.weight).toBe(150);
  }, 20000);

  it('oil "1 ст. л." (899 kcal/100 g, default 14 g): add 14 g then edit to 28 g -> 252 kcal', async () => {
    const { container } = render(<App />);
    const dialog = await searchAndPick(container, 'Олія соняшникова 1 ст', 'Олія соняшникова 1 ст. л.');
    expect(within(dialog).getByLabelText('Вага порції, г').value).toBe('14');
    // 899 * 0.14 = 125.86 -> 126 ; fat 99.9*0.14 = 13.986 -> 14.0
    expect(portionPreview(dialog)).toEqual({ calories: 126, protein: 0, fat: 14, carbs: 0 });
    fireEvent.click(within(dialog).getByText('Додати й завершити'));
    expect(mealTotals(readMeals()[0]).calories).toBe(126);

    // Open the logged entry and double the portion
    fireEvent.click(screen.getByLabelText('Змінити порцію: Олія соняшникова 1 ст. л.'));
    const edit = screen.getByRole('dialog');
    setPortion(edit, 28);
    // preview: 899 * 0.28 = 251.72 -> 252 ; fat 27.972 -> 28.0
    expect(portionPreview(edit)).toEqual({ calories: 252, protein: 0, fat: 28, carbs: 0 });
    fireEvent.click(within(edit).getByText('Зберегти зміни'));
    const saved = mealTotals(readMeals()[0]);
    expect(saved).toEqual({ calories: 252, protein: 0, fat: 28, carbs: 0 });
  }, 20000);
});
