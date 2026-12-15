import { expect, it, vi, afterEach } from 'vitest';
import { calculateTotal, convertToKRW, splitAmount } from '@/shared/domain';
import { fetchRateByCode } from '@/backend/currency/exchangeRateService';

afterEach(() => { vi.unstubAllGlobals(); });

it.each([
  ['KRW', null, 50, 11],
  ['THB', 42, null, 441],
  ['THB', 42, 43, 452],
  ['THB', null, null, null],
] as const)('FR-3.5 %s 고정 환율 %s, 개별 환율 %s 적용', (currency, fixedExchangeRate, exchangeRate, expected) => {
  expect(convertToKRW({ fixedExchangeRate }, { amount: 10.5, currency, exchangeRate })).toBe(expected);
});

it.each([[10000, [3334, 3333, 3333]], [2, [1, 1, 0]], [0, [0, 0, 0]] ] as const)(
  'FR-5.4 %i원 균등 분할 시 앞사람부터 나머지를 배분한다', (total, amounts) => {
    const ids = ['a', 'b', 'c'];
    const shares = splitAmount(total, ids);
    expect(shares).toEqual(ids.map((memberId, i) => ({ memberId, amount: amounts[i] })));
    expect(calculateTotal(shares.map(({ amount }) => ({ krw: amount })))).toBe(total);
  },
);

it('FR-3.1 100단위로 조회한 소액 통화의 정밀도를 유지하고 결과를 캐시한다', async () => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json({ country: [{}, { value: '7.00' }] }));
  vi.stubGlobal('fetch', fetchMock);
  for (let i = 0; i < 2; i++) expect((await fetchRateByCode('IDR')).currencyRate).toBeCloseTo(0.07);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get('u2')).toBe('100');
});

it('비정상 환율 응답은 502로 처리한다', async () => {
  vi.stubGlobal('fetch', async () => Response.json({}));
  await expect(fetchRateByCode('THB')).rejects.toMatchObject({ status: 502 });
});

it.each([['THB', 0], ['KRW', 0], ['IDR', 10000]] as const)(
  'FR-3.5 %s 경계 금액 %i 환산', (currency, amount) => {
    expect(convertToKRW({ fixedExchangeRate: 0.07 }, { amount, currency })).toBe(amount === 0 ? 0 : 700);
  },
);
