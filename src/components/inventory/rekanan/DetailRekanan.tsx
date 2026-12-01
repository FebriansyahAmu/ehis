"use client";

// Isi panel detail rekanan (Sheet) — mode lihat.
// • Kontak dengan aksi langsung: telepon (`tel:`), email (`mailto:`), salin.
// • Riwayat 5 penerimaan terakhir (dimuat dari server, nomor = tautan ke dokumen di Pengiriman) +
//   "Catat penerimaan dari rekanan ini" (form Penerimaan dengan rekanan terpilih).
// • Aksi: Ubah data · Nonaktifkan (konfirmasi; tak bisa dipilih untuk penerimaan baru) / Aktifkan ·
//   Hapus (konfirmasi). Rekanan yang sudah punya penerimaan tidak bisa dihapus (riwayat harus
//   menunjuk rekanan yang ada) — dialog menawarkan "Nonaktifkan saja"; server menolak juga (409).
// • Status sibuk dilaporkan ke panel agar Sheet tak bisa ditutup selama aksi berjalan.
// Komponen shadcn: Button · Sheet (footer) · Badge (BadgeNada) · Dialog (KonfirmasiDialog) · Skeleton · Alert.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Ban, Check, CircleCheck, Copy, Inbox, Mail, MapPin, Pencil, Phone, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SheetFooter } from "@/components/ui/sheet";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { deleteVendor, updateVendor, type VendorDTO } from "@/lib/api/inventory/vendor";
import { listReceipts } from "@/lib/api/inventory/receipt";
import type { GoodsReceiptDTO } from "@/lib/schemas/inventory/receipt";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { angka, fmtTanggal, rp } from "../beranda/berandaShared";
import KonfirmasiDialog from "../opname/KonfirmasiDialog";
import { STATUS_DOK, hrefDaftar, nilaiPenerimaan } from "../pengiriman/pengirimanShared";
import { JENIS, hrefTel, hrefTerimaDari, labelWaktuKirim, tanpaIzin } from "./rekananShared";

const BATAS_RIWAYAT = 5;

export interface IzinRekanan {
  ubah: boolean;
  hapus: boolean;
  /** Boleh membuat penerimaan (inventory.pengiriman:create). */
  terima: boolean;
}

export default function DetailRekanan({
  v,
  izin,
  onUbah,
  onBerubah,
  onTerhapus,
  onSibuk,
}: {
  v: VendorDTO;
  izin: IzinRekanan;
  onUbah: () => void;
  onBerubah: (v: VendorDTO) => void;
  onTerhapus: (id: string) => void;
  onSibuk: (sibuk: boolean) => void;
}) {
  const uid = useId();
  const [coba, setCoba] = useState(0);
  const [riwayat, setRiwayat] = useState<{ kunci: string; items: GoodsReceiptDTO[] | null; lebih: boolean; galat: string | null } | null>(null);
  const [tanya, setTanya] = useState<"nonaktif" | "hapus" | null>(null);
  const [sibuk, setSibukLokal] = useState(false);

  const kunci = `${v.id}:${coba}`;
  useEffect(() => {
    const ac = new AbortController();
    listReceipts({ vendorId: v.id, limit: BATAS_RIWAYAT }, ac.signal)
      .then(({ items, cursor }) => {
        if (!ac.signal.aborted) setRiwayat({ kunci, items, lebih: cursor !== null, galat: null });
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setRiwayat({ kunci, items: null, lebih: false, galat: pesanGalat(e) });
      });
    return () => ac.abort();
  }, [v.id, kunci]);

  const r = riwayat?.kunci === kunci ? riwayat : null;
  const dipakai = (r?.items?.length ?? 0) > 0 || (v.penerimaan?.diposting ?? 0) > 0;
  const aktif = v.status === "Aktif";

  const setSibuk = (b: boolean) => {
    setSibukLokal(b);
    onSibuk(b);
  };

  async function gantiStatus(status: VendorDTO["status"]) {
    if (sibuk) return;
    setSibuk(true);
    try {
      const baru = await updateVendor(v.id, { status });
      toast.success(status === "Aktif" ? "Rekanan diaktifkan" : "Rekanan dinonaktifkan", `${baru.kode} · ${baru.nama}`);
      onBerubah(baru);
      setTanya(null);
    } catch (e) {
      toast.error("Gagal mengubah status rekanan", e instanceof ApiError ? e.message : undefined);
    } finally {
      setSibuk(false);
    }
  }

  async function hapus() {
    if (sibuk) return;
    setSibuk(true);
    try {
      await deleteVendor(v.id);
      toast.success("Rekanan dihapus", `${v.kode} · ${v.nama}`);
      setSibuk(false);
      onTerhapus(v.id);
    } catch (e) {
      toast.error("Gagal menghapus rekanan", e instanceof ApiError ? e.message : undefined);
      setSibuk(false);
      setTanya(null);
      setCoba((n) => n + 1); // riwayat mungkin berubah → dialog berikutnya menawarkan nonaktifkan
    }
  }

  return (
    <>
      <div className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        {!aktif && (
          <p className="rounded-xl bg-slate-100 px-3 py-2.5 text-xs/relaxed text-slate-700">
            Nonaktif — tidak bisa dipilih untuk penerimaan baru. Riwayat penerimaannya tetap tersimpan.
          </p>
        )}
        {tanpaIzin(v) && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5">
            <p className="min-w-0 flex-1 basis-56 text-xs/relaxed text-amber-900">No. izin PBF belum dicatat — catat sebagai bukti legalitas pemasok obat (CDOB).</p>
            {izin.ubah && (
              <Button type="button" variant="secondary" size="xs" onClick={onUbah} className="bg-white shadow-xs">
                <Pencil aria-hidden="true" />
                Lengkapi
              </Button>
            )}
          </div>
        )}

        <section aria-labelledby={`${uid}-kontak`} className="flex flex-col gap-2">
          <h3 id={`${uid}-kontak`} className="text-xs font-semibold">
            Kontak
          </h3>
          <ul className="flex flex-col divide-y divide-slate-100 rounded-xl bg-slate-50">
            <Kontak ikon={UserRound} label="Nama kontak" nilai={v.kontakNama} />
            <Kontak ikon={Phone} label="Telepon" nilai={v.telp} angka>
              <Button asChild variant="ghost" size="xs" className="text-emerald-800">
                <a href={hrefTel(v.telp)}>
                  Telepon<span className="sr-only"> {v.kontakNama}</span>
                </a>
              </Button>
              <TombolSalin teks={v.telp} label="Salin nomor telepon" />
            </Kontak>
            <Kontak ikon={Mail} label="Email" nilai={v.email ?? "—"}>
              {v.email && (
                <>
                  <Button asChild variant="ghost" size="xs" className="text-emerald-800">
                    <a href={`mailto:${v.email}`}>Kirim email</a>
                  </Button>
                  <TombolSalin teks={v.email} label="Salin email" />
                </>
              )}
            </Kontak>
            <Kontak ikon={MapPin} label="Alamat" nilai={v.alamat || "—"} />
          </ul>
        </section>

        <dl className="grid grid-cols-2 gap-2">
          <Butir label="Jenis" nilai={JENIS[v.jenis].label} />
          <Butir label="No. izin PBF" nilai={v.izinPbf ?? "—"} />
          <Butir label="Waktu kirim" nilai={labelWaktuKirim(v.leadTimeHari)} />
          <Butir
            label="Penerimaan diposting"
            nilai={v.penerimaan?.terakhir ? `${angka(v.penerimaan.diposting)}× · terakhir ${fmtTanggal(v.penerimaan.terakhir)}` : "Belum pernah"}
          />
        </dl>

        <section aria-labelledby={`${uid}-riwayat`} className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id={`${uid}-riwayat`} className="text-xs font-semibold">
              Penerimaan terakhir
            </h3>
            {r?.lebih && <p className="text-[11px] text-muted-foreground">{BATAS_RIWAYAT} terbaru</p>}
          </div>
          {!r ? (
            <KerangkaDaftar baris={3} tinggi="h-11" />
          ) : r.galat ? (
            <GalatSederhana judul="Riwayat penerimaan gagal dimuat" pesan={r.galat} onUlang={() => setCoba((n) => n + 1)} />
          ) : r.items && r.items.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {r.items.map((d) => {
                const st = STATUS_DOK[d.status];
                return (
                  <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 rounded-xl bg-slate-50 px-3 py-2">
                    <Link
                      href={hrefDaftar("penerimaan", d.id)}
                      className="w-fit rounded-sm text-xs font-semibold tabular-nums outline-none hover:text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                    >
                      {d.noDokumen}
                    </Link>
                    <BadgeNada tone={st.tone} titik>
                      {st.label}
                    </BadgeNada>
                    <span className="truncate text-[11px] text-muted-foreground tabular-nums">
                      <time dateTime={d.tanggal}>{fmtTanggal(d.tanggal)}</time> · {d.toLocationNama} · {angka(d.lines.length)} barang
                    </span>
                    <span className="text-right text-[11px] font-medium tabular-nums">{rp(nilaiPenerimaan(d))}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-3 text-xs text-muted-foreground">
              <Inbox aria-hidden="true" className="size-4 shrink-0" />
              Belum ada penerimaan dari rekanan ini.
            </p>
          )}
          {aktif && izin.terima && (
            <Button asChild variant="ghost" size="xs" className="w-fit text-emerald-800">
              <Link href={hrefTerimaDari(v.id)}>
                <Inbox aria-hidden="true" />
                Catat penerimaan dari rekanan ini
              </Link>
            </Button>
          )}
        </section>
      </div>

      {(izin.ubah || izin.hapus) && (
        <SheetFooter className="flex-row flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
          {izin.hapus && (
            <Button type="button" variant="ghost" size="xs" onClick={() => setTanya("hapus")} className="text-rose-700 hover:bg-rose-50 hover:text-rose-800">
              <Trash2 aria-hidden="true" />
              Hapus
            </Button>
          )}
          {izin.ubah &&
            (aktif ? (
              <Button type="button" variant="ghost" size="xs" onClick={() => setTanya("nonaktif")} className="mr-auto">
                <Ban aria-hidden="true" />
                Nonaktifkan
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => void gantiStatus("Aktif")}
                aria-disabled={sibuk}
                className="mr-auto text-emerald-800 aria-disabled:cursor-wait aria-disabled:opacity-60"
              >
                <CircleCheck aria-hidden="true" />
                {sibuk ? "Mengaktifkan…" : "Aktifkan kembali"}
              </Button>
            ))}
          {izin.ubah && (
            <Button type="button" size="xs" onClick={onUbah}>
              <Pencil aria-hidden="true" />
              Ubah data
            </Button>
          )}
        </SheetFooter>
      )}

      <KonfirmasiDialog
        open={tanya === "nonaktif"}
        onBatal={() => setTanya(null)}
        nada="amber"
        ikon={Ban}
        judul="Nonaktifkan rekanan?"
        subjudul={`${v.kode} · ${v.nama}`}
        sibuk={sibuk}
        utama={{ label: "Nonaktifkan", labelSibuk: "Menonaktifkan…", ikon: Ban, onClick: () => void gantiStatus("Non_Aktif") }}
      >
        <p className="text-xs/relaxed text-muted-foreground">
          <Tebal>{v.nama}</Tebal> tidak muncul lagi di pilihan rekanan form penerimaan. Draf penerimaan yang sudah ada tetap bisa diposting, riwayat tetap tersimpan,
          dan rekanan bisa diaktifkan kembali kapan saja.
        </p>
      </KonfirmasiDialog>

      {dipakai ? (
        <KonfirmasiDialog
          open={tanya === "hapus"}
          onBatal={() => setTanya(null)}
          nada="amber"
          ikon={Trash2}
          judul="Rekanan tidak bisa dihapus"
          subjudul={`${v.kode} · ${v.nama}`}
          sibuk={sibuk}
          utama={
            aktif && izin.ubah
              ? { label: "Nonaktifkan saja", labelSibuk: "Menonaktifkan…", ikon: Ban, onClick: () => void gantiStatus("Non_Aktif") }
              : { label: "Mengerti", ikon: CircleCheck, onClick: () => setTanya(null) }
          }
          labelBatal="Tutup"
        >
          <p className="text-xs/relaxed text-muted-foreground">
            Rekanan ini sudah tercatat di penerimaan barang. Agar riwayat tetap menunjuk rekanan yang benar, rekanan cukup{" "}
            {aktif ? "dinonaktifkan — tidak akan muncul lagi di form penerimaan." : "dibiarkan nonaktif."}
          </p>
        </KonfirmasiDialog>
      ) : (
        <KonfirmasiDialog
          open={tanya === "hapus"}
          onBatal={() => setTanya(null)}
          nada="rose"
          ikon={Trash2}
          judul="Hapus rekanan?"
          subjudul={`${v.kode} · ${v.nama}`}
          sibuk={sibuk}
          utama={{ label: "Hapus rekanan", labelSibuk: "Menghapus…", ikon: Trash2, onClick: () => void hapus() }}
          labelBatal="Jangan hapus"
        >
          <p className="text-xs/relaxed text-muted-foreground">
            <Tebal>{v.nama}</Tebal> belum pernah dipakai di penerimaan dan akan dihapus dari daftar. Penghapusan tidak bisa dibatalkan dari aplikasi.
          </p>
        </KonfirmasiDialog>
      )}
    </>
  );
}

/**
 * Tombol salin ikon dengan umpan balik di tempat: ikon berganti centang + teks "Disalin" / "Gagal
 * menyalin" di elemen role="status" (terlihat dan diumumkan, bukan warna saja), hilang setelah 2 detik.
 * Tombol tidak dinonaktifkan (menyalin idempoten; fokus tetap). Clipboard bisa ditolak / tak tersedia
 * di luar HTTPS → pesan gagal.
 */
function TombolSalin({ teks, label }: { teks: string; label: string }) {
  const [hasil, setHasil] = useState<"ok" | "gagal" | null>(null);
  const [beda, setBeda] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function salin() {
    if (timer.current) clearTimeout(timer.current);
    setHasil(null);
    let ok = true;
    try {
      await navigator.clipboard.writeText(teks);
    } catch {
      ok = false;
    }
    requestAnimationFrame(() => {
      setHasil(ok ? "ok" : "gagal");
      setBeda((b) => !b); // VoiceOver melewati pesan identik berturut-turut → bedakan dengan NBSP
    });
    timer.current = setTimeout(() => setHasil(null), 2000);
  }

  return (
    <span className="flex items-center gap-1">
      <Button type="button" variant="ghost" size="icon-xs" onClick={() => void salin()} aria-label={label} className={cn(hasil === "ok" && "text-emerald-700")}>
        {hasil === "ok" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </Button>
      <span role="status" className={cn("min-w-0 text-[11px] transition-opacity motion-reduce:transition-none", hasil ? "opacity-100" : "opacity-0", hasil === "gagal" ? "text-rose-700" : "text-emerald-800")}>
        {hasil ? `${hasil === "ok" ? "Disalin" : "Gagal menyalin"}${beda ? " " : ""}` : ""}
      </span>
    </span>
  );
}

function Tebal({ children }: { children: ReactNode }) {
  return <span className="font-semibold text-foreground">{children}</span>;
}

function Kontak({
  ikon: Ikon,
  label,
  nilai,
  angka: tabular = false,
  children,
}: {
  ikon: typeof Phone;
  label: string;
  nilai: string;
  angka?: boolean;
  children?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
      <Ikon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="flex min-w-0 flex-1 basis-40 flex-col">
        <span className="text-[11px] text-muted-foreground">{label}</span>
        <span className={cn("text-xs font-medium wrap-break-word", tabular && "tabular-nums")}>{nilai}</span>
      </span>
      {children && <span className="flex items-center gap-1">{children}</span>}
    </li>
  );
}

function Butir({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-slate-50 px-3 py-2">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="truncate text-xs font-medium tabular-nums">{nilai}</dd>
    </div>
  );
}
