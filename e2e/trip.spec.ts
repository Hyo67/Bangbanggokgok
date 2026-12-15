import { expect, test } from '@playwright/test';
import type { Trip } from '../shared/domain';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/rates/THB', route => route.fulfill({ json: {
    currency: { currencyRate: 45, fetchedAt: '2026-01-01T00:00:00Z' },
  } }));
  const response = await page.request.post('/api/trips/demo');
  expect(response.status()).toBe(201);
  const { trip }: { trip: Trip } = await response.json();
  await page.goto(trip.inviteLink);
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('FR-1.2 FR-1.3 FR-1.4 초대 링크 접근, 기존 참여자 선택과 링크 복사', async ({ page }) => {
  await page.getByRole('button', { name: '지효', exact: true }).click();
  await page.getByRole('button', { name: '초대 링크 복사' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
  const response = await page.request.post('/api/trips/demo');
  expect((await response.json()).trip.inviteLink).not.toBe(new URL(page.url()).pathname);
});

test('FR-1.4 새 멤버로 참여하고 다시 접속한다', async ({ page }) => {
  await page.getByPlaceholder('새 이름으로 참여').fill('하늘');
  await page.getByRole('button', { name: '참여', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('select[name=memberId] option:checked')).toHaveText('하늘 (나)');
});

test('FR-1.5 최근 여행방과 전체 여행방 목록에서 재입장한다', async ({ page }) => {
  const url = page.url();
  await page.getByRole('button', { name: '지효', exact: true }).click();
  for (const path of ['/home', '/trips']) {
    await page.goto(path);
    await page.getByRole('link', { name: /방콕 여행/ }).click();
    await expect(page).toHaveURL(url);
    await expect(page.getByLabel('항목', { exact: true })).toBeVisible();
  }
});

test('FR-1.6 FR-3.3 여행지·기간·멤버·고정 및 실시간 환율 표시', async ({ page }) => {
  await page.getByRole('button', { name: '지효', exact: true }).click();
  await page.getByRole('button', { name: '방콕 여행' }).click();
  const info = page.getByRole('dialog');
  await expect(info).toContainText('태국 · THB');
  await expect(info.locator('dd').nth(1)).toHaveText(/\d+\.\d+ .+ - \d+\.\d+/);
  for (const label of ['฿1 = 42원', '฿1 = 45원', '지효 (나)', '수민', '지영']) {
    await expect(info).toContainText(label);
  }
});

test('FR-2.5 FR-2.6 FR-3.4 FR-3.5 FR-4.7 실시간 환율 지출을 등록하고 재접속한다', async ({ page }) => {
  await page.getByRole('button', { name: '지효', exact: true }).click();
  await page.locator('.cats label').first().click();
  await page.getByLabel('항목', { exact: true }).fill('망고');
  await page.getByLabel('금액', { exact: true }).fill('100');
  await page.getByLabel('메모').fill('야시장 간식');
  await page.getByLabel('지출한 사람').selectOption({ label: '수민' });
  await page.getByLabel('날짜', { exact: true }).fill('2026-03-01');
  await page.getByRole('button', { name: '실시간 환율로' }).click();
  await expect(page.locator('.rec-form')).toContainText('45원');
  await page.getByRole('button', { name: '추가하기' }).click();
  const item = page.locator('.exp').filter({ hasText: '망고' });
  await expect(item).toContainText('4,500원');
  await page.reload();
  for (const label of ['4,500원', '수민', '야시장 간식', '실시간 45원']) await expect(item).toContainText(label);
  await expect(page.locator('.day').filter({ has: item })).toContainText(/3[월.]\s*1/);
});
