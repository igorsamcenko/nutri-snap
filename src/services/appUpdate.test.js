// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APP_BUILD,
  UPDATED_FROM_KEY,
  activateAppUpdate,
  checkForAppUpdate,
  consumeUpdateMarker,
  formatBuildLabel,
  setServiceWorkerRegistration
} from './appUpdate';
import { createBuildInfo, stampServiceWorker } from '../../scripts/buildInfo.mjs';

function fakeWorker(state) {
  const listeners = new Set();
  return {
    state,
    postMessage: vi.fn(),
    addEventListener: (type, fn) => listeners.add(fn),
    removeEventListener: (type, fn) => listeners.delete(fn),
    setState(next) {
      this.state = next;
      listeners.forEach(fn => fn());
    }
  };
}

function fakeRegistration(overrides = {}) {
  return { waiting: null, installing: null, update: vi.fn().mockResolvedValue(undefined), ...overrides };
}

beforeEach(() => {
  sessionStorage.clear();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});

afterEach(() => {
  setServiceWorkerRegistration(null);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('checkForAppUpdate', () => {
  it('reports the latest version when the server has nothing new', async () => {
    const registration = fakeRegistration();
    setServiceWorkerRegistration(registration);

    await expect(checkForAppUpdate()).resolves.toEqual({ status: 'latest' });
    expect(registration.update).toHaveBeenCalledTimes(1);
  });

  it('returns a waiting worker that is already downloaded', async () => {
    const waiting = fakeWorker('installed');
    setServiceWorkerRegistration(fakeRegistration({ waiting }));

    await expect(checkForAppUpdate()).resolves.toEqual({ status: 'update-ready', worker: waiting });
  });

  it('waits for a freshly found version to finish installing', async () => {
    const installing = fakeWorker('installing');
    const registration = fakeRegistration();
    registration.update = vi.fn(async () => { registration.installing = installing; });
    setServiceWorkerRegistration(registration);

    const pending = checkForAppUpdate();
    await Promise.resolve();
    await Promise.resolve();
    installing.setState('installed');

    await expect(pending).resolves.toEqual({ status: 'update-ready', worker: installing });
  });

  it('treats a failed install as no update', async () => {
    const installing = fakeWorker('installing');
    const registration = fakeRegistration();
    registration.update = vi.fn(async () => { registration.installing = installing; });
    setServiceWorkerRegistration(registration);

    const pending = checkForAppUpdate();
    await Promise.resolve();
    await Promise.resolve();
    installing.setState('redundant');

    await expect(pending).resolves.toEqual({ status: 'latest' });
  });

  it('does not touch the network while offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const registration = fakeRegistration();
    setServiceWorkerRegistration(registration);

    await expect(checkForAppUpdate()).resolves.toEqual({ status: 'offline' });
    expect(registration.update).not.toHaveBeenCalled();
  });

  it('reports an error when the update check fails', async () => {
    setServiceWorkerRegistration(fakeRegistration({ update: vi.fn().mockRejectedValue(new Error('net')) }));

    await expect(checkForAppUpdate()).resolves.toEqual({ status: 'error' });
  });

  it('reports unsupported without a service worker', async () => {
    await expect(checkForAppUpdate()).resolves.toEqual({ status: 'unsupported' });
  });
});

describe('activateAppUpdate and the after-update notice', () => {
  it('asks the new worker to take over and remembers the old build', () => {
    vi.useFakeTimers();
    const worker = fakeWorker('installed');
    const reload = vi.fn();

    activateAppUpdate(worker, { reload, fallbackMs: 1000 });

    expect(worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    expect(sessionStorage.getItem(UPDATED_FROM_KEY)).toBe(APP_BUILD.id);
    expect(reload).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('reloads at once when there is no worker', () => {
    const reload = vi.fn();
    activateAppUpdate(null, { reload });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('shows the notice only when the build actually changed', () => {
    sessionStorage.setItem(UPDATED_FROM_KEY, 'old-build');
    expect(consumeUpdateMarker({ ...APP_BUILD, id: 'new-build' })).toBe(true);
    expect(sessionStorage.getItem(UPDATED_FROM_KEY)).toBeNull();

    sessionStorage.setItem(UPDATED_FROM_KEY, 'same');
    expect(consumeUpdateMarker({ ...APP_BUILD, id: 'same' })).toBe(false);
    expect(consumeUpdateMarker({ ...APP_BUILD, id: 'same' })).toBe(false);
  });
});

describe('build info', () => {
  it('formats the version, build time and commit', () => {
    const label = formatBuildLabel({ version: '1.7.1', commit: 'abc1234', builtAt: '2026-12-12T21:30:00Z', id: 'x' });
    expect(label.startsWith('v1.7.1 · ')).toBe(true);
    expect(label.endsWith(' · abc1234')).toBe(true);
    expect(formatBuildLabel({ version: 'dev', commit: 'local', builtAt: null, id: 'dev' })).toBe('vdev');
  });

  it('creates a new build id for every build', () => {
    const env = { GITHUB_SHA: 'abcdef1234567890' };
    const first = createBuildInfo({ version: '1.7.1', env, now: new Date(1000) });
    const second = createBuildInfo({ version: '1.7.1', env, now: new Date(2000) });
    expect(first.commit).toBe('abcdef1');
    expect(first.id).not.toBe(second.id);
    expect(first.builtAt).toBe(new Date(1000).toISOString());
  });

  it('stamps the build id into the service worker source', () => {
    const source = "const BUILD_ID = '__NUTRISNAP_BUILD_ID__';";
    expect(stampServiceWorker(source, 'abc-1')).toBe("const BUILD_ID = 'abc-1';");
    expect(() => stampServiceWorker('nothing here', 'abc-1')).toThrow();
  });
});
