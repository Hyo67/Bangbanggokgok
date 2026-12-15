import Link from 'next/link';

// 여행방을 열 수 없을 때의 안내 화면
export function Notice({ message }: { message: string }) {
  return (
    <div className="notice">
      <p>{message}</p>
      <Link className="btn primary" href="/home">
        첫 화면으로
      </Link>
    </div>
  );
}
