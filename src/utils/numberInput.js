// Допоміжні функції для числових полів: дозволяють порожнє поле під час введення,
// приймають кому як десятковий роздільник і прибирають «липкий» нуль.

export function formatNumericDraft(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  return String(value);
}

export function sanitizeNumericDraft(raw, { allowDecimal = true, previous = '' } = {}) {
  let text = String(raw ?? '').replace(/,/g, '.').replace(/[^\d.]/g, '');

  if (allowDecimal) {
    const dotIndex = text.indexOf('.');
    if (dotIndex !== -1) {
      text = text.slice(0, dotIndex + 1) + text.slice(dotIndex + 1).replace(/\./g, '');
    }
  } else {
    text = text.replace(/\./g, '');
  }

  // У полі стояв лише 0, і користувач дописав цифру зліва чи справа від нього:
  // залишаємо тільки нову цифру ("0" + "5" -> "5", а не "05" чи "50").
  if (formatNumericDraft(previous) === '0' && /^\d{2}$/.test(text) && text.includes('0')) {
    text = text.replace('0', '');
  }

  if (text.startsWith('.')) text = `0${text}`;
  return text.replace(/^0+(?=\d)/, '');
}

export function isSameNumericValue(draft, value) {
  const left = formatNumericDraft(draft).trim();
  const right = formatNumericDraft(value).trim().replace(',', '.');
  if (left === '' || right === '') return left === right;
  return Number(left) === Number(right);
}
