import { Segmen } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { useParamUrl } from "@/hooks/useParamUrl";
import { hitungBed, pasienDi, saringRuangan, type SaringanIntensif } from "@/lib/intensif/ringkasan";
import { labelKelas } from "@/lib/ruangan/jenisRuangan";
import type { RuanganIntensifDTO } from "@/lib/schemas/intensif/papan";
import { KartuBed, KartuPasien } from "./KartuBed";

const SEMUA = "semua";

const SEBUTAN: Record<SaringanIntensif, { judul: string; kosong: string }> = {
  ventilator: { judul: "Pasien yang memakai ventilator", kosong: "Tidak ada pasien yang memakai ventilator" },
  terlambat: { judul: "Pasien yang pantauannya terlambat", kosong: "Semua pasien dipantau tepat waktu" },
  keluar: { judul: "Pasien yang siap keluar", kosong: "Belum ada pasien yang siap keluar" },
};

function ketRuangan(ruangan: RuanganIntensifDTO): string {
  const { terisi, dipesan, total } = hitungBed([ruangan]);
  if (total === 0) return "Belum ada bed aktif";
  return `${terisi} dari ${total} bed terisi${dipesan > 0 ? `, ${dipesan} dipesan` : ""}`;
}

function SatuRuangan({ ruangan, disaring }: { ruangan: RuanganIntensifDTO; disaring: boolean }) {
  const { id, nama, jenis, bed, tanpaBed } = ruangan;
  return (
    <section aria-labelledby={`ruangan-${id}`} className="flex flex-col gap-2">
      <header className="flex flex-wrap items-baseline gap-x-2">
        <h2 id={`ruangan-${id}`} className="text-sm font-semibold text-slate-900">{nama}</h2>
        <p className="text-xs text-slate-500 tabular-nums">
          {nama === labelKelas(jenis) ? "" : `${labelKelas(jenis)} · `}{disaring ? `${pasienDi(ruangan).length} pasien` : ketRuangan(ruangan)}
        </p>
      </header>
      <ul className="grid grid-cols-1 gap-2.5 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
        {bed.map((b) => <li key={b.id}><KartuBed bed={b} /></li>)}
        {tanpaBed.map((p) => <li key={p.kunjunganId}><KartuPasien bed={null} pasien={p} /></li>)}
      </ul>
    </section>
  );
}

export function PapanBed({ ruangan, saringan, onHapusSaringan }: {
  ruangan: readonly RuanganIntensifDTO[];
  saringan: SaringanIntensif | null;
  onHapusSaringan: () => void;
}) {
  const [pilihan, setPilihan] = useParamUrl("ruangan");
  const dipilih = ruangan.find((r) => r.id === pilihan);
  const tampil = saringRuangan(dipilih ? [dipilih] : ruangan, saringan);

  return (
    <div className="flex flex-col gap-4">
      {(ruangan.length > 1 || saringan) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {ruangan.length > 1 && (
            <Segmen
              label="Ruangan intensif"
              value={dipilih?.id ?? SEMUA}
              onChange={(id) => setPilihan(id === SEMUA ? null : id)}
              opsi={[{ value: SEMUA, label: "Semua ruangan" }, ...ruangan.map((r) => ({ value: r.id, label: r.nama, n: pasienDi(r).length }))]}
            />
          )}
          {saringan && (
            <p className="flex items-center gap-1 text-xs text-slate-700">
              {SEBUTAN[saringan].judul}
              <Button type="button" variant="link" size="xs" onClick={onHapusSaringan}>Tampilkan semua bed</Button>
            </p>
          )}
        </div>
      )}
      {tampil.map((r) => <SatuRuangan key={r.id} ruangan={r} disaring={saringan !== null} />)}
      {saringan && tampil.length === 0 && (
        <Empty className="rounded-xl bg-white p-8 shadow-xs">
          <EmptyHeader>
            <EmptyTitle className="text-sm">{SEBUTAN[saringan].kosong}</EmptyTitle>
            {dipilih && <EmptyDescription className="text-xs">Yang diperiksa hanya {dipilih.nama}</EmptyDescription>}
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}
