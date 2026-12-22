import { SessionProvider } from "@/contexts/SessionContext";
import { requireCareService } from "@/lib/auth/requireCareService";

// Halaman detail Radiologi = fullpage (di luar shell (main)/ModuleLayout), jadi SessionProvider
// di-mount di sini agar pane bisa pakai useSession (petugas verifikasi = akun
// login, izin ekspertise, penugasan ruangan). Selaras layout detail Lab.
export default async function RadDetailLayout({ children }: { children: React.ReactNode }) {
  await requireCareService("/ehis-care/radiologi");
  return (
    <SessionProvider>
      <div className="flex h-dvh flex-col overflow-hidden bg-white">
        {children}
      </div>
    </SessionProvider>
  );
}
