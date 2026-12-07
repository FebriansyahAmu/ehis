"use client";

// Panel "Klaim" (C-A02): klaim yang sudah dibuat di E-Klaim.
// • Saringan utama = kelompok tahap pipeline (iDRG → INA-CBG → siap kirim → terkirim) + "Perlu tindakan"
//   (galat, tak bisa di-grouping, data berubah, Pending/Tidak layak). Dikendalikan halaman, sehingga
//   ubin ringkasan alur di atas ikut menyetelnya.
// • Saringan tambahan: jenis rawat; status BPJS baru muncul saat melihat klaim terkirim — dimensi itu
//   memang hanya berlaku sesudah kirim (C-SM). Bulan layanan (PRD EKL-FR-B1 "saring periode") disaring
//   SERVER lewat kartu Periode di atas; keadaan kosong & pencarian kosong menawarkan "semua bulan".
// • Urutan: diperbarui (bawaan, terbaru dulu) · tanggal pulang · selisih tarif. Satu role="status"
//   mengumumkan jumlah hasil + urutan (bukan per baris).
// • "Kirim N siap kirim" (EKL-FR-E3/E4) membuka dialog kirim untuk klaim Final yang terlihat dan belum di antrean.
// Komponen shadcn: Card · Button (SegmenFilter) · Input (KolomSaring) · Skeleton · Empty.

import { useId, useState } from "react";
import { FolderOpen, Layers, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KepalaKartu, KerangkaDaftar, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { STATUS_BPJS, type JenisRawat, type KlaimListItemDTO, type StatusBpjs } from "@/lib/schemas/eklaim/klaim";
import {
  KELOMPOK_TAHAP,
  STATUS_BPJS_INFO,
  angka,
  kelompokDari,
  perluTindakan,
  type KelompokTahap,
  type SaringKelompok,
} from "../shared/klaimLabel";
import { KARTU, KolomSaring, SegmenFilter } from "../shared/klaimUi";
import type { IzinAksi, JenisAksi } from "./AksiKlaim";
import TabelKlaim, { type KolomUrut, type Urutan } from "./TabelKlaim";
import type { PeriodePanel } from "./periodeTampil";

type SaringBpjs = "semua" | StatusBpjs;
type SaringRawat = "semua" | JenisRawat;

const URUT_KELOMPOK: KelompokTahap[] = ["idrg", "inacbg", "final", "terkirim"];
const URUT_AWAL: Urutan = { kolom: "diperbarui", arah: "turun" };

function cocokKelompok(k: KlaimListItemDTO, s: SaringKelompok): boolean {
  if (s === "semua") return true;
  if (s === "tindakan") return perluTindakan(k);
  return kelompokDari(k.tahap) === s;
}

function cocokCari(k: KlaimListItemDTO, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [k.pasien.nama, k.pasien.noRm, k.noSep, k.dpjp ?? "", k.idrg?.kode ?? "", k.inacbg?.kode ?? "", k.koder ?? ""].some((v) =>
    v.toLowerCase().includes(s),
  );
}

function nilaiUrut(k: KlaimListItemDTO, kolom: KolomUrut): number | null {
  if (kolom === "diperbarui") return Date.parse(k.updatedAt);
  if (kolom === "pulang") return Date.parse(k.pulangAt ?? k.masukAt);
  return k.inacbg?.valid ? k.inacbg.tarif - k.tarifRsBruto : null;
}

/** Urut stabil; nilai kosong (mis. belum ada INA-CBG) selalu di bawah. */
function urutkan(rows: KlaimListItemDTO[], u: Urutan): KlaimListItemDTO[] {
  const f = u.arah === "naik" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = nilaiUrut(a, u.kolom);
    const y = nilaiUrut(b, u.kolom);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return f * (x - y);
  });
}

function teksUrut(u: Urutan): string {
  if (u.kolom === "selisih") return u.arah === "naik" ? "selisih paling rugi dulu" : "selisih paling untung dulu";
  const dasar = u.kolom === "pulang" ? "tanggal pulang" : "waktu diperbarui";
  return `${dasar}, ${u.arah === "turun" ? "terbaru dulu" : "terlama dulu"}`;
}

export default function PanelKlaim({
  siap,
  items,
  qAwal,
  periode,
  sekarang,
  kelompok,
  onKelompok,
  izin,
  sibuk,
  sorot,
  onLihat,
  onAksi,
  onKirimSemua,
}: {
  siap: boolean;
  items: readonly KlaimListItemDTO[];
  qAwal: string;
  periode: PeriodePanel | null;
  sekarang: number;
  kelompok: SaringKelompok;
  onKelompok: (k: SaringKelompok) => void;
  izin: IzinAksi;
  sibuk: { id: string; aksi: JenisAksi } | null;
  sorot: string | null;
  onLihat: (k: KlaimListItemDTO) => void;
  onAksi: (aksi: JenisAksi, k: KlaimListItemDTO) => void;
  onKirimSemua: (rows: KlaimListItemDTO[]) => void;
}) {
  const id = useId();
  const [q, setQ] = useState(qAwal);
  const [rawat, setRawat] = useState<SaringRawat>("semua");
  const [bpjs, setBpjs] = useState<SaringBpjs>("semua");
  const [urut, setUrut] = useState<Urutan>(URUT_AWAL);

  const dicari = items.filter((k) => cocokCari(k, q) && (rawat === "semua" || k.jenisRawat === rawat));
  const dalamKelompok = dicari.filter((k) => cocokKelompok(k, kelompok));
  const tampilBpjs = kelompok === "terkirim";
  const tersaring = tampilBpjs && bpjs !== "semua" ? dalamKelompok.filter((k) => k.statusBpjs === bpjs) : dalamKelompok;
  const terurut = urutkan(tersaring, urut);
  // Yang sudah di antrean kirim tidak ditawarkan lagi (diproses otomatis).
  const siapKirim = dicari.filter((k) => k.tahap === "Final" && k.kirim.status !== "antre");

  const gantiKelompok = (v: SaringKelompok) => {
    onKelompok(v);
    setBpjs("semua");
  };
  const gantiUrut = (kolom: KolomUrut) =>
    setUrut((u) => (u.kolom === kolom ? { kolom, arah: u.arah === "naik" ? "turun" : "naik" } : { kolom, arah: "naik" }));
  const reset = () => {
    setQ("");
    setRawat("semua");
    gantiKelompok("semua");
  };

  // Status terpilih tetap jadi opsi walau kini 0 klaim — saringan aktif tidak boleh tersembunyi.
  const opsiBpjs = STATUS_BPJS.map((s) => ({ s, n: dalamKelompok.filter((k) => k.statusBpjs === s).length })).filter(
    (o) => o.n > 0 || o.s === bpjs,
  );

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Klaim"
          deskripsi="Tiap klaim melewati iDRG lalu INA-CBG sebelum final dan dikirim. Klik baris untuk melihat ringkasannya."
        >
          {siap && izin.kirim && siapKirim.length > 0 && (
            <Button type="button" size="xs" onClick={() => onKirimSemua(siapKirim)}>
              <Send aria-hidden="true" />
              Kirim {angka(siapKirim.length)} siap kirim
            </Button>
          )}
        </KepalaKartu>

        {!siap ? (
          <div className="px-4">
            <KerangkaDaftar baris={5} tinggi="h-14" />
          </div>
        ) : items.length === 0 ? (
          <KosongData
            ikon={FolderOpen}
            judul={periode ? `Belum ada klaim ${periode.label}` : "Belum ada klaim"}
            deskripsi="Buat klaim dari tab Belum diklaim. Klaim yang sudah dibuat di E-Klaim tampil di sini."
          >
            {periode && (
              <Button type="button" variant="ghost" size="xs" onClick={periode.onSemua} className="text-teal-800">
                <Layers aria-hidden="true" />
                Lihat semua bulan
              </Button>
            )}
          </KosongData>
        ) : (
          <>
            <search aria-label="Cari dan saring klaim" className="flex flex-col gap-2 px-4">
              <KolomSaring
                id={`${id}-cari`}
                value={q}
                onChange={setQ}
                label="Cari klaim"
                placeholder="Cari nama, No. RM, No. SEP, kode iDRG / INA-CBG, atau koder…"
              />
              <SegmenFilter
                label="Saring tahap klaim"
                value={kelompok}
                onChange={gantiKelompok}
                opsi={[
                  { value: "semua", label: "Semua", jumlah: dicari.length },
                  { value: "tindakan", label: "Perlu tindakan", jumlah: dicari.filter(perluTindakan).length },
                  ...URUT_KELOMPOK.map((g) => ({
                    value: g,
                    label: KELOMPOK_TAHAP[g].label,
                    jumlah: dicari.filter((k) => kelompokDari(k.tahap) === g).length,
                  })),
                ]}
              />
              <SegmenFilter
                label="Saring jenis rawat"
                value={rawat}
                onChange={setRawat}
                opsi={[
                  { value: "semua", label: "Semua rawat" },
                  { value: "RI", label: "Rawat inap" },
                  { value: "RJ", label: "Rawat jalan" },
                ]}
              />
              {tampilBpjs && (opsiBpjs.length > 1 || bpjs !== "semua") && (
                <SegmenFilter
                  label="Saring status verifikasi BPJS"
                  value={bpjs}
                  onChange={setBpjs}
                  opsi={[
                    { value: "semua" as SaringBpjs, label: "Semua status BPJS" },
                    ...opsiBpjs.map((o) => ({ value: o.s as SaringBpjs, label: STATUS_BPJS_INFO[o.s].label, jumlah: o.n })),
                  ]}
                />
              )}
            </search>

            <p role="status" className="px-4 text-[11px] text-muted-foreground tabular-nums">
              {tersaring.length === items.length ? `${angka(items.length)} klaim` : `${angka(tersaring.length)} dari ${angka(items.length)} klaim`}
              {kelompok !== "semua" && kelompok !== "tindakan" && ` · ${KELOMPOK_TAHAP[kelompok].ket.toLowerCase()}`}
              {tersaring.length > 1 && ` · diurutkan menurut ${teksUrut(urut)}`}
            </p>

            {tersaring.length === 0 ? (
              <SaringKosong
                pesan={
                  <>
                    {kelompok === "tindakan" && !q
                      ? "Tidak ada klaim yang perlu tindakan"
                      : "Tidak ada klaim yang cocok dengan pencarian atau saringan ini"}
                    {periode ? ` di ${periode.label}.` : "."}
                    {periode && (q.trim() || kelompok === "tindakan") && (
                      <Button type="button" variant="link" size="xs" onClick={periode.onSemua} className="ml-1 h-auto px-0 text-teal-800">
                        Cari di semua bulan
                      </Button>
                    )}
                  </>
                }
                onReset={reset}
              />
            ) : (
              <div className="px-2">
                <TabelKlaim
                  rows={terurut}
                  caption="Daftar klaim E-Klaim"
                  sekarang={sekarang}
                  urut={urut}
                  onUrut={gantiUrut}
                  izin={izin}
                  sibuk={sibuk}
                  sorot={sorot}
                  onLihat={onLihat}
                  onAksi={onAksi}
                />
              </div>
            )}
          </>
        )}
      </section>
    </Card>
  );
}
