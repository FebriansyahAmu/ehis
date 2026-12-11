"use client";

// Sub-tab Penunjang (tab Pemeriksaan, IGD & RJ) — diagnostik bedside non-Lab/Rad dengan FORM TERSTRUKTUR
// per jenis dari katalog bersama (src/lib/pemeriksaan/penunjang). Draf disimpan per jenis di memori
// (pindah jenis tak menghilangkan isian); nilai turunan & narasi dihitung langsung; server memvalidasi
// ulang isian terhadap katalog yang sama. Kunjungan non-UUID (demo) → lokal saja.

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { toLocalInputValue } from "@/lib/time/localTime";
import {
  getPemeriksaanPenunjang, createPemeriksaanPenunjang, deletePemeriksaanPenunjang,
} from "@/lib/api/pemeriksaan/pemeriksaanPenunjang";
import type { PemeriksaanPenunjangDTO } from "@/lib/schemas/pemeriksaan/pemeriksaanPenunjang";
import {
  FORM_PENUNJANG, evaluasi, formUntuk, validasiIsian,
  type Isian, type Kategori, type KonteksPasien, type Nilai,
} from "@/lib/pemeriksaan/penunjang";
import { PilihJenis } from "./PilihJenis";
import { SeksiForm } from "./SeksiForm";
import { PanelRingkasan } from "./PanelRingkasan";
import { RiwayatPenunjang } from "./RiwayatPenunjang";
import { IKON_JENIS } from "./penunjangUi";

interface Draf {
  isian: Isian;
  kategori: Kategori | null;
  kategoriManual: boolean;
  keterangan: string;
  kesan: string;
  narasi: string;
  narasiManual: boolean;
}

const DRAF_KOSONG: Draf = { isian: {}, kategori: null, kategoriManual: false, keterangan: "", kesan: "", narasi: "", narasiManual: false };
const sekarang = () => toLocalInputValue(new Date().toISOString());

function drafAda(d: Draf | undefined): boolean {
  return !!d && (Object.keys(d.isian).length > 0 || d.kesan.trim() !== "" || d.keterangan.trim() !== "" || (d.narasiManual && d.narasi.trim() !== ""));
}

export function PenunjangPane({
  kunjunganId, isPersisted, konteks = {},
}: {
  kunjunganId: string;
  isPersisted: boolean;
  konteks?: KonteksPasien;
}) {
  const [jenis, setJenis] = useState(FORM_PENUNJANG[0].jenis);
  const [drafs, setDrafs] = useState<Record<string, Draf>>({});
  const [waktu, setWaktu] = useState(sekarang);
  const [entries, setEntries] = useState<PemeriksaanPenunjangDTO[]>([]);
  const [memuat, setMemuat] = useState(isPersisted);
  const [menyimpan, setMenyimpan] = useState(false);

  const form = formUntuk(jenis) ?? FORM_PENUNJANG[0];
  const draf = drafs[jenis] ?? DRAF_KOSONG;
  const ev = useMemo(() => evaluasi(form, draf.isian, konteks), [form, draf.isian, konteks]);
  const narasi = draf.narasiManual ? draf.narasi : ev.narasi;
  const kategori = draf.kategoriManual ? draf.kategori : ev.kategori;
  const adaIsian = Object.keys(draf.isian).length > 0;

  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    getPemeriksaanPenunjang(kunjunganId, ac.signal)
      .then(setEntries)
      .catch((e) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        toast.error("Gagal memuat pemeriksaan penunjang", e instanceof ApiError ? e.message : undefined);
      })
      .finally(() => { if (!ac.signal.aborted) setMemuat(false); });
    return () => ac.abort();
  }, [isPersisted, kunjunganId]);

  const jumlahTersimpan = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entries) m.set(e.jenis, (m.get(e.jenis) ?? 0) + 1);
    return m;
  }, [entries]);

  const ubahDraf = (patch: Partial<Draf>) => setDrafs((p) => ({ ...p, [jenis]: { ...(p[jenis] ?? DRAF_KOSONG), ...patch } }));

  function ubahIsian(key: string, v: Nilai | undefined) {
    setDrafs((p) => {
      const lama = p[jenis] ?? DRAF_KOSONG;
      const isian = { ...lama.isian };
      if (v === undefined) delete isian[key];
      else isian[key] = v;
      return { ...p, [jenis]: { ...lama, isian } };
    });
  }

  function kosongkan() {
    setDrafs((p) => ({ ...p, [jenis]: DRAF_KOSONG }));
    setWaktu(sekarang());
  }

  function jadikanDasar(e: PemeriksaanPenunjangDTO) {
    setJenis(e.jenis);
    setDrafs((p) => ({ ...p, [e.jenis]: { ...DRAF_KOSONG, isian: { ...(e.isian ?? {}) } } }));
    setWaktu(sekarang());
    toast.info("Isian disalin ke form", "Ubah bagian yang berbeda lalu simpan sebagai hasil baru.");
    document.getElementById("form-penunjang")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function simpan(ev2: FormEvent) {
    ev2.preventDefault();
    if (menyimpan) return;
    const v = validasiIsian(form, draf.isian);
    if (v.galat.length) { toast.error("Periksa isian", v.galat[0]); return; }
    const hasil = narasi.trim();
    if (!hasil) { toast.error("Belum ada hasil", "Isi minimal satu temuan atau tulis hasil/interpretasi."); return; }

    if (!isPersisted) {
      const d = new Date(waktu);
      setEntries((p) => [{
        id: `lokal-${Date.now()}`, jenis, keterangan: draf.keterangan.trim(), hasil, kesimpulan: draf.kesan.trim(), kategori,
        isian: Object.keys(v.isian).length ? v.isian : null, pemeriksa: "",
        waktu: d.toISOString(),
        tanggal: new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(d),
        jam: new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }).format(d),
      }, ...p]);
      kosongkan();
      toast.info("Pasien demo — hasil tidak tersimpan ke database");
      return;
    }

    setMenyimpan(true);
    try {
      const dto = await createPemeriksaanPenunjang(kunjunganId, {
        jenis,
        keterangan: draf.keterangan.trim() || undefined,
        hasil,
        kesimpulan: draf.kesan.trim() || undefined,
        kategori: kategori ?? undefined,
        isian: Object.keys(v.isian).length ? v.isian : undefined,
        waktu: waktu || undefined, // jam dinding RS "YYYY-MM-DDTHH:mm" — server memakai RS_TIMEZONE
      });
      setEntries((p) => [dto, ...p]);
      kosongkan();
      toast.success("Hasil penunjang tersimpan", form.judul);
    } catch (e) {
      toast.error("Gagal menyimpan hasil", e instanceof ApiError ? e.message : undefined);
    } finally {
      setMenyimpan(false);
    }
  }

  async function hapus(id: string) {
    if (!isPersisted || id.startsWith("lokal-")) { setEntries((p) => p.filter((e) => e.id !== id)); return; }
    try {
      await deletePemeriksaanPenunjang(kunjunganId, id);
      setEntries((p) => p.filter((e) => e.id !== id));
      toast.success("Hasil penunjang dihapus");
    } catch (e) {
      toast.error("Gagal menghapus hasil", e instanceof ApiError ? e.message : undefined);
      throw e;
    }
  }

  const Ikon = IKON_JENIS[form.jenis] ?? IKON_JENIS.Lainnya;

  return (
    <div className="@container flex flex-col gap-4">
      <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <PilihJenis value={jenis} onChange={setJenis} jumlahTersimpan={jumlahTersimpan} adaDraf={(j) => drafAda(drafs[j])} />
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><Ikon aria-hidden className="size-4" /></span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-800">{form.judul}</h2>
            <p className="text-[11px] leading-snug text-slate-500">{form.deskripsi}</p>
          </div>
        </div>
        {form.seksi.length > 1 && (
          <nav aria-label={`Bagian form ${form.singkat}`} className="flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-100 pt-2">
            {form.seksi.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => document.getElementById(`seksi-${form.singkat}-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="cursor-pointer text-[11px] text-slate-500 underline-offset-2 hover:text-indigo-700 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-indigo-500"
              >
                <span className="tabular-nums text-slate-400">{i + 1}.</span> {s.judul}
              </button>
            ))}
          </nav>
        )}
      </div>

      <form
        id="form-penunjang"
        aria-label={`Form ${form.judul}`}
        onSubmit={simpan}
        className="grid scroll-mt-4 grid-cols-1 items-start gap-3 @4xl:grid-cols-[minmax(0,1fr)_19rem]"
      >
        <div key={jenis} className="flex min-w-0 flex-col gap-3">
          {form.seksi.map((s, i) => (
            <SeksiForm key={s.id} form={form} seksi={s} nomor={i + 1} data={draf.isian} onChange={ubahIsian} konteks={konteks} />
          ))}
          {form.seksi.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-500">
              Tidak ada form baku untuk jenis ini. Tulis nama pemeriksaan, temuan & interpretasi di panel hasil.
            </p>
          )}
        </div>
        <aside className="@4xl:sticky @4xl:top-2">
          <PanelRingkasan
            form={form}
            turunan={ev.turunan}
            kategori={kategori}
            kategoriSaran={ev.kategori}
            onKategori={(k) => ubahDraf({ kategori: k, kategoriManual: true })}
            keterangan={draf.keterangan}
            onKeterangan={(v) => ubahDraf({ keterangan: v })}
            kesan={draf.kesan}
            onKesan={(v) => ubahDraf({ kesan: v })}
            narasi={narasi}
            narasiManual={draf.narasiManual}
            onNarasi={(v) => ubahDraf({ narasi: v, narasiManual: true })}
            onSusunUlang={() => ubahDraf({ narasi: "", narasiManual: false })}
            waktu={waktu}
            onWaktu={setWaktu}
            menyimpan={menyimpan}
            bisaSimpan={narasi.trim().length > 0}
            adaIsian={adaIsian}
            onKosongkan={kosongkan}
            demo={!isPersisted}
          />
        </aside>
      </form>

      <RiwayatPenunjang entries={entries} memuat={memuat} konteks={konteks} onHapus={hapus} onJadikanDasar={jadikanDasar} />
    </div>
  );
}
