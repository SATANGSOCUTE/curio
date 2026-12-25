import type { Metadata } from 'next';
import { Fraunces, IBM_Plex_Sans_Thai, Inter } from 'next/font/google';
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${fraunces.variable} ${inter.variable} ${ibmThai.variable}`}
    >
      <body className="antialiased bg-[#F7F4EC] text-[#211D1A]">{children}</body>
    </html>
  );
}