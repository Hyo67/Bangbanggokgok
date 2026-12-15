import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { ToastProvider } from '@/frontend/common/overlay';
import '@/frontend/styles/typography.css';
import '@/frontend/styles/globals.css';

// 영문·숫자용 SUIT. 한글 글리프가 없어 한글은 다음 서체인 Pretendard로 넘어간다 (src/frontend/styles/typography.md).
const latin = localFont({
  src: './fonts/BBGGLatin-Variable.woff2',
  weight: '100 900',
  variable: '--font-latin',
  display: 'swap',
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: '방방곡곡',
  description: '친구들과 함께 쓰는 여행 가계부',
  icons: { icon: { url: '/icon.svg', type: 'image/svg+xml' } },
  robots: { index: false, follow: false },
  referrer: 'strict-origin',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#FFFFFF',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className={latin.variable}>
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
