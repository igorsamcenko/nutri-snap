// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import { installBrowserStubs } from './regression/helpers';
import { seedStorage } from './regression/seed';
import { getTodayString } from './utils';

vi.mock('./services/openFoodFactsService', () => ({
  getProductByBarcode: vi.fn().mockResolvedValue(null),
  searchCachedProductsByName: vi.fn().mockResolvedValue([]),
  searchProductsByName: vi.fn().mockResolvedValue([])
}));

beforeEach(() => { installBrowserStubs(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const diaryDate = () => screen.getByLabelText('Дата щоденника').value;

describe('NutriSnap 2.0.1', () => {
  it('moves the diary to the new day when the app stayed open overnight', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date(2026, 11, 24, 23, 50));
    render(<App />);
    expect(diaryDate()).toBe('2026-12-24');

    vi.setSystemTime(new Date(2026, 11, 25, 7, 30));
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(diaryDate()).toBe('2026-12-25');
  });

  it('does not move a day the user chose on purpose', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date(2026, 11, 24, 23, 50));
    render(<App />);
    fireEvent.change(screen.getByLabelText('Дата щоденника'), { target: { value: '2026-12-20' } });

    vi.setSystemTime(new Date(2026, 11, 25, 7, 30));
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(diaryDate()).toBe('2026-12-20');
  });

  it('accepts barcode digits without turning the camera on', async () => {
    const { container } = render(<App />);
    fireEvent.click(container.querySelector('.scan-fab'));
    fireEvent.click(screen.getByRole('button', { name: /Штрих-код/ }));
    const input = screen.getByLabelText('Цифри під штрихкодом');
    fireEvent.change(input, { target: { value: '48-20 000' } });
    expect(input.value).toBe('4820000');
    fireEvent.submit(input.closest('form'));
    expect(await screen.findByRole('button', { name: /Ввести КБЖВ з етикетки/ }, { timeout: 10000 })).toBeTruthy();
  });

  it('explains why the AI search cannot start without a key', async () => {
    localStorage.setItem('nutrisnap_scanmode', 'mock');
    const { container } = render(<App />);
    fireEvent.click(container.querySelector('.scan-fab'));
    fireEvent.change(screen.getByLabelText('Пошук продуктів'), { target: { value: 'гречки' } });
    fireEvent.click(await screen.findByRole('button', { name: /через ШІ/ }));
    expect(await screen.findByText(/додай свій ключ/)).toBeTruthy();
  });

  it('keeps every saved record of version 2.0.0 untouched', () => {
    seedStorage();
    localStorage.setItem('nutrisnap_geminimodel', 'gemini-2.5-flash');
    const keys = ['nutrisnap_meals', 'nutrisnap_water', 'nutrisnap_weight_log', 'nutrisnap_custom_foods', 'nutrisnap_favorites'];
    const before = keys.map(key => JSON.parse(localStorage.getItem(key)));
    render(<App />);
    expect(keys.map(key => JSON.parse(localStorage.getItem(key)))).toEqual(before);
    expect(diaryDate()).toBe(getTodayString());
  });
});
