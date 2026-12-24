import { useState } from "react";
import { useRouter } from "next/navigation";
import { tahanTelaah } from "@/lib/antrean/farmasi/antreanFarmasi";
import type { ResepItem } from "../landing/farmasiLanding";
import { urlResep, urlTelaahTanpaNomor } from "../urlResep";
import { DialogTanpaNomor, type CaraTelaah } from "./DialogTanpaNomor";
import { antreanResep } from "./NomorFarmasi";
import type { NomorResep } from "./useNomorResep";

export function useTahanTelaah(nomor: NomorResep) {
  const router = useRouter();
  const [resep, setResep] = useState<ResepItem | null>(null);
  const [open, setOpen] = useState(false);
  const antrean = resep ? antreanResep(resep, nomor.perKunjungan) : undefined;

  function telaah(id: string, cara: CaraTelaah) {
    setOpen(false);
    router.push(cara === "bernomor" ? urlResep(id) : urlTelaahTanpaNomor(id));
  }

  return {
    ditahan: (it: ResepItem) => tahanTelaah(it.status, antreanResep(it, nomor.perKunjungan)),
    onDitahan: (it: ResepItem) => {
      setResep(it);
      setOpen(true);
    },
    dialog: resep && antrean && (
      <DialogTanpaNomor
        antrean={antrean}
        open={open}
        nomor={nomor}
        onTutup={() => setOpen(false)}
        onTelaah={(cara) => telaah(resep.id, cara)}
      />
    ),
  };
}
