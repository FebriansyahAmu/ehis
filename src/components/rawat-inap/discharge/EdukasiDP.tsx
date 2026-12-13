"use client";

// Sub-tab Edukasi Discharge Planning: topik KE 4 dikelompokkan per kategori, status pemahaman
// terakhir (teach-back), riwayat sesi per topik (Collapsible), saringan, dan ringkasan KE 3.
// Topik "esensial" (diagnosis, tanda bahaya, obat, kontrol) menentukan kesiapan pulang.

import { useMemo, useState } from "react";
import { ChevronRight, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/ui/utils";
import { KATEGORI_EDUKASI, PENDIDIKAN, type KesiapanBelajar, type StatusTopik } from "@/lib/discharge/katalogDischarge";
import { Segmen } from "@/components/shared/medical-records/pemeriksaan/fisik/fisikUi";
import { statusDariTopik, type SesiEdukasi, type TopikEdukasi } from "./dischargeShared";
import type { AnalisisDP } from "./analisisDP";
import { Lencana, Meter, SENTUH, fmtKunciHari, type Nada } from "./dpUi";

type Saring = "semua" | "esensial" | "ulang" | "belum";

const STATUS: Record<StatusTopik, { nada: Nada; label: string }> = {
  belum: { nada: "netral", label: "Belum diberikan" },
  paham: { nada: "aman", label: "Paham" },
  ulang: { nada: "waspada", label: "Perlu diulang" },
  tidak: { nada: "bahaya", label: "Belum paham" },
};
const NADA_SESI: Record<string, Nada> = { "Paham": "aman", "Perlu Ulang": "waspada", "Tidak Paham": "bahaya" };

function BarisSesi({ s, bisaHapus, onHapus }: { s: SesiEdukasi; bisaHapus: boolean; onHapus: () => Promise<boolean> }) {
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-700">
          <span className="font-medium text-slate-900 tabular-nums">{fmtKunciHari(s.tanggal)}</span>
          <Lencana nada={NADA_SESI[s.pemahaman] ?? "netral"}>{s.pemahaman}</Lencana>
          <span>{s.petugas} · {s.profesi}</span>
          <span className="text-slate-400">{s.metode} · ke {s.penerima.toLowerCase()}</span>
        </p>
        {s.catatan && <p className="mt-0.5 text-xs text-slate-600">{s.catatan}</p>}
      </div>
      {bisaHapus && (konfirmasi ? (
        <span className="flex items-center gap-1">
          <span className="text-[11px] text-slate-600">Hapus catatan ini?</span>
          <Button type="button" size="xs" variant="ghost" className="text-red-700 hover:bg-red-50 hover:text-red-800" disabled={sibuk}
            onClick={async () => { setSibuk(true); const ok = await onHapus(); setSibuk(false); if (!ok) setKonfirmasi(false); }}>
            Hapus
          </Button>
          <Button type="button" size="xs" variant="outline" disabled={sibuk} onClick={() => setKonfirmasi(false)}>Batal</Button>
        </span>
      ) : (
        <Button type="button" size="icon-xs" variant="ghost" className={cn(SENTUH, "text-slate-400 hover:text-red-700")} aria-label={`Hapus catatan ${fmtKunciHari(s.tanggal)}`} onClick={() => setKonfirmasi(true)}>
          <Trash2 aria-hidden="true" />
        </Button>
      ))}
    </li>
  );
}

export function EdukasiDP({
  topik, an, kesiapan, bisaCatat, onCatat, onHapus, onKeAsesmen,
}: {
  topik: TopikEdukasi[];
  an: AnalisisDP;
  kesiapan: KesiapanBelajar;
  bisaCatat: boolean;
  onCatat: (topikIds: string[]) => void;
  onHapus: (topikId: string, sesiId: string) => Promise<boolean>;
  onKeAsesmen: () => void;
}) {
  const [saring, setSaring] = useState<Saring>("semua");
  const [buka, setBuka] = useState<Set<string>>(() => new Set());

  const tampil = useMemo(() => topik.filter((t) => {
    const st = statusDariTopik(t);
    if (saring === "esensial") return t.esensial;
    if (saring === "ulang") return st === "ulang" || st === "tidak";
    if (saring === "belum") return st === "belum";
    return true;
  }), [topik, saring]);

  const kategori = [...KATEGORI_EDUKASI, ...new Set(topik.map((t) => t.kategori).filter((k) => !(KATEGORI_EDUKASI as readonly string[]).includes(k)))];
  const e = an.edukasi;
  const pendidikan = PENDIDIKAN.find((p) => p.value === kesiapan.pendidikan)?.label;

  return (
    <div className="grid gap-3">
      {/* Ringkas KE 3 + cakupan */}
      <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs @2xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-1.5">
          <h3 className="text-xs font-medium text-slate-500">Kesiapan belajar (KE 3)</h3>
          {kesiapan.kesediaan ? (
            <div className="flex flex-wrap gap-1.5">
              <Lencana nada={kesiapan.kesediaan === "bersedia" ? "aman" : kesiapan.kesediaan === "ragu" ? "waspada" : "bahaya"}>
                {kesiapan.kesediaan === "bersedia" ? "Bersedia" : kesiapan.kesediaan === "ragu" ? "Ragu-ragu" : "Menolak"}
              </Lencana>
              {pendidikan && <Lencana nada="netral" titik={false}>{pendidikan}</Lencana>}
              {kesiapan.bahasa && <Lencana nada="netral" titik={false}>{kesiapan.bahasa}</Lencana>}
              {kesiapan.penerjemah && <Lencana nada="info">Perlu penerjemah</Lencana>}
              {kesiapan.hambatan.map((h) => <Lencana key={h} nada="waspada">{h}</Lencana>)}
            </div>
          ) : (
            <p className="text-xs text-amber-800">Belum dinilai — kaji kemampuan & kemauan belajar sebelum memberi edukasi.</p>
          )}
          <button type="button" onClick={onKeAsesmen} className="w-fit text-[11px] font-medium text-teal-700 underline underline-offset-2 hover:text-teal-900">
            {kesiapan.kesediaan ? "Ubah di Skrining & Asesmen" : "Nilai sekarang"}
          </button>
        </div>
        <div className="grid content-start gap-2 @2xl:border-l @2xl:border-slate-100 @2xl:pl-4">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-slate-500">Topik esensial dipahami</span>
            <span className="font-semibold text-slate-900 tabular-nums">{e.esensialPaham}/{e.esensialTotal}</span>
          </div>
          <Meter nilai={e.esensialPaham} maks={e.esensialTotal || 1} label="Topik esensial dipahami" nada={e.siap ? "aman" : "aksen"} />
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-slate-500">Semua topik sudah diberikan</span>
            <span className="font-semibold text-slate-900 tabular-nums">{e.tercakup}/{e.total}</span>
          </div>
          <Meter nilai={e.tercakup} maks={e.total || 1} label="Topik sudah diberikan" nada="info" />
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmen<Saring>
          label="Saring topik"
          value={saring}
          onChange={setSaring}
          opsi={[
            { value: "semua", label: `Semua (${topik.length})` },
            { value: "esensial", label: `Esensial (${e.esensialTotal})` },
            { value: "ulang", label: `Perlu diulang (${e.perluUlang.length})`, dot: e.perluUlang.length ? "bg-amber-500" : undefined },
            { value: "belum", label: "Belum diberikan" },
          ]}
        />
        {bisaCatat && (
          <Button type="button" size="xs" onClick={() => onCatat([])}>
            <Plus aria-hidden="true" />Catat sesi edukasi
          </Button>
        )}
      </div>

      {tampil.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center text-xs text-slate-500">Tidak ada topik pada saringan ini.</p>
      ) : (
        kategori.map((kat) => {
          const isi = tampil.filter((t) => t.kategori === kat);
          if (!isi.length) return null;
          return (
            <section key={kat} aria-label={kat} className="rounded-xl border border-slate-200 bg-white shadow-xs">
              <h3 className="border-b border-slate-100 px-4 py-2 text-xs font-semibold text-slate-700">{kat}</h3>
              <ul className="divide-y divide-slate-100">
                {isi.map((t) => {
                  const st = STATUS[statusDariTopik(t)];
                  const akhir = t.sesi[0];
                  const terbuka = buka.has(t.id);
                  return (
                    <li key={t.id}>
                      <Collapsible open={terbuka} onOpenChange={(v) => setBuka((s) => { const n = new Set(s); if (v) n.add(t.id); else n.delete(t.id); return n; })}>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5">
                          <CollapsibleTrigger
                            disabled={!t.sesi.length}
                            className="group flex min-w-0 flex-1 items-start gap-2 rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60 disabled:cursor-default"
                          >
                            <ChevronRight aria-hidden="true" className={cn("mt-0.5 size-3.5 shrink-0 text-slate-400 transition-transform group-data-[state=open]:rotate-90", !t.sesi.length && "invisible")} />
                            <span className="min-w-0">
                              <span className="flex flex-wrap items-center gap-1.5 text-sm text-slate-800">
                                {t.topik}
                                {t.esensial && <span className="rounded bg-teal-50 px-1.5 text-[10px] font-medium text-teal-800 ring-1 ring-teal-200">Esensial</span>}
                              </span>
                              <span className="block text-[11px] text-slate-500">
                                {akhir ? <>Terakhir {fmtKunciHari(akhir.tanggal)} · {akhir.profesi} · {t.sesi.length} sesi</> : "Belum ada sesi"}
                              </span>
                            </span>
                          </CollapsibleTrigger>
                          <Lencana nada={st.nada}>{st.label}</Lencana>
                          {bisaCatat && (
                            <Button type="button" size="xs" variant="outline" onClick={() => onCatat([t.id])}>
                              <Plus aria-hidden="true" />{akhir ? "Sesi baru" : "Catat"}
                            </Button>
                          )}
                        </div>
                        <CollapsibleContent>
                          <ul className="mx-4 mb-2 divide-y divide-slate-100 border-l-2 border-slate-100 pl-3">
                            {t.sesi.map((s) => <BarisSesi key={s.id} s={s} bisaHapus={bisaCatat} onHapus={() => onHapus(t.id, s.id)} />)}
                          </ul>
                        </CollapsibleContent>
                      </Collapsible>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
