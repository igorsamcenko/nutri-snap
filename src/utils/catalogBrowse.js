import { normalizeProductSearchText as norm } from '../data/products/catalogPipeline.js';
import { getFoodSearchText } from './productSearch.js';
import { createWordMatcher } from './wordForms.js';

const GENERIC_BRANDS = new Set(['', 'типові значення', 'базовий продукт', 'домашня кухня', 'українська кухня', 'популярне', 'свіжі фрукти', 'свіжі ягоди', 'овочі', 'зелень', 'гриби', 'горіхи', 'сухофрукти', 'напій', 'спорт', 'usda', 'моя база', 'мій продукт', 'штрих код']);
const nutrients = ['calories', 'protein', 'fat', 'carbs'];
export const isPersonalFood = f => Boolean(f?.isCustom || f?.isCustomBarcode || f?.isLearned || f?.isRecent || f?.isSavedFavorite || f?.source === 'manual' || f?.dataQuality === 'manual');
const per100 = f => f?.per100g || (f?.nutritionBasis === '100g' ? f : null);
export function catalogReviewReason(food) {
  if (isPersonalFood(food)) return '';
  if (/\b(?:cat|dog|pet) food\b|корм\s+для\s+(?:кот|собак)|ласощі[^\n]{0,45}для\s+(?:кот|собак)/iu.test(food?.name || '')) return 'Не харчовий продукт для людини';
  const n = per100(food);
  if (!n || !nutrients.every(k => Number.isFinite(Number(n[k])) && Number(n[k]) >= 0)) return '';
  if (Number(n.fat) * 9 > Number(n.calories) + 30 || Number(n.protein) * 4 > Number(n.calories) + 30) return 'КБЖВ потребують звірки з етикеткою або першоджерелом';
  return '';
}
export const isCatalogBrowseSafe = f => !catalogReviewReason(f);
export const isBrandedFood = f => !GENERIC_BRANDS.has(norm(f?.brand)) && Boolean(norm(f?.brand));
const isGenericReference = f => f.source === 'ua-core' || (!isBrandedFood(f) && !f.barcode);
const similar = (a, b) => {
  const x = per100(a), y = per100(b);
  return x && y && nutrients.every(k => Math.abs(Number(x[k])-Number(y[k])) <= (k === 'calories' ? 6 : 0.5));
};
const plainApple = f => /^яблуко(?: (?:1 шт|голден|гала|фуджі|айдаред|ренет симиренка|гренні сміт|чемпіон|ред чіф|джонаголд|богемія|глостер|сезонне українське|симиренка|свіже з шкіркою))?(?: вагове)?$/u.test(norm(f.name));
const plainBanana = f => /^банан(?: 1 шт| ваговий| свіжий)?$/u.test(norm(f.name));
const nonGenericMilk = /безлактозн|рослин|коз|згущ|сух|солод|шоколад|какао|вітамін|пряжен|аромат|з цукр|збагачен/u;
// Only match a declared percentage, not arbitrary digits in a brand name/barcode.
const declaredFat = name => String(name || '').match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*%/u)?.[1]?.replace(',','.');
function plainMilkKey(f) {
  const text = norm(f.name);
  const pct = declaredFat(f.name);
  if (!pct || !/^(молоко|milk)(?:\s|$)/u.test(text) || nonGenericMilk.test(text)) return '';
  // A declared milk-fat percentage is separate from additives and other milk types.
  if (!/^(?:молоко|milk)(?: (?:коровяче|питне|пастеризоване|ультрапастеризоване|жиру|fat|pasteurized|cow|whole|lowfat|skim|\d+))*$/u.test(text)) return '';
  return `milk:${Number(pct)}`;
}
export function basicGroupKey(f) {
  if (!f || isPersonalFood(f)) return '';
  if (plainApple(f)) return 'fruit:apple';
  if (plainBanana(f)) return 'fruit:banana';
  const milkKey = plainMilkKey(f);
  if (milkKey) return milkKey;
  return `${norm(f.name)}|${f.preparationState || 'unspecified'}|${f.productType || ''}`;
}
const preferredRank = f => (f.source === 'ua-core' ? 100 : 0) + (isGenericReference(f) ? 50 : 0) + (f.dataQuality === 'typical' ? 10 : 0) - (f.weight !== 100 ? 2 : 0);
const sourceGroup = (rows, f) => {
  const key = basicGroupKey(f);
  if (!key) return;
  if (!rows.has(key)) rows.set(key, []);
  rows.get(key).push(f);
};
/** A display projection, not a destructive migration. Keep canonical source ID and nutrition. */
export function buildBasicCatalog(foods = []) {
  const groups = new Map();
  foods.filter(isCatalogBrowseSafe).filter(f => !f.barcode).forEach(f => sourceGroup(groups, f));
  const result = [];
  for (const [key, members] of groups) {
    const generic = members.filter(isGenericReference).sort((a,b) => preferredRank(b)-preferredRank(a));
    // Do not manufacture an average from unrelated branded items. If labels match and values agree,
    // use a representative only if two sources support it; otherwise leave exact brand in full search.
    const preferred = generic[0] || (members.length >= 2 && members.every(f => similar(f,members[0])) ? members[0] : null);
    if (!preferred) continue;
    const isFruit = key === 'fruit:apple' || key === 'fruit:banana';
    const isMilk = key.startsWith('milk:');
    const equivalent = isFruit ? members : members.filter(f => similar(f,preferred));
    const name = key === 'fruit:apple' ? 'Яблуко свіже' : key === 'fruit:banana' ? 'Банан свіжий' : isMilk ? `Молоко ${key.slice(5).replace('.',',')}%` : preferred.name;
    const aliases = [...new Set([...(preferred.aliases || []), ...(isFruit ? equivalent.map(f => f.name) : []), ...(isMilk ? [preferred.name] : []), ...(key === 'fruit:apple' ? ['яблуко','яблука','яблуко 1 шт'] : key === 'fruit:banana' ? ['банан','банани','банан 1 шт'] : []), ...(/^куряче філе/u.test(norm(name)) ? ['куряча грудка', norm(name).replace('куряче філе','куряча грудка')] : [])])];
    const {searchText: _oldSearchText, displayName: _oldDisplayName, supermarket: _oldStore, typicalValueSources: _oldSources, ...source} = preferred;
    void _oldSearchText; void _oldDisplayName; void _oldStore; void _oldSources;
    const representative = { ...source, name, aliases, isBrowseCanonical: true, variantCount: equivalent.length, browseGroupKey: key };
    if (isFruit || isMilk || equivalent.length > 1 || !isGenericReference(preferred)) {
      representative.brand = 'Типові значення';
      representative.sourceLabel = 'Типові значення';
      representative.dataQuality = 'typical';
      representative.warning = 'Типовий довідковий продукт, не КБЖВ конкретного бренду. За потреби звір етикетку.';
    }
    if (isFruit) {
      representative.defaultPortionGrams = key === 'fruit:apple' ? 150 : 120;
      representative.commonServingGrams = representative.defaultPortionGrams;
    }
    result.push(representative);
    // Keep distinct generic nutrition/preparation options instead of silently averaging them away.
    if (!isFruit && !isMilk) for (const f of generic.slice(1)) {
      if (!similar(f, preferred)) result.push({...f, isBrowseCanonical: true, variantCount: 1});
    }
  }
  return result.sort((a,b)=>preferredRank(b)-preferredRank(a));
}

export function explicitBrandNames(query, foods = []) {
  const value = ` ${norm(query)} `;
  if (value.trim().length < 2) return [];
  return [...new Set(foods.filter(f => isBrandedFood(f) && norm(f.brand).length >= 3 && value.includes(` ${norm(f.brand)} `)).map(f=>norm(f.brand)))];
}
export const isBrandQuery = (query,foods) => explicitBrandNames(query,foods).length>0;
export const matchesExplicitBrand = (food, brands) => !brands.length || brands.some(brand => norm(food.brand) === brand || ` ${norm(food.name)} `.includes(` ${brand} `));
const tokenCache = new WeakMap();
function searchWords(food) {
  if (tokenCache.has(food)) return tokenCache.get(food);
  const words = [...new Set(getFoodSearchText(food).split(' ').filter(Boolean))];
  tokenCache.set(food,words);
  return words;
}
const strictWords = new Set(['сир','рис','сік','чай']);
const formCache = new Map();
function formMatcher(token) {
  if (!formCache.has(token)) {
    if (formCache.size > 200) formCache.clear();
    formCache.set(token, token.length >= 4 ? createWordMatcher(token) : null);
  }
  return formCache.get(token);
}
function matchesWord(words, token) {
  if (strictWords.has(token) || /^\d+$/u.test(token)) return words.includes(token);
  // Відмінки: «гречки» знаходить «Гречка», а «огірка» — «Огірок».
  const forms = formMatcher(token);
  return words.some(w => w === token || (token.length >= 2 && w.startsWith(token)) || forms?.test(w));
}
export function matchesBrowseQuery(food, query) {
  const raw = String(query || '').trim();
  if (!raw) return true;
  if (/^\d{8,14}$/u.test(raw)) return String(food.barcode || '') === raw;
  const decimal = raw.match(/(?:^|\s)(\d+[.,]\d+)(?:\s*%)?(?=\s|$)/u);
  const percent = raw.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*%/u);
  const parameter = percent || decimal;
  let text = raw;
  if (parameter) {
    const requested = Number(parameter[1].replace(',','.'));
    const declared = declaredFat(food.name) || declaredFat(food.displayName);
    // Numeric fat requested: do not match digits elsewhere. Exact declared percent is authoritative.
    if (!declared || Number(declared) !== requested) return false;
    text = raw.replace(parameter[0],' ');
  }
  const tokens = norm(text).split(' ').filter(Boolean);
  const words = searchWords(food);
  return tokens.every(t=>matchesWord(words,t));
}

export function browseFoodLabel(food) {
  if (!String(food?.source || '').startsWith('usda')) return food;
  const name = String(food.name || '');
  if (/^apple, candied\b/i.test(name)) return {...food, displayName:'Яблуко в цукрі (цукати)'};
  if (/^apple cider\b/i.test(name)) return {...food, displayName:'Яблучний сидр'};
  // A localized generic title is unsafe for compound/processed food. Keep specific original name.
  if (food.displayName && /\b(?:candied|cider|chips|pie|cake|pudding|snack|sandwich|casserole|sauce|soup|formula|baby food|powder|concentrate|chocolate|flavored|sweetened)\b/i.test(name)) {
    return {...food, displayName:name, searchAliases:[...new Set([...(food.searchAliases||[]),food.displayName]) ]};
  }
  return food;
}
