'use client';

// 여행방 만들기 모달 (Trip.createTrip)

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { CURRENCIES, type Trip } from '@/shared/domain';
import { api, errorText } from '../common/api';
import { addDays, rateLabel, today } from '../common/format';
import { Icon } from '../common/Icon';
import { SheetHead, useToast } from '../common/overlay';
import { useLiveRate } from '../currency/useLiveRate';
import { markJustCreated, saveMe } from '../user/userService';

export interface Created {
  trip: Trip;
  memberId?: string;
  rateError?: string | null;
}

// 방금 만든 여행방으로 들어간다.
export function useEnterTrip() {
  const router = useRouter();
  const toast = useToast();
  return (data: Created) => {
    if (data.memberId) {
      saveMe(data.trip.tripId, data.memberId);
      markJustCreated(data.trip.tripId);
    }
    router.push(data.trip.inviteLink);
    if (data.rateError) toast(data.rateError);
  };
}

export function CreateTripSheet({ close }: { close(): void }) {
  const toast = useToast();
  const enter = useEnterTrip();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(() => ({
    title: '',
    currencyCode: CURRENCIES[0].currencyCode,
    startDate: today(),
    endDate: addDays(today(), 4),
    myName: '',
  }));
  const live = useLiveRate(form.currencyCode);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      enter((await api<Created>('POST', '/api/trips', form))!);
    } catch (err) {
      setBusy(false);
      toast(errorText(err));
    }
  }

  return (
    <>
      <SheetHead title="새 여행방" onClose={close} />
      <form className="create-form" noValidate onSubmit={create}>
        <label className="field labeled">
          <span className="field-label">여행 이름</span>
          <input name="title" placeholder="방콕 여행" maxLength={20} autoComplete="off" value={form.title} onChange={set('title')} />
        </label>
        <label className="field labeled">
          <span className="field-label">여행 국가</span>
          <select name="currencyCode" value={form.currencyCode} onChange={set('currencyCode')}>
            {CURRENCIES.map((c) => (
              <option key={c.currencyCode} value={c.currencyCode}>
                {c.nationName} · {c.currencyCode}
              </option>
            ))}
          </select>
          <Icon name="down" size={18} />
        </label>
        <div className="field-row">
          <label className="field labeled field-grow">
            <span className="field-label">시작일</span>
            <input type="date" name="startDate" value={form.startDate} onChange={set('startDate')} />
          </label>
          <label className="field labeled field-grow">
            <span className="field-label">종료일</span>
            <input type="date" name="endDate" value={form.endDate} onChange={set('endDate')} />
          </label>
        </div>
        <label className="field labeled">
          <span className="field-label">내 이름</span>
          <input name="myName" placeholder="지효" maxLength={12} autoComplete="off" value={form.myName} onChange={set('myName')} />
        </label>
        <p className="hint">
          {live.status === 'ok' ? (
            <>
              <b>지금 {rateLabel(form.currencyCode, live.rate)}</b> · 만드는 순간의 환율로 여행 내내 고정돼요.
            </>
          ) : live.status === 'loading' ? (
            '실시간 환율을 불러오는 중이에요…'
          ) : (
            '실시간 환율을 불러오지 못했어요. 만든 뒤에 다시 시도할 수 있어요.'
          )}
        </p>
        <button className="btn primary block" disabled={busy}>
          여행방 만들기
        </button>
      </form>
    </>
  );
}
