import { test, expect } from '@playwright/test';
test('VIDA starts, renders WebGL, moves and opens life menu', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
  await expect(
    page.getByRole('button', { name: 'Entrar en Valdavia' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Entrar en Valdavia' }).click();
  await expect(page.locator('#overlay')).toBeHidden();
  await expect(page.locator('#clock')).toContainText('Día');
  await page.keyboard.press('Tab');
  await expect(page.locator('#panelTitle')).toHaveText('Mi vida');
  await expect(
    page.getByRole('button', { name: 'Comprar comida' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Comprar comida' }).click();
  await expect(page.locator('#clock')).toContainText('Día');
  await page.keyboard.press('Tab');
  await expect(page.locator('#panel')).toBeHidden();
  const canvas = await page
    .locator('#game')
    .evaluate((el) => ({ width: el.width, height: el.height }));
  expect(canvas.width).toBeGreaterThan(200);
  expect(canvas.height).toBeGreaterThan(200);
  expect(errors).toEqual([]);
  await page.screenshot({ path: 'test-artifacts/vida-start.png' });
});

test.describe('Recorridos', () => {
  test.use({ viewport: { width: 800, height: 500 } });
  async function enter(page, x, z) {
    await page.addInitScript(
      ({ x, z }) => {
        if (!localStorage.getItem('vida-web-v1'))
          localStorage.setItem(
            'vida-web-v1',
            JSON.stringify({ position: { x, z, yaw: 0 }, quality: 'Baja' }),
          );
      },
      { x, z },
    );
    await page.goto('http://127.0.0.1:4173/?qa');
    await page.click('#start');
    await page.waitForFunction(
      () => document.querySelector('#game').dataset.frame,
    );
  }
  const read = (page) =>
    page.locator('#game').evaluate((el) => JSON.parse(el.dataset.frame));
  const saved = (page) =>
    page.evaluate(() => JSON.parse(localStorage.getItem('vida-web-v1')));
  test('Cámara, movimiento y pausa', async ({ page }) => {
    await enter(page, 0, 15);
    await page.keyboard.down('ArrowLeft');
    await expect.poll(async () => (await read(page)).yaw).toBeGreaterThan(0.05);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.down('w');
    await expect.poll(async () => (await read(page)).z).toBeLessThan(14.8);
    await page.keyboard.press('Tab');
    const old = await read(page);
    await page.waitForTimeout(350);
    expect(await read(page)).toEqual(old);
    await page.keyboard.up('w');
  });
  test('Cruzar la puerta, comprar pan y recuperar la partida', async ({
    page,
  }) => {
    await enter(page, 9, 3);
    await page.keyboard.down('w');
    await expect.poll(async () => (await read(page)).z).toBeLessThan(0.45);
    await page.keyboard.up('w');
    await page.keyboard.press('e');
    await page.getByText('Comprar pan', { exact: false }).click();
    expect((await saved(page)).cash).toBe(1725);
    await page.keyboard.press('Escape');
    await page.reload();
    await page.click('#start');
    await expect(page.locator('#prompt')).toContainText('Panadería');
    await expect(page.locator('#money')).toContainText('1.725');
  });
  test('Conversar con Ana y registrar la amistad', async ({ page }) => {
    await enter(page, -3, 3.7);
    await expect(page.locator('#prompt')).toContainText('Ana');
    await page.keyboard.press('e');
    await page.getByText('Pasar el día', { exact: false }).click();
    expect((await saved(page)).relationships.ana).toBe(15);
  });
  test('Alquilar, avanzar y estacionar', async ({ page }) => {
    page.on('dialog', (d) => d.accept());
    await enter(page, -4, 8);
    await page.keyboard.press('f');
    await expect.poll(async () => (await read(page)).driving).toBe(true);
    await page.keyboard.down('w');
    await expect.poll(async () => (await read(page)).x).toBeGreaterThan(-3);
    await page.keyboard.up('w');
    await page.keyboard.press('f');
    await expect.poll(async () => (await read(page)).driving).toBe(false);
    expect((await saved(page)).cash).toBe(1725);
  });
});
test('Orientación y guardado manual de calidad gráfica', async ({ page }) => {
  await page.goto('http://127.0.0.1:4173/');
  await page.click('#start');
  await page.keyboard.press('m');
  await page.getByRole('button', { name: /Panadería/ }).click();
  await expect(page.locator('#guide')).toContainText('Espiga');
  await page.keyboard.press('Tab');
  await page.getByLabel('Calidad gráfica').selectOption('Baja');
  await page.getByText('Guardar partida', { exact: true }).click();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('vida-web-v1')).quality,
    ),
  ).toBe('Baja');
});
