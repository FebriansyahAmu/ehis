import { useId, useState } from "react";
import { InputAngka } from "@/components/inventory/barang/InputAngka";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import type { PenggantianBody, TroliPerluDigantiDTO } from "@/lib/schemas/resep/penggantian";
import { localYmd } from "@/lib/time/localTime";
import { fokusIsian } from "@/lib/ui/fokusIsian";
import { BatchBerpendamping, useBatchBerpendamping } from "./BatchBerpendamping";

const sumberGanti = ({ dariObatPasien, depo, stok, satuan, tempat }: TroliPerluDigantiDTO): string => {
  if (dariObatPasien) return "Obat pasien ini sudah diserahkan ke ruangan. Minta ruangan memindahkan sebagian ke troli, lalu catat di sini. Stok depo tidak berkurang lagi.";
  const tersedia = stok === null ? "" : `, tersedia ${stok} ${satuan}`;
  return `Obat keluar dari ${depo || "depo"}${tersedia}.${tempat ? ` Stoknya pindah ke ${tempat}.` : " Stok depo berkurang."}`;
};

export function DialogGantiTroli({ troli, onGanti, onTutup }: {
  troli: TroliPerluDigantiDTO;
  onGanti: (isian: PenggantianBody) => Promise<void>;
  onTutup: () => void;
}) {
  const uid = useId();
  const { tempatId, tempat, namaObat, satuan, jumlah: perlu, narkotika, dariObatPasien, ruangan } = troli;
  const [jumlah, setJumlah] = useState(String(perlu));
  const [diperiksa, setDiperiksa] = useState(false);

  const n = Number(jumlah);
  const dijaga = narkotika && !dariObatPasien;
  const galatJumlah = n >= 1 && n <= perlu ? null : `Isi 1 sampai ${perlu} ${satuan}`;
  const jaga = useBatchBerpendamping(uid, troli, { dijaga, perlu: galatJumlah ? 0 : n, hariIni: localYmd(new Date()) });

  function simpan(): HasilSimpan {
    setDiperiksa(true);
    const kurang = [[galatJumlah, `${uid}-jumlah`] as const, ...jaga.kurang].find(([galat]) => galat);
    if (kurang) {
      fokusIsian(kurang[1]);
      return null;
    }
    return onGanti({ tempatId, jumlah: n, ...jaga.isian }).then(() => null, pesanGalat);
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => { if (!buka) onTutup(); }}
      judul={`Ganti ${namaObat} di ${tempat ?? ruangan ?? "ruangan"}`}
      deskripsi={sumberGanti(troli)}
      simpan="Catat penggantian"
      onSimpan={simpan}
    >
      <Medan id={`${uid}-jumlah`} label={`Jumlah yang diganti (${satuan})`} galat={diperiksa ? galatJumlah : null} ket={`Dipakai pasien ${perlu} ${satuan}`}>
        {(atribut) => <div className="w-36"><InputAngka {...atribut} label="jumlah yang diganti" min={1} value={jumlah} onChange={setJumlah} /></div>}
      </Medan>
      {dijaga && <BatchBerpendamping uid={uid} troli={troli} perlu={n || perlu} jaga={jaga} diperiksa={diperiksa} />}
    </DialogIsian>
  );
}
