import { test as base, expect } from '@playwright/test'

export { expect }

// Середа, полудень за Києвом. Годинник іде далі, але починає завжди звідси.
export const TODAY = '2027-03-10'
export const YESTERDAY = '2027-03-09'

// Сховище спільне для всіх застосунків сайту, тому поруч завжди лежить чужий запис.
const NEIGHBOUR = ['other_app_data', 'чужі дані']

const LOCAL = /^(http:\/\/127\.0\.0\.1:4173\/|data:|blob:)/

export const test = base.extend({
  // Дозволені повідомлення про помилки в консолі, якщо помилка і є предметом тесту.
  allowedErrors: [[], { option: true }],

  app: async ({ page, context, allowedErrors }, run) => {
    const problems = []
    const allowed = [/реєстрації Service Worker/, ...allowedErrors]
    page.on('pageerror', error => problems.push(`помилка на сторінці: ${error.message}`))
    page.on('console', message => {
      const text = message.text()
      if (message.type() === 'error' && !allowed.some(rule => rule.test(text))) problems.push(`консоль: ${text}`)
    })
    // Жоден запит не має піти у справжній інтернет. Потрібні відповіді тест підставляє сам.
    await context.route(url => !LOCAL.test(url.href), route => {
      problems.push(`запит назовні: ${route.request().url()}`)
      return route.abort()
    })
    await page.clock.install({ time: new Date(`${TODAY}T12:00:00+02:00`) })

    const app = {
      page,
      nav: page.getByRole('navigation', { name: 'Розділи' }),
      summary: page.getByRole('region', { name: 'Підсумок дня' }),

      // Готує сховище до запуску застосунку: рядок зберігається як є, решта як JSON.
      async seed(data = {}) {
        await page.goto('manifest.json')
        await page.evaluate(entries => {
          for (const [key, value] of entries) localStorage.setItem(key, value)
        }, [NEIGHBOUR, ...Object.entries(data).map(([key, value]) => [
          key, typeof value === 'string' ? value : JSON.stringify(value)
        ])])
      },
      // Чистий телефон: прибирає лише записи NutriSnap.
      async wipe() {
        await page.goto('manifest.json')
        await page.evaluate(() => {
          for (const key of Object.keys(localStorage)) if (key.startsWith('nutrisnap_')) localStorage.removeItem(key)
        })
      },
      async open() {
        await page.goto('./')
        await expect(app.summary).toBeVisible()
      },
      go: name => app.nav.getByRole('button', { name }).click(),
      async openSettings() {
        await app.go('Профіль')
        await page.getByRole('button', { name: 'Налаштування', exact: true }).click()
      },
      raw: key => page.evaluate(name => localStorage.getItem(name), key),
      read: async key => JSON.parse(await app.raw(key)),
      async expectEaten(kcal) {
        await expect(app.summary).toContainText(new RegExp(`Спожито\\s*${spaced(kcal)}\\s*ккал`))
      },
      async expectTarget(kcal) {
        await expect(app.summary).toContainText(new RegExp(`Ціль\\s*${spaced(kcal)}\\s*ккал`))
      },
      meal: name => page.getByRole('button', { name: `Змінити порцію: ${name}`, exact: true })
    }

    await run(app)

    expect(problems, 'помилки під час роботи застосунку').toEqual([])
    await expect(page.getByText('Щось пішло не так')).toHaveCount(0)
    expect(await app.raw(NEIGHBOUR[0]), 'запис іншого застосунку').toBe(NEIGHBOUR[1])
  }
})

// 2720 на екрані може бути «2 720» із нерозривним пробілом.
const spaced = number => String(number).replace(/\B(?=(\d{3})+$)/g, '\\s?')

// Записи у форматі, який зберігали старі версії: без totals, foodSnapshot і targetsMode.
export const oldRecords = () => ({
  nutrisnap_profile: {
    weight: 70, height: 170, age: 25, gender: 'male', activityLevel: 'moderate', goal: 'maintain',
    targetCalories: 2000, targetProtein: 150, targetFat: 60, targetCarbs: 215, targetWater: 2100
  },
  nutrisnap_meals: [
    { id: 'old-1', date: TODAY, name: 'Каша тестова', category: 'Сніданок', weight: 250, calories: 300, protein: 10, fat: 8, carbs: 47 },
    { id: 'old-2', date: TODAY, name: 'Суп тестовий', category: 'Обід', weight: 300, calories: 150, protein: 8, fat: 5, carbs: 18.3 },
    { id: 'old-3', date: YESTERDAY, name: 'Риба тестова', category: 'Вечеря', weight: 200, calories: 410, protein: 40, fat: 26, carbs: 4 }
  ],
  nutrisnap_water: { [TODAY]: 750, [YESTERDAY]: 1500 },
  nutrisnap_show_water: true,
  nutrisnap_weight_log: { '2027-03-01': 70.8, [YESTERDAY]: 70 },
  nutrisnap_custom_foods: [{
    id: 'custom-old', name: 'Сирник тестовий', weight: 100, calories: 220, protein: 15, fat: 9, carbs: 20
  }],
  nutrisnap_favorites: [{
    id: 'fav-old', name: 'Сирник тестовий', weight: 100, calories: 220, protein: 15, fat: 9, carbs: 20
  }]
})
