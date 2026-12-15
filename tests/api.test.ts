import { expect, it } from 'vitest';
import { POST as demo } from '@/app/api/trips/demo/route';
import { GET as rate } from '@/app/api/rates/[currencyCode]/route';
import { POST as retry } from '@/app/api/trips/[tripId]/rate/route';
import { POST as join } from '@/app/api/trips/[tripId]/members/route';
import { PATCH as rename, DELETE as leave } from '@/app/api/trips/[tripId]/members/[memberId]/route';
import { POST as category } from '@/app/api/trips/[tripId]/categories/route';
import { DELETE as removeCategory } from '@/app/api/trips/[tripId]/categories/[categoryId]/route';
import { POST as add } from '@/app/api/trips/[tripId]/expenses/route';
import { PATCH as edit, DELETE as remove } from '@/app/api/trips/[tripId]/expenses/[expenseId]/route';
import { PUT as order } from '@/app/api/trips/[tripId]/expenses/order/route';
import { POST as settle } from '@/app/api/trips/[tripId]/settlements/route';
import { DELETE as cancel } from '@/app/api/trips/[tripId]/settlements/[settlementId]/route';
import { PATCH as confirm } from '@/app/api/trips/[tripId]/settlements/[settlementId]/targets/[targetId]/route';
import type { Trip } from '@/shared/domain';

function call<P>(handler: (req: Request, ctx: { params: Promise<P> }) => Promise<Response>,
  method: string, params: P, body?: unknown) {
  return handler(new Request('http://localhost/', { method, body: JSON.stringify(body) }),
    { params: Promise.resolve(params) });
}

async function sample(): Promise<Trip> {
  const response = await call(demo, 'POST', {});
  expect(response.status).toBe(201);
  return (await response.json()).trip;
}

it('지원하지 않는 통화와 이미 고정된 환율의 오류 코드', async () => {
  expect((await call(rate, 'GET', { currencyCode: 'XXX' })).status).toBe(404);
  const { tripId } = await sample();
  expect((await call(retry, 'POST', { tripId })).status).toBe(409);
});

it('FR-1.7 FR-2.4 멤버와 카테고리 추가·변경·삭제 API', async () => {
  const { tripId } = await sample();
  const { memberId } = await (await call(join, 'POST', { tripId }, { name: '테스트' })).json();
  const member = { tripId, memberId };
  const renamed = await call(rename, 'PATCH', member, { name: '새이름' });
  expect((await renamed.json()).trip.members).toContainEqual(expect.objectContaining({ memberId, name: '새이름' }));
  expect((await call(leave, 'DELETE', member)).status).toBe(200);
  const { categoryId } = await (await call(category, 'POST', { tripId }, { name: '공연' })).json();
  expect((await call(removeCategory, 'DELETE', { tripId, categoryId })).status).toBe(200);
});

it('FR-5.1 FR-5.7 지출 API에서 저장한 금액으로 정산을 완료하고 취소한다', async () => {
  const { tripId, members, categories, startDate } = await sample();
  const memberId = members[0].memberId;
  const item = { memberId, categoryId: categories[0].categoryId, date: startDate, currency: 'KRW', amount: 100, caption: '물' };
  const added = await call(add, 'POST', { tripId }, item);
  const trip: Trip = (await added.json()).trip;
  const expenseId = trip.expenses[0].expenseId;
  const ids = trip.expenses.map(e => e.expenseId).reverse();
  expect((await call(order, 'PUT', { tripId }, { ids })).status).toBe(200);
  expect((await call(edit, 'PATCH', { tripId, expenseId }, { ...item, amount: 200 })).status).toBe(200);
  const result = await call(settle, 'POST', { tripId }, {
    requesterId: memberId, expenseIds: [expenseId], targets: [{ memberId: members[1].memberId, amount: 200 }],
  });
  const { settlementId, targets } = (await result.json()).trip.settlements[0];
  const params = { tripId, settlementId };
  const done = await call(confirm, 'PATCH', { ...params, targetId: targets[0].targetId }, { status: 'COMPLETED' });
  expect((await done.json()).trip.settlements[0].status).toBe('COMPLETED');
  expect((await call(cancel, 'DELETE', params)).status).toBe(200);
  expect((await call(remove, 'DELETE', { tripId, expenseId })).status).toBe(200);
});

it.each([
  ['FR-1.1 기간 역전', { startDate: '2026-02-02', endDate: '2026-02-01' }],
  ['FR-1.1 미지원 국가', { currencyCode: 'XXX' }],
  ['FR-1.1 여행 이름 초과', { title: '가'.repeat(21) }],
])('%s 요청 거부', async (_, patch) => {
  const { POST } = await import('@/app/api/trips/route');
  const response = await call(POST, 'POST', {}, {
    title: '서울', currencyCode: 'THB', startDate: '2026-02-01', endDate: '2026-02-02', myName: '민지', ...patch,
  });
  expect(response.status).toBe(400);
});

it('FR-2.1 FR-2.3 FR-2.5 지출 등록 후 필드별 저장값 확인', async () => {
  const { tripId, members, categories, startDate } = await sample();
  const body = { caption: '기차', amount: 120, currency: 'THB', categoryId: categories[1].categoryId,
    memberId: members[1].memberId, date: startDate, memo: '왕복' };
  const response = await call(add, 'POST', { tripId }, body);
  expect(response.status).toBe(200);
  expect((await response.json()).trip.expenses[0]).toMatchObject(body);
});
