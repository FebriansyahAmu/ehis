import { useCallback, useId, useState } from "react";
import { TandaObat } from "@/components/farmasi/TandaObat";
import { LABEL_KONDISI } from "@/components/farmasi/pengembalian/isianKembali";
import { InputAngka } from "@/components/inventory/barang/InputAngka";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { KonfirmasiPetugasKedua } from "@/components/shared/petugas/KonfirmasiPetugasKedua";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { useBuktiPetugas } from "@/hooks/useBuktiPetugas";
import { konfirmasiSaksiPengembalian, listSaksiPengembalian } from "@/lib/api/pengembalian/pengembalian";
import { KONDISI_OBAT, type PengembalianMasukDTO, type PeriksaPengembalianInput } from "@/lib/schemas/pengembalian/pengembalian";
import { fokusIsian } from "@/lib/ui/fokusIsian";
import { akibatHitungan, galatHitungan, periksaAwal, susunPeriksa, type HitunganObat } from "./isianPeriksa";

const OPSI_KONDISI = KONDISI_OBAT.map((nilai) => ({ nilai, label: LABEL_KONDISI[nilai] }));

export function DialogPeriksaKembali({ dokumen, onPeriksa, onTutup }: {
  dokumen: PengembalianMasukDTO;
  onPeriksa: (isian: PeriksaPengembalianInput) => Promise<void>;
  onTutup: () => void;
}) {
  const uid = useId();
  const { id, items, namaPasien, noRM, ruangan, penyerah, catatan } = dokumen;
  const [isian, setIsian] = useState(() => periksaAwal(items));
  const [diperiksa, setDiperiksa] = useState(false);
  const { bukti, catat } = useBuktiPetugas(id);
  const ambil = useCallback((signal: AbortSignal) => listSaksiPengembalian(id, signal), [id]);

  const adaNarPsi = items.some((i) => i.isNarPsi);
  const ubah = (itemId: string, perubahan: Partial<HitunganObat>) => setIsian((k) => ({ ...k, [itemId]: { ...k[itemId], ...perubahan } }));

  function simpan(): HasilSimpan {
    setDiperiksa(true);
    const salah = items.find((i) => galatHitungan(i, isian[i.id]));
    if (salah || (adaNarPsi && !bukti)) {
      fokusIsian(salah ? `${uid}-${salah.id}` : `${uid}-saksi`);
      return null;
    }
    return onPeriksa(susunPeriksa(isian, bukti?.bukti)).then(() => null, pesanGalat);
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => { if (!buka) onTutup(); }}
      judul={`Periksa obat kembali, ${namaPasien}`}
      deskripsi={[noRM, ruangan, `dikirim ${penyerah}`].filter(Boolean).join(" · ")}
      simpan="Terima obat"
      onSimpan={simpan}
    >
      {catatan && <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs/relaxed text-slate-800">Catatan ruangan: {catatan}</p>}
      <ul className="space-y-4">
        {items.map((i) => (
          <li key={i.id} className="space-y-2 rounded-lg p-3 ring-1 ring-slate-200">
            <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-900">{i.namaObat}<TandaObat {...i} /></p>
            <Medan
              id={`${uid}-${i.id}`}
              label={`Jumlah yang dihitung (${i.satuan})`}
              galat={diperiksa ? galatHitungan(i, isian[i.id]) : null}
              ket={`Ruangan menulis ${i.jumlah} ${i.satuan}`}
            >
              {(atribut) => (
                <div className="w-36">
                  <InputAngka {...atribut} label={`jumlah ${i.namaObat}`} min={0} value={isian[i.id].jumlah} onChange={(jumlah) => ubah(i.id, { jumlah })} />
                </div>
              )}
            </Medan>
            <PilihanIsian
              judul="Kondisi"
              opsi={OPSI_KONDISI}
              nilai={isian[i.id].kondisi}
              onUbah={(kondisi) => ubah(i.id, { kondisi })}
              ket={akibatHitungan(i, isian[i.id])}
              kolom="grid-cols-1 sm:grid-cols-3"
            />
          </li>
        ))}
      </ul>
      {adaNarPsi && (
        <KonfirmasiPetugasKedua
          id={`${uid}-saksi`}
          label="Saksi penghitungan"
          ket="Wajib untuk narkotika dan psikotropika"
          kosong="Belum ada petugas lain yang punya akun aktif"
          galat={diperiksa && !bukti ? "Saksi belum mengonfirmasi" : null}
          ambil={ambil}
          konfirmasi={(input) => konfirmasiSaksiPengembalian(id, input)}
          bukti={bukti}
          onBukti={catat}
        />
      )}
    </DialogIsian>
  );
}
