"use client";

// Antrean farmasi rawat jalan — proyeksi antreanStore (Task 5 poli selesai → masuk antrean). Panggil
// & panggil ulang di sini; Task 6/7 mengikuti Worklist resep. Saringan status + cari; menunggu
// diurutkan dari yang paling lama. Komponen shadcn: Input · Button · Empty.

import { useEffect, useMemo, useState } from "react";
import { Search, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Segmen } from "@/components/shared/landing/Segmen";
import { toast } from "@/lib/ui/toastStore";
import { seedAntrean } from "@/lib/antrean/antreanStore";
import { buildSeedAntrean } from "@/lib/antrean/antreanSeed";
import {
  useFarmasiQueue, panggilFarmasi, panggilUlangFarmasi, FARMASI_QUEUE_SEQUENCE,
  type FarmasiQueueEntry, type FarmasiQueueStatus,
} from "@/lib/farmasi/farmasiQueueStore";
import FarmasiQueueCard, { ANTREAN_TAMPIL } from "./FarmasiQueueCard";

type Saring = "aktif" | FarmasiQueueStatus | "semua";
const cocok = (e: FarmasiQueueEntry, s: Saring) => s === "semua" || (s === "aktif" ? e.status !== "Selesai" : e.status === s);
const URUT: Record<FarmasiQueueStatus, number> = { Dipanggil: 0, Menunggu_Farmasi: 1, Disiapkan: 2, Selesai: 3 };

export default function FarmasiQueueBoard({ now }: { now: number }) {
  const queue = useFarmasiQueue();
  const [saring, setSaring] = useState<Saring>("aktif");
  const [q, setQ] = useState("");

  // Seed contoh saat store antrean kosong → worklist punya data untuk demo.
  useEffect(() => { seedAntrean(buildSeedAntrean()); }, []);

  const dasar = useMemo(() => {
    const kata = q.trim().toLowerCase();
    if (!kata) return queue;
    return queue.filter((e) => [e.nama, e.noRM ?? "", e.nomorAntrean, e.poli, e.dokter].join(" ").toLowerCase().includes(kata));
  }, [queue, q]);
  const rows = useMemo(
    () => dasar
      .filter((e) => cocok(e, saring))
      .sort((a, b) => URUT[a.status] - URUT[b.status] || (a.t5At ?? 0) - (b.t5At ?? 0)),
    [dasar, saring],
  );
  const n = (s: Saring) => dasar.filter((e) => cocok(e, s)).length;

  function panggil(e: FarmasiQueueEntry) {
    panggilFarmasi(e.kodebooking);
    toast.success(`Memanggil ${e.nomorAntrean}`, `${e.nama} ke loket farmasi`);
  }
  function panggilUlang(e: FarmasiQueueEntry) {
    const k = panggilUlangFarmasi(e.kodebooking);
    toast.success(`Panggil ulang ${e.nomorAntrean}`, `Pemanggilan ke-${k + 1}`);
  }

  return (
    <section aria-labelledby="antrean-farmasi" className="@container flex flex-col gap-3">
      <h2 id="antrean-farmasi" className="sr-only">Antrean farmasi</h2>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-2.5 shadow-xs ring-1 ring-slate-200">
        <Segmen
          label="Status antrean"
          value={saring}
          onChange={setSaring}
          opsi={[
            { value: "aktif" as const, label: "Belum selesai", n: n("aktif") },
            ...FARMASI_QUEUE_SEQUENCE.map((s) => ({ value: s, label: ANTREAN_TAMPIL[s].label, dot: ANTREAN_TAMPIL[s].dot, n: n(s) })),
            { value: "semua" as const, label: "Semua", n: n("semua") },
          ]}
        />
        <search className="relative ml-auto min-w-48 flex-1 basis-56">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, No. RM, nomor antrean, poli…"
            aria-label="Cari antrean"
            className="h-7 bg-white pl-8 text-xs"
          />
        </search>
        {q && (
          <Button variant="ghost" size="xs" onClick={() => setQ("")} className="text-slate-600">
            <X aria-hidden="true" /> Bersihkan
          </Button>
        )}
      </div>

      <p role="status" className="text-[11px] text-muted-foreground tabular-nums">{rows.length} pasien</p>

      {rows.length === 0 ? (
        <Empty className="rounded-xl bg-white py-10 shadow-xs ring-1 ring-slate-200">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Users aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">{q ? "Tidak ada antrean yang cocok" : "Antrean farmasi kosong"}</EmptyTitle>
            <EmptyDescription className="text-xs">Pasien rawat jalan masuk antrean otomatis setelah dokter poli menyelesaikan pemeriksaan.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {rows.map((e) => (
            <li key={e.kodebooking}>
              <FarmasiQueueCard entry={e} now={now} onPanggil={panggil} onPanggilUlang={panggilUlang} />
            </li>
          ))}
        </ul>
      )}

      <p className="text-[11px] text-muted-foreground">
        Status <b className="font-medium text-slate-700">Disiapkan</b> dan <b className="font-medium text-slate-700">Diserahkan</b> berubah sendiri
        mengikuti telaah dan serah terima di Worklist resep.
      </p>
    </section>
  );
}
