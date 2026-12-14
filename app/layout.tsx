import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '../src/index.css';

export const metadata: Metadata = {
  title: 'Lektura — Language Learning Through Reading',
  description: 'Learn languages through authentic texts. Import web articles, YouTube videos, or audio, track vocabulary in context, listen along, and review words with spaced repetition.',
  openGraph: {
    title: 'Lektura — Language Learning Through Reading',
    description: 'Read authentic texts, track vocabulary in context, listen along, and review words with spaced repetition.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-slate-50 text-slate-900 antialiased selection:bg-sky-200 selection:text-slate-900">
        {children}
      </body>
    </html>
  );
}