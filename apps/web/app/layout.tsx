import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { InstituteProvider } from '../context/InstituteContext';
import { ErrorBoundary } from '../components/ErrorBoundary';

export const metadata: Metadata = {
  title: 'LPF IntelliLearn | Centralized Academic Platform',
  description: 'Centralized Learning and Academic Management Platform for LPF Academy.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#7655C9',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <ErrorBoundary>
          <InstituteProvider>{children}</InstituteProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
