// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import NumberInput from './NumberInput';

afterEach(cleanup);

function Harness({ initial = 0, keepValueWhenEmpty = false, onSpy = () => {} }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <NumberInput
        aria-label="Поле"
        value={value}
        keepValueWhenEmpty={keepValueWhenEmpty}
        onValueChange={next => { onSpy(next); setValue(Math.max(0, Number(next) || 0)); }}
      />
      <button type="button" onClick={() => setValue(300)}>Скинути</button>
      <output>{String(value)}</output>
    </>
  );
}

describe('NumberInput', () => {
  it('uses a numeric keyboard without a sticky zero', () => {
    render(<Harness />);
    const input = screen.getByLabelText('Поле');
    expect(input.getAttribute('inputmode')).toBe('decimal');
    expect(input.type).toBe('text');

    fireEvent.change(input, { target: { value: '05' } });
    expect(input.value).toBe('5');
    fireEvent.change(input, { target: { value: '57' } });
    expect(input.value).toBe('57');
    expect(screen.getByRole('status').textContent).toBe('57');
  });

  it('turns 0 into the typed digit when it lands on the left', () => {
    render(<Harness />);
    const input = screen.getByLabelText('Поле');
    fireEvent.change(input, { target: { value: '70' } });
    expect(input.value).toBe('7');
    expect(screen.getByRole('status').textContent).toBe('7');
  });

  it('lets the field stay empty while typing and does not write 0', () => {
    const spy = vi.fn();
    render(<Harness initial={55} keepValueWhenEmpty onSpy={spy} />);
    const input = screen.getByLabelText('Поле');

    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');
    expect(spy).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toBe('55');

    fireEvent.change(input, { target: { value: '8' } });
    fireEvent.change(input, { target: { value: '80' } });
    expect(input.value).toBe('80');
    expect(screen.getByRole('status').textContent).toBe('80');
  });

  it('restores the saved value when left empty', () => {
    render(<Harness initial={55} keepValueWhenEmpty />);
    const input = screen.getByLabelText('Поле');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(input.value).toBe('55');
  });

  it('keeps an unfinished decimal and accepts a comma', () => {
    render(<Harness initial={70} />);
    const input = screen.getByLabelText('Поле');
    fireEvent.change(input, { target: { value: '70,' } });
    expect(input.value).toBe('70.');
    fireEvent.change(input, { target: { value: '70.5' } });
    expect(input.value).toBe('70.5');
  });

  it('shows a value changed from outside', () => {
    render(<Harness initial={55} />);
    fireEvent.click(screen.getByRole('button', { name: 'Скинути' }));
    expect(screen.getByLabelText('Поле').value).toBe('300');
  });

  it('selects the whole value on focus so typing replaces it', () => {
    render(<Harness initial={0} />);
    const input = screen.getByLabelText('Поле');
    input.focus();
    fireEvent.focus(input);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(1);
  });
});
