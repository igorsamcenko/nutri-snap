import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
// На GitHub збірка вже готова й перевіряється саме та, що піде на сайт.
const preview = `npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort`

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.js',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}/nutri-snap/`,
    locale: 'uk-UA',
    timezoneId: 'Europe/Kyiv',
    serviceWorkers: 'block', // інакше підміна відповідей мережі не спрацює; офлайн-тест вмикає їх сам
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: process.env.CI ? preview : `npm run build && ${preview}`,
    url: `http://127.0.0.1:${PORT}/nutri-snap/`,
    reuseExistingServer: false,
    timeout: 120_000
  }
})
