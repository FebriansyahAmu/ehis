import { useId, useState } from "react";
import { PackageOpen, Send } from "lucide-react";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAksi } from "@/hooks/useAksi";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { buatPengembalian } from "@/lib/api/pengembalian/pengembalian";
import { kirimPasti } from "@/lib/draf/kirimPasti";
import type { ObatBisaKembaliDTO, PengembalianDTO } from "@/lib/schemas/pengembalian/pengembalian";
import { fokusIsian } from "@/lib/ui/fokusIsian";
import { toast } from "@/lib/ui/toastStore";
import { BarisObatKembali, idKembali } from "./BarisObatKembali";
import { DRAF_KEMBALI, galatKembali, KEMBALI_KOSONG, pilihBaris, susunKembali, type BarisKembali } from "./isianKembali";

export function FormKembali({ kunjunganId, obat, onTersimpan }: {
  kunjunganId: string;
  obat: ObatBisaKembaliDTO[];
  onTersimpan: (dokumen: PengembalianDTO) => void;
}) {
  const uid = useId();
  const { isian, lanjutan, atur, ubah, mulaiDari } = useIsianDraf(DRAF_KEMBALI, kunjunganId, KEMBALI_KOSONG);
  const { memproses, galat, jalankan } = useAksi();
  const [diperiksa, setDiperiksa] = useState(false);
  const kurang = galatKembali(isian, obat);
  const terpilih = susunKembali(isian, obat).items.length;
  const dicentang = obat.filter((o) => isian.baris[o.resepItemId]).length;

  const ubahBaris = (id: string, perubahan: Partial<BarisKembali>) =>
    atur((k) => ({ ...k, baris: { ...k.baris, [id]: { ...k.baris[id], ...perubahan } } }));

  async function kirim() {
    setDiperiksa(true);
    if (kurang.length > 0) {
      const { obatId, medan } = kurang[0];
      fokusIsian(medan === "catatan" ? `${uid}-catatan` : idKembali(uid, obatId, medan));
      return;
    }
    await jalankan(async () => {
      const dokumen = await kirimPasti(DRAF_KEMBALI.kunci(kunjunganId), susunKembali(isian, obat), (isi, id) => buatPengembalian(kunjunganId, isi, id));
      mulaiDari(KEMBALI_KOSONG);
      setDiperiksa(false);
      toast.success("Pengembalian dikirim ke Farmasi", `${dokumen.items.length} obat menunggu diperiksa`);
      onTersimpan(dokumen);
    });
  }

  return (
    <form
      noValidate
      aria-labelledby={`${uid}-judul`}
      className="@container min-w-0 rounded-xl bg-white ring-1 ring-slate-200"
      onSubmit={(e) => {
        e.preventDefault();
        void kirim();
      }}
    >
      <header className="flex items-start gap-2.5 border-b border-slate-100 px-4 py-3">
        <PackageOpen aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
        <div className="min-w-0">
          <h3 id={`${uid}-judul`} className="text-xs font-semibold text-slate-900">Obat yang dikembalikan</h3>
          <p className="text-[11px]/relaxed text-slate-600">
            Centang obat yang dibawa ke Farmasi. Tagihan berkurang sesudah Farmasi menerimanya dalam keadaan utuh dan baik.
          </p>
        </div>
      </header>
      {lanjutan && (
        <LanjutanDraf pada={lanjutan.pada} judulBuang="Ulangi pengembalian dari awal?" isian={[DRAF_KEMBALI.nama]} onUlang={() => mulaiDari(KEMBALI_KOSONG)} className="m-3" />
      )}
      <ul className="divide-y divide-slate-100">
        {obat.map((o) => (
          <BarisObatKembali
            key={o.resepItemId}
            prefix={uid}
            obat={o}
            isi={isian.baris[o.resepItemId]}
            galat={diperiksa ? kurang : []}
            onPilih={(dipilih) => atur((k) => pilihBaris(k, o, dipilih))}
            onUbah={(perubahan) => ubahBaris(o.resepItemId, perubahan)}
          />
        ))}
      </ul>
      {dicentang > 0 && (
        <div className="space-y-3 border-t border-slate-100 px-4 py-3">
          <Medan id={`${uid}-catatan`} label="Catatan" galat={diperiksa ? kurang.find((g) => g.medan === "catatan")?.pesan : null}>
            {(atribut) => (
              <Textarea {...atribut} rows={2} maxLength={2000} value={isian.catatan} onChange={(e) => ubah({ catatan: e.target.value })} className="min-h-14 text-xs md:text-xs" />
            )}
          </Medan>
          <p role="alert" className="text-xs text-rose-700 empty:hidden">{galat}</p>
          <Button type="submit" size="xs" aria-disabled={memproses} className="bg-emerald-700 text-white hover:bg-emerald-800">
            {memproses ? <Spinner aria-hidden="true" /> : <Send aria-hidden="true" />}
            Kirim {terpilih || dicentang} obat ke Farmasi
          </Button>
        </div>
      )}
    </form>
  );
}
