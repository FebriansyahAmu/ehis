import { SidebarProvider } from "@/contexts/SidebarContext";
import { SessionProvider } from "@/contexts/SessionContext";
import Navbar from "@/components/layout/Navbar";
import Sidebar from "@/components/layout/Sidebar";
import { ID_ISI, LompatKeIsi } from "@/components/layout/LompatKeIsi";
import { BilahTabKerja } from "@/components/layout/tab-kerja/BilahTabKerja";
import { PeringatanZona } from "@/components/layout/zona/PeringatanZona";
import { ambilSesiAwal } from "@/lib/auth/sesiAwal";
import { rsMenitDariUtc } from "@/lib/time/rsTime";
import type { ModuleKey } from "@/lib/navigation";

export default async function ModuleLayout({
  moduleKey,
  children,
}: {
  moduleKey: ModuleKey;
  children: React.ReactNode;
}) {
  return (
    <SessionProvider initialSession={await ambilSesiAwal()}>
      <SidebarProvider>
        <div className="relative flex h-full min-h-screen flex-col">
          <LompatKeIsi />
          <Navbar activeModule={moduleKey} />
          <BilahTabKerja />
          <PeringatanZona menitRs={rsMenitDariUtc()} />
          <div className="flex flex-1 overflow-hidden">
            <Sidebar moduleKey={moduleKey} />
            <main
              id={ID_ISI}
              tabIndex={-1}
              className="relative flex-1 overflow-y-auto bg-slate-50 outline-none dark:bg-slate-950"
            >
              {children}
            </main>
          </div>
        </div>
      </SidebarProvider>
    </SessionProvider>
  );
}
