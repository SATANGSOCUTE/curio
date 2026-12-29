import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ด่านวัดใจคำลวง 30 วิ — Curio',
  description:
    'ท้าทาย 3 คำศัพท์ลวงตาออกสอบบ่อย TGAT1 • A-Level • TOEIC ภายใน 30 วินาที ดูซิว่าข้อสอบจะหลอกคุณได้ไหม',
  openGraph: {
    title: 'ด่านวัดใจคำลวง 30 วิ — Curio',
    description:
      'ลองวัดตาแยกคำแฝดออกสอบบ่อย 3 ข้อใน 30 วินาที พร้อมเฉลยเจาะลึก',
    url: 'https://curio-two-livid.vercel.app/check',
    siteName: 'Curio',
    locale: 'th_TH',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ด่านวัดใจคำลวง 30 วิ — Curio',
    description: '3 คำศัพท์ลวงตาใน 30 วิ — ลองเล่นเลยที่ Curio',
  },
};

export default function CheckLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
