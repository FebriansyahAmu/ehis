import { useCallback, useEffect, useRef, useState } from "react";
import { History } from "lucide-react";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { KerangkaDaftar, KosongData } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { sesiLoket } from "@/lib/api/antrean/sesiLoket";
import type { LayananLoket } from "@/lib/schemas/antrean/nilai";
import type { AksiDiLoket, RiwayatLoketDTO, SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";
import { fmtJam } from "./boardShared";

const AKSI: Record<AksiDiLoket, { label: string; tone: BadgeTone; grup: Grup }> = {
  bukaLoket: { label: "Buka loket", tone: "emerald", grup: "loket" },
  tutupLoket: { label: "Tutup loket", tone: "slate", grup: "loket" },
  panggilAdmisi: { label: "Panggil", tone: "blue", grup: "panggil" },
  panggilFarmasi: { label: "Panggil", tone: "blue", grup: "panggil" },
  lewatiFarmasi: { label: "Lewati", tone: "amber", grup: "panggil" },
  lewatiTelaah: { label: "Lewati", tone: "amber", grup: "panggil" },
  layaniAdmisi: { label: "Respon", tone: "teal", grup: "respon" },
  tidakHadir: { label: "Tidak hadir", tone: "rose", grup: "gugur" },
  batal: { label: "Batal", tone: "rose", grup: "gugur" },
};
const GRUP = { panggil: "Panggilan", respon: "Respon", gugur: "Batal / tidak hadir", loket: "Buka dan tutup" } as const;
type Grup = keyof typeof GRUP;
type Saring = "semua" | Grup;

export function RiwayatLoketSheet({ sesi, open, onOpenChange }: { sesi: SesiLoketDTO; open: boolean; onOpenChange: (buka: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent data-accent="emerald" className="w-full gap-0 overflow-y-auto border-0 p-0 text-foreground sm:max-w-md">
        <SheetHeader className="gap-0.5 p-4 pr-12">
          <SheetTitle className="text-sm">Riwayat {sesi.loket.nama}</SheetTitle>
          <SheetDescription className="text-xs">Sejak loket dibuka pukul {fmtJam(sesi.dibukaAt)}, terbaru di atas.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-3 px-4 pb-4">
          <Isi sesiId={sesi.id} layanan={sesi.layanan} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

const KOSONG: Record<LayananLoket, string> = {
  Admisi: "Panggilan, respon, dan pembatalan tercatat di sini.",
  Farmasi: "Panggilan dari loket ini tercatat di sini.",
};

function Isi({ sesiId, layanan }: { sesiId: string; layanan: LayananLoket }) {
  const [riwayat, setRiwayat] = useState<RiwayatLoketDTO[] | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [saring, setSaring] = useState<Saring>("semua");
  const berjalan = useRef<AbortController | null>(null);

  const muat = useCallback(async () => {
    berjalan.current?.abort();
    const { signal } = (berjalan.current = new AbortController());
    try {
      const hasil = await sesiLoket[layanan].riwayat(sesiId, signal);
      if (signal.aborted) return;
      setRiwayat(hasil);
      setGalat(null);
    } catch (e) {
      if (!signal.aborted) setGalat(pesanGalat(e));
    }
  }, [sesiId, layanan]);

  useEffect(() => {
    const awal = window.setTimeout(() => void muat(), 0);
    return () => {
      window.clearTimeout(awal);
      berjalan.current?.abort();
    };
  }, [muat]);

  if (galat) return <GalatSederhana judul="Riwayat belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />;
  if (!riwayat) return <KerangkaDaftar baris={5} tinggi="h-10" />;
  if (riwayat.length === 0) {
    return <KosongData ikon={History} judul="Belum ada aktivitas" deskripsi={KOSONG[layanan]} />;
  }

  const perGrup = Map.groupBy(riwayat, (r) => AKSI[r.aksi].grup);
  const opsi = [
    { value: "semua" as Saring, label: "Semua", jumlah: riwayat.length },
    ...[...perGrup].map(([grup, isi]) => ({ value: grup as Saring, label: GRUP[grup], jumlah: isi.length })),
  ];
  const tampil = saring === "semua" ? riwayat : (perGrup.get(saring) ?? []);
  return (
    <>
      <SegmenFilter label="Saring jenis aksi" opsi={opsi} value={saring} onChange={setSaring} />
      <ol className="flex flex-col gap-0.5 rounded-xl bg-slate-50 p-1">
        {tampil.map((r) => (
          <li key={r.id} className="flex items-start gap-2.5 rounded-lg px-2 py-2">
            <BadgeNada tone={AKSI[r.aksi].tone} className="mt-px w-20 shrink-0 justify-start">
              {AKSI[r.aksi].label}
            </BadgeNada>
            <div className="min-w-0 flex-1">
              <p className="text-xs wrap-break-word tabular-nums">{[r.nomor, r.keterangan].filter(Boolean).join(" · ") || r.oleh}</p>
              {(r.nomor || r.keterangan) && <p className="text-[11px] text-muted-foreground">{r.oleh}</p>}
            </div>
            <time dateTime={r.waktu} className="text-[11px] text-muted-foreground tabular-nums">
              {fmtJam(r.waktu)}
            </time>
          </li>
        ))}
      </ol>
    </>
  );
}
