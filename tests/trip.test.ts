import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/trips/route';
import { GET } from '@/app/api/trips/[tripId]/route';
import { createCategory, createDemoTrip, createTrip } from '@/backend/trip/tripService';
import { joinTrip, leaveTrip, updateName } from '@/backend/trip/memberService';
import { deleteCategory } from '@/backend/trip/categoryService';
import { loadTrip } from '@/backend/trip/tripRepository';
import { refetchTripRate } from '@/backend/currency/exchangeRateService';
import { createExpense, updateExpense, deleteExpense, reorderExpenses } from '@/backend/expense/expenseService';
import { requestSettlement, updateTargetStatus, cancelSettlement } from '@/backend/settlement/settlementService';
import { defaultTypeOf } from '@/shared/domain';

const day = '2026-02-01';
const input = { title: '방콕', currencyCode: 'THB', startDate: day, endDate: day, myName: '민지' };
beforeEach(() => {
  vi.stubGlobal('fetch', async () => Response.json({ country: [{}, { value: '4,200' }] }));
});
afterEach(() => { vi.unstubAllGlobals(); });

async function room() {
  const { trip, memberId } = await createTrip(input);
  const expense = { caption: '점심', currency: 'THB', amount: 100, date: day, memberId, categoryId: trip.categories[0].categoryId };
  return { tripId: trip.tripId, expense, memberId };
}

it('FR-1.1 FR-2.3 여행방 생성 API와 초대 링크, 변경 없는 폴링의 204 응답', async () => {
  const response = await POST(new Request('http://localhost/api/trips', {
    method: 'POST', body: JSON.stringify(input),
  }), { params: Promise.resolve({}) });
  expect(response.status).toBe(201);
  const { trip } = await response.json();
  expect(trip).toMatchObject({ title: input.title, currencyCode: 'THB', startDate: day, endDate: day,
    members: [{ name: input.myName }] });
  expect(trip.inviteLink).toBe('/t/' + trip.tripId);
  expect(trip.categories).toHaveLength(5);
  const poll = () => GET(new Request('http://localhost/api/trips/' + trip.tripId + '?v=' + trip.version),
    { params: Promise.resolve({ tripId: trip.tripId }) });
  expect((await poll()).status).toBe(204);
  await joinTrip(trip.tripId, { name: '지수' });
  expect((await (await poll()).json()).trip.members).toHaveLength(2);
});

it.each([['{', 400], ['x'.repeat(100001), 413], ['{}', 400]] as const)('잘못된 요청 처리 #%#', async (body, status) => {
  const res = await POST(new Request('http://localhost/api/trips', { method: 'POST', body }),
    { params: Promise.resolve({}) });
  expect(res.status).toBe(status);
  expect((await res.json()).error).toBeTruthy();
});

it('FR-3.2 FR-3.6 환율 조회 실패 후 재시도로 한 번만 고정한다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(Response.json({ country: [{}, { value: '920' }] })));
  const { trip, rateError } = await createTrip({ ...input, currencyCode: 'JPY' });
  expect(rateError).toBeTruthy();
  expect(trip.fixedExchangeRate).toBeNull();
  expect((await refetchTripRate(trip.tripId)).trip.fixedExchangeRate).toBe(9.2);
  await expect(refetchTripRate(trip.tripId)).rejects.toMatchObject({ status: 409 });
});

it('FR-1.7 동일 이름 재참여, 이름 변경, 탈퇴 및 마지막 멤버 보호', async () => {
  const { tripId, memberId } = await room();
  expect((await joinTrip(tripId, { name: input.myName })).memberId).toBe(memberId);
  const guest = await joinTrip(tripId, { name: '지수' });
  await expect(updateName(tripId, guest.memberId, { name: input.myName })).rejects.toMatchObject({ status: 409 });
  await updateName(tripId, guest.memberId, { name: '유진' });
  expect((await leaveTrip(tripId, guest.memberId)).trip.members).toHaveLength(1);
  await expect(leaveTrip(tripId, memberId)).rejects.toMatchObject({ status: 409 });
});

it('FR-2.3 FR-2.4 카테고리 삭제 시 지출을 기타로 옮기고 기본 항목을 보호한다', async () => {
  const { tripId, expense } = await room();
  const { categoryId } = await createCategory(tripId, '입장료');
  await createExpense(tripId, { ...expense, categoryId });
  const { trip } = await deleteCategory(tripId, categoryId);
  expect(trip.expenses[0].categoryId).toBe(trip.categories.find(c => defaultTypeOf(c) === 'ETC')?.categoryId);
  await expect(deleteCategory(tripId, expense.categoryId)).rejects.toMatchObject({ status: 409 });
});

it.each([{ amount: 0 }, { currency: 'USD' }, { exchangeRate: -1 }, { memberId: 'unknown' },
  { categoryId: 'unknown' }, { date: 'bad' }, { caption: ' ' }])('FR-2.1 잘못된 지출 %j 저장 방지', async patch => {
  const { tripId, expense } = await room();
  await expect(createExpense(tripId, { ...expense, ...patch })).rejects.toMatchObject({ status: 400 });
  expect((await loadTrip(tripId)).expenses).toEqual([]);
});

it('FR-2.1 FR-2.2 FR-3.4 FR-3.5 FR-4.3 지출 수정 시 개별 환율 유지 및 초기화, 원화 합산과 삭제', async () => {
  const { tripId, expense } = await room();
  const { trip } = await createExpense(tripId, { ...expense, exchangeRate: 45 });
  const id = trip.expenses[0].expenseId;
  expect((await updateExpense(tripId, id, { ...expense, amount: 50 })).trip.totalExpense).toBe(2250);
  expect((await updateExpense(tripId, id, { ...expense, exchangeRate: null })).trip.totalExpense).toBe(4200);
  expect((await createExpense(tripId, { ...expense, currency: 'KRW' })).trip.totalExpense).toBe(4300);
  expect((await deleteExpense(tripId, id)).trip.totalExpense).toBe(100);
  await expect(deleteExpense(tripId, id)).rejects.toMatchObject({ status: 404 });
});

it('FR-4.1 FR-4.3 샘플 여행 지출 재정렬 및 오래된 목록 거부', async () => {
  const { trip } = await createDemoTrip();
  const ids = trip.expenses.map(e => e.expenseId).reverse();
  await reorderExpenses(trip.tripId, { ids });
  expect((await loadTrip(trip.tripId)).expenses.map(e => e.expenseId)).toEqual(ids);
  await expect(reorderExpenses(trip.tripId, { ids: ids.slice(1) })).rejects.toMatchObject({ status: 409 });
});

async function settlement() {
  const { tripId, expense, memberId } = await room();
  const guest = await joinTrip(tripId, { name: '지수' });
  const { trip } = await createExpense(tripId, expense);
  const expenseId = trip.expenses[0].expenseId;
  const targets = [memberId, guest.memberId].map(id => ({ memberId: id, amount: 2100 }));
  const body = { requesterId: memberId, expenseIds: [expenseId], targets };
  return { tripId, body, expense, expenseId };
}

it('FR-5.3 FR-5.4 분담금 불일치와 대상 중복을 거부하고 정산 기록을 남기지 않는다', async () => {
  const { tripId, body } = await settlement();
  const guest = body.targets[1];
  for (const targets of [[guest], [guest, guest], [body.targets[0]]]) {
    await expect(requestSettlement(tripId, { ...body, targets })).rejects.toMatchObject({ status: 400 });
  }
  expect((await loadTrip(tripId)).settlements).toHaveLength(0);
});

it('FR-5.1 FR-5.9 FR-5.10 중복 정산을 막고 원본 수정 후에도 요청 시점 금액을 보존한다', async () => {
  const { tripId, body, expense, expenseId } = await settlement();
  await requestSettlement(tripId, body);
  await expect(requestSettlement(tripId, body)).rejects.toMatchObject({ status: 409 });
  const { trip } = await updateExpense(tripId, expenseId, { ...expense, amount: 200 });
  expect(trip.totalExpense).toBe(8400);
  expect(trip.settlements[0]).toMatchObject({ totalAmount: 4200, selectedExpenses: [{ amount: 100, krw: 4200 }] });
});

it('FR-5.6 FR-5.7 FR-5.8 정산 완료·되돌리기·취소 후 재요청', async () => {
  const { tripId, body } = await settlement();
  const { trip } = await requestSettlement(tripId, body);
  const { settlementId, targets } = trip.settlements[0];
  expect(targets.map(t => t.status)).toEqual(['COMPLETED', 'PENDING']);
  const change = (status: string) => updateTargetStatus(tripId, settlementId, targets[1].targetId, { status });
  for (const status of ['COMPLETED', 'PENDING']) {
    await change(status);
    const saved = (await loadTrip(tripId)).settlements[0];
    expect(saved.status).toBe(status);
    expect(saved.targets.map(t => t.status)).toEqual(['COMPLETED', status]);
  }
  expect((await cancelSettlement(tripId, settlementId)).trip.expenses[0].isSettled).toBe(false);
  await expect(change('COMPLETED')).rejects.toMatchObject({ status: 409 });
  expect((await requestSettlement(tripId, body)).trip.settlements).toHaveLength(2);
});

it('FR-3.1 FR-3.2 선택한 국가의 환율 조회 요청과 최초 고정값을 확인한다', async () => {
  const lookup = vi.fn().mockResolvedValue(Response.json({ country: [{}, { value: '135,000' }] }));
  vi.stubGlobal('fetch', lookup);
  const { trip } = await createTrip({ ...input, currencyCode: 'USD' });
  const url = new URL(lookup.mock.calls[0][0]);
  expect(url.hostname).toBe('m.search.naver.com');
  expect(url.searchParams.get('u3')).toBe('USD');
  expect(url.searchParams.get('u4')).toBe('KRW');
  expect(trip.fixedExchangeRate).toBe(1350);
  await expect(refetchTripRate(trip.tripId)).rejects.toMatchObject({ status: 409 });
  expect((await loadTrip(trip.tripId)).fixedExchangeRate).toBe(1350);
});

it('FR-5.1 FR-5.2 FR-5.3 FR-5.4 여러 통화의 지출을 합산하고 직접 지정한 금액을 보존한다', async () => {
  const { tripId, expense, body } = await settlement();
  const { trip } = await createExpense(tripId, { ...expense, caption: '버스', amount: 800, currency: 'KRW' });
  const targets = body.targets.map((t, i) => ({ ...t, amount: i ? 3000 : 2000 }));
  const expenseIds = trip.expenses.map(e => e.expenseId);
  await requestSettlement(tripId, { ...body, expenseIds, targets });
  const saved = (await loadTrip(tripId)).settlements[0];
  expect(saved).toMatchObject({ requesterId: body.requesterId, targets, totalAmount: 5000 });
  expect(saved.selectedExpenses.map(e => e.krw)).toEqual([800, 4200]);
});

it.each([
  ['선택 없음', [], 400],
  ['삭제된 지출', ['missing'], 409],
] as const)('FR-5.1 %s 정산 거부', async (_, expenseIds, status) => {
  const { tripId, body } = await settlement();
  await expect(requestSettlement(tripId, { ...body, expenseIds })).rejects.toMatchObject({ status });
});

it.each([-1, 0.5])('FR-5.4 잘못된 분담 금액 %s원 거부', async amount => {
  const { tripId, body } = await settlement();
  const targets = body.targets.map((t, i) => ({ ...t, amount: i ? 4200 - amount : amount }));
  await expect(requestSettlement(tripId, { ...body, targets })).rejects.toThrow('분담 금액이 올바르지');
});

it('FR-5.7 수취인 직접 변경과 대상별 취소 거부', async () => {
  const { tripId, body } = await settlement();
  const { trip } = await requestSettlement(tripId, body);
  const { settlementId, targets } = trip.settlements[0];
  await expect(updateTargetStatus(tripId, settlementId, targets[0].targetId, { status: 'PENDING' }))
    .rejects.toMatchObject({ status: 400 });
  await expect(updateTargetStatus(tripId, settlementId, targets[1].targetId, { status: 'CANCELLED' }))
    .rejects.toMatchObject({ status: 400 });
});

it('FR-2.4 중복 카테고리 등록과 반복 삭제 거부', async () => {
  const { tripId } = await room();
  const { categoryId } = await createCategory(tripId, '간식');
  await expect(createCategory(tripId, '간식')).rejects.toMatchObject({ status: 409 });
  await deleteCategory(tripId, categoryId);
  await expect(deleteCategory(tripId, categoryId)).rejects.toMatchObject({ status: 404 });
});

it('FR-1.7 지출 기록이 있는 멤버의 탈퇴 방지', async () => {
  const { tripId, expense, memberId } = await room();
  await joinTrip(tripId, { name: '수빈' });
  await createExpense(tripId, expense);
  await expect(leaveTrip(tripId, memberId)).rejects.toMatchObject({ status: 409 });
});

it('FR-1.3 유효하지 않은 여행방 링크는 404로 처리', async () => {
  await expect(loadTrip('invalid')).rejects.toMatchObject({ status: 404 });
});
