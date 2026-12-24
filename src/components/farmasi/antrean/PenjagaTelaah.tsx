import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/contexts/SessionContext";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { URL_FARMASI, urlTelaahTanpaNomor } from "../urlResep";
import { DialogTanpaNomor, type CaraTelaah } from "./DialogTanpaNomor";
import { useBeriNomor } from "./useBeriNomor";

export function PenjagaTelaah({ resepId, antrean: awal }: { resepId: string; antrean: AntreanDTO }) {
  const router = useRouter();
  const { loading } = useSession();
  const [antrean, setAntrean] = useState(awal);
  const [open, setOpen] = useState(true);
  const nomor = useBeriNomor({ onTerbit: setAntrean });

  function tutup() {
    if (antrean.nomorFarmasi) setOpen(false);
    else router.push(URL_FARMASI);
  }

  function telaah(cara: CaraTelaah) {
    setOpen(false);
    if (cara === "tanpaNomor") router.replace(urlTelaahTanpaNomor(resepId), { scroll: false });
  }

  return (
    <>
      <DialogTanpaNomor
        antrean={antrean}
        open={open && !loading}
        nomor={nomor}
        onTutup={tutup}
        onTelaah={telaah}
      />
      {nomor.struk}
    </>
  );
}
