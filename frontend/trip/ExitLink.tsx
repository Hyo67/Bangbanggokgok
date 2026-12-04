import Link from 'next/link';
import { Icon } from '../common/Icon';

// 화면 왼쪽 위의 나가기 버튼. 랜딩페이지로 간다.
export const ExitLink = () => (
  <Link className="icon-btn" href="/home" aria-label="나가기" title="나가기">
    <Icon name="exit" />
  </Link>
);
