// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App';
import { installBrowserStubs } from './helpers';

vi.mock('../services/openFoodFactsService', () => ({
  getProductByBarcode: vi.fn().mockResolvedValue(null),
  searchCachedProductsByName: vi.fn().mockResolvedValue([]),
  searchProductsByName: vi.fn().mockResolvedValue([])
}));

const SMALL = 249; // видима висота на його телефоні з клавіатурою в перегляді
let style;
let viewport;

beforeEach(() => {
  installBrowserStubs();
  viewport = Object.assign(new EventTarget(), { height: 780, offsetTop: 0, scale: 1 });
  vi.stubGlobal('visualViewport', viewport);
  style = document.createElement('style');
  style.textContent = ['index.css', 'usability.css', 'suite.css', 'compact.css']
    .map(file => readFileSync(`src/${file}`, 'utf8').replace(/@import[^;]+;/g, '')).join('\n');
  document.head.append(style);
});
afterEach(() => { cleanup(); style.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const setKeyboard = height => act(() => {
  viewport.height = height;
  viewport.dispatchEvent(new Event('resize'));
});
const px = (element, property) => parseFloat(getComputedStyle(element)[property]) || 0;
const shown = element => getComputedStyle(element).display !== 'none';
const focus = element => act(() => element.focus());

function openSearch() {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('.scan-fab'));
  return { container, input: screen.getByLabelText('Пошук продуктів') };
}

describe('typing with the keyboard open', () => {
  it('leaves only the field and at least three results on 249 px', async () => {
    const { container, input } = openSearch();
    focus(input);
    setKeyboard(SMALL);
    fireEvent.change(input, { target: { value: 'банан' } });
    await waitFor(() => expect(container.querySelector('.search-food-item').textContent).toMatch(/банан/i));

    expect(shown(container.querySelector('.app-container > .app-header'))).toBe(false);
    expect(shown(container.querySelector('.camera-view-container > .app-header'))).toBe(false);
    expect(shown(container.querySelector('.ns-recipes'))).toBe(false);
    expect(shown(container.querySelector('.catalog-navigation'))).toBe(false);
    expect(document.documentElement.style.getPropertyValue('--visible-height')).toBe('249px');

    const field = px(container.querySelector('.search-input-wrapper'), 'height');
    const row = px(container.querySelector('.search-food-item'), 'height');
    const gap = px(container.querySelector('.search-results-list'), 'gap');
    expect(field).toBeGreaterThan(0);
    expect(row).toBeGreaterThan(40);
    expect(field + 3 * row + 2 * gap).toBeLessThanOrEqual(SMALL);
    container.querySelectorAll('.search-more').forEach(block => expect(getComputedStyle(block).order).toBe('1'));
  });

  it('has a clear way out and keeps the chosen meal and query', () => {
    const { container, input } = openSearch();
    const meal = screen.getByLabelText('Прийом їжі для додавання');
    fireEvent.change(meal, { target: { value: 'Обід' } });
    focus(input);
    expect(input.placeholder).toContain('Обід');
    fireEvent.change(input, { target: { value: 'рис' } });

    fireEvent.click(screen.getByLabelText('Вийти з пошуку'));
    expect(shown(container.querySelector('.camera-view-container > .app-header'))).toBe(true);
    expect(meal.value).toBe('Обід');
    expect(input.value).toBe('рис');
  });

  it('clears the query and keeps typing', () => {
    const { input } = openSearch();
    focus(input);
    fireEvent.change(input, { target: { value: 'рис' } });
    fireEvent.click(screen.getByLabelText('Очистити пошук'));
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
  });

  it('shows the barcode field above the keyboard', () => {
    const { container } = openSearch();
    fireEvent.click(screen.getByRole('button', { name: /Штрих-код/ }));
    const input = screen.getByLabelText('Цифри під штрихкодом');
    focus(input);
    setKeyboard(SMALL);
    expect(shown(container.querySelector('.manual-barcode-entry'))).toBe(true);
    expect(shown(container.querySelector('.camera-placeholder h3'))).toBe(false);
    expect(shown(container.querySelector('.scanner-sub-tabs'))).toBe(false);
    setKeyboard(780);
    expect(shown(container.querySelector('.camera-placeholder h3'))).toBe(true);
  });

  it('keeps weight, calories and the add button of a portion above the keyboard', async () => {
    const { container, input } = openSearch();
    fireEvent.change(input, { target: { value: 'банан' } });
    await waitFor(() => expect(container.querySelector('.search-food-item').textContent).toMatch(/банан/i));
    fireEvent.click(container.querySelector('.search-food-item'));
    const dialog = screen.getByRole('dialog');
    focus(dialog.querySelector('#portion-grams'));
    setKeyboard(SMALL);
    ['.portion-weight-control', '.portion-total', '.portion-macros', '.portion-footer .daily-add'].forEach(name => expect(shown(dialog.querySelector(name)), name).toBe(true));
    ['.portion-presets', '.portion-add-more'].forEach(name => expect(shown(dialog.querySelector(name)), name).toBe(false));
  });
});
