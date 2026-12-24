// Пошук розуміє відмінки («гречки» → «Гречка») і одну помилку в слові («гречька»).
// Словник не потрібен: закінчення відкидаємо в запиті, а в назві дозволяємо інше.

const ENDINGS = [
  'ього', 'ьому', 'ями', 'ами', 'ого', 'ому', 'ими', 'іми', 'ою', 'ею', 'єю',
  'ах', 'ях', 'ів', 'їв', 'ей', 'ом', 'ем', 'єм', 'ий', 'ій', 'их', 'іх', 'им', 'ім', 'ої', 'ьо',
  'а', 'я', 'у', 'ю', 'и', 'і', 'ї', 'о', 'е', 'є', 'ь', 'й'
];
const MIN_STEM_LENGTH = 3;
const MIN_TYPO_WORD_LENGTH = 5;
const CYRILLIC_WORD = /^[а-яіїєґё]+$/i;
const ENDING_PATTERN = '[а-яіїєґ]{0,3}';

export function getWordStem(word = '') {
  if (!CYRILLIC_WORD.test(word)) return word;
  const ending = ENDINGS.find(item => word.endsWith(item) && word.length - item.length >= MIN_STEM_LENGTH);
  return ending ? word.slice(0, -ending.length) : word;
}

// Випадні голосні: огірок — огірка, тунець — тунця; чергування: сік — соку, яйце — яєць.
export function getStemVariants(word = '') {
  const stem = getWordStem(word);
  const variants = new Set([stem]);
  if (!CYRILLIC_WORD.test(stem)) return [stem];

  const withoutVowel = stem.match(/^(.+[^аеиіоуюяєїь])[оеє]([кцнлр])$/);
  if (withoutVowel && withoutVowel[1].length >= 2) variants.add(withoutVowel[1] + withoutVowel[2]);

  const consonantPair = stem.match(/^(.+[^аеиіоуюяєїь])([кцнлр])$/);
  if (consonantPair) {
    variants.add(`${consonantPair[1]}о${consonantPair[2]}`);
    variants.add(`${consonantPair[1]}е${consonantPair[2]}`);
  }

  if (/^яєц/.test(stem)) variants.add(stem.replace(/^яєц/, 'яйц'));
  if (/^яйц/.test(stem)) variants.add('яєц');
  if (/^[^аеиіоуюяєї]+[оі][^аеиіоуюяєї]$/.test(stem)) {
    variants.add(stem.replace('о', 'і'));
    variants.add(stem.replace('і', 'о'));
  }
  return [...variants].filter(item => item.length >= MIN_STEM_LENGTH);
}

const escapePattern = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function createWordMatcher(word = '') {
  if (word.length < MIN_STEM_LENGTH || !CYRILLIC_WORD.test(word)) return null;
  const variants = getStemVariants(word).map(escapePattern);
  if (variants.length === 0) return null;
  return new RegExp(`^(?:${variants.join('|')})${ENDING_PATTERN}$`);
}

export function createTextMatcher(word = '') {
  const variants = word.length >= MIN_STEM_LENGTH && CYRILLIC_WORD.test(word)
    ? getStemVariants(word).map(escapePattern)
    : [];
  const forms = variants.length > 0
    ? new RegExp(`(?:^| )(?:${variants.join('|')})${ENDING_PATTERN}(?: |$)`)
    : null;
  return text => text.includes(word) || Boolean(forms?.test(text));
}

export function isOneTypoAway(left = '', right = '') {
  if (left === right) return true;
  if (Math.abs(left.length - right.length) > 1) return false;

  let start = 0;
  while (start < left.length && left[start] === right[start]) start += 1;
  let leftEnd = left.length;
  let rightEnd = right.length;
  while (leftEnd > start && rightEnd > start && left[leftEnd - 1] === right[rightEnd - 1]) {
    leftEnd -= 1;
    rightEnd -= 1;
  }

  const leftRest = left.slice(start, leftEnd);
  const rightRest = right.slice(start, rightEnd);
  if (leftRest.length <= 1 && rightRest.length <= 1) return true;
  return leftRest.length === 2 && leftRest === [...rightRest].reverse().join('');
}

// Повертає схоже слово зі словника назв або null. Коротких слів не вгадуємо.
export function correctWord(word = '', vocabulary = []) {
  if (word.length < MIN_TYPO_WORD_LENGTH || !CYRILLIC_WORD.test(word)) return null;
  const stem = getWordStem(word);
  if (stem.length < MIN_STEM_LENGTH + 1) return null;
  for (const candidate of vocabulary) {
    if (candidate[0] === word[0] && isOneTypoAway(stem, getWordStem(candidate))) return candidate;
  }
  return null;
}
