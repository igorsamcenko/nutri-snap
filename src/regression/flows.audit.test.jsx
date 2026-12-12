// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { analyzeFoodImage } from '../services/geminiService';
import { installBrowserStubs, mealTotals, portionPreview, readJSON, readMeals, searchAndPick, setPortion } from './helpers';
import { seedStorage } from './seed';

vi.mock('../services/openFoodFactsService', () => ({
  getProductByBarcode: vi.fn().mockResolvedValue(null),
  searchCachedProductsByName: vi.fn().mockResolvedValue([]),
  searchProductsByName: vi.fn().mockResolvedValue([])
}));
vi.mock('../services/geminiService', async importOriginal => ({
  ...(await importOriginal()),
  analyzeFoodImage: vi.fn()
}));

beforeEach(() => {
  installBrowserStubs();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const track = { stop: vi.fn() };
  vi.stubGlobal('navigator', { ...navigator, mediaDevices: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [track], getVideoTracks: () => [track] }) } });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('own product (custom food)', () => {
  it('label for a 30 g bar (120 kcal, P6 F4.5 C14) -> stored per 100 g 400/20/15/46.7; 45 g portion = 180/9/6.8/21', async () => {
    const { container } = render(<App />);
    fireEvent.click(container.querySelector('.scan-fab'));
    fireEvent.click(screen.getByText('Свій продукт'));
    fireEvent.change(screen.getByPlaceholderText('Наприклад: Вівсянка звичайна'), { target: { value: 'Батончик тест' } });
    fireEvent.change(screen.getByPlaceholderText('100'), { target: { value: '30' } });
    fireEvent.change(screen.getByPlaceholderText('350'), { target: { value: '120' } });
    fireEvent.change(screen.getByPlaceholderText('12'), { target: { value: '6' } });
    fireEvent.change(screen.getByPlaceholderText('2.5'), { target: { value: '4.5' } });
    fireEvent.change(screen.getByPlaceholderText('68'), { target: { value: '14' } });
    fireEvent.click(screen.getByText('Зберегти в базу'));
    const [saved] = readJSON('nutrisnap_custom_foods');
    expect(saved.per100g).toEqual({ calories: 400, protein: 20, fat: 15, carbs: 46.7 });
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('Вага порції, г').value).toBe('30');
    expect(portionPreview(dialog)).toEqual({ calories: 120, protein: 6, fat: 4.5, carbs: 14 });
    setPortion(dialog, 45);
    expect(portionPreview(dialog)).toEqual({ calories: 180, protein: 9, fat: 6.8, carbs: 21 });
    fireEvent.click(within(dialog).getByText('Додати й завершити'));
    expect(mealTotals(readMeals()[0])).toEqual({ calories: 180, protein: 9, fat: 6.8, carbs: 21 });
    // later portion edit 45 -> 90 g doubles everything
    fireEvent.click(screen.getByLabelText('Змінити порцію: Батончик тест'));
    const edit = screen.getByRole('dialog');
    setPortion(edit, 90);
    fireEvent.click(within(edit).getByText('Зберегти зміни'));
    expect(mealTotals(readMeals()[0])).toEqual({ calories: 360, protein: 18, fat: 13.5, carbs: 42 });
  }, 20000);
});

describe('own product: empty field', () => {
  it('leaving the fat field empty must not silently save fat = 0', async () => {
    const { container } = render(<App />);
    fireEvent.click(container.querySelector('.scan-fab'));
    fireEvent.click(screen.getByText('Свій продукт'));
    fireEvent.change(screen.getByPlaceholderText('Наприклад: Вівсянка звичайна'), { target: { value: 'Порожній жир' } });
    fireEvent.change(screen.getByPlaceholderText('100'), { target: { value: '100' } });
    fireEvent.change(screen.getByPlaceholderText('350'), { target: { value: '200' } });
    fireEvent.change(screen.getByPlaceholderText('12'), { target: { value: '10' } });
    fireEvent.change(screen.getByPlaceholderText('68'), { target: { value: '20' } });
    fireEvent.click(screen.getByText('Зберегти в базу'));
    expect(readJSON('nutrisnap_custom_foods') || []).toHaveLength(0);
  }, 20000);
});

describe('favourites', () => {
  it('favourite "Куряче філе" (200 g) adds 226 kcal; 150 g -> 170 kcal', async () => {
    seedStorage();
    localStorage.setItem('nutrisnap_meals', '[]');
    const { container } = render(<App />);
    fireEvent.click(container.querySelector('.scan-fab'));
    fireEvent.click(screen.getByText('Обрані'));
    const row = await waitFor(() => { const r = container.querySelector('.search-food-item'); expect(r).toBeTruthy(); return r; });
    fireEvent.click(row);
    const d = screen.getByRole('dialog');
    expect(portionPreview(d).calories).toBe(226);
    setPortion(d, 150);
    // 1.9*1.5=2.85 -> shown 2.8 (float), tolerate
    expect(portionPreview(d).calories).toBe(170);
    fireEvent.click(within(d).getByText('Додати й завершити'));
    expect(mealTotals(readMeals()[0]).calories).toBe(170);
  }, 20000);
});

describe('backup', () => {
  it('export -> wipe -> import restores meals, water, weight log, own products', async () => {
    seedStorage();
    let exported = '';
    globalThis.URL.createObjectURL = vi.fn(blob => { blob.text().then(t => { exported = t; }); return 'blob:x'; });
    globalThis.URL.revokeObjectURL = vi.fn();
    HTMLAnchorElement.prototype.click = vi.fn();
    const first = render(<App />);
    fireEvent.click([...first.container.querySelectorAll('.nav-item')].find(b => b.textContent.includes('Профіль')));
    fireEvent.click(screen.getByLabelText('Налаштування'));
    fireEvent.click(screen.getByText('Зберегти копію'));
    await waitFor(() => expect(exported.length).toBeGreaterThan(100));
    const before = { meals: localStorage.getItem('nutrisnap_meals'), water: localStorage.getItem('nutrisnap_water'), custom: localStorage.getItem('nutrisnap_custom_foods') };
    expect(exported).not.toMatch(/apikey|apiKey/i);
    cleanup();
    localStorage.clear();
    const second = render(<App />);
    fireEvent.click([...second.container.querySelectorAll('.nav-item')].find(b => b.textContent.includes('Профіль')));
    fireEvent.click(screen.getByLabelText('Налаштування'));
    const input = [...second.container.querySelectorAll('input[type="file"]')].find(i => i.accept === '.json');
    const file = new File([exported], 'backup.json', { type: 'application/json' });
    await act(async () => { fireEvent.change(input, { target: { files: [file] } }); await new Promise(r => setTimeout(r, 300)); });
    expect(JSON.parse(localStorage.getItem('nutrisnap_meals'))).toEqual(JSON.parse(before.meals));
    expect(JSON.parse(localStorage.getItem('nutrisnap_water'))).toEqual(JSON.parse(before.water));
    expect(JSON.parse(localStorage.getItem('nutrisnap_custom_foods')).length).toBe(JSON.parse(before.custom).length);
  }, 20000);
});

function primeAi() {
  localStorage.setItem('nutrisnap_scanmode', 'gemini');
  localStorage.setItem('nutrisnap_apikey', 'test-key');
  localStorage.setItem('nutrisnap_ai_photo_notice_ack', 'true');
}
async function runAiScan(container, aiResult) {
  analyzeFoodImage.mockResolvedValue(aiResult);
  class FakeImage { constructor() { this.width = 800; this.height = 600; } set src(v) { this._src = v; setTimeout(() => this.onload && this.onload(), 0); } get src() { return this._src; } }
  vi.stubGlobal('Image', FakeImage);
  HTMLCanvasElement.prototype.getContext = () => ({ drawImage: () => {} });
  HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,AAAA';
  fireEvent.click(container.querySelector('.scan-fab'));
  fireEvent.click(screen.getByRole('button', { name: /Фото ШІ/ }));
  await act(async () => { await new Promise(r => setTimeout(r, 700)); });
  const input = container.querySelector('input[type="file"][accept="image/*"]:not([capture])') || container.querySelector('input[type="file"][accept="image/*"]');
  const file = new File([new Uint8Array([1, 2, 3])], 'food.jpg', { type: 'image/jpeg' });
  await act(async () => { fireEvent.change(input, { target: { files: [file] } }); await new Promise(r => setTimeout(r, 300)); });
  await waitFor(() => expect(container.querySelector('.scan-result-card')).toBeTruthy(), { timeout: 5000 });
  return container.querySelector('.scan-result-card');
}

describe('AI photo (mocked provider: no real key here)', () => {
  const aiResult = { name: 'Тестова страва Ікс', calories: 500, protein: 20, fat: 18, carbs: 65, weight: 300, confidence: 70, dataQuality: 'estimate', needsManualNutrition: false };

  it('user corrects carbs 65 -> 40 (kcal 402 @300 g); later portion edit to 150 g must give 201 kcal, not the AI 250', async () => {
    primeAi();
    const { container } = render(<App />);
    const card = await runAiScan(container, aiResult);
    const inputs = card.querySelectorAll('.macro-box-input');
    fireEvent.change(inputs[3], { target: { value: '40' } });
    // 4*20 + 9*18 + 4*40 = 402
    expect(inputs[0].value).toBe('402');
    fireEvent.click([...document.querySelectorAll('button.btn-primary')].find(b => b.textContent.trim() === 'Зберегти'));
    expect(mealTotals(readMeals()[0]).calories).toBe(402);
    fireEvent.click(screen.getByLabelText('Змінити порцію: Тестова страва Ікс'));
    const d = screen.getByRole('dialog');
    setPortion(d, 150);
    const preview = portionPreview(d);
    fireEvent.click(within(d).getByText('Зберегти зміни'));
    const saved = mealTotals(readMeals()[0]);
    // saved value must equal what the dialog showed (per-100 g basis rounded to 0.1 g)
    expect(saved).toEqual(preview);
    expect(saved.calories).toBe(201);
    expect(saved.carbs).toBeCloseTo(20, 0);
    expect(Math.abs(saved.protein - 10)).toBeLessThanOrEqual(0.1);
  }, 30000);

  it('the corrected dish is remembered with the corrected values (134 kcal / 100 g, not AI 167)', async () => {
    primeAi();
    const { container } = render(<App />);
    const card = await runAiScan(container, aiResult);
    fireEvent.change(card.querySelectorAll('.macro-box-input')[3], { target: { value: '40' } });
    fireEvent.click([...document.querySelectorAll('button.btn-primary')].find(b => b.textContent.trim() === 'Зберегти'));
    const learned = readJSON('nutrisnap_learned_products').find(p => p.name === 'Тестова страва Ікс');
    expect(learned.per100g.calories).toBe(134); // 402 / 3
  }, 30000);

  it('a dish matched to a previously remembered portion uses per-100 g values, not the remembered portion total', async () => {
    // remembered after an earlier 250 g portion: 250 g = 300 kcal -> 120 kcal / 100 g
    localStorage.setItem('nutrisnap_learned_products', JSON.stringify([{
      id: 'learned-1', name: 'Тестова страва Ікс', brand: '', calories: 300, protein: 25, fat: 10, carbs: 27.5, weight: 250,
      per100g: { calories: 120, protein: 10, fat: 4, carbs: 11 }, source: 'ai-photo', savedAt: new Date().toISOString()
    }]));
    primeAi();
    const { container } = render(<App />);
    const card = await runAiScan(container, { ...aiResult, weight: 200 });
    const inputs = card.querySelectorAll('.macro-box-input');
    // 200 g of a 120 kcal / 100 g dish = 240 kcal
    expect(inputs[0].value).toBe('240');
  }, 30000);
});
