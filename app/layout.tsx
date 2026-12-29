import type { Metadata } from 'next';
import { Fraunces, IBM_Plex_Sans_Thai, Inter } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { ThemeProvider } from '@/components/ThemeProvider';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-editorial',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ui',
  display: 'swap',
});

const ibmThai = IBM_Plex_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-thai',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://curio-two-livid.vercel.app'),
  title: 'Curio — คลังศัพท์เชิงลึกและคำลวง TGAT1 • A-Level • TOEIC',
  description:
    'ฝึกแยกคำแฝดที่ข้อสอบชอบหลอก ถอดรหัสรากศัพท์ และทบทวนเว้นระยะ Spaced Repetition ในหน้าเดียว',
  openGraph: {
    title: 'Curio — คลังศัพท์เชิงลึก TGAT1 • A-Level • TOEIC',
    description:
      'แยกคำแฝดที่ข้อสอบชอบหลอก ถอดรหัสรากศัพท์ และฝึกควิซพร้อมออกตั๋ว Curio Ticket',
    url: 'https://curio-two-livid.vercel.app',
    siteName: 'Curio',
    locale: 'th_TH',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Curio — คลังศัพท์เชิงลึก TGAT1 • A-Level • TOEIC',
    description:
      'ฝึกแยกคำแฝดที่ข้อสอบชอบหลอก ถอดรหัสรากศัพท์ และทบทวนเว้นระยะฟรี',
  },
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('curio-theme');
    var allowed = ['amber', 'paper', 'midnight', 'blush', 'system'];
    var pref = allowed.indexOf(saved) !== -1 ? saved : 'amber';
    var resolved = pref === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'midnight' : 'amber')
      : pref;
    document.documentElement.setAttribute('data-theme', resolved);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      data-theme="amber"
      suppressHydrationWarning
      className={`${fraunces.variable} ${inter.variable} ${ibmThai.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <ThemeProvider>{children}</ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}