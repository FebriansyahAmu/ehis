"use client"

// Toaster global EHIS = primitif toast shadcn/ui (Sonner). Dipasang SEKALI di root layout
// (src/app/layout.tsx) — modul TIDAK merender Toaster sendiri dan TIDAK mengimpor `sonner`
// langsung (dijaga ESLint); panggil `toast.success(judul, pesan)` dari "@/lib/ui/toastStore".
//
// Gaya: kartu putih netral (token --ui-*), warna hanya pada lencana ikon per jenis (emerald
// sukses · rose galat · amber peringatan · sky info) → penegasan tanpa membanjiri layar.
// Memakai `unstyled` + classNames: CSS bawaan Sonner disisipkan TANPA cascade layer sehingga
// selalu menang atas utilitas Tailwind (@layer utilities); dengan `unstyled` yang tersisa hanya
// CSS tata letak/animasi Sonner. Yang masih bertabrakan (outline:0 pada toast) ditimpa `!`.
//
// A11y: wilayah ber-label "Notifikasi" (aria-live polite — tetap diumumkan saat modal Radix
// terbuka karena aria-hidden mengecualikan [aria-live]) · tombol tutup bisa difokus, Alt+T
// melompat ke notifikasi & menahan timer (juga saat disorot kursor / tab tersembunyi) · animasi
// mati pada prefers-reduced-motion (CSS Sonner) · ukuran teks rem (ikut zoom teks 200%).

import type { ReactNode } from "react"
import { CircleCheck, Info, LoaderCircle, OctagonX, TriangleAlert, X } from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { cn } from "@/lib/ui/utils"

/** True bila target event ada di dalam Toaster. Dialog/Sheet memakainya agar menekan toast
 *  (mis. tombol tutup) tidak dianggap "klik di luar" yang menutup modal beserta isiannya. */
export function dariToaster(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("[data-sonner-toaster]") !== null
}

function Lencana({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={cn("grid size-7 place-items-center rounded-full ring-1 ring-inset [&_svg]:size-4", className)}
    >
      {children}
    </span>
  )
}

const IKON: ToasterProps["icons"] = {
  success: (
    <Lencana className="bg-emerald-50 text-emerald-600 ring-emerald-100">
      <CircleCheck />
    </Lencana>
  ),
  error: (
    <Lencana className="bg-rose-50 text-rose-600 ring-rose-100">
      <OctagonX />
    </Lencana>
  ),
  warning: (
    <Lencana className="bg-amber-50 text-amber-600 ring-amber-100">
      <TriangleAlert />
    </Lencana>
  ),
  info: (
    <Lencana className="bg-sky-50 text-sky-600 ring-sky-100">
      <Info />
    </Lencana>
  ),
  loading: (
    <Lencana className="bg-slate-50 text-slate-500 ring-slate-200">
      <LoaderCircle className="motion-safe:animate-spin" />
    </Lencana>
  ),
  close: <X aria-hidden="true" />,
}

const KELAS: NonNullable<NonNullable<ToasterProps["toastOptions"]>["classNames"]> = {
  toast: cn(
    "pointer-events-auto flex w-(--width) items-start gap-3 rounded-xl border border-border bg-popover py-3 pr-10 pl-3 font-sans text-popover-foreground shadow-lg shadow-slate-900/5",
    "focus-visible:outline-2! focus-visible:outline-offset-2 focus-visible:outline-ring!",
    // Tumpukan tertutup: isi kartu di belakang kartu depan disembunyikan (padanan aturan versi styled).
    "data-[expanded=false]:data-[front=false]:*:opacity-0",
  ),
  // Ukuran = lencana → loader `toast.loading` (absolut di tengah) tetap sejajar.
  icon: "relative grid size-7 shrink-0 place-items-center",
  content: "flex min-w-0 flex-1 flex-col gap-0.5 pt-1",
  title: "text-[0.8125rem] leading-5 font-semibold text-slate-900",
  description: "text-xs leading-snug text-slate-500",
  closeButton: cn(
    "absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 [&_svg]:size-3.5",
    "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
    // Layar sentuh: area tekan diperluas ke 44 px tanpa memperbesar tombol.
    "pointer-coarse:before:absolute pointer-coarse:before:-inset-2.5",
  ),
  actionButton:
    "h-6 shrink-0 self-center rounded-md bg-slate-900 px-2 text-xs font-medium text-white hover:bg-slate-800",
  cancelButton:
    "h-6 shrink-0 self-center rounded-md bg-slate-100 px-2 text-xs font-medium text-slate-700 hover:bg-slate-200",
}

function Toaster({ toastOptions, ...props }: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="top-right"
      offset={16}
      mobileOffset={12}
      visibleToasts={4}
      closeButton
      containerAriaLabel="Notifikasi"
      icons={IKON}
      toastOptions={{
        unstyled: true,
        closeButtonAriaLabel: "Tutup notifikasi",
        ...toastOptions,
        classNames: { ...KELAS, ...toastOptions?.classNames },
      }}
      {...props}
    />
  )
}

export { Toaster }
