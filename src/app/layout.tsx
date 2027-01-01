import type { Metadata, Viewport } from 'next';
import { Instrument_Serif, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { GlobalCanvas } from '../components/GlobalCanvas';
import { RunTicker } from '../components/RunTicker';
import { WebVitals } from '../components/WebVitals';

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-instrument-serif',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#0E0D0B',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'Car Dissect',
  description:
    'Explore beyond the surface. Interactive 3D automotive dissection and technical reference covering structural assemblies, mechanical cutaways, and published specifications.',
  metadataBase: new URL('https://cardissect.vercel.app'),
  openGraph: {
    title: 'Car Dissect',
    description: 'Interactive 3D dissection of performance cars. Models are drawn from published dimensions, not manufacturer CAD.',
    images: [{ url: '/og/default.png', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image', images: ['/og/default.png'] },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="relative bg-background text-ivory antialiased min-h-screen">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-3 focus:py-2 focus:bg-surface focus:border focus:border-surface-active focus:text-ivory font-mono text-xs pointer-events-auto"
        >
          Skip to content
        </a>
        <GlobalCanvas />
        <RunTicker />
        <WebVitals />
        <div id="main" className="relative z-10 min-h-screen flex flex-col pointer-events-none">
          <NuqsAdapter>{children}</NuqsAdapter>
        </div>
      </body>
    </html>
  );
}
