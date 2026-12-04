'use client';

// 여행방 목록 — 이 브라우저에서 연 여행방을 최근에 연 순서로 보여 준다.

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { currencyOf } from '@/shared/domain';
import { fmtDate } from '../common/format';
import { Icon } from '../common/Icon';
import { SheetProvider, useSheet } from '../common/overlay';
import { recentTrips, type RecentTrip } from '../user/userService';
import { CreateTripSheet } from './CreateTripSheet';
import { ExitLink } from './ExitLink';

const meta = (t: RecentTrip) =>
  t.startDate && t.endDate && t.currencyCode
    ? `${fmtDate(t.startDate)} - ${fmtDate(t.endDate)} · ${currencyOf(t.currencyCode)?.nationName ?? t.currencyCode}`
    : null;

export function TripListView() {
  const [trips, setTrips] = useState<RecentTrip[] | null>(null);
  useEffect(() => setTrips(recentTrips()), []);

  return (
    <SheetProvider>
      <div className="shell">
        <main className="pane">
          <header className="rec-head">
            <div className="top-bar">
              <ExitLink />
            </div>
            <h1 className="trip-title">여행방</h1>
            {trips && trips.length > 0 && <p className="trip-dates">{trips.length}개</p>}
          </header>
          {trips &&
            (trips.length ? (
              <ul className="trip-list">
                {trips.map((t) => (
                  <li key={t.tripId}>
                    <Link href={`/t/${t.tripId}`}>
                      <div>
                        <strong>{t.title}</strong>
                        {meta(t) && <small>{meta(t)}</small>}
                      </div>
                      <Icon name="next" size={18} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyList />
            ))}
        </main>
      </div>
    </SheetProvider>
  );
}

function EmptyList() {
  const sheet = useSheet();
  return (
    <>
      <p className="empty">아직 여행방이 없어요.</p>
      <button type="button" className="btn primary block" onClick={() => sheet.open((close) => <CreateTripSheet close={close} />)}>
        여행방 만들기
      </button>
    </>
  );
}
