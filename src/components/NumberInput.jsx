import { useState } from 'react';
import { formatNumericDraft, isSameNumericValue, sanitizeNumericDraft } from '../utils/numberInput';

// Текстове поле з цифровою клавіатурою замість type="number":
// - поле можна повністю очистити, 0 не підставляється під час введення;
// - при фокусі весь вміст виділяється, тож нове число замінює старе;
// - кома працює як десяткова крапка.
export default function NumberInput({
  value,
  onValueChange,
  allowDecimal = true,
  preserveInvalid = false,
  keepValueWhenEmpty = false,
  onFocus,
  onBlur,
  // Атрибути type="number" для текстового поля не потрібні.
  min: _min,
  max: _max,
  step: _step,
  ...rest
}) {
  const [draft, setDraft] = useState(() => formatNumericDraft(value));
  const [syncedValue, setSyncedValue] = useState(value);

  // Значення змінилося ззовні (перерахунок, скидання): показуємо нове.
  if (!Object.is(value, syncedValue)) {
    setSyncedValue(value);
    if (!isSameNumericValue(draft, value)) setDraft(formatNumericDraft(value));
  }

  const handleChange = event => {
    const raw = event.target.value.replace(/,/g, '.');
    const next = preserveInvalid && !/^\d*(?:\.\d*)?$/.test(raw) ? raw : preserveInvalid && !allowDecimal && raw.includes('.') ? raw : sanitizeNumericDraft(raw, { allowDecimal, previous: draft });
    setDraft(next);
    if (next === '' && keepValueWhenEmpty) return;
    onValueChange?.(next);
  };

  const handleFocus = event => {
    const input = event.target;
    input.select();
    // Android Chrome інколи скидає виділення після дотику, тому повторюємо.
    requestAnimationFrame(() => {
      if (document.activeElement === input) input.select();
    });
    onFocus?.(event);
  };

  const handleBlur = event => {
    if (draft === '' && keepValueWhenEmpty) setDraft(formatNumericDraft(value));
    onBlur?.(event);
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={draft}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
    />
  );
}
