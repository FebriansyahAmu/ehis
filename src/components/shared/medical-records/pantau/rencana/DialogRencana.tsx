import { useId, type ReactNode } from "react";
import { Target } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { pesanKirim } from "@/lib/draf/kirimPasti";
import { JEDA_RENCANA, tulisJeda } from "@/lib/intensif/rencana/jeda";
import { TANPA_SASARAN, tulisSasaran, ukuranDitampilkan, type UkuranSasaran } from "@/lib/intensif/rencana/sasaran";
import { MAKS_CATATAN_RENCANA, type KeadaanRencanaDTO } from "@/lib/schemas/intensif/rencanaPantau";
import type { DokterTercatat } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { AcuanVital } from "@/lib/schemas/observation";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { toast } from "@/lib/ui/toastStore";
import { PilihanChip, type OpsiChip } from "../../ttv/PilihanChip";
import { DRAF_RENCANA, isianRencanaDari, JEDA_RUANGAN, periksaIsianRencana, type IsianRencana, type IsianRentang } from "./isianRencana";
import { MedanRentang } from "./MedanRentang";
import { asalOksigen } from "./teksRencana";
import type { SimpanRencana } from "./useSimpanRencana";

interface Props {
  kunjunganId: string;
  rencana: KeadaanRencanaDTO;
  dokter: DokterTercatat;
  acuan: AcuanVital;
  dewasa: boolean;
  berventilator: boolean;
  onSimpan: SimpanRencana;
  onTersimpan: () => void;
  onTutup: () => void;
}

const UMUR_LANJUT = 65;
const USULAN_MAP = { min: "65", maks: "" };
const USULAN_RASS = { min: "-2", maks: "0" };
const USULAN_TIDAL = { min: "", maks: "8" };
const USULAN_DORONG = { min: "", maks: "15" };
const KET_TIDAL = "Per kg berat prediksi. Pedoman sepsis 2026: 6 untuk ARDS, 6 sampai 8 tanpa ARDS";
const TANPA_RENTANG: IsianRentang = { min: "", maks: "" };
const terisi = ({ min, maks }: IsianRentang): boolean => min !== "" || maks !== "";

const opsiJeda = (jedaRuanganMenit: number): OpsiChip[] => [
  { nilai: JEDA_RUANGAN, label: "Bawaan ruangan", ket: tulisJeda(jedaRuanganMenit) },
  ...JEDA_RENCANA.map((menit) => ({ nilai: String(menit), label: tulisJeda(menit) })),
];

const ketMap = (umurTahun: number | null): string =>
  umurTahun !== null && umurTahun >= UMUR_LANJUT
    ? "Pedoman syok sepsis 2026: 60 sampai 65 untuk umur 65 tahun ke atas"
    : "Pedoman syok sepsis 2026: minimal 65";

function TombolIsi({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <Button type="button" variant="ghost" size="xs" className={`${SENTUH} text-emerald-800 hover:text-emerald-900`} onClick={onClick}>{children}</Button>;
}

export function DialogRencana({ kunjunganId, rencana, dokter, acuan, dewasa, berventilator, onSimpan, onTersimpan, onTutup }: Props) {
  const id = useId();
  const { berlaku, oksigen, jedaRuanganMenit } = rencana;
  const tampil = ukuranDitampilkan(berlaku?.sasaran ?? TANPA_SASARAN, { dewasa, berventilator });
  const awal = isianRencanaDari(berlaku);
  const { isian, lanjutan, ubah, mulaiDari } = useIsianDraf(DRAF_RENCANA, kunjunganId, awal);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(id, pesanKirim);

  function atur(perubahan: Partial<IsianRencana>, medan: object = perubahan) {
    ubah(perubahan);
    lupakanGalat(medan);
  }

  const medan = (ukuran: UkuranSasaran, usulan: { teks: string; isi: IsianRentang } | null) => ({
    awalan: id,
    ukuran,
    rentang: isian[ukuran],
    galat: galat[ukuran],
    onUbah: (rentang: IsianRentang) => atur({ [ukuran]: rentang }),
    aksi: terisi(isian[ukuran])
      ? <TombolIsi onClick={() => atur({ [ukuran]: TANPA_RENTANG })}>Kosongkan</TombolIsi>
      : usulan && <TombolIsi onClick={() => atur({ [ukuran]: usulan.isi })}>{usulan.teks}</TombolIsi>,
  });

  function simpan() {
    const { galat: salah, isi } = periksaIsianRencana(isian, { beroksigen: oksigen !== null, adaRencana: berlaku !== null });
    void kirim(salah, async () => {
      await onSimpan({ aksi: "Tetapkan", menggantikan: berlaku?.id ?? null, ...isi });
      mulaiDari(awal);
      toast.success("Rencana pantau disimpan", `Diukur tiap ${tulisJeda(isi.jedaMenit ?? jedaRuanganMenit)}`);
      onTersimpan();
    });
  }

  return (
    <KerangkaDialog
      buka
      onBuka={(buka) => !buka && onTutup()}
      ikon={Target}
      judul="Rencana pantau"
      deskripsi={`Ditetapkan atas nama ${dokter.nama}, berlaku sampai diubah atau pasien keluar dari ruang intensif.`}
      simpan="Simpan rencana"
      memproses={memproses}
      galat={pesan}
      belumDisimpan={[]}
      onSimpan={simpan}
      className="sm:max-w-2xl"
    >
      <div className="space-y-3">
        {lanjutan && (
          <LanjutanDraf
            {...lanjutan}
            namaData="Rencana pantau pasien ini"
            judulBuang="Mulai dari awal?"
            isian={[DRAF_RENCANA.nama]}
            onUlang={() => {
              mulaiDari(awal);
              lupakanGalat();
            }}
          />
        )}
        {berlaku?.jedaPerawatMenit != null && (
          <Catatan nada="amber">{berlaku.petugas} sedang mempercepat pengukuran menjadi tiap {tulisJeda(berlaku.jedaPerawatMenit)}. Menyimpan rencana ini mengakhirinya.</Catatan>
        )}
        <fieldset disabled={memproses} className="min-w-0 space-y-4 rounded-xl bg-white p-4">
          <legend className="sr-only">Isi rencana pantau</legend>
          <PilihanChip
            id={kunciMedan(id, "jedaMenit")}
            judul="Tanda vital diukur tiap"
            opsi={opsiJeda(jedaRuanganMenit)}
            nilai={isian.jeda}
            onUbah={(jeda) => atur({ jeda }, { jedaMenit: null })}
            galat={galat.jedaMenit}
            ket="Perawat bisa membuatnya lebih sering, tidak lebih jarang"
          />
          <section aria-labelledby={`${id}-sasaran`} className="space-y-3 border-t border-slate-100 pt-3">
            <div>
              <h3 id={`${id}-sasaran`} className="text-xs font-semibold text-slate-900">Sasaran</h3>
              <p className="text-[11px]/relaxed text-slate-600">Angka di luar sasaran ditandai di lembar pantau dan papan pasien. Yang dikosongkan tidak ditandai.</p>
            </div>
            <div className="grid items-start gap-x-6 gap-y-4 @lg:grid-cols-2">
              <MedanRentang {...medan("map", dewasa ? { teks: "Pakai 65", isi: USULAN_MAP } : null)} ket={dewasa ? ketMap(acuan.umurTahun) : undefined} />
              {oksigen ? (
                <div className="min-w-0">
                  <p className="mb-1 flex min-h-6 items-center text-xs font-medium text-slate-800">SpO₂</p>
                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs/relaxed text-slate-700 tabular-nums"><span className="font-semibold text-slate-900">{tulisSasaran("spo2", oksigen)}</span> {asalOksigen(oksigen)}. Ubah di tab Terapi.{berlaku?.sasaran.spo2 && ` Sasaran rencana ${tulisSasaran("spo2", berlaku.sasaran.spo2)} berlaku lagi sesudah instruksinya berakhir.`}</p>
                </div>
              ) : <MedanRentang {...medan("spo2", null)} ket="Untuk pasien tanpa instruksi oksigen, misalnya yang memakai ventilator" />}
              {tampil.includes("rass") && <MedanRentang {...medan("rass", { teks: "Pakai −2 sampai 0", isi: USULAN_RASS })} ket="Sedasi ringan −2 sampai 0, sadar dan tenang 0" />}
              {tampil.includes("tidal") && <MedanRentang {...medan("tidal", { teks: "Pakai maksimal 8", isi: USULAN_TIDAL })} ket={KET_TIDAL} />}
              {tampil.includes("dorong") && <MedanRentang {...medan("dorong", { teks: "Pakai 15", isi: USULAN_DORONG })} ket="Plato dikurangi PEEP. Pedoman ARDS anak 2023 menyarankan maksimal 15" />}
            </div>
          </section>
          <Medan id={kunciMedan(id, "catatan")} label="Catatan untuk perawat" galat={galat.catatan}>
            {(atribut) => (
              <Textarea {...atribut} rows={2} maxLength={MAKS_CATATAN_RENCANA} value={isian.catatan} onChange={(e) => atur({ catatan: e.target.value })} className="bg-white text-xs md:text-xs" />
            )}
          </Medan>
        </fieldset>
      </div>
    </KerangkaDialog>
  );
}
