// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import ErrorBoundary from '../components/ErrorBoundary';
import { installBrowserStubs } from './helpers';
import { seedStorage } from './seed';

vi.mock('../services/openFoodFactsService', () => ({
  getProductByBarcode: vi.fn().mockResolvedValue(null),
  searchCachedProductsByName: vi.fn().mockResolvedValue([]),
  searchProductsByName: vi.fn().mockResolvedValue([])
}));

const TABS = [
  ['dashboard', null],
  ['plan', 'План'],
  ['analytics', 'Прогрес'],
  ['profile', 'Профіль'],
];

beforeEach(() => {
  installBrowserStubs();
  vi.spyOn(window, 'confirm').mockReturnValue(false);
  vi.spyOn(window, 'alert').mockImplementation(() => {});
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:x');
  globalThis.URL.revokeObjectURL = vi.fn();
  HTMLAnchorElement.prototype.click = vi.fn();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function goTo(container, tab) {
  if (tab === 'dashboard') return;
  if (tab === 'diary') { fireEvent.click(screen.getByLabelText('Календар')); return; }
  if (tab === 'settings') {
    fireEvent.click([...container.querySelectorAll('.nav-item')].find(b => b.textContent.includes('Профіль')));
    fireEvent.click(screen.getByLabelText('Налаштування'));
    return;
  }
  if (tab === 'scanner') { fireEvent.click(container.querySelector('.scan-fab')); return; }
  if (tab.startsWith('scanner-')) {
    fireEvent.click(container.querySelector('.scan-fab'));
    const mode = tab.split('-')[1];
    const sub = [...container.querySelectorAll('.scanner-sub-tab')].find(b => (mode === 'camera' ? /Фото|Камера/ : /Штрих/).test(b.textContent));
    fireEvent.click(sub);
    return;
  }
  if (tab === 'portion') {
    fireEvent.click(screen.getByLabelText('Змінити порцію: Вівсянка'));
    return;
  }
  const label = TABS.find(t => t[0] === tab)[1];
  const nav = [...container.querySelectorAll('.nav-item')].find(b => b.textContent.includes(label));
  fireEvent.click(nav);
}

const labelOf = b => (b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim().slice(0, 60);

describe('every button on every screen can be pressed without a crash', () => {
  for (const tab of ['dashboard', 'diary', 'plan', 'analytics', 'profile', 'settings', 'scanner', 'scanner-camera', 'scanner-barcode', 'portion']) {
    it(`screen: ${tab}`, async () => {
      seedStorage();
      const probe = render(<ErrorBoundary><App /></ErrorBoundary>);
      goTo(probe.container, tab);
      const count = probe.container.querySelectorAll('button').length;
      const labels = [...probe.container.querySelectorAll('button')].map(labelOf);
      cleanup();
      const crashes = [];
      const errorSpy = vi.spyOn(console, 'error');
      for (let i = 0; i < count; i += 1) {
        localStorage.clear();
        seedStorage();
        errorSpy.mockClear();
        const { container, unmount } = render(<ErrorBoundary><App /></ErrorBoundary>);
        goTo(container, tab);
        const btn = container.querySelectorAll('button')[i];
        if (!btn) { unmount(); continue; }
        try {
          await act(async () => { fireEvent.click(btn); await new Promise(r => setTimeout(r, 20)); });
        } catch (e) {
          crashes.push(`${labels[i]}: threw ${e.message}`);
        }
        if (screen.queryByText('Щось пішло не так')) crashes.push(`${labels[i]}: error screen`);
        const reactErrors = errorSpy.mock.calls.filter(c => String(c[0]).match(/Warning|Error|error/));
        if (reactErrors.length) crashes.push(`${labels[i]}: console.error ${String(reactErrors[0][0]).slice(0, 160)}`);
        unmount();
      }
      expect(crashes).toEqual([]);
    }, 240000);
  }
});
