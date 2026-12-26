"use client";

import { useSyncExternalStore } from "react";
import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { labelZona, menitPerangkat, sebutSelisih } from "@/lib/time/labelZona";

function dengarkanKembali(beri: () => void) {
  window.addEventListener("focus", beri);
  document.addEventListener("visibilitychange", beri);
  return () => {
    window.removeEventListener("focus", beri);
    document.removeEventListener("visibilitychange", beri);
  };
}

const bacaPerangkat = () => menitPerangkat();
const belumDiketahui = () => null;

export function PeringatanZona({ menitRs }: { menitRs: number }) {
  const menit = useSyncExternalStore<number | null>(dengarkanKembali, bacaPerangkat, belumDiketahui);
  if (menit === null || menit === menitRs) return null;

  return (
    <Alert
      role="status"
      className="shrink-0 rounded-none border-x-0 border-t-0 border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 print:hidden"
    >
      <TriangleAlert aria-hidden="true" />
      <AlertDescription className="block text-xs text-amber-900">
        <span className="font-semibold">
          Zona waktu perangkat ini {labelZona(menit)}, rumah sakit {labelZona(menitRs)}.
        </span>{" "}
        Jam di layar dan jam yang diisi bisa selisih {sebutSelisih(menit - menitRs)}. Samakan zona waktu di pengaturan
        perangkat. Bila zona rumah sakit yang keliru, hubungi admin sistem.
      </AlertDescription>
    </Alert>
  );
}
