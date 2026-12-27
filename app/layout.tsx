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
  title: 'Curio — Where Vocabulary Becomes an Experience',
  description:
    'แพลตฟอร์มเรียนรู้คำศัพท์ภาษาอังกฤษเชิงลึก คำแฝด รากศัพท์ และบริบทข้อสอบ TGAT1, A-Level และ TOEIC',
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