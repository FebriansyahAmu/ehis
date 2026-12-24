import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { giliranLoket, sedangDiLoket } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { LayananLoket } from "@/lib/schemas/antrean/nilai";
import type { PosDTO } from "@/lib/schemas/antrean/pengaturan";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";
import { FormBukaLoket } from "./FormBukaLoket";
import { LoketAktif } from "./LoketAktif";
import type { Loket } from "./useLoket";

interface Props {
  layanan: LayananLoket;
  pos: PosDTO[];
  terbuka: SesiLoketDTO[];
  semua: AntreanDTO[];
  calon?: AntreanDTO[];
  sesi: SesiLoketDTO | null;
  aksi: Pick<Loket, "sibuk" | "buka" | "tutup" | "berikutnya">;
  pilihPosRef: RefObject<HTMLButtonElement | null>;
  onRiwayat: () => void;
  onLebihAwal?: (a: AntreanDTO) => void;
  pasien: (a: AntreanDTO) => ReactNode;
}

export function PanelLoket({
  layanan,
  pos,
  terbuka,
  semua,
  calon = semua,
  sesi,
  aksi,
  pilihPosRef,
  onRiwayat,
  onLebihAwal,
  pasien,
}: Props) {
  const judulRef = useRef<HTMLHeadingElement>(null);
  const bertugas = sesi !== null;
  const sebelumnya = useRef(bertugas);

  useEffect(() => {
    if (sebelumnya.current === bertugas) return;
    sebelumnya.current = bertugas;
    if (document.activeElement === document.body) judulRef.current?.focus();
  }, [bertugas]);

  if (!sesi) {
    return (
      <FormBukaLoket
        layanan={layanan}
        pos={pos}
        sesi={terbuka}
        berjalan={aksi.sibuk === "buka"}
        judulRef={judulRef}
        pilihPosRef={pilihPosRef}
        onBuka={(loketId, jenis) => void aksi.buka(loketId, jenis)}
      />
    );
  }
  const loketSepos = pos.find((p) => p.id === sesi.loket.posId)?.loket.map((l) => l.id) ?? [];
  const sedang = sedangDiLoket(semua, sesi);
  return (
    <LoketAktif
      sesi={sesi}
      giliran={giliranLoket(calon, sesi, loketSepos)}
      sibuk={aksi.sibuk}
      judulRef={judulRef}
      onBerikutnya={() => void aksi.berikutnya(sesi.id)}
      onLebihAwal={onLebihAwal}
      onRiwayat={onRiwayat}
      onTutup={() => void aksi.tutup(sesi.id)}
    >
      {sedang && pasien(sedang)}
    </LoketAktif>
  );
}
