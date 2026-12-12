/* global __NUTRISNAP_BUILD__ */
// Оновлення застосунку: показ версії, ручна перевірка і перехід на нову версію service worker.

const FALLBACK_BUILD = { version: 'dev', commit: 'local', builtAt: null, id: 'dev' };

export const APP_BUILD = typeof __NUTRISNAP_BUILD__ !== 'undefined' && __NUTRISNAP_BUILD__
  ? __NUTRISNAP_BUILD__
  : FALLBACK_BUILD;

export const UPDATED_FROM_KEY = 'nutrisnap_updated_from';

let registrationRef = null;

export function setServiceWorkerRegistration(registration) {
  registrationRef = registration || null;
}

export function formatBuildLabel(build = APP_BUILD) {
  const parts = [`v${build.version}`];
  if (build.builtAt) {
    const date = new Date(build.builtAt);
    if (!Number.isNaN(date.getTime())) {
      parts.push(date.toLocaleString('uk-UA', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      }));
    }
  }
  if (build.commit && build.commit !== 'local') parts.push(build.commit);
  return parts.join(' · ');
}

async function getRegistration() {
  if (registrationRef) return registrationRef;
  if (typeof navigator === 'undefined' || !navigator.serviceWorker?.getRegistration) return null;
  try {
    const scope = import.meta.env?.BASE_URL || '/';
    registrationRef = (await navigator.serviceWorker.getRegistration(scope)) || null;
  } catch {
    registrationRef = null;
  }
  return registrationRef;
}

function waitForInstalled(worker, timeoutMs) {
  if (!worker) return Promise.resolve(null);
  if (worker.state === 'installed' || worker.state === 'activated') return Promise.resolve(worker);
  if (worker.state === 'redundant') return Promise.resolve(null);

  return new Promise(resolve => {
    let timer = null;
    const finish = value => {
      clearTimeout(timer);
      worker.removeEventListener?.('statechange', onChange);
      resolve(value);
    };
    const onChange = () => {
      if (worker.state === 'installed' || worker.state === 'activated') finish(worker);
      else if (worker.state === 'redundant') finish(null);
    };
    timer = setTimeout(() => finish(null), timeoutMs);
    worker.addEventListener?.('statechange', onChange);
  });
}

// Повертає { status }: 'update-ready' (з worker), 'latest', 'offline', 'unsupported' або 'error'.
export async function checkForAppUpdate({ timeoutMs = 20000 } = {}) {
  const registration = await getRegistration();
  if (!registration) return { status: 'unsupported' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { status: 'offline' };

  try {
    await registration.update();
  } catch {
    return { status: 'error' };
  }

  if (registration.waiting) return { status: 'update-ready', worker: registration.waiting };

  const installed = await waitForInstalled(registration.installing, timeoutMs);
  const worker = registration.waiting || (installed && installed.state === 'installed' ? installed : null);
  if (worker) return { status: 'update-ready', worker };

  return { status: 'latest' };
}

// Вмикає нову версію. Сторінка перезавантажиться сама (подія controllerchange у main.jsx),
// а якщо цього не сталося — перезавантажуємо вручну. Дані в localStorage та IndexedDB не чіпаються.
export function activateAppUpdate(worker, { reload = () => window.location.reload(), fallbackMs = 4000 } = {}) {
  try {
    sessionStorage.setItem(UPDATED_FROM_KEY, APP_BUILD.id);
  } catch {
    // sessionStorage може бути недоступний — це лише для повідомлення після оновлення.
  }

  if (worker?.postMessage) {
    worker.postMessage({ type: 'SKIP_WAITING' });
    setTimeout(reload, fallbackMs);
  } else {
    reload();
  }
}

// Після перезавантаження: повертає true, якщо щойно оновилися на нову збірку.
export function consumeUpdateMarker(build = APP_BUILD) {
  let previousId = null;
  try {
    previousId = sessionStorage.getItem(UPDATED_FROM_KEY);
    if (previousId !== null) sessionStorage.removeItem(UPDATED_FROM_KEY);
  } catch {
    return false;
  }
  return previousId !== null && previousId !== build.id;
}
