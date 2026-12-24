import { describe, expect, it } from 'vitest';
import { productCatalog } from '../data/products';
import { loadExtendedProductCatalog } from '../data/products/extendedCatalog';
import { findFoodsByQuery, isAmericanReferenceFood, rankFoodSearchResults } from '../utils/productSearch';

const { products } = await loadExtendedProductCatalog();
const all = [...productCatalog, ...products];
const local = all.filter(food => !isAmericanReferenceFood(food));
const search = query => {
  const match = findFoodsByQuery(local, query);
  return rankFoodSearchResults(match.foods, match.query, food => Number(food.searchPriority) || 0, true);
};

describe('search over the real catalogue', () => {
  it.each([
    ['банан', /^банан/i], ['рис', /^рис/i], ['яйце', /^яйце/i], ['картопля', /^картопля/i],
    ['молоко', /^молоко/i], ['сир', /^сир/i], ['огірок', /^огір/i], ['помідор', /^помідор/i],
    ['рису', /^рис/i], ['гречки', /^гречка/i], ['картоплі', /^картопля/i], ['кефіру', /^кефір/i],
    ['хліба', /^хліб/i], ['тунця', /^тунець/i], ['курячої грудки', /^куряча грудка/i],
    ['гречька', /^гречка/i], ['помидор', /^помідор/i]
  ])('«%s» starts with the expected everyday product', (query, expected) => {
    expect(search(query)[0]?.name).toMatch(expected);
  });

  it('keeps the American reference separate, but a product the user saved stays local', () => {
    const american = products.find(isAmericanReferenceFood);
    expect(american).toBeTruthy();
    expect(isAmericanReferenceFood({ ...american, isLearned: true })).toBe(false);
  });

  it('returns nothing for nonsense instead of guessing', () => {
    expect(search('абвгдежз')).toEqual([]);
  });
});
