import { execSync } from 'node:child_process';

export const SW_BUILD_ID_PLACEHOLDER = '__NUTRISNAP_BUILD_ID__';

function readCommitSha(env) {
  if (env.GITHUB_SHA) return env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'local';
  }
}

// Дані про збірку: версія з package.json, коротший хеш коміту і час збірки.
// id змінюється з кожною збіркою, тому браузер бачить новий sw.js і підтягує оновлення.
export function createBuildInfo({ version, env = process.env, now = new Date() } = {}) {
  const commit = readCommitSha(env);
  const builtAt = now.toISOString();
  const id = `${commit}-${now.getTime().toString(36)}`;
  return { version: version || '0.0.0', commit, builtAt, id };
}

export function stampServiceWorker(source, buildId) {
  if (!source.includes(SW_BUILD_ID_PLACEHOLDER)) {
    throw new Error(`sw.js не містить ${SW_BUILD_ID_PLACEHOLDER}`);
  }
  return source.split(SW_BUILD_ID_PLACEHOLDER).join(buildId);
}
