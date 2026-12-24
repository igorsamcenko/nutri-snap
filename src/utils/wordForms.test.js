import { describe, expect, it } from 'vitest';
import { correctWord, createTextMatcher, isOneTypoAway } from './wordForms.js';

describe('word forms in product search', () => {
  it.each([
    ['гречки', 'гречка варена'],
    ['рису', 'рис білий'],
    ['огірка', 'огірок свіжий'],
    ['тунця', 'тунець у соку'],
    ['курячої', 'куряча грудка'],
    ['соку', 'сік яблучний'],
    ['яєць', 'яйце куряче'],
    ['мигдалю', 'мигдаль']
  ])('%s finds «%s»', (word, text) => {
    expect(createTextMatcher(word)(text)).toBe(true);
  });

  it('does not match an unrelated word', () => {
    expect(createTextMatcher('гречки')('рис білий')).toBe(false);
  });

  it('corrects one typo but never guesses short words', () => {
    expect(correctWord('гречька', ['рис', 'гречка'])).toBe('гречка');
    expect(correctWord('помидор', ['помідор'])).toBe('помідор');
    expect(correctWord('рес', ['рис'])).toBeNull();
    expect(isOneTypoAway('йогрут', 'йогурт')).toBe(true);
    expect(isOneTypoAway('гречка', 'горіхи')).toBe(false);
  });
});
