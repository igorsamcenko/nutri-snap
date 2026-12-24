// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import FoodPortionDialog from '../components/FoodPortionDialog';
import { normalizeFoodItem } from '../models/food';

const css = ['index.css', 'usability.css', 'suite.css', 'compact.css']
  .map(file => readFileSync(`src/${file}`, 'utf8').replace(/@import[^;]+;/g, '')).join('\n');
const compact = readFileSync('src/compact.css', 'utf8');
const token = name => parseFloat(compact.match(new RegExp(`--${name}:\\s*([\\d.]+)px`))[1]);
let style;

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
  style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
});
afterEach(() => { cleanup(); style.remove(); });

describe('phone sizes taken from the two constructors', () => {
  it('keeps one scale: readable text, no page zoom on focus, 44 px controls', () => {
    expect(token('fs-body')).toBe(15);
    expect(token('fs-input')).toBeGreaterThanOrEqual(16);
    expect(token('fs-title')).toBeLessThanOrEqual(18);
    expect(token('fs-number')).toBeLessThanOrEqual(22);
    expect(token('control')).toBe(44);
    const literal = [...compact.matchAll(/font-size:\s*([\d.]+)px(?!")/g)].map(match => Number(match[1]));
    expect(Math.min(...literal)).toBeGreaterThanOrEqual(11);
    expect(Math.max(...literal)).toBeLessThanOrEqual(26);
  });

  it('puts meal, weight and both save buttons side by side in the portion sheet', () => {
    const food = normalizeFoodItem({ name: 'Гречка суха', calories: 343, protein: 13.3, fat: 3.4, carbs: 71.5, weight: 100 });
    const { container } = render(<div className="app-container">
      <FoodPortionDialog food={food} initialWeight={100} initialCategory="Сніданок" categories={['Сніданок', 'Обід']}
        dateLabel="Сьогодні" onSave={vi.fn()} onClose={vi.fn()} onFavorite={vi.fn()} onEdit={vi.fn()} />
    </div>);
    const look = selector => getComputedStyle(container.querySelector(selector));
    expect(look('.portion-inputs').display).toBe('grid');
    expect(look('.portion-inputs').gridTemplateColumns).toContain('repeat(2');
    expect(look('.portion-footer').gridTemplateColumns).toContain('repeat(2');
    expect(look('.portion-presets').flexWrap).toBe('nowrap');
    expect(parseFloat(look('#portion-grams').fontSize)).toBeGreaterThanOrEqual(16);
    expect(screen.getByRole('button', { name: /Додати й завершити/ })).toBeTruthy();
  });

  it('shows calories, macros and the save button above the keyboard', () => {
    const food = normalizeFoodItem({ name: 'Гречка суха', calories: 343, protein: 13.3, fat: 3.4, carbs: 71.5, weight: 100 });
    document.documentElement.classList.add('keyboard-open');
    const { container } = render(<div className="app-container">
      <FoodPortionDialog food={food} initialWeight={100} initialCategory="Сніданок" dateLabel="Сьогодні" onSave={vi.fn()} onClose={vi.fn()} />
    </div>);
    const display = selector => getComputedStyle(container.querySelector(selector)).display;
    expect(display('.portion-total')).toBe('flex');
    expect(display('.portion-macros')).toBe('grid');
    expect(display('.daily-add')).not.toBe('none');
    expect(display('.portion-presets')).toBe('none');
    expect(display('.portion-secondary-actions')).toBe('none');
    document.documentElement.classList.remove('keyboard-open');
  });
});
