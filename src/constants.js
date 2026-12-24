export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_MODEL_OPTIONS = [
  { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (швидко й економно)' },
  { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (точніше, але повільніше)' }
];

export const DEFAULT_OPENAI_MODEL = 'gpt-6-luna';
export const OPENAI_MODEL_OPTIONS = [
  { value: 'gpt-6-luna', label: 'GPT-6 Luna' }
];

// Раніше збережений вибір і старі резервні копії можуть містити зняті з підтримки моделі.
const REPLACED_MODELS = {
  'gemini-2.5-pro': 'gemini-3.8-flash'
};

const resolveModel = (model, options, fallback) => {
  const current = REPLACED_MODELS[model] || model;
  return options.some(option => option.value === current) ? current : fallback;
};

export const resolveGeminiModel = model => resolveModel(model, GEMINI_MODEL_OPTIONS, DEFAULT_GEMINI_MODEL);
export const resolveOpenAiModel = model => resolveModel(model, OPENAI_MODEL_OPTIONS, DEFAULT_OPENAI_MODEL);
