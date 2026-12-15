import { LandingView } from '@/frontend/trip/LandingView';

// 접속 주소. 이 브라우저에서 최근에 연 여행방이 있으면 바로 열고, 없으면 랜딩페이지를 보여 준다.
export default function Page() {
  return <LandingView openRecent />;
}
