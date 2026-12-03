"use client";

// Tab "Catatan & komentar" ruang kerja klaim (C-A23) — data internal RS, tidak dikirim ke E-Klaim/BPJS.
// • Atas: penulis (TulisCatatan) — hanya bila punya izin ubah klaim.
// • Saringan: Semua · Komentar terbuka · Catatan · Selesai (dengan jumlah). Catatan yang disematkan tampil
//   di bagian sendiri paling atas.
// • Hasil aksi diumumkan lewat `role="status"` milik orkestrator; galat tampil di item/penulis (isi tetap).
// • Sesudah hapus, fokus pindah ke judul daftar (item yang fokus sudah hilang).
// Komponen shadcn: Card · Empty · Skeleton + SegmenFilter (Button aria-pressed).

import { useId, useState } from "react";
import { MessagesSquare } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { balasKomentar, hapusCatatan, tambahCatatan, ubahCatatan } from "@/lib/api/eklaim/catatan";
import type { CatatanKlaimDTO, TambahCatatanInput, TopikCatatan } from "@/lib/schemas/eklaim/catatan";
import { angka } from "../../shared/klaimLabel";
import { GalatSederhana, KARTU, SegmenFilter, pesanGalat } from "../../shared/klaimUi";
import { cocokSaring, komentarTerbuka, type SaringCatatan } from "./catatanLabel";
import ItemCatatan, { type AksiCatatan } from "./ItemCatatan";
import TulisCatatan from "./TulisCatatan";

const KOSONG: Record<SaringCatatan, string> = {
  semua: "Belum ada catatan atau komentar untuk klaim ini.",
  terbuka: "Tidak ada komentar yang menunggu tindak lanjut.",
  catatan: "Belum ada catatan.",
  selesai: "Belum ada komentar yang diselesaikan.",
};

export default function CatatanKomentar({
  klaimId,
  catatan,
  galat,
  izinTulis,
  topikAwal,
  onCatatan,
  onMuatUlang,
  umumkan,
}: {
  klaimId: string;
  /** null = sedang dimuat pertama kali. */
  catatan: CatatanKlaimDTO[] | null;
  galat: string | null;
  izinTulis: boolean;
  topikAwal?: TopikCatatan;
  onCatatan: (daftar: CatatanKlaimDTO[]) => void;
  onMuatUlang: () => void;
  umumkan: (teks: string) => void;
}) {
  const id = useId();
  const [saring, setSaring] = useState<SaringCatatan>("semua");

  const sukses = (daftar: CatatanKlaimDTO[], pesan: string) => {
    onCatatan(daftar);
    umumkan(pesan);
    return null;
  };

  const tulis = async (input: TambahCatatanInput) => {
    try {
      return sukses(await tambahCatatan(klaimId, input), input.jenis === "komentar" ? "Komentar terkirim" : "Catatan disimpan");
    } catch (e) {
      return pesanGalat(e);
    }
  };

  const aksi: AksiCatatan = {
    ubah: async (c, input, pesan) => {
      try {
        return sukses(await ubahCatatan(klaimId, c.id, input), pesan);
      } catch (e) {
        return pesanGalat(e);
      }
    },
    balas: async (c, isi) => {
      try {
        return sukses(await balasKomentar(klaimId, c.id, { isi }), `Balasan untuk ${c.oleh} terkirim`);
      } catch (e) {
        return pesanGalat(e);
      }
    },
    hapus: async (c) => {
      try {
        sukses(await hapusCatatan(klaimId, c.id), `${c.jenis === "komentar" ? "Komentar" : "Catatan"} dihapus`);
        window.requestAnimationFrame(() => document.getElementById(`${id}-daftar`)?.focus());
        return null;
      } catch (e) {
        return pesanGalat(e);
      }
    },
  };

  const daftar = catatan ?? [];
  const opsi = [
    { value: "semua" as const, label: "Semua", jumlah: daftar.length },
    { value: "terbuka" as const, label: "Komentar terbuka", jumlah: komentarTerbuka(daftar) },
    { value: "catatan" as const, label: "Catatan", jumlah: daftar.filter((c) => c.jenis === "catatan").length },
    { value: "selesai" as const, label: "Selesai", jumlah: daftar.filter((c) => c.status === "selesai").length },
  ];
  const tampil = daftar.filter((c) => cocokSaring(c, saring));
  const sematan = tampil.filter((c) => c.disematkan);
  const lain = tampil.filter((c) => !c.disematkan);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card className={KARTU}>
        <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 px-4 py-3.5">
          <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
              <MessagesSquare className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1 basis-56">
              <h2 id={`${id}-judul`} className="text-sm font-semibold">
                Catatan &amp; komentar
              </h2>
              <p className="text-[11px] text-muted-foreground">Internal RS — tidak dikirim ke E-Klaim atau BPJS</p>
            </div>
          </header>
          {izinTulis ? (
            <TulisCatatan topikAwal={topikAwal} onKirim={tulis} />
          ) : (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-muted-foreground">Tanpa izin mengubah klaim — catatan dan komentar hanya bisa dibaca.</p>
          )}
        </section>
      </Card>

      <section aria-labelledby={`${id}-daftar`} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id={`${id}-daftar`} tabIndex={-1} className="rounded text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
            Riwayat <span className="font-normal text-muted-foreground tabular-nums">({angka(daftar.length)})</span>
          </h3>
          <SegmenFilter label="Saring catatan dan komentar" opsi={opsi} value={saring} onChange={setSaring} />
        </div>

        {galat && <GalatSederhana judul="Catatan gagal dimuat" pesan={galat} onUlang={onMuatUlang} />}

        {catatan === null && !galat ? (
          <div aria-hidden="true" className="flex flex-col gap-2">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
          </div>
        ) : tampil.length === 0 ? (
          <Empty className="rounded-xl bg-white py-8 ring-1 ring-slate-200/70">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessagesSquare aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle className="text-sm">{KOSONG[saring]}</EmptyTitle>
              {saring === "semua" && izinTulis && (
                <EmptyDescription className="text-xs">Tulis catatan alasan koding atau tanyakan sesuatu ke tim lewat komentar.</EmptyDescription>
              )}
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            {sematan.length > 0 && (
              <div className="flex flex-col gap-2">
                <h4 className="text-[11px] font-medium text-muted-foreground">Disematkan</h4>
                <ul className="flex flex-col gap-2">
                  {sematan.map((c) => (
                    <li key={c.id}>
                      <ItemCatatan c={c} idBase={id} izinTulis={izinTulis} aksi={aksi} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {lain.length > 0 && (
              <div className="flex flex-col gap-2">
                {sematan.length > 0 && <h4 className="text-[11px] font-medium text-muted-foreground">Lainnya</h4>}
                <ul className="flex flex-col gap-2">
                  {lain.map((c) => (
                    <li key={c.id}>
                      <ItemCatatan c={c} idBase={id} izinTulis={izinTulis} aksi={aksi} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
