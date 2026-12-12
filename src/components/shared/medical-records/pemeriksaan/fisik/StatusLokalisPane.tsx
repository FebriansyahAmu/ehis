"use client";

// Status lokalis — temuan per area tubuh (luka, jejas, massa, nyeri lokal). Daftar hidup per kunjungan:
// tandai area = simpan baris, uraian bisa diubah, lepas tanda = hapus (soft-delete server, berkonfirmasi).
// Area dipilih dari daftar berlabel jelas (bukan kisi singkatan). Kunjungan non-UUID = demo lokal.

import { useEffect, useMemo, useState } from "react";
import { CircleAlert, Loader2, MapPin, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import {
  getPenandaanAnatomi, createPenandaanAnatomi, updatePenandaanAnatomi, deletePenandaanAnatomi,
} from "@/lib/api/pemeriksaan/penandaanAnatomi";
import { Bagian, ChipTemuan } from "./fisikUi";

const AREA: { grup: string; item: [id: string, label: string][] }[] = [
  { grup: "Kepala & leher", item: [["kepala", "Kepala"], ["wajah", "Wajah"], ["leher", "Leher"]] },
  { grup: "Badan", item: [["dada_kanan", "Dada kanan"], ["dada_kiri", "Dada kiri"], ["punggung", "Punggung"], ["abdomen", "Abdomen"], ["pinggang_kanan", "Pinggang kanan"], ["pinggang_kiri", "Pinggang kiri"], ["panggul", "Panggul"], ["bokong", "Bokong / sakrum"], ["genitalia", "Genitalia"]] },
  { grup: "Anggota gerak atas", item: [["bahu_kanan", "Bahu kanan"], ["bahu_kiri", "Bahu kiri"], ["lengan_kanan", "Lengan kanan"], ["lengan_kiri", "Lengan kiri"], ["tangan_kanan", "Tangan kanan"], ["tangan_kiri", "Tangan kiri"]] },
  { grup: "Anggota gerak bawah", item: [["paha_kanan", "Paha kanan"], ["paha_kiri", "Paha kiri"], ["lutut_kanan", "Lutut kanan"], ["lutut_kiri", "Lutut kiri"], ["kaki_kanan", "Kaki kanan"], ["kaki_kiri", "Kaki kiri"]] },
];

interface Tanda { id: string; region: string; label: string; catatan: string }

const idLokal = () => `lok-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const pesan = (e: unknown) => (e instanceof ApiError ? e.message : undefined);

function KartuTanda({ tanda, onSimpan, onHapus }: {
  tanda: Tanda; onSimpan: (catatan: string) => Promise<void>; onHapus: () => void;
}) {
  const [teks, setTeks] = useState(tanda.catatan);
  const [sibuk, setSibuk] = useState(false);
  const berubah = teks !== tanda.catatan;
  async function simpan() {
    setSibuk(true);
    try { await onSimpan(teks); } finally { setSibuk(false); }
  }
  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
          <MapPin aria-hidden="true" className="size-3.5 text-red-500" /> {tanda.label}
        </p>
        <Button type="button" variant="ghost" size="icon-xs" aria-label={`Lepas tanda ${tanda.label}`} onClick={onHapus}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      <Textarea
        aria-label={`Uraian status lokalis ${tanda.label}`}
        value={teks}
        onChange={(e) => setTeks(e.target.value)}
        onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && berubah) { e.preventDefault(); void simpan(); } }}
        placeholder="Inspeksi & palpasi: jenis lesi, ukuran (cm), tepi, dasar, perdarahan, nyeri tekan, krepitasi…"
        className="mt-2 min-h-14 text-xs md:text-xs"
      />
      {berubah && (
        <div className="mt-2 flex justify-end gap-1.5">
          <Button type="button" variant="ghost" size="xs" onClick={() => setTeks(tanda.catatan)} disabled={sibuk}>Batal</Button>
          <Button type="button" size="xs" onClick={() => void simpan()} disabled={sibuk}>
            {sibuk && <Loader2 aria-hidden="true" className="animate-spin" />} Simpan uraian
          </Button>
        </div>
      )}
    </li>
  );
}

export function StatusLokalisPane({ kunjunganId, isPersisted, bisaUbah }: { kunjunganId: string; isPersisted: boolean; bisaUbah: boolean }) {
  const [tanda, setTanda] = useState<Tanda[]>([]);
  const [memuat, setMemuat] = useState(isPersisted);
  const [galat, setGalat] = useState<string | null>(null);
  const [lain, setLain] = useState("");
  const [hapus, setHapus] = useState<Tanda | null>(null);
  const [sibukHapus, setSibukHapus] = useState(false);
  const terpilih = useMemo(() => new Set(tanda.map((t) => t.region)), [tanda]);

  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    getPenandaanAnatomi(kunjunganId, ac.signal)
      .then((rows) => { setTanda(rows.map((r) => ({ id: r.id, region: r.region, label: r.label, catatan: r.catatan }))); setGalat(null); })
      .catch((e) => { if (!ac.signal.aborted) setGalat(pesan(e) ?? "Gagal memuat status lokalis"); })
      .finally(() => { if (!ac.signal.aborted) setMemuat(false); });
    return () => ac.abort();
  }, [isPersisted, kunjunganId]);

  async function tandai(region: string, label: string) {
    if (!isPersisted) { setTanda((t) => [...t, { id: idLokal(), region, label, catatan: "" }]); return; }
    try {
      const d = await createPenandaanAnatomi(kunjunganId, { region, label });
      setTanda((t) => [...t, { id: d.id, region: d.region, label: d.label, catatan: d.catatan }]);
    } catch (e) { toast.error("Gagal menandai area", pesan(e)); }
  }

  function klikArea(region: string, label: string) {
    const ada = tanda.find((t) => t.region === region);
    if (ada) setHapus(ada); else void tandai(region, label);
  }

  function tambahLain() {
    const label = lain.trim();
    if (!label) return;
    setLain("");
    void tandai(`lain:${label.toLowerCase().replace(/\s+/g, "_").slice(0, 80)}`, label);
  }

  async function simpanCatatan(t: Tanda, catatan: string) {
    if (!isPersisted) { setTanda((x) => x.map((r) => (r.id === t.id ? { ...r, catatan } : r))); return; }
    try {
      const d = await updatePenandaanAnatomi(kunjunganId, t.id, { catatan });
      setTanda((x) => x.map((r) => (r.id === t.id ? { ...r, catatan: d.catatan } : r)));
      toast.success("Uraian tersimpan", t.label);
    } catch (e) { toast.error("Gagal menyimpan uraian", pesan(e)); }
  }

  async function konfirmasiHapus() {
    if (!hapus) return;
    setSibukHapus(true);
    try {
      if (isPersisted) await deletePenandaanAnatomi(kunjunganId, hapus.id);
      setTanda((x) => x.filter((r) => r.id !== hapus.id));
      setHapus(null);
    } catch (e) { toast.error("Gagal melepas tanda", pesan(e)); }
    finally { setSibukHapus(false); }
  }

  if (galat) {
    return (
      <p role="alert" className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        <CircleAlert aria-hidden="true" className="size-4" /> {galat}
      </p>
    );
  }

  return (
    <div className="grid gap-3 @4xl:grid-cols-[minmax(0,22rem)_1fr]">
      <Bagian judul="Pilih area" ket="Tekan area untuk menandai; tekan lagi untuk melepas">
        <div className="space-y-3">
          {AREA.map((g) => (
            <div key={g.grup}>
              <p className="mb-1.5 text-xs font-medium text-slate-500">{g.grup}</p>
              <div role="group" aria-label={g.grup} className="flex flex-wrap gap-1.5">
                {g.item.map(([id, label]) => (
                  <ChipTemuan key={id} aktif={terpilih.has(id)} onClick={() => bisaUbah && klikArea(id, label)}>{label}</ChipTemuan>
                ))}
              </div>
            </div>
          ))}
          {bisaUbah && (
            <form className="flex gap-1.5 pt-1" onSubmit={(e) => { e.preventDefault(); tambahLain(); }}>
              <Input aria-label="Area lain" value={lain} onChange={(e) => setLain(e.target.value)} placeholder="Area lain, mis. Telapak kaki kanan" className="h-7 text-xs md:text-xs" />
              <Button type="submit" variant="outline" size="xs" className="h-7"><Plus aria-hidden="true" /> Tandai</Button>
            </form>
          )}
        </div>
      </Bagian>

      <Bagian judul="Temuan lokal" ket={<><span className="tabular-nums">{tanda.length}</span> area ditandai</>}>
        {memuat ? (
          <p className="text-xs text-slate-400">Memuat…</p>
        ) : tanda.length === 0 ? (
          <Empty className="border-0 p-6">
            <EmptyHeader>
              <EmptyMedia variant="icon"><MapPin aria-hidden="true" /></EmptyMedia>
              <EmptyTitle className="text-sm">Belum ada area ditandai</EmptyTitle>
              <EmptyDescription className="text-xs">Tandai area dengan luka, jejas, massa atau nyeri lokal, lalu uraikan temuannya.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="space-y-2">
            {tanda.map((t) => (
              <KartuTanda key={t.id} tanda={t} onSimpan={(c) => simpanCatatan(t, c)} onHapus={() => setHapus(t)} />
            ))}
          </ul>
        )}
      </Bagian>

      <Dialog open={!!hapus} onOpenChange={(o) => { if (!o && !sibukHapus) setHapus(null); }}>
        <DialogContent data-accent="sky" className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Lepas tanda {hapus?.label}?</DialogTitle>
            <DialogDescription>Uraian area ini ikut dihapus dari daftar. Jejak penghapusan tetap tercatat.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" autoFocus onClick={() => setHapus(null)} disabled={sibukHapus}>Batal</Button>
            <Button type="button" size="sm" className="bg-red-600 hover:bg-red-700" onClick={() => void konfirmasiHapus()} disabled={sibukHapus}>
              {sibukHapus && <Loader2 aria-hidden="true" className="animate-spin" />} Lepas tanda
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
