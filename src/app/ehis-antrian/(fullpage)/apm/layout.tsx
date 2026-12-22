import type { Metadata } from "next";

export const metadata: Metadata = { title: "Anjungan pendaftaran mandiri" };

// Semua ukuran anjungan memakai rem, jadi cukup skala akarnya yang mengikuti layar: 1366×768,
// 1920×1080, maupun anjungan potret 1080×1920 tampil dengan proporsi yang sama. Termasuk dialog.
const SKALA = "html { font-size: clamp(87.5%, max(min(1.1vw, 1.85vh), min(1.85vw, 1.1vh)), 175%); }";

export default function ApmKioskLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="h-dvh w-full overflow-hidden print:hidden">
      <style>{SKALA}</style>
      {children}
    </div>
  );
}
