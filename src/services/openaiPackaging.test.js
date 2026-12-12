import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../utils/imageUtils.js', async importOriginal => ({
  ...(await importOriginal()),
  downscaleImageToBase64: vi.fn(async () => 'aW1hZ2U=')
}));

const { analyzeProductPackagingImageWithOpenAI } = await import('./openaiService.js');

function mockOpenAIOutput(payload) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ output_text: JSON.stringify(payload) }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('analyzeProductPackagingImageWithOpenAI', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns per-100g label values and sends a strict packaging schema', async () => {
    const fetchMock = mockOpenAIOutput({
      name: 'Кефір 2.5% Своя Лінія',
      calories: 53,
      protein: 2.8,
      fat: 2.5,
      carbs: 4,
      weight: 900,
      ingredients: 'молоко нормалізоване, закваска',
      dataQuality: 'label_read',
      needsManualNutrition: false,
      warning: 'Звірте з етикеткою.'
    });

    const result = await analyzeProductPackagingImageWithOpenAI('data:image/jpeg;base64,aW1hZ2U=', 'sk-test', 'gpt-4o');

    expect(result).toMatchObject({
      name: 'Кефір 2.5% Своя Лінія',
      calories: 53,
      protein: 2.8,
      fat: 2.5,
      carbs: 4,
      dataQuality: 'label_read',
      needsManualNutrition: false
    });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.text.format.name).toBe('packaging_label_result');
    expect(body.text.format.strict).toBe(true);
    expect(body.text.format.schema.required).toEqual(Object.keys(body.text.format.schema.properties));
  });

  it('does not report label data when the table was unreadable', async () => {
    mockOpenAIOutput({
      name: 'Невідомий продукт',
      calories: null,
      protein: null,
      fat: null,
      carbs: null,
      weight: 100,
      ingredients: null,
      dataQuality: 'insufficient',
      needsManualNutrition: true,
      warning: 'Таблиця нечітка.'
    });

    const result = await analyzeProductPackagingImageWithOpenAI('data:image/jpeg;base64,aW1hZ2U=', 'sk-test', 'gpt-4o');

    expect(result.dataQuality).toBe('insufficient');
    expect(result.needsManualNutrition).toBe(true);
    expect(result.calories).toBeNull();
  });
});
