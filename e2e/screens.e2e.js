import { expect, oldRecords, test } from './app.js'

for (const width of [412, 360]) {
  test(`екрани вміщаються в ширину телефона ${width}`, async ({ app }) => {
    const { page } = app
    await page.setViewportSize({ width, height: width === 360 ? 640 : 839 })
    await app.seed(oldRecords())
    await app.open()

    const fits = async screen => {
      const wide = await page.evaluate(() => [document.scrollingElement, ...document.querySelectorAll('main, dialog[open], [role="dialog"]')]
        .filter(node => node.scrollWidth > node.clientWidth + 1)
        .map(node => `${node.tagName} ${node.scrollWidth} > ${node.clientWidth}`))
      expect(wide, screen).toEqual([])
    }

    await fits('Сьогодні')
    await page.getByRole('button', { name: 'Календар' }).click()
    await expect(page.getByRole('heading', { name: /Історія/ })).toBeVisible()
    await fits('Календар')
    await app.go('План')
    await expect(page.getByRole('heading', { name: 'Мій план' })).toBeVisible()
    await fits('План')
    await app.go('Прогрес')
    await expect(page.getByText('Калорії по днях')).toBeVisible()
    await fits('Прогрес')
    await app.openSettings()
    await expect(page.getByRole('button', { name: 'Зберегти копію' })).toBeVisible()
    await fits('Налаштування')
    await app.go('Профіль')
    await expect(page.getByLabel('План калорій, ккал')).toBeVisible()
    await fits('Профіль')

    await page.getByRole('button', { name: 'Додати їжу' }).first().click()
    await page.getByRole('button', { name: 'Фото ШІ' }).click()
    await expect(page.getByRole('button', { name: 'Завантажити фото', exact: true })).toBeVisible()
    await fits('Фото ШІ')
    await page.getByRole('button', { name: 'Штрих-код' }).click()
    await expect(page.locator('input[inputmode="numeric"]')).toBeVisible()
    await fits('Штрих-код')
    await page.getByRole('button', { name: 'Пошук', exact: true }).first().click()
    await page.getByLabel('Пошук продуктів').fill('яблуко')
    await expect(page.getByRole('button', { name: /Яблуко свіже/ }).first()).toBeVisible()
    await fits('Пошук')
    await page.getByRole('button', { name: /Яблуко свіже/ }).first().click()
    await expect(page.getByRole('button', { name: 'Додати й завершити' })).toBeInViewport({ ratio: 1 })
    await fits('Порція')
  })
}

test.describe('без інтернету', () => {
  test.use({ serviceWorkers: 'allow', allowedErrors: [[/ERR_INTERNET_DISCONNECTED|ERR_FAILED/], { option: true }] })

  test('щоденник відкривається й приймає записи', async ({ app, context }) => {
    const { page } = app
    await app.seed(oldRecords())
    await app.open()
    // Після першого встановлення застосунок сам перезавантажує сторінку, тож повторюємо, доки не вгамується.
    await expect(async () => {
      await app.open()
      expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
    }).toPass()

    await context.setOffline(true)
    // Без цього тест міг би пройти, бо інтернет насправді лишився.
    expect(await page.evaluate(() => fetch('favicon.svg?net').then(() => 'є', () => 'немає'))).toBe('немає')
    await app.open()
    await app.expectEaten(450)

    await page.getByTitle('Додати до: Обід').click()
    await page.getByLabel('Пошук продуктів').fill('яблуко')
    await page.getByRole('button', { name: /Яблуко свіже/ }).first().click()
    await page.getByRole('dialog').getByLabel('Вага порції, г').fill('100')
    await page.getByRole('dialog').getByRole('button', { name: 'Додати й завершити' }).click()
    await app.open()
    await app.expectEaten(502)
  })
})
