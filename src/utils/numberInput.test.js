import { describe, expect, it } from 'vitest';
import { formatNumericDraft, isSameNumericValue, sanitizeNumericDraft } from './numberInput';

describe('sanitizeNumericDraft', () => {
  it('allows an empty field instead of forcing 0', () => {
    expect(sanitizeNumericDraft('')).toBe('');
  });

  it('drops a lone 0 when a digit is typed on either side of it', () => {
    expect(sanitizeNumericDraft('05', { previous: '0' })).toBe('5');
    expect(sanitizeNumericDraft('50', { previous: '0' })).toBe('5');
    expect(sanitizeNumericDraft('00', { previous: '0' })).toBe('0');
    expect(sanitizeNumericDraft('0.', { previous: '0' })).toBe('0.');
  });

  it('keeps real numbers that contain zeros', () => {
    expect(sanitizeNumericDraft('50', { previous: '5' })).toBe('50');
    expect(sanitizeNumericDraft('105', { previous: '10' })).toBe('105');
    expect(sanitizeNumericDraft('0.5')).toBe('0.5');
  });

  it('removes leading zeros', () => {
    expect(sanitizeNumericDraft('0070')).toBe('70');
    expect(sanitizeNumericDraft('0157')).toBe('157');
  });

  it('accepts a comma as decimal separator and keeps one separator', () => {
    expect(sanitizeNumericDraft('70,5')).toBe('70.5');
    expect(sanitizeNumericDraft('1.2.3')).toBe('1.23');
    expect(sanitizeNumericDraft(',5')).toBe('0.5');
  });

  it('strips minus signs, letters and spaces', () => {
    expect(sanitizeNumericDraft('-12 г')).toBe('12');
  });

  it('removes the separator for whole-number fields', () => {
    expect(sanitizeNumericDraft('25.5', { allowDecimal: false })).toBe('255');
  });
});

describe('isSameNumericValue', () => {
  it('treats an unfinished decimal as the same number', () => {
    expect(isSameNumericValue('5.', 5)).toBe(true);
    expect(isSameNumericValue('', '')).toBe(true);
    expect(isSameNumericValue('', 0)).toBe(false);
    expect(isSameNumericValue('7', 70)).toBe(false);
  });
});

describe('formatNumericDraft', () => {
  it('shows nothing for missing or broken values', () => {
    expect(formatNumericDraft(undefined)).toBe('');
    expect(formatNumericDraft(Number.NaN)).toBe('');
    expect(formatNumericDraft(12.5)).toBe('12.5');
  });
});
