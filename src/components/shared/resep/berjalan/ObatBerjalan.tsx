"use client";

import { useState } from "react";
import { CalendarPlus, ChevronDown, CircleStop, Pill } from "lucide-react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { useSaat } from "@/hooks/useSaat";
import { hentikanObat, lanjutkanObat } from "@/lib/api/resep/resep";
import { kirimSekali } from "@/lib/draf/kirimSekali";
import { belumDikonfirmasi } from "@/lib/resep/instruksi";
import type { HentiObatInput } from "@/lib/schemas/resep/resep";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import type { ResepKunjungan } from "../useResepKunjungan";
import { DialogHentikan } from "./DialogHentikan";
import { DialogLanjutkan } from "./DialogLanjutkan";
import { InstruksiPerluKonfirmasi } from "./InstruksiPerluKonfirmasi";
import { susunBerjalan, type ObatPasien } from "./susunBerjalan";

const aturan = ({ item: { dosisSekali, dosis, signa, rute } }: ObatPasien) =>
  [dosisSekali ?? dosis, signa, rute].filter(Boolean).join(" · ");

function tulisBatas({ tahapBatas, hari, item: { batas } }: ObatPasien): string | null {
  if (!batas || tahapBatas === "berjalan") return null;
  const pada = waktuSingkat(batas.sampai);
  if (tahapBatas === "segera") return `${batas.otomatis ? "Berhenti otomatis" : "Habis"} ${pada}. Lanjutkan bila masih diperlukan`;
  return batas.otomatis
    ? `Berhenti otomatis sejak ${pada}. Perawat tidak lagi diminta memberikannya`
    : `Sudah hari ke-${hari}, resepnya hanya sampai ${pada}`;
}

const belumKonfirmasi = ({ item: { instruksi } }: ObatPasien): string[] =>
  instruksi.filter(belumDikonfirmasi).map(({ sumber, dokter }) => `Instruksi ${sumber.toLowerCase()} dari ${dokter} belum dikonfirmasi`);

const peringatan = (obat: ObatPasien): string[] => [
  tulisBatas(obat),
  obat.ganda && "Ada di dua resep yang masih berjalan",
  ...belumKonfirmasi(obat),
].filter((teks): teks is string => !!teks);

interface Tindakan {
  jenis: "hentikan" | "lanjutkan";
  obat: ObatPasien;
}

function BarisBerjalan({ obat, onTindakan }: { obat: ObatPasien; onTindakan?: (jenis: Tindakan["jenis"]) => void }) {
  const { item, hari, penulis, tahap } = obat;
  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-2.5">
      <div className="min-w-48 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-900">
          {item.namaObat}
          {item.isHAM && <Badge className="h-4 rounded bg-rose-600 px-1 text-[10px] font-semibold text-white">HAM</Badge>}
        </p>
        <p className="text-[11px] text-slate-600">{aturan(obat)}</p>
        <p className="text-[11px] text-muted-foreground tabular-nums">Hari ke-{hari} · {penulis} · {tahap}</p>
        {peringatan(obat).map((teks) => <p key={teks} className="text-[11px] font-medium text-amber-800">{teks}</p>)}
      </div>
      {onTindakan && (
        <div className="flex shrink-0 gap-1.5">
          {obat.tahapBatas !== "berjalan" && (
            <Button
              type="button" variant="outline" size="xs" onClick={() => onTindakan("lanjutkan")} aria-label={`Lanjutkan ${item.namaObat}`}
              className={cn(SENTUH, "bg-white text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900")}
            >
              <CalendarPlus aria-hidden="true" />Lanjutkan
            </Button>
          )}
          <Button
            type="button" variant="outline" size="xs" onClick={() => onTindakan("hentikan")} aria-label={`Hentikan ${item.namaObat}`}
            className={cn(SENTUH, "bg-white text-rose-700 hover:bg-rose-50 hover:text-rose-800")}
          >
            <CircleStop aria-hidden="true" />Hentikan
          </Button>
        </div>
      )}
    </li>
  );
}

function BarisDihentikan({ obat }: { obat: ObatPasien }) {
  const { item } = obat;
  const { henti } = item;
  return henti && (
    <li className="px-4 py-2">
      <p className="text-xs text-slate-700">{item.namaObat}</p>
      <p className="text-[11px] text-muted-foreground tabular-nums">
        {waktuSingkat(henti.pada)} · {henti.oleh} · {[henti.alasan, henti.catatan].filter(Boolean).join(", ")}
      </p>
      {belumKonfirmasi(obat).map((teks) => <p key={teks} className="text-[11px] font-medium text-amber-800">{teks}</p>)}
    </li>
  );
}

export function ObatBerjalan({ kunjunganId, resep, bisaHentikan }: { kunjunganId: string; resep: ResepKunjungan; bisaHentikan: boolean }) {
  const { data, galat, memuat, muat, perbarui, tersimpan } = resep;
  const [tindakan, setTindakan] = useState<Tindakan | null>(null);
  const saat = useSaat();
  if (!tersimpan) return null;

  const { berjalan, dihentikan } = susunBerjalan(data ?? [], saat);

  async function hentikan({ resepId, item }: ObatPasien, isian: HentiObatInput) {
    perbarui(await hentikanObat(kunjunganId, resepId, item.id, isian));
    toast.success("Obat dihentikan", item.namaObat);
  }

  async function lanjutkan({ resepId, item }: ObatPasien, hari: number) {
    perbarui(await kirimSekali(`lanjut-obat:${item.id}`, { hari }, (isi, id) => lanjutkanObat(kunjunganId, resepId, item.id, isi, id)));
    toast.success(`Dilanjutkan ${hari} hari`, item.namaObat);
  }

  return (
    <section data-accent="emerald" aria-labelledby="obat-berjalan" className="rounded-xl bg-white ring-1 ring-slate-200">
      <header className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3">
        <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
          <Pill className="size-3.5" />
        </span>
        <div className="min-w-0">
          <h3 id="obat-berjalan" className="text-xs font-semibold text-slate-900">
            Obat berjalan {data && <span className="font-normal text-muted-foreground tabular-nums">({berjalan.length})</span>}
          </h3>
          <p className="text-[11px] text-muted-foreground">Obat yang dihentikan tidak lagi diminta di MAR perawat</p>
        </div>
      </header>
      {galat && <div className="p-3"><GalatMuatan sebutan="Obat berjalan" adaData={!!data} galat={galat} onUlang={() => void muat()} /></div>}
      <InstruksiPerluKonfirmasi kunjunganId={kunjunganId} resep={resep} className="border-b border-amber-200" />
      {!data && memuat && <div className="p-4"><Skeleton className="h-16 rounded-lg" /></div>}
      {data && berjalan.length === 0 && (
        <p className="px-4 py-5 text-center text-xs text-muted-foreground">Belum ada obat rawat inap yang berjalan</p>
      )}
      {berjalan.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {berjalan.map((o) => <BarisBerjalan key={o.item.id} obat={o} onTindakan={bisaHentikan ? (jenis) => setTindakan({ jenis, obat: o }) : undefined} />)}
        </ul>
      )}
      {dihentikan.length > 0 && (
        <Collapsible className="border-t border-slate-100">
          <CollapsibleTrigger className="group flex w-full items-center gap-1.5 px-4 py-2 text-left text-[11px] font-medium text-slate-700 outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring">
            <ChevronDown aria-hidden="true" className="size-3.5 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
            Sudah dihentikan ({dihentikan.length})
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="divide-y divide-slate-100 border-t border-slate-100">
              {dihentikan.map((o) => <BarisDihentikan key={o.item.id} obat={o} />)}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}
      {tindakan?.jenis === "hentikan" && (
        <DialogHentikan obat={tindakan.obat} onHentikan={(isian) => hentikan(tindakan.obat, isian)} onTutup={() => setTindakan(null)} />
      )}
      {tindakan?.jenis === "lanjutkan" && (
        <DialogLanjutkan obat={tindakan.obat} onLanjutkan={(hari) => lanjutkan(tindakan.obat, hari)} onTutup={() => setTindakan(null)} />
      )}
    </section>
  );
}
