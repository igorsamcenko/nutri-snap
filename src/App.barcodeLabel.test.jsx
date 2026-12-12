// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { analyzeProductPackagingImage } from './services/geminiService';

vi.mock('./services/openFoodFactsService', () => ({
  getProductByBarcode: vi.fn().mockResolvedValue(null),
  searchCachedProductsByName: vi.fn().mockResolvedValue([]),
  searchProductsByName: vi.fn().mockResolvedValue([])
}));

vi.mock('./services/geminiService', async importOriginal => ({
  ...(await importOriginal()),
  analyzeProductPackagingImage: vi.fn()
}));

const BARCODE = '2999300000019';

beforeEach(() => {
  vi.clearAllMocks();
  const values = new Map([
    ['nutrisnap_scanmode', 'gemini'],
    ['nutrisnap_apikey', 'test-gemini-key']
  ]);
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
  const track = { stop: vi.fn() };
  vi.stubGlobal('navigator', {
    ...navigator,
    mediaDevices: {
      getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [track], getVideoTracks: () => [track] })
    }
  });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function openBarcodeNotFoundForm(container) {
  fireEvent.click(container.querySelector('.scan-fab'));
  fireEvent.click(screen.getByRole('button', { name: /Штрих-код/ }));
  await new Promise(resolve => setTimeout(resolve, 400));
  fireEvent.click(screen.getByRole('button', { name: /Увімкнути камеру/ }));
  const barcodeInput = await screen.findByPlaceholderText('Штрих-код (EAN) вручну');
  fireEvent.change(barcodeInput, { target: { value: BARCODE } });
  fireEvent.submit(barcodeInput.closest('form'));
  fireEvent.click(await screen.findByRole('button', { name: /Ввести КБЖВ з етикетки/ }, { timeout: 10000 }));
}

describe('unknown barcode label photo', () => {
  it('fills the form from a readable label and saves the product with its barcode', async () => {
    analyzeProductPackagingImage.mockResolvedValue({
      name: 'Кукурудза цукрова Своя Лінія',
      calories: 58,
      protein: 2.2,
      fat: 0.4,
      carbs: 11.2,
      weight: 340,
      dataQuality: 'label_read',
      needsManualNutrition: false,
      warning: ''
    });
    const { container } = render(<App />);
    await openBarcodeNotFoundForm(container);

    const file = new File(['label'], 'label.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Фото таблиці харчової цінності'), { target: { files: [file] } });

    await waitFor(() => expect(screen.getByPlaceholderText('Введіть назву продукту').value).toBe('Кукурудза цукрова Своя Лінія'));
    expect(screen.getByPlaceholderText('350').value).toBe('58');
    expect(screen.getByText(/Цифри зчитано з етикетки на 100 г/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Зберегти в базу/ }));

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem('nutrisnap_custom_barcodes') || '{}')[BARCODE];
      expect(saved).toMatchObject({
        barcode: BARCODE,
        name: 'Кукурудза цукрова Своя Лінія',
        calories: 58,
        protein: 2.2,
        fat: 0.4,
        carbs: 11.2,
        dataQuality: 'label_read',
        sourceLabel: 'Моя база · з етикетки'
      });
    });
  }, 30000);

  it('keeps the form empty when the label is unreadable', async () => {
    analyzeProductPackagingImage.mockResolvedValue({
      name: 'Продукт',
      calories: null,
      protein: null,
      fat: null,
      carbs: null,
      weight: 100,
      dataQuality: 'insufficient',
      needsManualNutrition: true,
      warning: ''
    });
    const { container } = render(<App />);
    await openBarcodeNotFoundForm(container);

    const file = new File(['label'], 'label.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Фото таблиці харчової цінності'), { target: { files: [file] } });

    await waitFor(() => expect(analyzeProductPackagingImage).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: /Сфотографувати таблицю КБЖВ/ })).toBeTruthy());
    expect(screen.getByPlaceholderText('350').value).toBe('');
    expect(screen.queryByText(/Цифри зчитано з етикетки на 100 г/)).toBeNull();
  }, 30000);
});
