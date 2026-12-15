'use client';

// 랜딩페이지 — 인사말, 최근 여행방, 여행방 만들기(+)와 여행방 목록 버튼

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, errorText } from '../common/api';
import { Icon } from '../common/Icon';
import { SheetProvider, useSheet, useToast } from '../common/overlay';
import { recentTrips, type RecentTrip } from '../user/userService';
import { CreateTripSheet, useEnterTrip, type Created } from './CreateTripSheet';

const STEPS = [
  ['PLAN', 'Start a trip room'],
  ['SHARE', 'Invite friends by link'],
  ['SPLIT', 'Settle up, down to the won'],
];
const SHOWN = 3;

function greeting(now: Date) {
  const h = now.getHours();
  return h < 5 ? 'Good night!' : h < 12 ? 'Good morning!' : h < 18 ? 'Good afternoon!' : 'Good evening!';
}

function startLabel(t: RecentTrip) {
  if (!t.startDate) return 'TRIP';
  const [y, m, d] = t.startDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase();
}

export function LandingView({ openRecent = false }: { openRecent?: boolean }) {
  const router = useRouter();
  // 시각과 최근 여행방은 브라우저에서만 알 수 있어, 읽기 전에는 화면을 비워 둔다.
  const [state, setState] = useState<{ now: Date; trips: RecentTrip[] } | null>(null);

  useEffect(() => {
    const trips = recentTrips();
    if (openRecent && trips.length) router.replace(`/t/${trips[0].tripId}`);
    else setState({ now: new Date(), trips });
  }, [openRecent, router]);

  if (!state) return <main className="landing" />;
  return (
    <SheetProvider>
      <Landing {...state} />
    </SheetProvider>
  );
}

function Landing({ now, trips }: { now: Date; trips: RecentTrip[] }) {
  const sheet = useSheet();
  const toast = useToast();
  const enter = useEnterTrip();
  const [busy, setBusy] = useState(false);

  async function demo() {
    setBusy(true);
    try {
      enter((await api<Created>('POST', '/api/trips/demo'))!);
    } catch (err) {
      setBusy(false);
      toast(errorText(err));
    }
  }

  return (
    <main className="landing" lang="en">
      <div className="landing-body">
        <div className="sun" aria-hidden="true" />
        <h1>
          {[greeting(now), ...(trips.length ? ['Are you planning', 'your next trip?'] : ['Where are we', 'going next?'])].map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h1>
        <ul className="agenda">
          {trips.length
            ? trips.slice(0, SHOWN).map((t) => (
                <li key={t.tripId}>
                  <Link href={`/t/${t.tripId}`}>
                    <b>{startLabel(t)}</b>
                    <span>{t.title}</span>
                  </Link>
                </li>
              ))
            : STEPS.map(([label, text]) => (
                <li key={label}>
                  <b>{label}</b>
                  <span>{text}</span>
                </li>
              ))}
        </ul>
        {!trips.length && (
          <button type="button" className="text-link" disabled={busy} onClick={demo}>
            See a sample trip
          </button>
        )}
      </div>
      <nav className="fabs" aria-label="Trips">
        <Link className="fab" href="/trips" aria-label="All trips" title="All trips">
          <Icon name="menu" />
        </Link>
        <button
          type="button"
          className="fab solid"
          aria-label="New trip"
          title="New trip"
          onClick={() => sheet.open((close) => <CreateTripSheet close={close} />)}
        >
          <Icon name="plus" />
        </button>
      </nav>
    </main>
  );
}
