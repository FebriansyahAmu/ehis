"use client";

import { useState } from "react";
import { Ban, ClipboardCheck, Pill, ShieldAlert } from "lucide-react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Segmen, SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/contexts/SessionContext";
import { useCan } from "@/components/auth/Can";
import { catatInstruksiObat, type MarEntryInput, type MarObatDTO } from "@/lib/api/mar/mar";
import { adalahUuid } from "@/lib/core/uuid";
import type { RawatInapPatientDetail } from "@/lib/data";
import { kirimSekali } from "@/lib/draf/kirimSekali";
import { menitDari } from "@/lib/mar/jadwalMar";
import { kodeGanda } from "@/lib/resep/obatBerjalan";
import type { InstruksiObatInput } from "@/lib/schemas/resep/resep";
import { tambahHari } from "@/lib/sep/pulangSep";
import { SHIFT, type Dinas } from "@/lib/shift/jamShift";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { DialogCatatMar, type SasaranCatat } from "./mar/DialogCatatMar";
import { DialogInstruksi } from "./mar/DialogInstruksi";
import { obatContoh, tulisAkhir, tulisHari, tulisWaktu } from "./mar/marShared";
import { TabelMar } from "./mar/TabelMar";
import { useMar } from "./mar/useMar";

const JUMLAH_HARI = 7;
const MENIT_SEHARI = 1440;

function Angka({ label, nilai, dari, nada }: { label: string; nilai: number; dari?: number; nada?: "awas" }) {
  return (
    <div className={cn("rounded-xl px-3 py-2 ring-1 ring-inset", nada === "awas" && nilai > 0 ? "bg-amber-50 ring-amber-200" : "bg-white ring-slate-200")}>
      <dt className="text-[11px] text-slate-600">{label}</dt>
      <dd className="text-lg font-semibold text-slate-900 tabular-nums">
        {nilai}{dari !== undefined && <span className="text-xs font-normal text-muted-foreground"> dari {dari}</span>}
      </dd>
    </div>
  );
}

const samaDinas = (a: Dinas, b: Dinas): boolean => a.tanggal === b.tanggal && a.shift === b.shift;

export default function MARTab({ patient }: { patient: RawatInapPatientDetail }) {
  const { session } = useSession();
  const { data, galat, memuat, muat, catat, jadwal, kini } = useMar(patient.id, (patient.resepRI?.items ?? []).filter((i) => i.aktif).map(obatContoh));
  const [pilihan, setPilihan] = useState<Dinas | null>(null);
  const [sasaran, setSasaran] = useState<SasaranCatat | null>(null);
  const [diinstruksi, setDiinstruksi] = useState<MarObatDTO | null>(null);
  const bisaInstruksi = useCan()("clinical.keperawatan", "create") && adalahUuid(patient.id);

  const berjalan = jadwal.dinasPada(kini);
  const dinas = pilihan ?? berjalan;
  const sedangDinas = samaDinas(dinas, berjalan);
  const { mulai, akhir } = jadwal.rentangShift(dinas);
  const halangan = jadwal.halanganCatat(dinas, kini);

  const semuaObat = data?.obat ?? [];
  const signa = new Map(semuaObat.map((o) => [o.id, o.signa]));
  const entri = (data?.entri ?? []).filter((e) => samaDinas(jadwal.dinasCatatan(e, signa.get(e.resepItemId)), dinas));
  const obat = semuaObat.filter((o) => (!jadwal.sebelumResep(o, dinas) && !jadwal.sesudahBerakhir(o, dinas)) || entri.some((e) => e.resepItemId === o.id));
  const baruBerakhir = sedangDinas
    ? semuaObat.filter((o) => o.akhir && !obat.includes(o) && menitDari(kini) - menitDari(o.akhir.pada) <= MENIT_SEHARI)
    : [];
  const ganda = kodeGanda(semuaObat.filter((o) => !o.akhir));
  const dosis = obat.flatMap((o) => jadwal.jamWajib(o, dinas).map((jam) => ({ ...o, jam })));
  const belum = dosis.filter((d) => !entri.some((e) => e.resepItemId === d.id && e.jadwal === d.jam));
  const diberikan = entri.filter((e) => e.status === "Diberikan").length;
  const hamBelum = sedangDinas ? belum.filter((d) => d.isHAM).length : 0;

  function buka(terpilih: SasaranCatat) {
    setSasaran(terpilih);
    void muat();
  }

  async function simpan(isian: MarEntryInput) {
    await catat(isian);
    toast.success("Pemberian obat dicatat", sasaran?.obat.namaObat);
  }

  async function catatInstruksi(isian: InstruksiObatInput) {
    await kirimSekali(`instruksi-obat:${isian.resepItemId}`, isian, (isi, id) => catatInstruksiObat(patient.id, isi, id));
    toast.success(isian.jenis === "Henti" ? "Obat dihentikan" : `Dilanjutkan ${isian.hari} hari`, diinstruksi?.namaObat);
    await muat();
  }

  return (
    <div data-accent="emerald" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
          <ClipboardCheck className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">Pemberian obat (MAR)</h2>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            Shift {dinas.shift} · {tulisWaktu(mulai)} sampai {tulisWaktu(akhir)}
          </p>
        </div>
        {!sedangDinas && (
          <Button type="button" variant="outline" size="xs" onClick={() => setPilihan(null)} className={cn(SENTUH, "ml-auto bg-white")}>
            Ke shift sekarang
          </Button>
        )}
      </div>

      <GalatMuatan sebutan="Catatan pemberian obat" adaData={!!data} galat={galat} onUlang={() => void muat()} />

      <div className="flex flex-wrap items-center gap-2">
        <Segmen
          label="Tanggal dinas"
          value={dinas.tanggal}
          onChange={(tanggal) => setPilihan({ tanggal, shift: dinas.shift })}
          opsi={Array.from({ length: JUMLAH_HARI }, (_, i) => tambahHari(kini.slice(0, 10), i - JUMLAH_HARI + 1)).map((t) => ({ value: t, label: tulisHari(t) }))}
        />
        <Segmen
          label="Shift"
          value={dinas.shift}
          onChange={(shift) => setPilihan({ tanggal: dinas.tanggal, shift })}
          opsi={SHIFT.map((s) => ({ value: s, label: s }))}
        />
      </div>

      {hamBelum > 0 && (
        <p role="status" className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed font-medium text-rose-900">
          <ShieldAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {hamBelum} dosis obat High Alert belum dicatat di shift ini. Pemberiannya wajib dicek dua orang.
        </p>
      )}

      {baruBerakhir.length > 0 && (
        <div role="status" className="flex items-start gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs/relaxed text-slate-800">
          <Ban aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <div className="min-w-0">
            <p className="font-medium">Berakhir dalam 24 jam terakhir, jangan diberikan lagi</p>
            <ul>
              {baruBerakhir.map((o) => o.akhir && <li key={o.id}>{o.namaObat}. {tulisAkhir(o.akhir)}</li>)}
            </ul>
          </div>
        </div>
      )}

      {data && obat.length > 0 && (
        <>
          <dl className="grid grid-cols-3 gap-2">
            <Angka label="Diberikan" nilai={diberikan} />
            <Angka label="Tidak diberikan" nilai={entri.length - diberikan} />
            <Angka label="Dosis terjadwal belum dicatat" nilai={belum.length} dari={dosis.length} nada={sedangDinas ? "awas" : undefined} />
          </dl>
          <TabelMar
            obat={obat} entri={entri} dinas={dinas} jadwal={jadwal} kini={kini} ganda={ganda} halangan={halangan} lewat={kini > akhir}
            onPilih={(o, jam, e) => buka({ obat: o, dinas, jadwal: jam, entri: e })}
            onInstruksi={bisaInstruksi && sedangDinas ? setDiinstruksi : undefined}
          />
          {halangan && <p className="text-[11px] text-muted-foreground">{halangan}.</p>}
        </>
      )}
      {!data && memuat && <Skeleton className="h-48 rounded-xl" />}
      {data && obat.length === 0 && (
        <Empty className="rounded-xl bg-white py-10 ring-1 ring-slate-200">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Pill aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">{semuaObat.length > 0 ? "Belum ada obat pada shift ini" : "Belum ada obat rawat inap"}</EmptyTitle>
            <EmptyDescription className="text-xs">
              {semuaObat.length > 0
                ? "Obat pasien ini diresepkan sesudah shift ini berakhir, atau sudah dihentikan sebelum shift ini mulai."
                : "Obat muncul di sini sesudah dokter membuat resep. Obat pulang tidak ditampilkan."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {sasaran && (
        <DialogCatatMar
          kunjunganId={patient.id} sasaran={sasaran} obat={semuaObat.find((o) => o.id === sasaran.obat.id) ?? sasaran.obat}
          aturan={jadwal} kini={kini} perawat={session?.namaTampil ?? "Perawat"}
          onCatat={simpan} onTutup={() => setSasaran(null)}
        />
      )}
      {diinstruksi && (
        <DialogInstruksi kunjunganId={patient.id} obat={diinstruksi} onCatat={catatInstruksi} onTutup={() => setDiinstruksi(null)} />
      )}
    </div>
  );
}
