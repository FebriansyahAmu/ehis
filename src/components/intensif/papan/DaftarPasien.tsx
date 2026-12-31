import { useId, useState } from "react";
import { HeartPulse, X } from "lucide-react";
import { NADA_KELAS } from "@/components/shared/bed/nadaBed";
import { CariCepat } from "@/components/shared/landing/CariCepat";
import { PilihTampilan, type Tampilan } from "@/components/shared/landing/PilihTampilan";
import { Segmen, SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import { useParamUrl } from "@/hooks/useParamUrl";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { BAGIAN } from "@/lib/intensif/bagian";
import { diRuangan, hitungPasien, pilihPasien, type PenghuniIntensif, type SaringanIntensif, type UrutIntensif } from "@/lib/intensif/ringkasan";
import { SEMUA } from "@/lib/ruangan/petaBed";
import type { RuanganIntensifDTO } from "@/lib/schemas/intensif/papan";
import { cn } from "@/lib/ui/utils";
import { KartuPasien } from "./KartuPasien";
import { TabelPasien } from "./TabelPasien";
import { useSaringanIntensif } from "./useSaringanIntensif";

const TAMPILAN = makeIngatan<Tampilan>({ maks: 1 });

const SARINGAN: readonly { value: SaringanIntensif; label: string; dot: string }[] = [
  { value: "terlambat", label: "Pantauan terlambat", dot: "bg-rose-500" },
  { value: "ventilator", label: "Memakai ventilator", dot: "bg-sky-500" },
  { value: "keluar", label: "Siap keluar", dot: "bg-emerald-500" },
];

const URUTAN: Record<UrutIntensif, string> = {
  terlambat: "Pantauan terlambat dulu",
  bed: "Urutan bed",
  lama: "Rawat terlama",
  nama: "Nama A–Z",
};

function TidakAda({ tersaring, onHapus }: { tersaring: boolean; onHapus: () => void }) {
  return (
    <Empty className="rounded-xl bg-white py-12 shadow-xs">
      <EmptyHeader>
        <EmptyMedia variant="icon"><HeartPulse aria-hidden="true" /></EmptyMedia>
        <EmptyTitle className="text-sm">{tersaring ? "Tidak ada pasien yang cocok" : "Belum ada pasien di ruangan intensif"}</EmptyTitle>
        <EmptyDescription className="text-xs">
          {tersaring ? "Ubah kata kunci atau saringan." : "Pasien yang sudah diterima di ruangan intensif tampil di sini."}
        </EmptyDescription>
      </EmptyHeader>
      {tersaring && <EmptyContent><Button type="button" variant="outline" size="xs" onClick={onHapus}>Hapus saringan</Button></EmptyContent>}
    </Empty>
  );
}

export function DaftarPasien({ penghuni, ruangan }: { penghuni: readonly PenghuniIntensif[]; ruangan: readonly RuanganIntensifDTO[] }) {
  const idJudul = useId();
  const [saringan, setSaringan] = useSaringanIntensif();
  const [pilihanRuangan, setRuangan] = useParamUrl("ruangan");
  const [cari, setCari] = useState("");
  const [urut, setUrut] = useState<UrutIntensif>("terlambat");
  const [tampilan, setTampilan] = useNilaiIngat(TAMPILAN, "pasien", "kartu");

  const ruanganId = ruangan.find(({ id }) => id === pilihanRuangan)?.id ?? null;
  const setempat = diRuangan(penghuni, ruanganId);
  const jumlah = hitungPasien(setempat);
  const tampil = pilihPasien(penghuni, { saringan, ruanganId, cari, urut });
  const tersaring = saringan !== null || ruanganId !== null || cari.trim() !== "";

  function hapusSaringan() {
    setSaringan(null);
    setRuangan(null);
    setCari("");
  }

  return (
    <section id={BAGIAN.pasien} aria-labelledby={idJudul} className="flex scroll-mt-4 flex-col gap-3">
      <header className="flex flex-wrap items-baseline gap-x-2">
        <h2 id={idJudul} className="text-sm font-semibold text-slate-900">Pasien di ruangan intensif</h2>
        <p role="status" className="text-[11px] text-muted-foreground tabular-nums">
          {tersaring ? `${tampil.length} dari ${penghuni.length} pasien` : `${penghuni.length} pasien`}
        </p>
      </header>

      {penghuni.length > 0 && (
        <>
          <div className="flex items-center gap-2">
            <Segmen
              label="Saring keadaan pasien"
              value={saringan ?? SEMUA}
              onChange={(pilihan) => setSaringan(pilihan === SEMUA ? null : pilihan)}
              opsi={[{ value: SEMUA, label: "Semua", n: setempat.length }, ...SARINGAN.map((s) => ({ ...s, n: jumlah[s.value] }))]}
              className="min-w-0"
            />
            <PilihTampilan tampilan={tampilan} onUbah={setTampilan} className="ml-auto shrink-0" />
          </div>
          <div role="group" aria-label="Saringan pasien" className="flex flex-wrap items-center gap-2">
            <CariCepat label="Cari nama, No. RM, bed, atau DPJP" nilai={cari} onUbah={setCari} />
            {ruangan.length > 1 && (
              <Select value={ruanganId ?? SEMUA} onValueChange={(id) => setRuangan(id === SEMUA ? null : id)}>
                <SelectTrigger size="sm" aria-label="Saring ruangan" className="h-8 max-w-52 bg-white text-xs"><SelectValue /></SelectTrigger>
                <SelectContent data-accent="teal">
                  <SelectItem value={SEMUA} className="text-xs">Semua ruangan</SelectItem>
                  {ruangan.map(({ id, nama, jenis }) => (
                    <SelectItem key={id} value={id} className="text-xs">
                      <span aria-hidden="true" className={cn("size-1.5 rounded-full", NADA_KELAS[jenis].dot)} />
                      {nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select value={urut} onValueChange={(u) => setUrut(u as UrutIntensif)}>
              <SelectTrigger size="sm" aria-label="Urutkan" className="h-8 bg-white text-xs"><SelectValue /></SelectTrigger>
              <SelectContent data-accent="teal">
                {Object.entries(URUTAN).map(([nilai, label]) => <SelectItem key={nilai} value={nilai} className="text-xs">{label}</SelectItem>)}
              </SelectContent>
            </Select>
            {tersaring && (
              <Button type="button" variant="ghost" size="xs" onClick={hapusSaringan} className={cn(SENTUH, "text-slate-600")}>
                <X aria-hidden="true" />Hapus saringan
              </Button>
            )}
          </div>
        </>
      )}

      {tampil.length === 0 && <TidakAda tersaring={penghuni.length > 0} onHapus={hapusSaringan} />}
      {tampil.length > 0 && tampilan === "daftar" && <TabelPasien penghuni={tampil} idJudul={idJudul} />}
      {tampil.length > 0 && tampilan === "kartu" && (
        <ul className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3 @7xl:grid-cols-4">
          {tampil.map((p) => <li key={p.pasien.kunjunganId}><KartuPasien penghuni={p} /></li>)}
        </ul>
      )}
    </section>
  );
}
