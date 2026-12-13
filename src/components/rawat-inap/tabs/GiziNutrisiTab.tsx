"use client";

// Tab Gizi & Nutrisi — Rawat Inap. Mengikuti Proses Asuhan Gizi Terstandar (PAGT, PMK 78/2013):
//   Ringkasan (alur + tindak lanjut) · Instruksi diet (≈ SATUSEHAT NutritionOrder, RI langkah 20)
//   · Asuhan gizi (ADIME dietisien) · Asupan makan (Comstock per waktu makan).
// Skrining gizi (MUST) tetap single source di Asesmen Awal → Skrining; BB/TB dari TTV — di sini
// hanya dibaca. kunjunganId UUID → DB (medicalrecord.gizi_*); selain itu demo lokal.

import { useCallback, useEffect, useState } from "react";
import { ClipboardList, LayoutDashboard, Salad, UtensilsCrossed } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import type { RawatInapPatientDetail } from "@/lib/data";
import { useSession } from "@/contexts/SessionContext";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { listObservasi } from "@/lib/api/observation";
import { getGiziList, type AsesmenGiziDTO } from "@/lib/api/asesmenMedis/asesmenGizi";
import {
  buatInstruksiDiet, catatAsupan, getGiziNutrisi, hapusAsupan, hentikanInstruksiDiet, tambahAsuhanGizi,
} from "@/lib/api/gizi/giziNutrisi";
import { bolehMenulisGizi, type WaktuMakan } from "@/lib/gizi/katalogGizi";
import type { AsuhanGiziInput, AsupanInput, GiziNutrisiDTO, InstruksiDietInput } from "@/lib/schemas/gizi/giziNutrisi";
import { RingkasanGizi, type SubGizi } from "./giziNutrisi/RingkasanGizi";
import { InstruksiDietPane } from "./giziNutrisi/InstruksiDietPane";
import { AsuhanGiziPane } from "./giziNutrisi/AsuhanGiziPane";
import { AsupanMakanPane } from "./giziNutrisi/AsupanMakanPane";
import { FormInstruksiDiet } from "./giziNutrisi/FormInstruksiDiet";
import { FormAsuhanGizi } from "./giziNutrisi/FormAsuhanGizi";
import { asuhanDemo, asupanDemo, instruksiDemo, seedDemo } from "./giziNutrisi/giziDemo";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SUB: { v: SubGizi; label: string; Icon: IconComponent }[] = [
  { v: "ringkasan", label: "Ringkasan", Icon: LayoutDashboard },
  { v: "instruksi", label: "Instruksi diet", Icon: Salad },
  { v: "asuhan", label: "Asuhan gizi", Icon: ClipboardList },
  { v: "asupan", label: "Asupan makan", Icon: UtensilsCrossed },
];

const pesanGalat = (e: unknown) => (e instanceof ApiError ? e.message : "Periksa koneksi lalu coba lagi");

export default function GiziNutrisiTab({ patient }: { patient: RawatInapPatientDetail }) {
  const kunjunganId = patient.id;
  const isPersisted = UUID_RE.test(kunjunganId);
  const { session, can } = useSession();
  const nama = session?.namaTampil ?? "Petugas";
  const bisaCatat = !isPersisted || can("clinical.rekammedis", "create");
  const bisaInstruksi = !isPersisted || (bisaCatat && !!session && bolehMenulisGizi(session.roles, session.isSuperuser));

  const [sub, setSub] = useState<SubGizi>("ringkasan");
  const [data, setData] = useState<GiziNutrisiDTO | null>(() => (isPersisted ? null : seedDemo(patient.noRM)));
  const [galatMuat, setGalatMuat] = useState(false);
  const [versi, setVersi] = useState(0);
  const [skrining, setSkrining] = useState<AsesmenGiziDTO | null>(null);
  const [antropo, setAntropo] = useState<{ bb: number | null; tb: number | null }>(() =>
    !isPersisted && patient.noRM === "RM-2025-003" ? { bb: 68, tb: 165 } : { bb: null, tb: null });
  const [formDiet, setFormDiet] = useState(false);
  const [formAsuhan, setFormAsuhan] = useState(false);

  // Data gizi (dimuat ulang tiap simpan lewat `versi`).
  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    getGiziNutrisi(kunjunganId, ac.signal)
      .then((d) => { setData(d); setGalatMuat(false); })
      .catch((e) => { if (!ac.signal.aborted) { setGalatMuat(true); toast.error("Gagal memuat data gizi", pesanGalat(e)); } });
    return () => ac.abort();
  }, [isPersisted, kunjunganId, versi]);

  // Konteks baca-saja: skrining MUST terakhir + BB/TB terakhir dari TTV.
  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    getGiziList(kunjunganId, ac.signal).then((rows) => setSkrining(rows[0] ?? null)).catch(() => { /* tanpa izin / kosong */ });
    listObservasi(kunjunganId, ac.signal).then((rows) => {
      const urut = [...rows].sort((a, b) => b.waktuObservasi.localeCompare(a.waktuObservasi));
      setAntropo({
        bb: urut.find((r) => r.vitalSigns.beratBadan)?.vitalSigns.beratBadan ?? null,
        tb: urut.find((r) => r.vitalSigns.tinggiBadan)?.vitalSigns.tinggiBadan ?? null,
      });
    }).catch(() => { /* TTV opsional */ });
    return () => ac.abort();
  }, [isPersisted, kunjunganId]);

  /** Jalankan mutasi: persist → API + muat ulang; demo → ubah state lokal. */
  const jalankan = useCallback(async (judulOk: string, api: () => Promise<unknown>, demo: (d: GiziNutrisiDTO) => GiziNutrisiDTO): Promise<boolean> => {
    if (!isPersisted) {
      setData((d) => (d ? demo(d) : d));
      toast.success(judulOk, "Mode demo — tidak disimpan ke server");
      return true;
    }
    try {
      await api();
      toast.success(judulOk);
      setVersi((v) => v + 1);
      return true;
    } catch (e) {
      toast.error("Gagal menyimpan", pesanGalat(e));
      return false;
    }
  }, [isPersisted]);

  const simpanInstruksi = (v: InstruksiDietInput) => jalankan("Instruksi diet tersimpan", () => buatInstruksiDiet(kunjunganId, v), (d) => {
    const baru = instruksiDemo(v, nama);
    const lama = d.instruksi.map((i) => (i.status === "aktif" ? { ...i, status: "diganti" as const, berakhirAt: baru.waktuMulai } : i));
    return { ...d, instruksi: [baru, ...lama] };
  });
  const hentikan = (id: string, alasan: string) => jalankan("Instruksi diet dihentikan", () => hentikanInstruksiDiet(kunjunganId, id, alasan), (d) => ({
    ...d, instruksi: d.instruksi.map((i) => (i.id === id ? { ...i, status: "dihentikan" as const, berakhirAt: new Date().toISOString(), alasanHenti: alasan, dihentikanOleh: nama } : i)),
  }));
  const simpanAsuhan = (v: AsuhanGiziInput) => jalankan("Asuhan gizi tersimpan", () => tambahAsuhanGizi(kunjunganId, v), (d) => ({
    ...d, asuhan: [asuhanDemo(v, nama), ...d.asuhan],
  }));
  const simpanAsupan = (v: AsupanInput) => jalankan("Asupan tercatat", () => catatAsupan(kunjunganId, v), (d) => ({
    ...d, asupan: [...d.asupan.filter((a) => !(a.tanggal === v.tanggal && a.waktu === v.waktu)), asupanDemo(v, nama)],
  }));
  const hapus = (tanggal: string, waktu: WaktuMakan) => jalankan("Catatan asupan dihapus", () => hapusAsupan(kunjunganId, tanggal, waktu), (d) => ({
    ...d, asupan: d.asupan.filter((a) => !(a.tanggal === tanggal && a.waktu === waktu)),
  }));

  const aktif = data?.instruksi.find((i) => i.status === "aktif") ?? null;
  const butuhDiet = !!data && !aktif;

  return (
    <div data-accent="emerald" className="@container grid gap-4">
      <Tabs value={sub} onValueChange={(v) => setSub(v as SubGizi)} className="gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200">
          <TabsList variant="line" className="h-9">
            {SUB.map(({ v, label, Icon }) => (
              <TabsTrigger key={v} value={v} className="gap-1.5 px-2.5 text-xs">
                <Icon className="size-3.5" aria-hidden="true" />{label}
                {v === "instruksi" && butuhDiet && <><span aria-hidden="true" className="size-1.5 rounded-full bg-red-500" /><span className="sr-only">(belum ada instruksi)</span></>}
                {v === "asuhan" && !!data?.asuhan.length && <span className="rounded-full bg-slate-100 px-1.5 text-[10px] text-slate-600 tabular-nums">{data.asuhan.length}</span>}
              </TabsTrigger>
            ))}
          </TabsList>
          {!isPersisted && <span className="mb-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800 ring-1 ring-amber-200">Mode demo</span>}
        </div>

        {!data ? (
          galatMuat ? (
            <div role="alert" className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              Data gizi gagal dimuat.
              <Button size="xs" variant="outline" onClick={() => { setGalatMuat(false); setVersi((v) => v + 1); }}>Coba lagi</Button>
            </div>
          ) : (
            <div className="grid gap-3" aria-busy="true" aria-label="Memuat data gizi">
              <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
              <Skeleton className="h-56 rounded-xl" />
            </div>
          )
        ) : (
          <>
            <TabsContent value="ringkasan">
              <RingkasanGizi data={data} skrining={skrining} bb={antropo.bb} tb={antropo.tb} onBuka={setSub} />
            </TabsContent>
            <TabsContent value="instruksi">
              <InstruksiDietPane instruksi={data.instruksi} bisaUbah={bisaInstruksi} onBaru={() => setFormDiet(true)} onHentikan={hentikan} />
            </TabsContent>
            <TabsContent value="asuhan">
              <AsuhanGiziPane asuhan={data.asuhan} bisaTulis={bisaInstruksi} onBaru={() => setFormAsuhan(true)} />
            </TabsContent>
            <TabsContent value="asupan">
              <AsupanMakanPane asupan={data.asupan} bisaUbah={bisaCatat} onSimpan={simpanAsupan} onHapus={hapus} />
            </TabsContent>
          </>
        )}
      </Tabs>

      <FormInstruksiDiet open={formDiet} onOpenChange={setFormDiet} aktif={aktif} bbKg={antropo.bb} onSimpan={simpanInstruksi} />
      <FormAsuhanGizi open={formAsuhan} onOpenChange={setFormAsuhan} bbTtv={antropo.bb} tbTtv={antropo.tb} umur={patient.age} onSimpan={simpanAsuhan} />
    </div>
  );
}
