import { readFile } from 'node:fs/promises'
import { expect, oldRecords, test, TODAY } from './app.js'

const json = (name, value) => ({
  name, mimeType: 'application/json', buffer: Buffer.from(typeof value === 'string' ? value : JSON.stringify(value))
})

test('резервна копія: файл повертає всі записи на чистий телефон', async ({ app }) => {
  const { page } = app
  await app.seed({ ...oldRecords(), nutrisnap_apikey: 'test-secret-key' })
  await app.open()
  await app.openSettings()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Зберегти копію' }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(/^nutrisnap_backup_\d{8}\.json$/)
  const copy = await readFile(await download.path(), 'utf8')
  expect(copy).not.toContain('test-secret-key')

  const keys = ['meals', 'water', 'weight_log', 'custom_foods', 'favorites', 'profile', 'journal'].map(name => `nutrisnap_${name}`)
  const before = {}
  for (const key of keys) before[key] = await app.read(key)

  await app.wipe()
  await app.open()
  await app.expectEaten(0)
  await app.openSettings()
  page.once('dialog', dialog => dialog.accept())
  await page.getByLabel('Відновити з файлу').setInputFiles(json('copy.json', copy))
  await expect(page.getByText(/Дані імпортовано/)).toBeVisible()

  await app.open()
  await app.expectTarget(2000)
  await app.expectEaten(450)
  const after = {}
  for (const key of keys) after[key] = await app.read(key)
  expect(after.nutrisnap_journal).toMatchObject(before.nutrisnap_journal)
  delete after.nutrisnap_journal
  delete before.nutrisnap_journal
  expect(after).toEqual(before)
})

test.describe('зіпсований файл копії', () => {
  test.use({ allowedErrors: [[/імпорту даних/], { option: true }] })

  test('не змінює наявних записів', async ({ app }) => {
    const { page } = app
    const records = oldRecords()
    await app.seed(records)
    await app.open()
    await app.openSettings()
    page.once('dialog', dialog => dialog.accept())
    await page.getByLabel('Відновити з файлу').setInputFiles(json('copy.json', '{"meals": [{"id'))
    await expect(page.getByText(/Не вдалося імпортувати дані/)).toBeVisible()
    expect(await app.read('nutrisnap_meals')).toEqual(records.nutrisnap_meals)
    await app.open()
    await app.expectEaten(450)
  })
})

test('меню з конструктора харчування: файл, план на сьогодні й запис у щоденник', async ({ app }) => {
  const { page } = app
  // Дні меню йдуть від понеділка. Середа має власну порцію, щоб помилка в дні була помітна.
  const day = breakfast => [
    { id: 'b', items: [{ name: 'Вівсянка тестова', grams: breakfast, per100g: { calories: 350, protein: 12, fat: 6, carbs: 62, fiber: 8 } }] },
    { id: 'l', items: [{ name: 'Курка тестова', grams: 200, per100g: { calories: 110, protein: 23, fat: 2, carbs: 0 } }] }
  ]
  const menu = {
    format: 'nutrisnap-menu-1',
    days: [80, 80, 100, 80, 80, 80, 80].map(day),
    targets: { targetCalories: 2000, targetProtein: 150, targetFat: 60, targetCarbs: 215, targetFiber: 30 }
  }
  await app.seed()
  await app.open()
  await app.go('План')
  await page.getByLabel('Вибрати файл').setInputFiles(json('menu.json', menu))
  await page.getByRole('button', { name: 'Застосувати меню' }).click()
  await expect(page.getByText(/План · 350 ккал/)).toBeVisible()
  await page.getByRole('button', { name: /З.їв за планом/ }).first().click()
  await expect(page.getByText(/Записано · 350 ккал/)).toBeVisible()

  await app.open()
  await app.expectTarget(2000)
  await app.expectEaten(350)
  expect(await app.read('nutrisnap_meals')).toMatchObject([{ date: TODAY, category: 'Сніданок', name: 'Вівсянка тестова', weight: 100 }])

  await app.go('План')
  await page.getByRole('button', { name: 'Скасувати запис із плану' }).click()
  await app.go('Сьогодні')
  await app.expectEaten(0)
})
