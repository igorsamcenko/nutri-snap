import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_GEMINI_MODEL, DEFAULT_OPENAI_MODEL, resolveGeminiModel, resolveOpenAiModel } from '../constants';
import { getGeminiText, requestGeminiContent, withModelSettings } from './geminiClient';
import { searchSmartProductsWithOpenAI } from './openaiService';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('current AI models', () => {
  it('replaces retired models saved earlier or restored from an old backup', () => {
    expect(resolveGeminiModel('gemini-2.5-flash')).toBe('gemini-3.5-flash-lite');
    expect(resolveGeminiModel('gemini-2.5-pro')).toBe('gemini-3.8-flash');
    expect(resolveGeminiModel('gemini-3.8-flash')).toBe('gemini-3.8-flash');
    expect(resolveGeminiModel(undefined)).toBe(DEFAULT_GEMINI_MODEL);
    expect(resolveOpenAiModel('gpt-4o-mini')).toBe(DEFAULT_OPENAI_MODEL);
  });

  it('uses only thinking levels that each Gemini model supports', () => {
    const payload = { generationConfig: { maxOutputTokens: 4000 } };
    expect(withModelSettings(payload, 'gemini-3.5-flash-lite').generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'minimal' });
    expect(withModelSettings(payload, 'gemini-3.8-flash').generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'low' });
    expect(payload.generationConfig.thinkingConfig).toBeUndefined();
  });

  it('changes the thinking level when falling back to another model', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('{}', { status: 404 }))
      .mockResolvedValueOnce(new Response('{"candidates":[]}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await requestGeminiContent('gemini-3.5-flash-lite', { contents: [] }, 'test');
    expect(fetchMock.mock.calls[1][0]).toContain('gemini-3.8-flash');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).generationConfig.thinkingConfig.thinkingLevel).toBe('low');
  });

  it('ignores model thoughts in the answer', () => {
    expect(getGeminiText({ candidates: [{ content: { parts: [{ text: 'думка', thought: true }, { text: '{"a":1}' }] } }] })).toBe('{"a":1}');
  });

  it('sends reasoning settings and no temperature to the OpenAI model', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ output_text: '{"products":[]}' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await searchSmartProductsWithOpenAI('сир', 'sk-test', DEFAULT_OPENAI_MODEL);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toMatchObject({ model: 'gpt-6-luna', reasoning: { effort: 'low' } });
    expect(body).not.toHaveProperty('temperature');
  });
});
