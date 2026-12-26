// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import { installBrowserStubs } from './helpers';

vi.mock('../services/openFoodFactsService', () => ({
  getProductByBarcode: vi.fn().mockResolvedValue(null),
  searchCachedProductsByName: vi.fn().mockResolvedValue([]),
  searchProductsByName: vi.fn().mockResolvedValue([])
}));

let style;
beforeEach(() => {
  installBrowserStubs();
  localStorage.setItem('nutrisnap_theme', 'light');
  localStorage.setItem('nutrisnap_scanmode', 'mock');
  style = document.createElement('style');
  style.textContent = ['index.css', 'usability.css', 'suite.css', 'compact.css']
    .map(file => readFileSync(`src/${file}`, 'utf8').replace(/@import[^;]+;/g, '')).join('\n');
  document.head.append(style);
});
afterEach(() => { cleanup(); style.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const brightness = element => {
  const [r, g, b] = getComputedStyle(element).color.match(/[\d.]+/g).map(Number);
  return (r * 299 + g * 587 + b * 114) / 1000;
};

describe('camera and barcode screens in the light theme', () => {
  it.each([['Фото ШІ'], ['Штрих-код']])('«%s» shows light text on the dark background', tab => {
    const { container } = render(<App />);
    expect(document.body.classList.contains('light-mode')).toBe(true);
    fireEvent.click(container.querySelector('.scan-fab'));
    fireEvent.click(screen.getByRole('button', { name: new RegExp(tab) }));

    const texts = container.querySelectorAll([
      '.camera-dark-surface .btn-secondary', '.camera-dark-surface .scanner-sub-tab:not(.active)', '.camera-placeholder h3',
      '.camera-placeholder > p', '.add-food-context > span', '.ai-photo-notice p', '.ai-photo-notice button',
      '.camera-dark-surface .barcode-input'
    ].join(','));
    expect(texts.length).toBeGreaterThan(6);
    texts.forEach(element => expect(brightness(element), element.textContent || element.className).toBeGreaterThan(180));
  });
});
