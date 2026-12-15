// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TripProvider } from '@/frontend/trip/TripContext';
import { SheetProvider } from '@/frontend/common/overlay';
import { ExpenseHistory } from '@/frontend/expense/ExpenseHistory';
import type { Trip, SettlementStatus } from '@/shared/domain';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => { cleanup(); localStorage.clear(); });

function historyView(status?: SettlementStatus) {
  const tripId = 't';
  const date = '2026-02-01';
  const common = { tripId, date, memberId: 'a', memo: '', createdAt: date, exchangeRate: null };
  const trip: Trip = {
    tripId, title: '방콕', inviteLink: '/t/t', currencyCode: 'THB', fixedExchangeRate: 40,
    rateDate: date, rateSample: true, totalExpense: 5000, startDate: date, endDate: date, createdAt: date, version: 1,
    members: [{ tripId, name: '민지', memberId: 'a' }, { tripId, name: '지수', memberId: 'b' }],
    categories: ['식비', '교통', '숙박'].map((name, sortOrder) => ({
      name, sortOrder, categoryId: name, tripId, isDefault: true,
    })),
    expenses: [
      { ...common, expenseId: '1', categoryId: '식비', caption: '망고', amount: 100, currency: 'THB', isSettled: !!status && status !== 'CANCELLED' },
      { ...common, expenseId: '2', categoryId: '교통', caption: '버스', amount: 1000, currency: 'KRW', isSettled: false },
    ],
    settlements: [],
  };
  if (status) trip.settlements.push({
    tripId, settlementId: 's', requesterId: 'a', status, totalAmount: 4000, targets: [],
    createdAt: date, selectedExpenses: [{ ...trip.expenses[0], krw: 4000 }],
  });
  render(<TripProvider initialTrip={trip}><SheetProvider><ExpenseHistory /></SheetProvider></TripProvider>);
  return userEvent.setup();
}

it('FR-4.2 원화 주 금액과 현지 통화 보조 정보', () => {
  historyView();
  const item = screen.getByText('망고').closest('li')!;
  expect(item.querySelector('.exp-krw')?.textContent).toBe('4,000원');
  expect(item.querySelector('.exp-sub')?.textContent).toContain('฿100');
  expect(screen.getByText(/원화 결제/)).toBeTruthy();
});

it('FR-4.4 원화 합계 및 카테고리 비중', () => {
  historyView();
  for (const text of ['5,000원', '식비 80%', '교통 20%']) expect(screen.getByText(text)).toBeTruthy();
});

it('FR-4.5 필터 전환과 빈 결과 및 전체 복원', async () => {
  const user = historyView();
  const tab = (name: string) => user.click(screen.getByRole('tab', { name }));
  await tab('식비');
  expect(screen.queryByText('버스')).toBeNull();
  expect(screen.getByText('망고')).toBeTruthy();
  await tab('숙박');
  expect(screen.getByText(/이 카테고리에는/)).toBeTruthy();
  await tab('전체');
  expect(screen.getByText('버스')).toBeTruthy();
});

it.each([['PENDING', '정산 요청됨'], ['COMPLETED', '정산 완료'], ['CANCELLED', null]] as const)(
  'FR-4.6 %s 정산 배지', (status, label) => {
    historyView(status);
    const badge = screen.getByText('망고').closest('li')!.querySelector('.badge');
    expect(badge?.textContent ?? null).toBe(label);
  },
);

it('FR-5.5 정산 요청 전에 항목·수취인·분담자·금액을 확인한다', async () => {
  const user = historyView();
  for (const text of ['정산', '망고', '버스', '정산하기', '다음']) await user.click(screen.getByText(text));
  const dialog = within(screen.getByRole('dialog'));
  for (const text of ['망고', '버스', '5,000원', '지수', '정산 요청 만들기']) expect(dialog.getByText(text)).toBeTruthy();
  expect(dialog.getByText('받는 사람').closest('li')?.textContent).toContain('민지');
  expect(dialog.getAllByText('2,500원')).toHaveLength(2);
});
