import type { Metadata } from 'next';
import AdminShell from '@/components/AdminShell';

// Yonetim sayfalari Google'da cikmasin; telefona yukleme dosyasi sadece burada
export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
  manifest: '/admin.webmanifest',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
