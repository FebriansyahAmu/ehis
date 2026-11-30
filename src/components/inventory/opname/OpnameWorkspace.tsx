"use client";

// Ruang hitung stok opname (/ehis-inventory/opname/:id) — halaman sendiri, bukan modal: pekerjaan
// panjang punya URL, tahan muat ulang, dan Kembali browser bekerja.
// • Ringkasan langsung (terhitung · selisih · penyesuaian net) + bilah aksi lengket di bawah
//   (Simpan · Posting) agar selalu terjangkau di daftar panjang.
// • Cari barang + saring Semua/Belum dihitung/Selisih/Sesuai. Keanggotaan saringan DIBEKUKAN saat
//   saringan dipilih (baris tak menghilang ketika diisi); "Perbarui daftar" menyegarkannya.
// • Draf hitungan yang belum disimpan disalin ke sessionStorage → pulih bila halaman tertutup/dimuat
//   ulang (server tetap sumber kebenaran); peringatan beforeunload selama ada perubahan.
// • Posting = konfirmasi berisi jumlah penyesuaian (tak bisa dibatalkan). Batalkan sesi = konfirmasi.
//   Kembali dengan perubahan belum disimpan = Simpan & kembali / Tinggalkan / Lanjut mengisi.
// • Diposting → Cetak berita acara (cetakan lama dipakai ulang). Izin ubah: inventory.opname:update.
// Komponen shadcn: Card · Button · Badge · Skeleton · Alert · Dialog · Input · Tooltip.

import { useCallback, useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Ban, CheckCircle2, History, Printer, RotateCcw, Save, Send, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCan } from "@/components/auth/Can";
import { UbinAngka } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU, KolomSaring, Meter, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { cancelOpname, getOpname, postOpname, saveOpnameCounts, type OpnameDTO } from "@/lib/api/inventory/opname";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { angka, fmtTanggal } from "../beranda/berandaShared";
import OpnameCetakModal from "../OpnameCetakModal";
import KonfirmasiDialog from "./KonfirmasiDialog";
import TabelHitung from "./TabelHitung";
import {
  STATUS_OPNAME,
  angkaAtauNull,
  bacaDraf,
  bisaDiubah,
  hapusDraf,
  kategoriBaris,
  ringkasHitung,
  tulisDraf,
  type SaringBaris,
} from "./opnameShared";

type Muat = { kunci: number; ok: true; sesi: OpnameDTO } | { kunci: number; ok: false; pesan: string };
type Dialog = "posting" | "batal" | "tinggalkan" | null;
type Sibuk = "simpan" | "posting" | "batal" | null;

const HREF_DAFTAR = "/ehis-inventory/opname";

function isianDari(s: OpnameDTO) {
  return {
    nilai: Object.fromEntries(s.lines.map((l) => [l.id, l.qtyFisik === null ? "" : String(l.qtyFisik)])),
    alasan: Object.fromEntries(s.lines.map((l) => [l.id, l.alasan ?? ""])),
  };
}

export default function OpnameWorkspace({ id }: { id: string }) {
  const uid = useId();
  const router = useRouter();
  const can = useCan();
  const bolehUbah = can("inventory.opname", "update");

  const [coba, setCoba] = useState(0);
  const [muat, setMuat] = useState<Muat | null>(null);
  const [nilai, setNilai] = useState<Record<string, string>>({});
  const [alasan, setAlasan] = useState<Record<string, string>>({});
  const [drafPulih, setDrafPulih] = useState(false);
  const [q, setQ] = useState("");
  const [saring, setSaring] = useState<SaringBaris>("semua");
  const [beku, setBeku] = useState<Record<string, string>>({});
  const [dialog, setDialog] = useState<Dialog>(null);
  const [sibuk, setSibuk] = useState<Sibuk>(null);
  const [cetak, setCetak] = useState(false);

  /** Terapkan sesi dari server ke isian (+ draf sessionStorage bila masih bisa diubah). */
  const terapkan = useCallback(
    (s: OpnameDTO, pakaiDraf: boolean) => {
      const dasar = isianDari(s);
      const draf = pakaiDraf && bisaDiubah(s.status) ? bacaDraf(id) : null;
      const n = draf ? { ...dasar.nilai, ...draf.nilai } : dasar.nilai;
      setNilai(n);
      setAlasan(draf ? { ...dasar.alasan, ...draf.alasan } : dasar.alasan);
      setBeku(n);
      setDrafPulih(Boolean(draf));
      if (!draf) hapusDraf(id);
    },
    [id],
  );

  useEffect(() => {
    const ac = new AbortController();
    getOpname(id, ac.signal)
      .then((sesi) => {
        if (ac.signal.aborted) return;
        setMuat({ kunci: coba, ok: true, sesi });
        terapkan(sesi, true);
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setMuat({ kunci: coba, ok: false, pesan: pesanGalat(e) });
      });
    return () => ac.abort();
  }, [id, coba, terapkan]);

  const sesi = muat?.ok ? muat.sesi : null;
  const editable = Boolean(sesi && bisaDiubah(sesi.status) && bolehUbah);
  const lines = sesi?.lines ?? [];
  const ringkas = ringkasHitung(lines, editable ? nilai : undefined);
  const lengkap = ringkas.total > 0 && ringkas.terhitung === ringkas.total;
  const kotor =
    editable &&
    lines.some((l) => angkaAtauNull(nilai[l.id]) !== l.qtyFisik || (alasan[l.id] ?? "").trim() !== (l.alasan ?? ""));

  // Draf → sessionStorage selama ada perubahan; peringatan saat menutup tab.
  useEffect(() => {
    if (!sesi || !editable) return;
    if (kotor) tulisDraf(id, { nilai, alasan, waktu: Date.now() });
    else hapusDraf(id);
  }, [id, sesi, editable, kotor, nilai, alasan]);

  useEffect(() => {
    if (!kotor) return;
    const tahan = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", tahan);
    return () => window.removeEventListener("beforeunload", tahan);
  }, [kotor]);

  const ubahNilai = useCallback((lineId: string, v: string) => setNilai((p) => ({ ...p, [lineId]: v })), []);
  const ubahAlasan = useCallback((lineId: string, v: string) => setAlasan((p) => ({ ...p, [lineId]: v })), []);

  // ── Saringan (keanggotaan dibekukan pada `beku`) ──
  const t = q.trim().toLowerCase();
  const dgnCari = lines.filter((l) => !t || l.nama.toLowerCase().includes(t) || l.kode.toLowerCase().includes(t));
  const kategoriLive = (l: OpnameDTO["lines"][number]) => kategoriBaris(editable ? angkaAtauNull(nilai[l.id]) : l.qtyFisik, l.qtySistem);
  const kategoriBeku = (l: OpnameDTO["lines"][number]) => kategoriBaris(editable ? angkaAtauNull(beku[l.id]) : l.qtyFisik, l.qtySistem);
  const tampil = saring === "semua" ? dgnCari : dgnCari.filter((l) => kategoriBeku(l) === saring);
  const jumlahLive = (k: SaringBaris) => (k === "semua" ? dgnCari.length : dgnCari.filter((l) => kategoriLive(l) === k).length);
  const opsiSaring = (
    [
      ["semua", "Semua"],
      ["belum", "Belum dihitung"],
      ["selisih", "Selisih"],
      ["sesuai", "Sesuai"],
    ] as const
  ).map(([value, label]) => ({ value: value as SaringBaris, label, jumlah: jumlahLive(value) }));
  const basi = saring !== "semua" && jumlahLive(saring) !== tampil.length;
  const gantiSaring = (v: SaringBaris) => {
    setSaring(v);
    setBeku(nilai);
  };

  // ── Aksi server ──
  const payload = (s: OpnameDTO) => ({
    items: s.lines.map((l) => ({ itemRowId: l.id, qtyFisik: angkaAtauNull(nilai[l.id]), alasan: (alasan[l.id] ?? "").trim() || undefined })),
  });

  async function simpan(): Promise<boolean> {
    if (!sesi || sibuk) return false;
    setSibuk("simpan");
    try {
      const baru = await saveOpnameCounts(sesi.id, payload(sesi));
      setMuat({ kunci: coba, ok: true, sesi: baru });
      terapkan(baru, false);
      toast.success("Hitungan disimpan", `${baru.noDokumen} — ${STATUS_OPNAME[baru.status].label.toLowerCase()}`);
      return true;
    } catch (err) {
      toast.error("Gagal menyimpan hitungan", err instanceof ApiError ? err.message : undefined);
      return false;
    } finally {
      setSibuk(null);
    }
  }

  async function posting() {
    if (!sesi || sibuk) return;
    setSibuk("posting");
    try {
      await saveOpnameCounts(sesi.id, payload(sesi)); // simpan dulu agar yang diposting = yang terlihat
      const baru = await postOpname(sesi.id);
      setMuat({ kunci: coba, ok: true, sesi: baru });
      terapkan(baru, false);
      setDialog(null);
      toast.success("Opname diposting", `${baru.noDokumen} — selisih ditulis sebagai penyesuaian stok`);
    } catch (err) {
      toast.error("Gagal memposting opname", err instanceof ApiError ? err.message : undefined);
    } finally {
      setSibuk(null);
    }
  }

  async function batalkan() {
    if (!sesi || sibuk) return;
    setSibuk("batal");
    try {
      const baru = await cancelOpname(sesi.id);
      setMuat({ kunci: coba, ok: true, sesi: baru });
      terapkan(baru, false);
      setDialog(null);
      toast.success("Sesi opname dibatalkan", `${baru.noDokumen} — tidak diposting`);
    } catch (err) {
      toast.error("Gagal membatalkan sesi", err instanceof ApiError ? err.message : undefined);
    } finally {
      setSibuk(null);
    }
  }

  const kembali = () => {
    if (kotor) setDialog("tinggalkan");
    else router.push(HREF_DAFTAR);
  };

  const buangDraf = () => {
    if (!sesi) return;
    hapusDraf(id);
    terapkan(sesi, false);
  };

  const st = sesi ? STATUS_OPNAME[sesi.status] : null;

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button type="button" variant="ghost" size="xs" onClick={kembali} className="-ml-1.5">
          <ArrowLeft aria-hidden="true" />
          Stok Opname
        </Button>
        <div className="min-w-0 flex-1 basis-full sm:basis-60">
          <h1 className="flex flex-wrap items-center gap-2 text-sm font-semibold tabular-nums">
            {sesi?.noDokumen ?? "Sesi opname"}
            {st && (
              <BadgeNada tone={st.tone} titik>
                {st.label}
              </BadgeNada>
            )}
          </h1>
          <p className="text-xs text-muted-foreground tabular-nums">
            {sesi ? (
              <>
                {sesi.locationNama} · <time dateTime={sesi.tanggal}>{fmtTanggal(sesi.tanggal)}</time> · dimulai {sesi.petugas}
              </>
            ) : (
              "Memuat sesi…"
            )}
          </p>
        </div>
        {sesi && (
          <div className="flex flex-wrap items-center gap-2">
            {editable && (
              <Button type="button" variant="ghost" size="xs" onClick={() => setDialog("batal")} className="text-rose-700 hover:text-rose-800">
                <Ban aria-hidden="true" />
                Batalkan sesi
              </Button>
            )}
            {sesi.status === "Posted" && (
              <Button type="button" size="xs" onClick={() => setCetak(true)}>
                <Printer aria-hidden="true" />
                Cetak berita acara
              </Button>
            )}
          </div>
        )}
      </header>

      {muat && !muat.ok ? (
        <GalatSederhana judul="Sesi opname gagal dimuat" pesan={muat.pesan} onUlang={() => setCoba((n) => n + 1)} />
      ) : !sesi ? (
        <div className="flex flex-col gap-3" aria-hidden="true">
          <Skeleton className="h-20 rounded-xl bg-white" />
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-11 rounded-xl bg-white" />
          ))}
        </div>
      ) : (
        <>
          {drafPulih && editable && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-sky-50 px-3 py-2.5 text-xs text-sky-900">
              <History aria-hidden="true" className="size-4 shrink-0" />
              <p className="min-w-0 flex-1">Hitungan yang belum disimpan dari kunjungan sebelumnya di browser ini dipulihkan. Simpan agar tercatat di server.</p>
              <Button type="button" size="xs" variant="ghost" onClick={buangDraf} className="text-sky-900 hover:text-sky-950">
                <Trash2 aria-hidden="true" />
                Buang draf
              </Button>
            </div>
          )}
          {sesi.status === "Dibatalkan" && (
            <p className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs text-rose-900">
              <XCircle aria-hidden="true" className="size-4 shrink-0" />
              Sesi dibatalkan — hitungan di bawah hanya arsip dan tidak menulis penyesuaian apa pun ke ledger.
            </p>
          )}
          {sesi.status === "Posted" && (
            <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
              Diposting — selisih sudah tercatat sebagai penyesuaian opname di ledger stok.
            </p>
          )}
          {bisaDiubah(sesi.status) && !bolehUbah && (
            <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-muted-foreground">Anda hanya bisa melihat sesi ini (butuh izin ubah stok opname).</p>
          )}

          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <UbinAngka label="Terhitung" nilai={`${angka(ringkas.terhitung)} / ${angka(ringkas.total)}`} className="bg-white shadow-xs">
              <Meter
                value={ringkas.terhitung}
                max={Math.max(ringkas.total, 1)}
                tone={lengkap ? "emerald" : "amber"}
                label={`${ringkas.terhitung} dari ${ringkas.total} barang terhitung`}
              />
            </UbinAngka>
            <UbinAngka label="Barang berselisih" nilai={angka(ringkas.selisih)} nada={ringkas.selisih > 0 ? "amber" : undefined} className="bg-white shadow-xs" />
            <UbinAngka label="Lebih dari sistem" nilai={`+${angka(ringkas.naik)}`} nada={ringkas.naik > 0 ? "emerald" : undefined} ket="total unit" className="bg-white shadow-xs" />
            <UbinAngka label="Kurang dari sistem" nilai={`−${angka(ringkas.turun)}`} nada={ringkas.turun > 0 ? "rose" : undefined} ket="total unit" className="bg-white shadow-xs" />
          </dl>

          <Card className={KARTU}>
            <section aria-labelledby={`${uid}-judul`} className="flex flex-col gap-3 py-4">
              <h2 id={`${uid}-judul`} className="sr-only">
                Daftar hitung barang
              </h2>
              <search className="flex flex-col gap-2 px-4">
                <KolomSaring id={`${uid}-cari`} value={q} onChange={setQ} label="Cari barang" placeholder="Cari nama atau kode barang…" />
                <div className="flex flex-wrap items-center gap-2">
                  <SegmenFilter label="Saring baris hitung" opsi={opsiSaring} value={saring} onChange={gantiSaring} />
                  {basi && (
                    <Button type="button" variant="ghost" size="xs" onClick={() => setBeku(nilai)} className="h-7 text-[11px] text-emerald-800">
                      <RotateCcw aria-hidden="true" />
                      Perbarui daftar
                    </Button>
                  )}
                </div>
                {editable && (
                  <p className="text-[11px] text-muted-foreground">
                    Ketik hasil hitung lalu tekan Enter untuk lanjut ke barang berikutnya. Tombol = menyalin angka sistem.
                  </p>
                )}
              </search>

              {tampil.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-muted-foreground">Tidak ada barang yang cocok dengan pencarian atau saringan.</p>
              ) : (
                <div className="px-3">
                  <TabelHitung
                    lines={tampil}
                    nilai={nilai}
                    alasan={alasan}
                    editable={editable}
                    caption={`Hitung fisik ${sesi.noDokumen} di ${sesi.locationNama}`}
                    onNilai={ubahNilai}
                    onAlasan={ubahAlasan}
                  />
                </div>
              )}
              <p role="status" className="sr-only">
                {`${angka(tampil.length)} barang ditampilkan`}
              </p>
            </section>
          </Card>

          {editable && (
            <div className="sticky bottom-0 z-20 -mx-4 -mb-4 flex flex-wrap items-center gap-2 bg-white/95 px-4 py-2.5 shadow-[0_-1px_0_var(--color-slate-200)] backdrop-blur sm:-mx-5 sm:-mb-5 sm:px-5">
              <p className="min-w-0 flex-1 text-[11px] text-muted-foreground tabular-nums">
                {angka(ringkas.terhitung)}/{angka(ringkas.total)} terhitung · {angka(ringkas.selisih)} selisih
                {kotor && (
                  <span className="ml-1.5 inline-flex items-center gap-1 font-medium text-amber-800">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500" />
                    belum disimpan
                  </span>
                )}
                {!lengkap && <span className="hidden sm:inline"> · posting aktif setelah semua barang terhitung</span>}
              </p>
              <Button type="button" variant="secondary" size="xs" onClick={() => void simpan()} aria-disabled={!kotor || sibuk !== null} className="aria-disabled:opacity-50">
                <Save aria-hidden="true" />
                {sibuk === "simpan" ? "Menyimpan…" : "Simpan"}
              </Button>
              <Button
                type="button"
                size="xs"
                onClick={() => lengkap && !sibuk && setDialog("posting")}
                aria-disabled={!lengkap || sibuk !== null}
                aria-describedby={!lengkap ? `${uid}-syarat` : undefined}
                className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              >
                <Send aria-hidden="true" />
                Posting opname
              </Button>
              {!lengkap && (
                <span id={`${uid}-syarat`} className="sr-only">
                  Posting aktif setelah semua barang terhitung
                </span>
              )}
            </div>
          )}

          <KonfirmasiDialog
            open={dialog === "posting"}
            onBatal={() => setDialog(null)}
            nada="emerald"
            ikon={Send}
            judul="Posting opname?"
            subjudul={`${sesi.noDokumen} · ${sesi.locationNama}`}
            sibuk={sibuk === "posting"}
            utama={{ label: "Posting sekarang", labelSibuk: "Memposting…", ikon: Send, onClick: () => void posting() }}
          >
            <p>
              {ringkas.selisih === 0 ? (
                "Semua hitungan sama dengan sistem — tidak ada penyesuaian yang ditulis."
              ) : (
                <>
                  <span className="font-semibold text-foreground">{angka(ringkas.selisih)} penyesuaian</span> akan ditulis ke ledger:{" "}
                  <span className="font-semibold text-emerald-800 tabular-nums">+{angka(ringkas.naik)}</span> dan{" "}
                  <span className="font-semibold text-rose-800 tabular-nums">−{angka(ringkas.turun)}</span> unit.
                </>
              )}
            </p>
            <p>Hitungan disimpan dulu, lalu sesi dikunci. Posting tidak bisa dibatalkan — koreksi berikutnya lewat opname baru atau penyesuaian stok.</p>
          </KonfirmasiDialog>

          <KonfirmasiDialog
            open={dialog === "batal"}
            onBatal={() => setDialog(null)}
            nada="rose"
            ikon={Ban}
            judul="Batalkan sesi opname?"
            subjudul={sesi.noDokumen}
            sibuk={sibuk === "batal"}
            utama={{ label: "Ya, batalkan sesi", labelSibuk: "Membatalkan…", ikon: Ban, onClick: () => void batalkan() }}
          >
            <p>
              Sesi ditandai <span className="font-semibold text-rose-800">dibatalkan</span> dan tidak bisa dilanjutkan atau diposting. Hitungan yang sudah disimpan
              tetap ada sebagai arsip, tetapi tidak menulis penyesuaian apa pun ke ledger.
            </p>
          </KonfirmasiDialog>

          <KonfirmasiDialog
            open={dialog === "tinggalkan"}
            onBatal={() => setDialog(null)}
            nada="amber"
            ikon={Save}
            judul="Simpan hitungan dulu?"
            subjudul={sesi.noDokumen}
            labelBatal="Lanjut mengisi"
            sibuk={sibuk === "simpan"}
            utama={{
              label: "Simpan & kembali",
              labelSibuk: "Menyimpan…",
              ikon: Save,
              onClick: () => {
                void simpan().then((ok) => ok && router.push(HREF_DAFTAR));
              },
            }}
            kedua={{
              label: "Tinggalkan tanpa menyimpan",
              onClick: () => {
                hapusDraf(id);
                setDialog(null);
                terapkan(sesi, false);
                router.push(HREF_DAFTAR);
              },
            }}
          >
            <p>Ada hitungan yang belum disimpan ke server. Simpan sebelum kembali ke daftar, atau tinggalkan dan buang perubahannya.</p>
          </KonfirmasiDialog>

          <OpnameCetakModal open={cetak} data={cetak ? sesi : null} onClose={() => setCetak(false)} />
        </>
      )}

      {!sesi && muat && !muat.ok && (
        <Button asChild variant="ghost" size="xs" className="w-fit">
          <Link href={HREF_DAFTAR}>
            <ArrowLeft aria-hidden="true" />
            Kembali ke daftar sesi
          </Link>
        </Button>
      )}
    </div>
  );
}
