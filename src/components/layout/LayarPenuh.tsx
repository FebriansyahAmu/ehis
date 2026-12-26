import { ID_ISI, LompatKeIsi } from "@/components/layout/LompatKeIsi";
import { BilahTabKerja } from "@/components/layout/tab-kerja/BilahTabKerja";
import { SessionProvider } from "@/contexts/SessionContext";
import { PeringatanZona } from "@/components/layout/zona/PeringatanZona";
import { ambilSesiAwal } from "@/lib/auth/sesiAwal";
import { rsMenitDariUtc } from "@/lib/time/rsTime";

export async function LayarPenuh({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider initialSession={await ambilSesiAwal()}>
      <div className="relative flex h-screen flex-col overflow-hidden bg-white">
        <LompatKeIsi />
        <BilahTabKerja />
        <PeringatanZona menitRs={rsMenitDariUtc()} />
        <div id={ID_ISI} tabIndex={-1} className="relative flex min-h-0 flex-1 flex-col outline-none">
          {children}
        </div>
      </div>
    </SessionProvider>
  );
}
