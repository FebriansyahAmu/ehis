import { useId, useState } from "react";
import { KonfirmasiKritisDialog } from "@/components/lab/tabs/proses/KonfirmasiKritisDialog";
import { TabelHasil } from "@/components/lab/tabs/proses/TabelHasil";
import { DateTimePicker } from "@/components/shared/inputs/DateTimePicker";
import { KakiForm } from "@/components/shared/KakiForm";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAksi } from "@/hooks/useAksi";
import { nilaiKritis, type NilaiKritis } from "@/lib/lab/aturanHasil";
import type { LaporanKritisInput } from "@/lib/schemas/lab/labResult";
import { BATAS_POCT, type PoctBody, type PoctKunjunganDTO } from "@/lib/schemas/lab/poct";
import { toast } from "@/lib/ui/toastStore";
import { alatTerakhir, bodyPoct, isianBaru, medanSalah, pasangNilai, periksaPoct, type IsianPoct } from "./isianPoct";

const TANPA_PEMBANDING: ReadonlyMap<string, never> = new Map<string, never>();
const MEDAN = "h-8 bg-white text-xs md:text-xs";

interface Props {
  data: PoctKunjunganDTO;
  petugas: string;
  tujuanLapor: string;
  onCatat: (isi: PoctBody) => Promise<void>;
  onTutup: () => void;
}

export function FormPoct({ data: { tes, hasil: tercatat }, petugas, tujuanLapor, onCatat, onTutup }: Props) {
  const uid = useId();
  const [isi, setIsi] = useState(() => isianBaru(alatTerakhir(tercatat, null)));
  const [diperiksa, setDiperiksa] = useState(false);
  const [kritis, setKritis] = useState<NilaiKritis[]>([]);
  const { memproses, galat: galatSimpan, jalankan } = useAksi();

  const ubah = (perubahan: Partial<IsianPoct>) => setIsi((lama) => ({ ...lama, ...perubahan }));
  const terpilih = tes.find((t) => t.id === isi.tes);
  const baris = terpilih?.baris ?? [];
  const hasil = pasangNilai(baris, isi.nilai);
  const galat = periksaPoct(isi);
  const tampil = diperiksa ? galat : null;

  async function kirim(laporan: LaporanKritisInput[]) {
    const { tes: pilihan } = isi;
    if (!pilihan) return;
    const tersimpan = await jalankan(() => onCatat(bodyPoct({ ...isi, tes: pilihan }, baris, laporan)));
    setKritis([]);
    if (!tersimpan) return;
    toast.success("Hasil POCT tersimpan", terpilih?.nama);
    onTutup();
  }

  function simpan() {
    setDiperiksa(true);
    const salah = medanSalah(galat);
    if (salah) {
      document.querySelector<HTMLElement>(`[data-medan="${uid}-${salah}"] :is(input, button)`)?.focus();
      return;
    }
    const perluLapor = nilaiKritis(hasil);
    if (perluLapor.length > 0) setKritis(perluLapor);
    else void kirim([]);
  }

  return (
    <>
      <form
        noValidate
        aria-label="Catat hasil POCT"
        onSubmit={(e) => {
          e.preventDefault();
          simpan();
        }}
        className="space-y-4 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 ring-inset"
      >
        <div data-medan={`${uid}-tes`}>
          <PilihanIsian
            judul="Pemeriksaan"
            opsi={tes.map(({ id, nama }) => ({ nilai: id, label: nama }))}
            nilai={isi.tes}
            onUbah={(baru) => ubah({ tes: baru, nilai: {}, alat: alatTerakhir(tercatat, baru) })}
            galat={tampil?.tes}
            kolom="grid-cols-1 @md:grid-cols-2 @3xl:grid-cols-3"
          />
        </div>
        {terpilih && (
          <div data-medan={`${uid}-hasil`} className="rounded-lg bg-white">
            <TabelHasil
              hasil={hasil}
              editable
              sebelumnya={TANPA_PEMBANDING}
              invalidKey={tampil?.hasil ? baris[0]?.rowKey : null}
              onUbah={(kunci, nilai) => ubah({ nilai: { ...isi.nilai, [kunci]: nilai } })}
            />
          </div>
        )}
        <div className="grid gap-3 @md:grid-cols-2">
          <div data-medan={`${uid}-waktu`}>
            <Medan id={`${uid}-waktu`} label="Waktu pemeriksaan" galat={tampil?.waktu}>
              {({ id }) => <DateTimePicker id={id} value={isi.waktu} onChange={(waktu) => ubah({ waktu })} />}
            </Medan>
          </div>
          <div data-medan={`${uid}-alat`}>
            <Medan id={`${uid}-alat`} label="Alat" galat={tampil?.alat} ket="Nama alat dan nomor inventarisnya">
              {(atribut) => <Input {...atribut} maxLength={BATAS_POCT.alat} value={isi.alat} onChange={(e) => ubah({ alat: e.target.value })} className={MEDAN} />}
            </Medan>
          </div>
          <Medan id={`${uid}-catatan`} label="Catatan (opsional)" className="@md:col-span-2">
            {(atribut) => <Input {...atribut} maxLength={1000} value={isi.catatan} onChange={(e) => ubah({ catatan: e.target.value })} className={MEDAN} />}
          </Medan>
        </div>
        <KakiForm
          simpan="Simpan hasil"
          galat={galatSimpan}
          memproses={memproses}
          batal={<Button type="button" variant="ghost" size="xs" className={SENTUH} disabled={memproses} onClick={onTutup}>Batal</Button>}
        />
      </form>
      <KonfirmasiKritisDialog
        open={kritis.length > 0}
        onOpenChange={(buka) => !buka && setKritis([])}
        items={kritis}
        pelapor={petugas}
        tujuan={tujuanLapor}
        sibuk={memproses}
        onKonfirmasi={(laporan) => void kirim(laporan)}
      />
    </>
  );
}
