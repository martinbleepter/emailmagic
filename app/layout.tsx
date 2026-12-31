'use client';
import { useEffect } from 'react';
import './globals.css';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  return (
    <html lang="en">
      <head>
        <title>EmailPilot</title>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#2D2D34" />
      </head>
      <body className="antialiased font-poppins">{children}</body>
    </html>
  );
}
