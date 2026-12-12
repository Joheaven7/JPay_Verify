import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { SidebarShell } from '@/components/sidebar-shell';
import { ToastProvider } from '@/components/ui/toast';
import { I18nProvider } from '@/i18n/use-t';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const sans = Instrument_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: 'JPay Verify | Verify the payment. Release with confidence.',
  description:
    'Campus payment verification prototype for Jimma University built on Open Payments, GNAP, and Interledger. Test-network prototype, test money only.',
  metadataBase: new URL(process.env.APP_URL || 'http://localhost:3000'),
  icons: {
    icon: '/icon.png',
    apple: '/apple-icon.png',
  },
  openGraph: {
    title: 'JPay Verify',
    description: 'Verify the payment. Release with confidence.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'JPay Verify',
    description: 'Verify the payment. Release with confidence.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var c=localStorage.getItem('jpay-theme');var d=c?c==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <I18nProvider>
          <ToastProvider>
            <Suspense fallback={<div className="min-h-screen bg-[var(--bg-canvas)]" />}>
              <SidebarShell>{children}</SidebarShell>
            </Suspense>
          </ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
