"use client";

// ANT3.2 — Pos & loket: satu kartu per pos (ubah nama di tempat, tambah/hapus loket). Tiap loket punya
// huruf struk sendiri (A-01, B-01) dan bisa berhenti menerima nomor saat tidak dijaga. Loket yang
// sedang dibuka tidak bisa dihapus; menghapus pos dan mengembalikan bawaan selalu dikonfirmasi.

import { useState } from "react";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { adaLoket, formatNomor } from "@/lib/antrean/loketAntrean";
import { useLoketStore } from "@/lib/antrean/loketStore";
import { POLI_ONSITE } from "@/lib/antrean/onsiteMock";
import { addLoket, namaPosTerpakai, removeLoket, removePos, renamePos, resetPosConfig, togglePasienBaru, usePosStore, type PosConfig } from "@/lib/antrean/posStore";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { Catatan, DialogKonfirmasi, SENTUH, TOMBOL_UTAMA } from "../shared/antreanUi";
import { BarisLoket } from "./BarisLoket";
import { PilihKelompok } from "./PilihKelompok";
import { PosBaruDialog } from "./PosBaruDialog";
import { UbahNama } from "./UbahNama";

type Hapus = { jenis: "pos"; pos: PosConfig } | { jenis: "loket"; pos: PosConfig; kode: string; nama: string; huruf: string } | { jenis: "reset" };

/** "Loket 4" bila ada 3 loket; melompati nama yang sudah dipakai. */
function namaLoketBaru(pos: PosConfig): string {
  let n = pos.loket.length + 1;
  while (pos.loket.some((l) => l.nama === `Loket ${n}`)) n += 1;
  return `Loket ${n}`;
}

/** Akibat bagi pasien baru di anjungan; null bila BPJS dan Umum sama-sama punya loket. */
function peringatanAnjungan(pos: PosConfig[]): string | null {
  if (!adaLoket(pos)) return "Tidak ada loket yang menerima nomor. Pasien baru belum bisa mengambil nomor di anjungan.";
  const tanpa = (["BPJS", "Umum"] as const).filter((k) => !adaLoket(pos, k));
  if (tanpa.length === 0) return null;
  return `Belum ada loket untuk pasien baru ${tanpa.join(" dan ")}. Anjungan memberinya nomor loket lain yang masih menerima.`;
}

export function PosLoketTab({ onAturPoli }: { onAturPoli: () => void }) {
  const pos = usePosStore();
  const { session } = useLoketStore();
  const [baru, setBaru] = useState({ buka: false, n: 0 });
  const [hapus, setHapus] = useState<{ isi: Hapus; buka: boolean } | null>(null);
  const totalLoket = pos.reduce((n, p) => n + p.loket.length, 0);

  const minta = (isi: Hapus) => setHapus({ isi, buka: true });

  function mintaHapusPos(p: PosConfig) {
    if (session?.pos === p.kode) return toast.info("Loket masih dibuka", `Tutup loket di ${p.nama} dahulu dari Antrean list.`);
    if (pos.length === 1) return toast.info("Pos terakhir", "Harus ada minimal satu pos antrean.");
    minta({ jenis: "pos", pos: p });
  }

  function mintaHapusLoket(p: PosConfig, { kode, nama, huruf }: PosConfig["loket"][number]) {
    if (session?.pos === p.kode && session.loket === kode) return toast.info("Loket sedang dibuka", `Tutup ${nama} dahulu dari Antrean list.`);
    minta({ jenis: "loket", pos: p, kode, nama, huruf });
  }

  function mintaReset() {
    if (session) return toast.info("Loket masih dibuka", "Tutup loket dahulu dari Antrean list sebelum mengembalikan pengaturan.");
    minta({ jenis: "reset" });
  }

  function jalankan() {
    const h = hapus?.isi;
    if (!h) return;
    if (h.jenis === "pos") {
      removePos(h.pos.kode);
      toast.success(`${h.pos.nama} dihapus`);
    } else if (h.jenis === "loket") {
      removeLoket(h.pos.kode, h.kode);
      toast.success(`${h.nama} dihapus`, h.pos.nama);
    } else {
      resetPosConfig();
      toast.success("Pengaturan pos dikembalikan ke bawaan");
    }
  }

  const teks = teksKonfirmasi(hapus?.isi);
  const peringatan = peringatanAnjungan(pos);

  return (
    <div className="@container flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 basis-48 text-xs text-muted-foreground tabular-nums">
          {pos.length} pos dengan {totalLoket} loket. Tiap loket punya huruf nomor struk sendiri.
        </p>
        <Button variant="ghost" size="xs" className={SENTUH} onClick={mintaReset}>
          <RotateCcw aria-hidden="true" />
          Kembalikan bawaan
        </Button>
        <Button size="xs" className={cn(SENTUH, TOMBOL_UTAMA)} onClick={() => setBaru((b) => ({ buka: true, n: b.n + 1 }))}>
          <Plus aria-hidden="true" />
          Tambah pos
        </Button>
      </div>

      {peringatan && <Catatan nada="amber">{peringatan}</Catatan>}

      <ul className="grid grid-cols-1 items-start gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {pos.map((p) => {
          const dibuka = session?.pos === p.kode;
          return (
            <li key={p.kode}>
              <Card className={KARTU}>
                <div className="flex flex-col gap-3 p-4">
                  <UbahNama
                    nilai={p.nama}
                    label={`nama ${p.nama}`}
                    periksa={(v) => (namaPosTerpakai(v, p.kode) ? "Nama ini sudah dipakai pos lain" : null)}
                    onSimpan={(v) => renamePos(p.kode, v)}
                    aksi={
                      <Button variant="ghost" size="icon-xs" className={cn(SENTUH, "text-muted-foreground hover:text-rose-700")} onClick={() => mintaHapusPos(p)}>
                        <Trash2 aria-hidden="true" />
                        <span className="sr-only">Hapus {p.nama}</span>
                      </Button>
                    }
                  >
                    <h2 className="truncate text-sm font-semibold">{p.nama}</h2>
                  </UbahNama>
                  <div className="-mt-2 flex flex-wrap items-center gap-1.5">
                    <BadgeNada tone="slate">Kode {p.kode}</BadgeNada>
                    {dibuka && (
                      <BadgeNada tone="emerald" titik>
                        Ada loket dibuka
                      </BadgeNada>
                    )}
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={onAturPoli}
                      className={cn(SENTUH, "h-5 text-[11px]", p.poli.length === 0 ? "bg-amber-50 text-amber-900 hover:bg-amber-100" : "text-emerald-800")}
                    >
                      {p.poli.length === 0 ? "Belum ada poli, atur" : `${p.poli.length} dari ${POLI_ONSITE.length} poli`}
                    </Button>
                  </div>

                  <PilihKelompok nilai={p.pasienBaru} onGanti={(k) => togglePasienBaru(p.kode, k)} />

                  {p.loket.length === 0 ? (
                    <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Belum ada loket. Pos ini belum bisa dipakai memanggil antrean.</p>
                  ) : (
                    <div className="flex flex-col gap-1">
                      <p aria-hidden="true" className="flex justify-between pr-17 pl-2.5 text-[11px] text-muted-foreground">
                        <span>Loket dan nomor struk</span>
                        <span>Terima nomor</span>
                      </p>
                      <ul aria-label={`Loket di ${p.nama}`} className="flex flex-col gap-1">
                        {p.loket.map((l) => (
                          <BarisLoket
                            key={l.kode}
                            pos={p}
                            loket={l}
                            dibukaOleh={dibuka && session?.loket === l.kode ? session.petugas : undefined}
                            onHapus={() => mintaHapusLoket(p, l)}
                          />
                        ))}
                      </ul>
                    </div>
                  )}
                  <Button
                    variant="secondary"
                    size="xs"
                    className={cn(SENTUH, "self-start")}
                    onClick={() => {
                      const nama = namaLoketBaru(p);
                      const huruf = addLoket(p.kode, nama);
                      toast.success(`${nama} ditambahkan`, huruf && `Nomor struknya mulai ${formatNomor(huruf, 1)}`);
                    }}
                  >
                    <Plus aria-hidden="true" />
                    Tambah loket<span className="sr-only"> di {p.nama}</span>
                  </Button>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      <PosBaruDialog key={baru.n} open={baru.buka} onOpenChange={(buka) => setBaru((b) => ({ ...b, buka }))} />
      <DialogKonfirmasi
        open={hapus?.buka ?? false}
        onOpenChange={(buka) => setHapus((h) => (h ? { ...h, buka } : h))}
        judul={teks.judul}
        deskripsi={teks.isi}
        aksi={teks.aksi}
        bahaya
        onSetuju={jalankan}
      />
    </div>
  );
}

function teksKonfirmasi(h: Hapus | undefined): { judul: string; isi: string; aksi: string } {
  if (!h) return { judul: "", isi: "", aksi: "" };
  if (h.jenis === "pos")
    return { judul: `Hapus ${h.pos.nama}?`, isi: `${h.pos.loket.length} loket dan pemetaan ${h.pos.poli.length} poli di pos ini ikut terhapus.`, aksi: "Hapus pos" };
  if (h.jenis === "loket") return { judul: `Hapus ${h.nama}?`, isi: `Petugas tidak bisa lagi membuka loket ini di ${h.pos.nama}. Pasien yang sudah memegang nomor ${h.huruf} bisa dipanggil loket lain.`, aksi: "Hapus loket" };
  return { judul: "Kembalikan pengaturan bawaan?", isi: "Semua pos, loket, huruf struk, dan pemetaan poli yang sudah diubah akan hilang.", aksi: "Kembalikan bawaan" };
}
