import { useId, useState } from "react";
import { InputAngka } from "@/components/inventory/barang/InputAngka";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import type { PenarikanBody, TroliBerlebihDTO } from "@/lib/schemas/resep/penggantian";
import { fokusIsian } from "@/lib/ui/fokusIsian";
import { BatchBerpendamping, useBatchBerpendamping } from "./BatchBerpendamping";

const DITARIK = "ditarik";

const tujuanTarik = ({ kePasien, namaPasien, depo }: TroliBerlebihDTO): string =>
  kePasien ? `Dikembalikan ke obat ${namaPasien}` : `Diambil kembali ke ${depo || "depo"}`;

export function DialogTarikTroli({ troli, onTarik, onTutup }: {
  troli: TroliBerlebihDTO;
  onTarik: (isian: PenarikanBody) => Promise<void>;
  onTutup: () => void;
}) {
  const uid = useId();
  const { tempatId, tempat, ruangan, namaObat, namaPasien, satuan, narkotika, kePasien, pemakaiLain } = troli;
  const [cara, setCara] = useState<string | null>(pemakaiLain.length > 0 ? null : DITARIK);
  const [jumlah, setJumlah] = useState(String(troli.jumlah));
  const [diperiksa, setDiperiksa] = useState(false);

  const pemakai = pemakaiLain.find((p) => p.resepItemId === cara);
  const maks = pemakai?.jumlah ?? troli.jumlah;
  const n = Number(jumlah);
  const dijaga = narkotika && !kePasien && cara === DITARIK;
  const galatCara = cara ? null : "Pilih apa yang terjadi dengan isi troli ini";
  const galatJumlah = n >= 1 && n <= maks ? null : `Isi 1 sampai ${maks} ${satuan}`;
  const jaga = useBatchBerpendamping(uid, troli, { dijaga, perlu: galatJumlah ? 0 : n, hariIni: null });

  function pilihCara(nilai: string) {
    setCara(nilai);
    setJumlah(String(pemakaiLain.find((p) => p.resepItemId === nilai)?.jumlah ?? troli.jumlah));
  }

  function simpan(): HasilSimpan {
    setDiperiksa(true);
    const kurang = [[galatCara, `${uid}-cara`] as const, [galatJumlah, `${uid}-jumlah`] as const, ...jaga.kurang].find(([galat]) => galat);
    if (kurang) {
      fokusIsian(kurang[1]);
      return null;
    }
    return onTarik({ tempatId, jumlah: n, untukItemId: pemakai?.resepItemId, ...jaga.isian }).then(() => null, pesanGalat);
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => { if (!buka) onTutup(); }}
      judul={`${namaObat} berlebih di ${tempat ?? ruangan ?? "ruangan"}`}
      deskripsi={`Catatan pemakaian ${namaPasien} dibetulkan sesudah trolinya diisi, jadi isinya lebih ${troli.jumlah} ${satuan}. Hitung isinya, lalu catat.`}
      simpan="Catat"
      onSimpan={simpan}
    >
      {pemakaiLain.length > 0 ? (
        <div id={`${uid}-cara`}>
          <PilihanIsian
            judul="Yang terjadi"
            opsi={[
              { nilai: DITARIK, label: tujuanTarik(troli) },
              ...pemakaiLain.map((p) => ({ nilai: p.resepItemId, label: `Isinya sudah pas, dipakai ${p.namaPasien} (${p.noRM})` })),
            ]}
            nilai={cara}
            onUbah={pilihCara}
            galat={diperiksa ? galatCara : null}
            kolom="grid-cols-1"
          />
        </div>
      ) : (
        <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs/relaxed text-slate-800">{tujuanTarik(troli)}</p>
      )}
      <Medan id={`${uid}-jumlah`} label={`Jumlah (${satuan})`} galat={diperiksa ? galatJumlah : null}>
        {(atribut) => <div className="w-36"><InputAngka {...atribut} label="jumlah" min={1} value={jumlah} onChange={setJumlah} /></div>}
      </Medan>
      {dijaga && <BatchBerpendamping uid={uid} troli={troli} perlu={n || troli.jumlah} jaga={jaga} diperiksa={diperiksa} />}
    </DialogIsian>
  );
}
