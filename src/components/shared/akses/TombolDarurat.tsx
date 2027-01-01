"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { useSession } from "@/contexts/SessionContext";
import { alamatRekam } from "@/lib/kunjungan/alamatRekam";
import { cn } from "@/lib/ui/utils";
import { DialogDarurat } from "./DialogDarurat";

export function TombolDarurat() {
  const { session, can } = useSession();
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  if (!session || session.isSuperuser || session.isGlobal || !can("clinical.rekammedis", "read")) return null;

  return (
    <>
      <Button type="button" variant="secondary" size="xs" onClick={() => setBuka(true)} className={cn(SENTUH, "bg-white shadow-xs")}>
        <ShieldAlert aria-hidden="true" /> Akses darurat
      </Button>
      {buka && <DialogDarurat onTutup={() => setBuka(false)} onDibuka={({ area, kunjunganId }) => router.push(alamatRekam(area, kunjunganId))} />}
    </>
  );
}
