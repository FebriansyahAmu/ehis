"use client";

// Kartu koding iDRG (C-A06): kiri = saran dari rekam medis episode, kanan = daftar kode iDRG terurut
// (diagnosa ICD-10-IM · prosedur ICD-9-CM-IM). Wadah lebar → dua kolom (container query), sempit → bertumpuk.
// • Draf dipegang orkestrator; kartu ini mengubahnya lewat `onDraft(next)` dan mengumumkan perubahan
//   (tambah/hapus/urut ulang) lewat SATU `role="status"` tersembunyi.
// • Bilah simpan lengket di bawah kartu (BilahSimpan): Batalkan · Simpan · Simpan & grouping
//   (Ctrl/⌘+S ditangani tab iDRG). Tanpa perubahan → bilah hanya status.
// • Koding terkunci (iDRG final / tanpa izin) → daftar hanya-baca + alasan.
// • Sumber server (`cariPadanan`): padanan IM saran rekam medis dicari lewat C-A19 (usePadananIm); gagal →
//   diumumkan sekali lewat status kartu ini.
// • Grouping belum tersedia / tanpa izin (`kunciGrouping`) → bilah simpan tanpa "Simpan & grouping".
// Komponen shadcn: Card + BilahSimpan · NotasiKirim (Collapsible).

import { useEffect, useId, useState } from "react";
import { Code2, Lock } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { TemuanPraCek } from "@/lib/eklaim/praCekIdrg";
import type { KlaimDetailDTO, ReferensiKodeDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { angka } from "../shared/klaimLabel";
import { KARTU } from "../shared/klaimUi";
import BilahSimpan, { type ProsesKoding } from "./BilahSimpan";
import CariKode from "./CariKode";
import DaftarKode from "./DaftarKode";
import { JENIS_LABEL, barisDariReferensi, kunciBaru, type BarisKode, type DraftKoding, type JenisKode } from "./kodingDraft";
import NotasiKirim from "./NotasiKirim";
import SaranKlinis, { type TambahKlinis } from "./SaranKlinis";
import { usePadananIm } from "./usePadananIm";

interface PermintaanCari {
  jenis: JenisKode;
  q: string;
  sumber: string;
  ke: number;
}

export default function KodingIdrg({
  klaim,
  draft,
  dirty,
  bolehUbah,
  alasanKunci,
  kunciGrouping,
  cariPadanan,
  temuan,
  proses,
  onDraft,
  onSimpan,
  onSimpanGrouping,
  onBatalkan,
}: {
  klaim: KlaimDetailDTO;
  draft: DraftKoding;
  dirty: boolean;
  bolehUbah: boolean;
  /** Mengapa koding hanya-baca (null bila bisa diubah). */
  alasanKunci: string | null;
  /** Mengapa grouping tidak bisa dijalankan dari kartu ini (null = bisa). */
  kunciGrouping: string | null;
  /** Cari padanan IM saran rekam medis lewat server (sumber server). */
  cariPadanan: boolean;
  temuan: TemuanPraCek[];
  proses: ProsesKoding;
  onDraft: (next: DraftKoding) => void;
  onSimpan: () => void;
  onSimpanGrouping: () => void;
  onBatalkan: () => void;
}) {
  const id = useId();
  const [pesan, setPesan] = useState("");
  const [baru, setBaru] = useState<string | null>(null);
  const [cari, setCari] = useState<PermintaanCari | null>(null);

  // Sorotan baris baru hilang sendiri.
  useEffect(() => {
    if (!baru) return;
    const t = window.setTimeout(() => setBaru(null), 2500);
    return () => window.clearTimeout(t);
  }, [baru]);

  const temuanPerKode = new Map<string, string[]>();
  for (const t of temuan) for (const k of t.kodeTerkait) temuanPerKode.set(k, [...(temuanPerKode.get(k) ?? []), t.kode]);

  const umumkan = (teks: string) => setPesan((p) => (p === teks ? `${teks} ` : teks));

  const ubahDaftar = (jenis: JenisKode, next: BarisKode[], teks: string) => {
    onDraft({ ...draft, [jenis]: next });
    umumkan(teks);
  };

  const tambahBaris = (b: BarisKode) => {
    if (b.jenis === "dx" && draft.dx.some((x) => x.kode === b.kode)) {
      umumkan(`${b.kode} sudah ada di diagnosa`);
      return;
    }
    const next = [...draft[b.jenis], b];
    onDraft({ ...draft, [b.jenis]: next });
    setBaru(b.kunci);
    const utama = b.jenis === "dx" && next.length === 1;
    umumkan(`${b.kode} ditambahkan ke ${JENIS_LABEL[b.jenis].tunggal}${utama ? " sebagai diagnosa utama" : `, urutan ${next.length}`}`);
  };

  const dariReferensi = (r: ReferensiKodeDTO, sumber: string | null) => {
    if (cari) {
      // Pencarian dari saran RME dipasang ulang (key) → fokus tak kembali sendiri; arahkan ke pemicu baru.
      setCari(null);
      window.requestAnimationFrame(() => document.getElementById(`${id}-cari-${r.jenis}`)?.focus());
    }
    tambahBaris(barisDariReferensi(r, sumber));
  };

  const dariKlinis = (t: TambahKlinis): BarisKode => ({
    kunci: kunciBaru(),
    jenis: t.jenis,
    kode: t.padanan.kode,
    deskripsi: t.padanan.deskripsi,
    jumlah: t.jumlah,
    sumberKlinis: t.sumberKlinis,
    tidakBerlakuInacbg: !t.padanan.berlakuInacbg,
  });

  const tambahSemua = (daftar: TambahKlinis[]) => {
    const baris = daftar.map(dariKlinis);
    const dx = [...draft.dx, ...baris.filter((b) => b.jenis === "dx")];
    const px = [...draft.px, ...baris.filter((b) => b.jenis === "px")];
    onDraft({ dx, px });
    setBaru(baris[0]?.kunci ?? null);
    umumkan(`${angka(baris.length)} kode dari rekam medis ditambahkan`);
  };

  const sibuk = proses !== null;
  const padanan = usePadananIm(klaim.klinis, cariPadanan && bolehUbah, (n) =>
    umumkan(`Padanan IM ${angka(n)} kode belum bisa dicek. Tombol Coba lagi ada di bagian rekam medis.`),
  );
  const nDx = draft.dx.length;
  const nPx = draft.px.length;

  const kolomKode = (jenis: JenisKode) => {
    const label = JENIS_LABEL[jenis];
    const idCari = `${id}-cari-${jenis}`;
    const minta = cari?.jenis === jenis ? cari : null;
    return (
      <section aria-labelledby={`${id}-${jenis}`} className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <h4 id={`${id}-${jenis}`} className="text-xs font-semibold">
            {label.jamak} <span className="font-normal text-muted-foreground">· {label.sistem}</span>
          </h4>
          <span className="text-[11px] text-muted-foreground tabular-nums">{angka(draft[jenis].length)} kode</span>
        </div>
        {bolehUbah && (
          <CariKode
            key={minta ? `minta-${minta.ke}` : "biasa"}
            id={idCari}
            jenis={jenis}
            daftar={draft[jenis]}
            qAwal={minta?.q}
            bukaAwal={minta !== null}
            sumberKlinis={minta?.sumber ?? null}
            nonaktif={sibuk}
            onPilih={dariReferensi}
          />
        )}
        <DaftarKode
          idBase={`${id}-${jenis}`}
          idCari={idCari}
          jenis={jenis}
          baris={draft[jenis]}
          bolehUbah={bolehUbah && !sibuk}
          temuan={temuanPerKode}
          baru={baru}
          onUbah={(next, teks) => ubahDaftar(jenis, next, teks)}
        />
      </section>
    );
  };

  return (
    <Card className={cn(KARTU, "relative")}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 pt-3.5 pb-3">
          <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
            <Code2 className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <h2 id={`${id}-judul`} className="text-sm font-semibold">
              Koding iDRG
            </h2>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {angka(nDx)} diagnosa · {angka(nPx)} prosedur · urutan diagnosa pertama = diagnosa utama
            </p>
          </div>
          {temuan.length > 0 && (
            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800 tabular-nums">
              {temuan.length} temuan pra-cek
            </span>
          )}
        </header>

        {alasanKunci && (
          <p className="mx-4 mb-3 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
            <Lock aria-hidden="true" className="mt-px size-3.5 shrink-0 text-slate-500" />
            {alasanKunci}
          </p>
        )}

        <div className="@container border-t border-slate-100">
          <div className="grid @3xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3.5 @3xl:border-r @3xl:border-b-0">
              <SaranKlinis
                klinis={padanan.klinis}
                draft={draft}
                bolehUbah={bolehUbah && !sibuk}
                statusPadanan={padanan.status}
                onUlangPadanan={padanan.ulang}
                onTambah={(t) => tambahBaris(dariKlinis(t))}
                onTambahSemua={tambahSemua}
                onCari={(jenis, kodeWho) => setCari((p) => ({ jenis, q: kodeWho, sumber: kodeWho, ke: (p?.ke ?? 0) + 1 }))}
              />
            </div>
            <div className="flex flex-col gap-5 px-4 py-3.5">
              {kolomKode("dx")}
              {kolomKode("px")}

              <NotasiKirim draft={draft} />
            </div>
          </div>
        </div>

        <p role="status" className="sr-only">
          {pesan}
        </p>

        {bolehUbah && (
          <BilahSimpan
            dirty={dirty}
            proses={proses}
            labelTersimpan="Koding tersimpan di E-Klaim"
            penghalangGrouping={nDx === 0 ? "Grouping butuh minimal satu diagnosa." : null}
            onBatalkan={onBatalkan}
            onSimpan={onSimpan}
            onSimpanGrouping={kunciGrouping === null ? onSimpanGrouping : undefined}
          />
        )}
      </section>
    </Card>
  );
}
