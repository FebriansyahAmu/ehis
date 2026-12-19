"use client";

// Form "Catat implementasi" — satu sesi: pilih diagnosa → centang tindakan dari rencana SIKI
// (atau tambah tindakan di luar rencana) → isi status/respon/alasan per tindakan → waktu → simpan.
// Validasi saat simpan (aturan bersama server), fokus ke isian salah pertama, Ctrl/⌘+Enter.
// Draf bertahan selama sesi halaman (memori per kunjungan), bukan storage.

import { useId, useRef, useState } from "react";
import { CheckSquare, ClipboardPlus, Clock, Plus, UserRound } from "lucide-react";
import type { AsuhanKeperawatanEntry } from "@/lib/data";
import { cn } from "@/lib/ui/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateTimePicker } from "@/components/shared/inputs";
import { localInputToIso } from "@/lib/time/localTime";
import {
  KATEGORI_TINDAKAN, shiftDariJam, sifatBawaan, validasiItem,
  type GalatItem, type KategoriTindakan,
} from "@/lib/keperawatan/implementasi/aturanImplementasi";
import type { ImplementasiItemInput } from "@/lib/api/keperawatan/implementasi";
import TindakanItem, { type ItemDraft } from "./TindakanItem";
import { KATEGORI_UI, KATEGORI_URUT, SHIFT_UI, rencanaTindakan, sekarangLokal } from "./implementasiUi";

export interface SesiBaru { asuhanId: string; waktu: string; items: ImplementasiItemInput[] }

interface Draft { asuhanId: string; waktu: string; waktuDiubah: boolean; items: ItemDraft[] }

const DRAF = new Map<string, Draft>();
const drafKosong = (asuhanId = ""): Draft => ({ asuhanId, waktu: sekarangLokal(), waktuDiubah: false, items: [] });
let seq = 0;
const kunci = () => `t${Date.now().toString(36)}${(seq++).toString(36)}`;

interface Props {
  kunjunganId: string;
  asuhan: AsuhanKeperawatanEntry[];
  /** Jumlah tindakan tercatat di shift berjalan per asuhanId. */
  hitungShift: Map<string, number>;
  /** Permintaan memilih diagnosa dari luar (mis. ubin "belum diimplementasi"). */
  fokus: { asuhanId: string; n: number } | null;
  petugas: string;
  onSimpan: (sesi: SesiBaru) => Promise<boolean>;
  onBukaRencana: () => void;
}

export default function CatatImplementasi({ kunjunganId, asuhan, hitungShift, fokus, petugas, onSimpan, onBukaRencana }: Props) {
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setDraftState] = useState<Draft>(() => DRAF.get(kunjunganId) ?? drafKosong(asuhan[0]?.id));
  const [galat, setGalat] = useState<{ asuhan?: string; waktu?: string; items: Record<string, GalatItem>; kosong?: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [lain, setLain] = useState<{ kategori: KategoriTindakan; teks: string }>({ kategori: "Observasi", teks: "" });

  function setDraft(next: Draft | ((d: Draft) => Draft)) {
    setDraftState((d) => {
      const n = typeof next === "function" ? next(d) : next;
      DRAF.set(kunjunganId, n);
      return n;
    });
  }

  // Permintaan fokus dari luar → pilih diagnosa (penyesuaian saat render, bukan efek).
  const [fokusN, setFokusN] = useState(fokus?.n ?? 0);
  if (fokus && fokus.n !== fokusN) {
    setFokusN(fokus.n);
    if (fokus.asuhanId !== draft.asuhanId) setDraft({ ...draft, asuhanId: fokus.asuhanId, items: [] });
  }

  // Diagnosa terpilih sudah tidak ada (dihapus) → pilih yang pertama.
  const terpilih = asuhan.find((a) => a.id === draft.asuhanId);
  if (!terpilih && asuhan.length > 0 && draft.asuhanId !== asuhan[0].id) {
    setDraft({ ...draft, asuhanId: asuhan[0].id, items: [] });
  }

  const rencana = terpilih ? rencanaTindakan(terpilih) : null;
  const dipilih = new Map(draft.items.map((it) => [`${it.kategori}|${it.tindakan}`, it]));

  function pilihAsuhan(id: string) {
    if (id === draft.asuhanId) return;
    setDraft({ ...draft, asuhanId: id, items: [] });
    setGalat(null);
  }

  function toggle(kategori: KategoriTindakan, tindakan: string) {
    const ada = dipilih.get(`${kategori}|${tindakan}`);
    setDraft((d) => ({
      ...d,
      items: ada
        ? d.items.filter((it) => it.key !== ada.key)
        : [...d.items, { key: kunci(), kategori, tindakan, dariRencana: true, status: "Dilakukan", respon: "", sifat: sifatBawaan(kategori) }],
    }));
  }

  function pilihSemua(kategori: KategoriTindakan, daftar: string[]) {
    const belum = daftar.filter((t) => !dipilih.has(`${kategori}|${t}`));
    setDraft((d) => ({
      ...d,
      items: belum.length === 0
        ? d.items.filter((it) => !(it.kategori === kategori && it.dariRencana))
        : [...d.items, ...belum.map((t) => ({ key: kunci(), kategori, tindakan: t, dariRencana: true, status: "Dilakukan" as const, respon: "", sifat: sifatBawaan(kategori) }))],
    }));
  }

  function tambahLain() {
    const teks = lain.teks.trim();
    if (!teks) return;
    setDraft((d) => ({
      ...d,
      items: [...d.items, { key: kunci(), kategori: lain.kategori, tindakan: teks, dariRencana: false, status: "Dilakukan", respon: "", sifat: sifatBawaan(lain.kategori) }],
    }));
    setLain((l) => ({ ...l, teks: "" }));
  }

  function ubahItem(key: string, patch: Partial<ItemDraft>) {
    setDraft((d) => ({ ...d, items: d.items.map((it) => (it.key === key ? { ...it, ...patch } : it)) }));
    if (galat?.items[key]) setGalat((g) => (g ? { ...g, items: { ...g.items, [key]: {} } } : g));
  }

  function lepas(key: string) {
    setDraft((d) => ({ ...d, items: d.items.filter((it) => it.key !== key) }));
  }

  function kosongkan() {
    setDraft(drafKosong(draft.asuhanId));
    setGalat(null);
  }

  async function simpan(e?: React.FormEvent) {
    e?.preventDefault();
    if (sibuk) return;
    const waktuLokal = draft.waktuDiubah ? draft.waktu : sekarangLokal();
    const waktuIso = localInputToIso(waktuLokal);
    const g: NonNullable<typeof galat> = { items: {} };
    if (!terpilih) g.asuhan = "Pilih diagnosa keperawatan";
    if (draft.items.length === 0) g.kosong = "Centang minimal satu tindakan yang dilaksanakan";
    if (!waktuIso) g.waktu = "Isi tanggal & jam pelaksanaan";
    else if (new Date(waktuIso).getTime() > Date.now() + 5 * 60_000) g.waktu = "Waktu pelaksanaan tidak boleh di masa depan";
    for (const it of draft.items) {
      const gi = validasiItem(it);
      if (Object.keys(gi).length) g.items[it.key] = gi;
    }
    const adaGalat = g.asuhan || g.kosong || g.waktu || Object.keys(g.items).length > 0;
    if (adaGalat) {
      setGalat(g);
      requestAnimationFrame(() => {
        const el = formRef.current?.querySelector<HTMLElement>("[aria-invalid='true'], [data-galat]");
        el?.focus();
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
      return;
    }
    setSibuk(true);
    const ok = await onSimpan({
      asuhanId: draft.asuhanId,
      waktu: waktuIso!,
      items: draft.items.map((it) => ({
        kategori: it.kategori,
        tindakan: it.tindakan.trim(),
        dariRencana: it.dariRencana,
        status: it.status,
        respon: it.respon?.trim() || undefined,
        alasan: it.status === "Dilakukan" || !it.alasan ? undefined : it.alasan,
        alasanCatatan: it.status === "Dilakukan" ? undefined : it.alasanCatatan?.trim() || undefined,
        sifat: it.sifat,
        pemberiInstruksi: it.sifat === "Mandiri" ? undefined : it.pemberiInstruksi?.trim() || undefined,
      })),
    });
    setSibuk(false);
    if (ok) kosongkan();
  }

  if (asuhan.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
        <ClipboardPlus aria-hidden="true" className="size-8 text-slate-300" />
        <p className="mt-3 text-sm font-semibold text-slate-700">Belum ada diagnosa keperawatan aktif</p>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          Implementasi dicatat terhadap diagnosa & rencana intervensi SIKI. Tetapkan diagnosa keperawatan dulu.
        </p>
        <Button type="button" size="xs" className="mt-4 bg-teal-600 text-white hover:bg-teal-700" onClick={onBukaRencana}>
          <Plus aria-hidden="true" /> Buat diagnosa & rencana
        </Button>
      </div>
    );
  }

  const shiftWaktu = (() => {
    const v = draft.waktuDiubah ? draft.waktu : sekarangLokal();
    const jam = Number(v.slice(11, 13));
    return Number.isFinite(jam) ? shiftDariJam(jam) : null;
  })();
  const nDilakukan = draft.items.filter((i) => i.status === "Dilakukan").length;
  const nLain = draft.items.length - nDilakukan;
  const itemLain = draft.items.filter((i) => !i.dariRencana);

  return (
    <form ref={formRef} onSubmit={simpan} aria-labelledby={`${uid}-judul`} noValidate
      onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); void simpan(); } }}
      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5">
        <ClipboardPlus aria-hidden="true" className="size-4 text-teal-600" />
        <h3 id={`${uid}-judul`} className="text-sm font-semibold text-slate-800">Catat implementasi</h3>
        <span className="ml-auto hidden text-[10px] text-slate-400 sm:block">Ctrl/⌘ + Enter untuk menyimpan</span>
      </div>

      <div className="flex flex-col gap-4 p-4">
        {/* 1 · Diagnosa */}
        <fieldset aria-describedby={galat?.asuhan ? `${uid}-asuhan-g` : undefined}>
          <legend className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-700">
            <span className="flex size-4 items-center justify-center rounded-full bg-teal-600 text-[10px] text-white tabular-nums">1</span>
            Diagnosa keperawatan
          </legend>
          <div className="grid gap-1.5 @2xl:grid-cols-2">
            {asuhan.map((a) => {
              const n = hitungShift.get(a.id) ?? 0;
              const aktif = a.id === draft.asuhanId;
              return (
                <label key={a.id} className={cn(
                  "relative flex cursor-pointer gap-2 rounded-lg border p-2.5 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-teal-500/50",
                  aktif ? "border-teal-500 bg-teal-50/60" : "border-slate-200 hover:bg-slate-50",
                )}>
                  <input type="radio" name={`${uid}-asuhan`} value={a.id} checked={aktif} onChange={() => pilihAsuhan(a.id)}
                    className="mt-0.5 size-3.5 shrink-0 accent-teal-600" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      {a.kodeSdki && <span className="rounded bg-slate-100 px-1 text-[10px] font-semibold text-slate-600 tabular-nums">{a.kodeSdki}</span>}
                      {n > 0
                        ? <span className="text-[10px] font-medium text-emerald-700 tabular-nums">{n} tindakan shift ini</span>
                        : <span className="text-[10px] font-medium text-amber-700">Belum ada di shift ini</span>}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-slate-700">{a.diagnosa}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {galat?.asuhan && <p id={`${uid}-asuhan-g`} className="mt-1 text-[11px] text-red-600">{galat.asuhan}</p>}
        </fieldset>

        {/* 2 · Tindakan */}
        {rencana && (
          <fieldset aria-describedby={galat?.kosong ? `${uid}-kosong-g` : `${uid}-tindakan-h`}>
            <legend className="mb-1 flex items-center gap-2 text-xs font-semibold text-slate-700">
              <span className="flex size-4 items-center justify-center rounded-full bg-teal-600 text-[10px] text-white tabular-nums">2</span>
              Tindakan yang dilaksanakan
            </legend>
            <p id={`${uid}-tindakan-h`} className="mb-2 text-[11px] text-slate-500">
              Centang intervensi SIKI dari rencana. Tindakan yang dilakukan wajib disertai respon pasien; yang ditunda/tidak dilakukan wajib disertai alasan.
            </p>
            {galat?.kosong && (
              <p id={`${uid}-kosong-g`} data-galat="" tabIndex={-1} className="mb-2 rounded-md bg-red-50 px-2 py-1.5 text-[11px] font-medium text-red-700">{galat.kosong}</p>
            )}

            <div className="flex flex-col gap-3">
              {KATEGORI_URUT.map((kat) => {
                const daftar = rencana[kat];
                if (daftar.length === 0) return null;
                const ui = KATEGORI_UI[kat];
                const semua = daftar.every((t) => dipilih.has(`${kat}|${t}`));
                return (
                  <section key={kat} aria-label={ui.label} className="rounded-lg border border-slate-100 bg-slate-50/50 p-2">
                    <div className="mb-1 flex items-center gap-1.5 px-1">
                      <span className={cn("size-2 rounded-full", ui.dot)} aria-hidden="true" />
                      <h4 className={cn("text-[11px] font-semibold", ui.text)}>{ui.label}</h4>
                      <span className="text-[10px] text-slate-400 tabular-nums">{daftar.length}</span>
                      <Button type="button" variant="ghost" size="xs" className="ml-auto h-5 px-1.5 text-[10px] text-slate-500"
                        onClick={() => pilihSemua(kat, daftar)}>
                        <CheckSquare aria-hidden="true" /> {semua ? "Lepas semua" : "Pilih semua"}
                      </Button>
                    </div>
                    <ul className="flex flex-col gap-1">
                      {daftar.map((t) => {
                        const it = dipilih.get(`${kat}|${t}`);
                        return (
                          <li key={t}>
                            {it ? (
                              <TindakanItem item={it} idBase={`${uid}-${it.key}`} galat={galat?.items[it.key]}
                                onChange={(p) => ubahItem(it.key, p)} onLepas={() => lepas(it.key)} />
                            ) : (
                              <label className="relative flex min-h-8 cursor-pointer items-start gap-2 rounded-md px-1.5 py-1.5 text-xs text-slate-700 hover:bg-white has-focus-visible:ring-2 has-focus-visible:ring-teal-500/50">
                                <input type="checkbox" checked={false} onChange={() => toggle(kat, t)} className="mt-0.5 size-3.5 shrink-0 accent-teal-600" />
                                <span className="leading-snug">{t}</span>
                              </label>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}

              {itemLain.length > 0 && (
                <section aria-label="Tindakan di luar rencana" className="flex flex-col gap-1">
                  <h4 className="px-1 text-[11px] font-semibold text-slate-600">Di luar rencana</h4>
                  {itemLain.map((it) => (
                    <TindakanItem key={it.key} item={it} idBase={`${uid}-${it.key}`} galat={galat?.items[it.key]}
                      onChange={(p) => ubahItem(it.key, p)} onLepas={() => lepas(it.key)} />
                  ))}
                </section>
              )}

              {/* Tambah tindakan di luar rencana */}
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-dashed border-slate-200 p-2">
                <span className="text-[11px] font-medium text-slate-500">Tindakan lain:</span>
                <div role="radiogroup" aria-label="Kategori tindakan lain" className="flex gap-0.5">
                  {KATEGORI_TINDAKAN.map((k) => (
                    <button key={k} type="button" role="radio" aria-checked={lain.kategori === k}
                      onClick={() => setLain((l) => ({ ...l, kategori: k }))}
                      className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset transition-colors focus-visible:outline-2 focus-visible:outline-teal-500",
                        lain.kategori === k ? KATEGORI_UI[k].chip : "text-slate-500 ring-transparent hover:bg-slate-50")}>
                      {KATEGORI_UI[k].label}
                    </button>
                  ))}
                </div>
                <label htmlFor={`${uid}-lain`} className="sr-only">Uraian tindakan lain</label>
                <Input id={`${uid}-lain`} value={lain.teks} onChange={(e) => setLain((l) => ({ ...l, teks: e.target.value }))}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing && !e.ctrlKey && !e.metaKey) { e.preventDefault(); tambahLain(); } }}
                  placeholder="Uraian tindakan di luar rencana…" className="h-7 min-w-40 flex-1 text-xs" />
                <Button type="button" size="xs" variant="outline" onClick={tambahLain} disabled={!lain.teks.trim()}>
                  <Plus aria-hidden="true" /> Tambah
                </Button>
              </div>
            </div>
          </fieldset>
        )}

        {/* 3 · Waktu & pelaksana */}
        <fieldset aria-describedby={galat?.waktu ? `${uid}-waktu-g` : undefined}>
          <legend className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-700">
            <span className="flex size-4 items-center justify-center rounded-full bg-teal-600 text-[10px] text-white tabular-nums">3</span>
            Waktu & pelaksana
          </legend>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`${uid}-waktu`} className="sr-only">Tanggal & jam pelaksanaan</label>
            <div className="w-56" data-galat={galat?.waktu ? "" : undefined}>
              <DateTimePicker id={`${uid}-waktu`} value={draft.waktuDiubah ? draft.waktu : sekarangLokal()}
                onChange={(v) => { setDraft((d) => ({ ...d, waktu: v, waktuDiubah: true })); setGalat((g) => (g ? { ...g, waktu: undefined } : g)); }}
                className="w-full text-xs" />
            </div>
            <Button type="button" size="xs" variant="ghost" className="text-slate-600"
              onClick={() => setDraft((d) => ({ ...d, waktu: sekarangLokal(), waktuDiubah: false }))}>
              <Clock aria-hidden="true" /> Sekarang
            </Button>
            {shiftWaktu && <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1", SHIFT_UI[shiftWaktu])}>Shift {shiftWaktu}</span>}
            <span className="flex items-center gap-1 text-[11px] text-slate-500">
              <UserRound aria-hidden="true" className="size-3" /> {petugas || "Akun login"}
            </span>
          </div>
          {!draft.waktuDiubah && <p className="mt-1 text-[10px] text-slate-400">Waktu mengikuti jam saat disimpan.</p>}
          {galat?.waktu && <p id={`${uid}-waktu-g`} className="mt-1 text-[11px] text-red-600">{galat.waktu}</p>}
        </fieldset>
      </div>

      {/* Bilah simpan */}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t border-slate-100 bg-white/95 px-4 py-2 backdrop-blur">
        <p className="text-[11px] text-slate-500" aria-live="polite">
          {draft.items.length === 0 ? "Belum ada tindakan dipilih" : (
            <>
              <span className="font-semibold text-slate-700 tabular-nums">{draft.items.length}</span> tindakan
              {nDilakukan > 0 && <> · <span className="text-emerald-700 tabular-nums">{nDilakukan} dilakukan</span></>}
              {nLain > 0 && <> · <span className="text-amber-700 tabular-nums">{nLain} ditunda/tidak</span></>}
            </>
          )}
        </p>
        <div className="ml-auto flex gap-1.5">
          <Button type="button" size="xs" variant="ghost" onClick={kosongkan} disabled={sibuk || draft.items.length === 0}>Kosongkan</Button>
          <Button type="submit" size="xs" disabled={sibuk} className="bg-teal-600 text-white hover:bg-teal-700">
            {sibuk ? "Menyimpan…" : "Simpan implementasi"}
          </Button>
        </div>
      </div>
    </form>
  );
}
