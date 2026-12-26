import { useCallback, useId, useState } from "react";
import { IsianBatch, idBatch } from "@/components/farmasi/batch/IsianBatch";
import { barisAwal, galatIsianBatch, toBatch } from "@/components/farmasi/batch/barisBatch";
import { InputAngka } from "@/components/inventory/barang/InputAngka";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { KonfirmasiPetugasKedua } from "@/components/shared/petugas/KonfirmasiPetugasKedua";
import { useBuktiPetugas } from "@/hooks/useBuktiPetugas";
import { konfirmasiPendampingPenggantian, listPendampingPenggantian } from "@/lib/api/farmasi/penggantian";
import type { PenggantianBody, TroliPerluDigantiDTO } from "@/lib/schemas/resep/penggantian";
import { localYmd } from "@/lib/time/localTime";
import { fokusIsian } from "@/lib/ui/fokusIsian";

const sumberGanti = ({ dariObatPasien, depo, stok, satuan }: TroliPerluDigantiDTO): string =>
  dariObatPasien
    ? "Obat pasien ini sudah diserahkan ke ruangan. Minta ruangan memindahkan sebagian ke troli, lalu catat di sini. Stok depo tidak berkurang lagi."
    : `Obat keluar dari ${depo || "depo"}${stok === null ? "" : `, tersedia ${stok} ${satuan}`}. Stok depo berkurang.`;

export function DialogGantiTroli({ troli, onGanti, onTutup }: {
  troli: TroliPerluDigantiDTO;
  onGanti: (isian: PenggantianBody) => Promise<void>;
  onTutup: () => void;
}) {
  const uid = useId();
  const { resepItemId, namaObat, satuan, jumlah: perlu, narkotika, dariObatPasien, ruangan } = troli;
  const [jumlah, setJumlah] = useState(String(perlu));
  const [baris, setBaris] = useState(() => barisAwal(troli.saranBatch, perlu));
  const [diperiksa, setDiperiksa] = useState(false);
  const { bukti, catat } = useBuktiPetugas(resepItemId);
  const ambil = useCallback((signal: AbortSignal) => listPendampingPenggantian(resepItemId, signal), [resepItemId]);

  const n = Number(jumlah);
  const dijaga = narkotika && !dariObatPasien;
  const galatJumlah = n >= 1 && n <= perlu ? null : `Isi 1 sampai ${perlu} ${satuan}`;
  const galatBatch = dijaga && !galatJumlah ? galatIsianBatch(baris, n, localYmd(new Date())) : null;
  const galatPetugas = dijaga && !bukti ? "Petugas pendamping belum mengonfirmasi" : null;

  function simpan(): HasilSimpan {
    setDiperiksa(true);
    const kurang = [[galatJumlah, `${uid}-jumlah`], [galatBatch, idBatch(`${uid}-batch`)], [galatPetugas, `${uid}-petugas`]].find(([galat]) => galat);
    if (kurang) {
      fokusIsian(String(kurang[1]));
      return null;
    }
    return onGanti({ jumlah: n, batch: dijaga ? toBatch(baris) : [], buktiPendamping: dijaga ? bukti?.bukti : undefined }).then(() => null, pesanGalat);
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => { if (!buka) onTutup(); }}
      judul={`Ganti ${namaObat} di ${ruangan ?? "ruangan"}`}
      deskripsi={sumberGanti(troli)}
      simpan="Catat penggantian"
      onSimpan={simpan}
    >
      <Medan id={`${uid}-jumlah`} label={`Jumlah yang diganti (${satuan})`} galat={diperiksa ? galatJumlah : null} ket={`Dipakai pasien ${perlu} ${satuan}`}>
        {(atribut) => <div className="w-36"><InputAngka {...atribut} label="jumlah yang diganti" min={1} value={jumlah} onChange={setJumlah} /></div>}
      </Medan>
      {dijaga && (
        <>
          <IsianBatch
            id={`${uid}-batch`} namaObat={namaObat} satuan={satuan} perlu={n || perlu}
            baris={baris} onUbah={setBaris} galat={diperiksa ? galatBatch : null}
          />
          <KonfirmasiPetugasKedua
            id={`${uid}-petugas`}
            label="Petugas pendamping"
            ket="Dahulukan petugas Farmasi. Perawat, bidan, atau dokter hanya bila tidak ada petugas Farmasi lain"
            kosong="Belum ada petugas lain yang punya akun aktif"
            galat={diperiksa ? galatPetugas : null}
            ambil={ambil}
            konfirmasi={(input) => konfirmasiPendampingPenggantian(resepItemId, input)}
            bukti={bukti}
            onBukti={catat}
          />
        </>
      )}
    </DialogIsian>
  );
}
