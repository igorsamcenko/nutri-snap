import { fileURLToPath } from 'node:url'
import { expect, test } from './app.js'

// Справжнє зображення, бо застосунок зменшує фото перед надсиланням.
const PHOTO = fileURLToPath(new URL('../public/icon-512.png', import.meta.url))

test('фото страви: відповідь ШІ потрапляє у щоденник', async ({ app, context }) => {
  const { page } = app
  // 300 г дають рівні числа на 100 г, тож округлення тут не заважає.
  const requests = []
  await context.route('https://generativelanguage.googleapis.com/**', route => {
    requests.push(route.request())
    return route.fulfill({
      json: {
        candidates: [{ content: { parts: [{ text: JSON.stringify({
          name: 'Тестова страва Ікс', calories: 300, protein: 15, fat: 12, carbs: 33, weight: 300,
          nutritionBasis: 'serving', confidence: 70, ingredients: 'тестові', dataQuality: 'estimate',
          needsManualNutrition: false, warning: ''
        }) }] } }]
      }
    })
  })
  await app.seed({ nutrisnap_scanmode: 'gemini', nutrisnap_apikey: 'test-key', nutrisnap_ai_photo_notice_ack: true })
  await app.open()
  await page.getByRole('button', { name: 'Додати їжу' }).first().click()
  await page.getByRole('button', { name: 'Фото ШІ' }).click()
  await expect(page.getByRole('button', { name: 'Завантажити фото', exact: true })).toBeEnabled()
  await page.getByLabel('Завантажити фото з галереї').setInputFiles(PHOTO)

  await expect(page.getByRole('heading', { name: 'Тестова страва Ікс' })).toBeVisible()
  await page.getByRole('button', { name: 'Зберегти', exact: true }).click()
  await app.expectEaten(300)
  await app.open()
  await app.expectEaten(300)
  await expect(app.meal('Тестова страва Ікс')).toBeVisible()

  expect(requests).toHaveLength(1)
  expect(requests[0].headers()['x-goog-api-key']).toBe('test-key')
  expect(requests[0].postData()).toContain('inlineData')
})

test.describe('невідомий штрихкод', () => {
  // Застосунок сам пише в консоль, що продукту немає.
  test.use({ allowedErrors: [[/Barcode lookup error/], { option: true }] })

  test('дані з етикетки зберігаються, і наступного разу продукт знаходиться без інтернету', async ({ app, context }) => {
    const { page } = app
    let lookups = 0
    await context.route('https://world.openfoodfacts.org/**', route => {
      lookups += 1
      return route.fulfill({ json: { status: 0 } })
    })
    const scan = async () => {
      await page.getByRole('button', { name: 'Додати їжу' }).first().click()
      await page.getByRole('button', { name: 'Штрих-код' }).click()
      const code = page.locator('input[inputmode="numeric"]')
      await code.fill('2999300000019')
      await code.press('Enter')
    }
    await app.seed()
    await app.open()
    await scan()
    await page.getByRole('button', { name: 'Ввести КБЖВ з етикетки' }).click()
    const form = page.getByRole('dialog')
    await form.getByLabel('Назва продукту').fill('Батончик тестовий')
    await form.getByLabel('Вага порції').fill('50')
    await form.getByLabel('Калорії порції').fill('120')
    await form.getByLabel('Білки порції').fill('5')
    await form.getByLabel('Жири порції').fill('6')
    await form.getByLabel('Вугл. порції').fill('11.5')
    await form.getByRole('button', { name: 'Зберегти в базу' }).click()
    await page.getByRole('button', { name: 'Додати до щоденника' }).click()
    await app.expectEaten(120)

    await app.open()
    await app.expectEaten(120)
    await scan()
    await expect(page.getByRole('heading', { name: 'Батончик тестовий' })).toBeVisible()
    expect(lookups).toBe(1)
  })
})
