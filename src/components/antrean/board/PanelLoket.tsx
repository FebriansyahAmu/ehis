import { useEffect, useRef, type RefObject } from "react";
import { giliranLoket, sedangDiLoket } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";
import { FormBukaLoket } from "./FormBukaLoket";
import { LoketAktif } from "./LoketAktif";
import type { AksiLoket } from "./useAksiLoket";
import type { Papan } from "./usePapanAntrean";

interface Props {
  papan: Papan;
  semua: AntreanDTO[];
  sesi: SesiLoketDTO | null;
  aksi: AksiLoket;
  pilihPosRef: RefObject<HTMLButtonElement | null>;
  onRespon: (a: AntreanDTO) => void;
  onRiwayat: () => void;
}

export function PanelLoket({ papan, semua, sesi, aksi, pilihPosRef, onRespon, onRiwayat }: Props) {
  const judulRef = useRef<HTMLHeadingElement>(null);
  const terbuka = sesi !== null;
  const sebelumnya = useRef(terbuka);

  useEffect(() => {
    if (sebelumnya.current === terbuka) return;
    sebelumnya.current = terbuka;
    if (document.activeElement === document.body) judulRef.current?.focus();
  }, [terbuka]);

  if (!sesi) {
    return (
      <FormBukaLoket
        pos={papan.pos}
        sesi={papan.sesi}
        berjalan={aksi.sibuk === "buka"}
        judulRef={judulRef}
        pilihPosRef={pilihPosRef}
        onBuka={(loketId, jenis) => void aksi.buka(loketId, jenis)}
      />
    );
  }
  const loketSepos = papan.pos.find((p) => p.id === sesi.loket.posId)?.loket.map((l) => l.id) ?? [];
  return (
    <LoketAktif
      sesi={sesi}
      sedang={sedangDiLoket(semua, sesi)}
      giliran={giliranLoket(semua, sesi, loketSepos)}
      sibuk={aksi.sibuk}
      judulRef={judulRef}
      onBerikutnya={() => void aksi.berikutnya(sesi.id)}
      onPanggil={(a) => void aksi.panggil(a)}
      onRespon={onRespon}
      onRiwayat={onRiwayat}
      onTutup={() => void aksi.tutup(sesi.id)}
    />
  );
}
