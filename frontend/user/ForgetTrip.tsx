'use client';

// 없어진 여행방을 최근 목록에서 지운다. 남겨 두면 접속할 때마다 이 여행방이 다시 열린다.

import { useEffect } from 'react';
import { forgetTrip } from './userService';

export function ForgetTrip({ tripId }: { tripId: string }) {
  useEffect(() => forgetTrip(tripId), [tripId]);
  return null;
}
