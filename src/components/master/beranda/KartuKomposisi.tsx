import { useId, useState } from "react";
import { ChartNoAxesColumn } from "lucide-react";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Segmen } from "@/components/shared/landing/Segmen";
import { Card } from "@/components/ui/card";
import { ringkasIrisan, type JenisKomposisi, type KomposisiMaster } from "@/lib/master/beranda/komposisi";
import { cn } from "@/lib/ui/utils";
import { angka, labelIrisan } from "./labelMaster";

const JENIS: Record<JenisKomposisi, { label: string; ket: string }> = {
  obat: { label: "Obat", ket: "obat menurut golongan" },
  laboratorium: { label: "Lab", ket: "tes lab menurut kategori" },
  radiologi: { label: "Radiologi", ket: "pemeriksaan menurut alat" },
  dokter: { label: "Dokter", ket: "dokter aktif menurut spesialis" },
  ruangan: { label: "Ruangan", ket: "ruangan menurut jenis" },
  tempatTidur: { label: "Tempat tidur", ket: "tempat tidur menurut kelas" },
};

const MAKS_IRISAN = 7;

function Batang({ label, jumlah, total, pudar }: { label: string; jumlah: number; total: number; pudar: boolean }) {
  const persen = (jumlah / total) * 100;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-xs">
      <span className="truncate">{label}</span>
      <span className="font-semibold tabular-nums">
        {angka(jumlah)} <span className="font-normal text-muted-foreground">({Math.round(persen)}%)</span>
      </span>
      <span aria-hidden="true" className="col-span-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <span
          className={cn("block h-full min-w-1 rounded-full transition-[width] motion-reduce:transition-none", pudar ? "bg-slate-400" : "bg-emerald-600")}
          style={{ width: `${persen}%` }}
        />
      </span>
    </li>
  );
}

export function KartuKomposisi({ komposisi }: { komposisi: KomposisiMaster }) {
  const id = useId();
  const tersedia = (Object.keys(JENIS) as JenisKomposisi[]).filter((j) => komposisi[j] !== undefined);
  const [dipilih, setDipilih] = useState<JenisKomposisi | null>(null);
  if (tersedia.length === 0) return null;

  const jenis = dipilih && tersedia.includes(dipilih) ? dipilih : tersedia[0];
  const { utama, lainnya, total } = ringkasIrisan(komposisi[jenis] ?? [], MAKS_IRISAN);

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Isi data master" deskripsi={`${angka(total)} ${JENIS[jenis].ket}`} />
        <div className="px-4">
          <Segmen label="Pilih data" value={jenis} onChange={setDipilih} opsi={tersedia.map((j) => ({ value: j, label: JENIS[j].label }))} className="flex-wrap" />
        </div>
        {total > 0 ? (
          <ul className="flex flex-col gap-2.5 px-4">
            {utama.map(({ kunci, jumlah }) => (
              <Batang key={kunci ?? ""} label={labelIrisan(jenis, kunci)} jumlah={jumlah} total={total} pudar={kunci === null} />
            ))}
            {lainnya && <Batang label={`${lainnya.jenis} jenis lainnya`} jumlah={lainnya.jumlah} total={total} pudar />}
          </ul>
        ) : (
          <KosongData ikon={ChartNoAxesColumn} judul="Belum ada data" deskripsi="Data ini belum diisi." />
        )}
      </section>
    </Card>
  );
}
