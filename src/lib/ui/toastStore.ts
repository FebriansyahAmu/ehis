// Toast global EHIS — fasad tipis di atas Sonner (primitif toast shadcn/ui). <Toaster /> dipasang
// SEKALI di root layout (src/app/layout.tsx); semua modul cukup memanggil:
//
//   toast.success("Data tersimpan", "No. RM 26060001")   // judul + pesan opsional
//
// Kenapa fasad, bukan `import { toast } from "sonner"` di tiap modul: durasi, gaya & bahasa
// seragam di satu tempat, dan pustaka bisa diganti tanpa menyentuh 120+ pemanggil. Impor
// `sonner` langsung dijaga ESLint (no-restricted-imports). Aman: judul/pesan = string (React
// meng-escape); toast hanya untuk umpan balik pelengkap — galat yang harus diperbaiki pengguna
// tetap ditampilkan di formulir/dialognya.

import { toast as sonner } from "sonner";

export type ToastType = "success" | "error" | "warning" | "info";

// Galat diberi waktu baca lebih lama. Timer berhenti saat toast disorot / tab tersembunyi.
const DURASI_MS: Record<ToastType, number> = {
  success: 4000,
  info: 4000,
  warning: 5000,
  error: 6000,
};

function tampil(type: ToastType, title: string, message?: string): string | number {
  return sonner[type](title, { description: message, duration: DURASI_MS[type] });
}

export const toast = {
  success: (title: string, message?: string) => tampil("success", title, message),
  error: (title: string, message?: string) => tampil("error", title, message),
  warning: (title: string, message?: string) => tampil("warning", title, message),
  info: (title: string, message?: string) => tampil("info", title, message),
  /** Tutup satu toast (id dari pemanggilan di atas) atau semuanya. */
  dismiss: (id?: string | number) => {
    sonner.dismiss(id);
  },
};
