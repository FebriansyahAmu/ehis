import { SessionProvider } from "@/contexts/SessionContext";

// Halaman detail pasien = fullpage (di luar shell (main)/ModuleLayout), jadi SessionProvider
// di-mount di sini agar komponen yang butuh sesi bisa pakai useSession (mis. Pendaftaran
// Kunjungan Baru → operator SEP = user login). Guard modul registrasi ada di layout induk.
export default function PatientDashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      {/* `relative` = containing block utk elemen absolute (teks `sr-only`, input radio/switch
          tersembunyi milik Radix di dalam <form>) yang berada di kotak gulir tanpa posisi. Tanpa
          ini mereka lolos ke dokumen, memperpanjang tinggi halaman, dan latar body yang gelap
          terlihat di bawah shell saat digulir. */}
      <div className="relative flex h-screen flex-col overflow-hidden bg-white">
        {children}
      </div>
    </SessionProvider>
  );
}
