import { expect, oldRecords, test, TODAY } from './app.js'

test('перший запуск: анкета дає денну ціль, і вона лишається після перезапуску', async ({ app }) => {
  const { page } = app
  await app.seed()
  await app.open()
  await page.getByRole('button', { name: 'Налаштувати ціль' }).click()

  await page.getByLabel('Вага профілю, кг').fill('80')
  await page.getByLabel('Зріст профілю, см').fill('180')
  await page.getByLabel('Вік профілю').fill('35')
  await page.getByLabel('Стать для розрахунку').selectOption('male')
  await page.getByLabel('Рівень активності').selectOption('moderate')
  await page.getByRole('button', { name: 'Розрахувати цілі за профілем' }).click()

  // Міффлін — Сан Жеор: (10·80 + 6,25·180 − 5·35 + 5) · 1,55 = 2720
  await app.go('Сьогодні')
  await app.expectTarget(2720)
  await app.expectEaten(0)

  await app.open()
  await app.expectTarget(2720)
})

test('їжа: знайти, додати, змінити порцію, видалити й повернути', async ({ app }) => {
  const { page } = app
  await app.seed()
  await app.open()
  await page.getByTitle('Додати до: Обід').click()
  await page.getByLabel('Пошук продуктів').fill('яблуко')
  await page.getByRole('button', { name: /Яблуко свіже/ }).first().click()

  const portion = page.getByRole('dialog')
  await portion.getByLabel('Вага порції, г').fill('150')
  await expect(portion).toContainText(/(^|\D)78\s*ккал/) // 52 ккал · 1,5
  await portion.getByRole('button', { name: 'Додати й завершити' }).click()
  await app.expectEaten(78)

  await app.open()
  await app.expectEaten(78)
  expect(await app.read('nutrisnap_meals')).toMatchObject([{ date: TODAY, category: 'Обід', weight: 150, calories: 78 }])

  await app.meal('Яблуко свіже').click()
  await portion.getByLabel('Вага порції, г').fill('200')
  await portion.getByRole('button', { name: 'Зберегти зміни' }).click()
  await app.expectEaten(104)

  await page.getByTitle('Видалити', { exact: true }).click()
  await app.expectEaten(0)
  await page.getByRole('button', { name: 'Скасувати', exact: true }).click()
  await app.expectEaten(104)
  await app.open()
  await app.expectEaten(104)
})

test('старі записи: нова версія читає їх, рахує правильно й нічого не губить', async ({ app }) => {
  const { page } = app
  const records = oldRecords()
  await app.seed(records)
  await app.open()

  await app.expectTarget(2000)
  await app.expectEaten(450)
  await expect(page.getByText(/750 мл \/ 2100 мл/)).toBeVisible()
  await page.getByRole('button', { name: 'Попередній день' }).click()
  await expect(app.meal('Риба тестова')).toBeVisible()
  await app.expectEaten(410)

  await app.go('Прогрес')
  await expect(page.getByText('Калорії по днях')).toBeVisible()
  await app.go('Профіль')
  await expect(page.getByLabel('План калорій, ккал')).toHaveValue('2000')
  await expect(page.getByLabel('Вага профілю, кг')).toHaveValue('70')

  await app.open()
  for (const key of ['nutrisnap_meals', 'nutrisnap_water', 'nutrisnap_weight_log', 'nutrisnap_custom_foods', 'nutrisnap_favorites']) {
    expect(await app.read(key), key).toEqual(records[key])
  }
  expect(await app.read('nutrisnap_profile')).toMatchObject(records.nutrisnap_profile)
})

test.describe('пошкоджений щоденник', () => {
  test.use({ allowedErrors: [[/nutrisnap_meals/], { option: true }] })

  test('застосунок відкривається, а оригінал запису не стирається', async ({ app }) => {
    const { page } = app
    const broken = '[{"id":"old-1","name":"Каша тестова","calo'
    await app.seed({ nutrisnap_meals: broken })
    await app.open()
    expect(await app.raw('nutrisnap_meals')).toBe(broken)

    // Новий запис зберігається, а пошкоджений лишається поруч.
    await page.getByTitle('Додати до: Обід').click()
    await page.getByLabel('Пошук продуктів').fill('яблуко')
    await page.getByRole('button', { name: /Яблуко свіже/ }).first().click()
    await page.getByRole('dialog').getByLabel('Вага порції, г').fill('100')
    await page.getByRole('dialog').getByRole('button', { name: 'Додати й завершити' }).click()
    await app.expectEaten(52)
    expect(await app.raw('nutrisnap_meals_unreadable')).toBe(broken)
  })
})
