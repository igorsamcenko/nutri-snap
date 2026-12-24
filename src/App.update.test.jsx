// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { activateAppUpdate, checkForAppUpdate } from './services/appUpdate';

vi.mock('./services/openFoodFactsService', () => ({
  getProductByBarcode: vi.fn().mockResolvedValue(null),
  searchCachedProductsByName: vi.fn().mockResolvedValue([]),
  searchProductsByName: vi.fn().mockResolvedValue([])
}));

vi.mock('./services/appUpdate', async importOriginal => ({
  ...(await importOriginal()),
  checkForAppUpdate: vi.fn(),
  activateAppUpdate: vi.fn()
}));

const openSettings = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Профіль', exact: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Налаштування' }));
};

beforeEach(() => {
  const values = new Map();
  vi.stubGlobal('localStorage', {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    clear: () => values.clear(),
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null
  });
  sessionStorage.clear();
  vi.mocked(checkForAppUpdate).mockReset();
  vi.mocked(activateAppUpdate).mockReset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('update button in settings', () => {
  it('shows the app version and says when it is already the latest', async () => {
    vi.mocked(checkForAppUpdate).mockResolvedValue({ status: 'latest' });
    render(<App />);
    openSettings();

    expect(screen.getByTestId('app-version').textContent).toMatch(/^NutriSnap v/);
    fireEvent.click(screen.getByRole('button', { name: 'Оновити' }));

    expect(await screen.findByText(/У тебе остання версія/)).toBeTruthy();
    expect(activateAppUpdate).not.toHaveBeenCalled();
  });

  it('installs a found update', async () => {
    const worker = { postMessage: vi.fn() };
    vi.mocked(checkForAppUpdate).mockResolvedValue({ status: 'update-ready', worker });
    render(<App />);
    openSettings();

    fireEvent.click(screen.getByRole('button', { name: 'Оновити' }));

    await waitFor(() => expect(activateAppUpdate).toHaveBeenCalledWith(worker));
    expect(await screen.findByText(/Знайдено нову версію/)).toBeTruthy();
  });

  it('explains when there is no internet', async () => {
    vi.mocked(checkForAppUpdate).mockResolvedValue({ status: 'offline' });
    render(<App />);
    openSettings();

    fireEvent.click(screen.getByRole('button', { name: 'Оновити' }));

    expect(await screen.findByText(/Немає інтернету/)).toBeTruthy();
  });

  it('confirms the new version after the reload', async () => {
    sessionStorage.setItem('nutrisnap_updated_from', 'some-older-build');
    render(<App />);

    expect(await screen.findByText(/Оновлено до версії/)).toBeTruthy();
    expect(sessionStorage.getItem('nutrisnap_updated_from')).toBeNull();
  });
});
