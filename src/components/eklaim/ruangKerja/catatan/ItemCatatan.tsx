"use client";

// Satu catatan / komentar klaim beserta aksinya. Isi ditampilkan sebagai teks polos (whitespace-pre-wrap,
// tanpa HTML). Aksi menurut jenis & kepemilikan (server yang menentukan `milikSaya`):
// • Catatan: Sematkan / Lepas sematan. • Komentar: Balas, Tandai selesai / Buka lagi, daftar balasan.
// • Penulis: Ubah (di tempat; Esc batal, Ctrl/⌘+Enter simpan) dan Hapus (konfirmasi di tempat, fokus awal
//   di "Batal").
// • Fokus dikembalikan ke tombol pemicu sesudah aksi (id deterministik dari id catatan) karena item bisa
//   berpindah posisi (disematkan → bagian atas).
// Komponen shadcn: Button · Textarea · Spinner · Badge (BadgeNada).

import { useState } from "react";
import { CheckCircle2, CircleDot, CornerDownRight, MessageSquareReply, Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { BATAS_ISI_CATATAN, type CatatanKlaimDTO, type UbahCatatanInput } from "@/lib/schemas/eklaim/catatan";
import { cn } from "@/lib/ui/utils";
import { waktu, waktuRelatif } from "../../shared/klaimLabel";
import { BadgeNada } from "../../shared/klaimUi";
import { TOPIK_LABEL, inisial, pintasanKirim } from "./catatanLabel";

export interface AksiCatatan {
  ubah: (c: CatatanKlaimDTO, input: UbahCatatanInput, pesan: string) => Promise<string | null>;
  balas: (c: CatatanKlaimDTO, isi: string) => Promise<string | null>;
  hapus: (c: CatatanKlaimDTO) => Promise<string | null>;
}

type Mode = "lihat" | "ubah" | "balas" | "hapus";

function Avatar({ nama, saya }: { nama: string; saya: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
        saya ? "bg-teal-100 text-teal-800" : "bg-slate-100 text-slate-600",
      )}
    >
      {inisial(nama)}
    </span>
  );
}

function IsianTeks({
  id,
  label,
  awal,
  labelKirim,
  proses,
  galat,
  onKirim,
  onBatal,
}: {
  id: string;
  label: string;
  awal: string;
  labelKirim: string;
  proses: boolean;
  galat: string | null;
  onKirim: (isi: string) => void;
  onBatal: () => void;
}) {
  const [isi, setIsi] = useState(awal);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!proses) onKirim(isi);
      }}
      className="flex flex-col gap-1.5"
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Textarea
        id={id}
        autoFocus
        value={isi}
        readOnly={proses}
        onChange={(e) => setIsi(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onBatal();
          } else if (pintasanKirim(e)) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
        aria-invalid={Boolean(galat) || isi.length > BATAS_ISI_CATATAN || undefined}
        aria-describedby={galat ? `${id}-galat` : undefined}
        className="max-h-[10lh] min-h-[2lh] w-full resize-none bg-white text-sm"
      />
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {galat && (
          <span id={`${id}-galat`} role="alert" className="mr-auto text-[11px] text-rose-800">
            {galat}
          </span>
        )}
        <span className="mr-auto text-[10px] text-muted-foreground tabular-nums">
          {isi.length}/{BATAS_ISI_CATATAN} · Esc batal
        </span>
        <Button type="button" size="xs" variant="ghost" onClick={onBatal}>
          Batal
        </Button>
        <Button type="submit" size="xs" aria-disabled={proses || isi.trim().length === 0 || undefined} className="aria-disabled:opacity-60">
          {proses && <Spinner className="size-3" aria-hidden="true" />}
          {labelKirim}
        </Button>
      </div>
    </form>
  );
}

export default function ItemCatatan({ c, idBase, izinTulis, aksi }: { c: CatatanKlaimDTO; idBase: string; izinTulis: boolean; aksi: AksiCatatan }) {
  const [mode, setMode] = useState<Mode>("lihat");
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const idT = (a: string) => `${idBase}-${c.id}-${a}`;
  // Item bisa pindah bagian / keluar dari saringan sesudah aksi → cadangan = judul daftar.
  const fokus = (a: string) =>
    window.requestAnimationFrame(() => (document.getElementById(idT(a)) ?? document.getElementById(`${idBase}-daftar`))?.focus());
  const komentar = c.jenis === "komentar";

  const jalankan = async (kerja: () => Promise<string | null>, sesudah: () => void) => {
    if (proses) return;
    setProses(true);
    setGalat(null);
    const g = await kerja();
    setProses(false);
    if (g) setGalat(g);
    else sesudah();
  };

  const tutup = (kembaliKe: string) => {
    setMode("lihat");
    setGalat(null);
    fokus(kembaliKe);
  };

  return (
    <article
      aria-labelledby={idT("oleh")}
      className={cn(
        "flex gap-2.5 rounded-xl px-3 py-2.5 ring-1",
        c.disematkan ? "bg-teal-50/50 ring-teal-100" : komentar && c.status === "terbuka" ? "bg-white ring-amber-200/80" : "bg-white ring-slate-200/70",
      )}
    >
      <Avatar nama={c.oleh} saya={c.milikSaya} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <header className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
          <span id={idT("oleh")} className="text-xs font-semibold">
            {c.oleh}
            {c.milikSaya && <span className="font-normal text-muted-foreground"> (Anda)</span>}
          </span>
          <span className="text-muted-foreground">{c.peran}</span>
          <time dateTime={c.at} title={waktu(c.at)} className="text-muted-foreground tabular-nums">
            {waktuRelatif(c.at)}
          </time>
          {c.diubahAt && (
            <span className="text-muted-foreground" title={`Diubah ${waktu(c.diubahAt)}`}>
              · diubah
            </span>
          )}
          <span className="ml-auto flex flex-wrap items-center gap-1">
            <BadgeNada tone="slate">{TOPIK_LABEL[c.topik]}</BadgeNada>
            {komentar ? (
              <BadgeNada tone={c.status === "selesai" ? "emerald" : "amber"} titik>
                {c.status === "selesai" ? "Selesai" : "Terbuka"}
              </BadgeNada>
            ) : c.disematkan ? (
              <BadgeNada tone="teal">
                <Pin aria-hidden="true" className="size-3" />
                Disematkan
              </BadgeNada>
            ) : (
              <BadgeNada tone="sky">Catatan</BadgeNada>
            )}
          </span>
        </header>

        {mode === "ubah" ? (
          <IsianTeks
            id={idT("isi")}
            label="Ubah isi"
            awal={c.isi}
            labelKirim="Simpan perubahan"
            proses={proses}
            galat={galat}
            onBatal={() => tutup("ubah")}
            onKirim={(isi) => void jalankan(() => aksi.ubah(c, { isi }, "Tulisan diperbarui"), () => tutup("ubah"))}
          />
        ) : (
          <p className="text-xs leading-relaxed break-words whitespace-pre-wrap text-foreground/90">{c.isi}</p>
        )}

        {c.selesai && (
          <p className="flex items-center gap-1 text-[11px] text-emerald-900">
            <CheckCircle2 aria-hidden="true" className="size-3" />
            Diselesaikan {c.selesai.oleh} ·{" "}
            <time dateTime={c.selesai.at} className="tabular-nums">
              {waktu(c.selesai.at)}
            </time>
          </p>
        )}

        {c.balasan.length > 0 && (
          <ol aria-label={`Balasan untuk ${c.oleh}`} className="flex flex-col gap-1.5 border-l-2 border-slate-100 pl-3">
            {c.balasan.map((b) => (
              <li key={b.id} className="flex gap-2">
                <CornerDownRight aria-hidden="true" className="mt-0.5 size-3 shrink-0 text-slate-400" />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex flex-wrap items-baseline gap-x-2 text-[11px]">
                    <span className="font-semibold">{b.oleh}</span>
                    <span className="text-muted-foreground">{b.peran}</span>
                    <time dateTime={b.at} title={waktu(b.at)} className="text-muted-foreground tabular-nums">
                      {waktuRelatif(b.at)}
                    </time>
                  </span>
                  <p className="text-xs break-words whitespace-pre-wrap text-foreground/90">{b.isi}</p>
                </div>
              </li>
            ))}
          </ol>
        )}

        {mode === "balas" && (
          <IsianTeks
            id={idT("balasan")}
            label={`Balas komentar ${c.oleh}`}
            awal=""
            labelKirim="Kirim balasan"
            proses={proses}
            galat={galat}
            onBatal={() => tutup("balas")}
            onKirim={(isi) => void jalankan(() => aksi.balas(c, isi), () => tutup("balas"))}
          />
        )}

        {mode === "hapus" && (
          <div role="group" aria-label="Konfirmasi hapus" className="flex flex-wrap items-center gap-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-950">
            <span className="mr-auto font-medium">Hapus {komentar ? "komentar" : "catatan"} ini? Tidak bisa dibatalkan.</span>
            {galat && (
              <span role="alert" className="w-full text-rose-800">
                {galat}
              </span>
            )}
            <Button type="button" size="xs" variant="ghost" autoFocus onClick={() => tutup("hapus")} className="hover:bg-rose-100">
              Batal
            </Button>
            <Button
              type="button"
              size="xs"
              onClick={() => void jalankan(() => aksi.hapus(c), () => setMode("lihat"))}
              aria-disabled={proses || undefined}
              className="bg-rose-600 text-white hover:bg-rose-700 aria-disabled:cursor-wait"
            >
              {proses ? <Spinner className="size-3" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
              Hapus
            </Button>
          </div>
        )}

        {mode === "lihat" && izinTulis && (
          <div className="-ml-1.5 flex flex-wrap items-center gap-0.5">
            {komentar ? (
              <>
                <Button id={idT("balas")} type="button" size="xs" variant="ghost" onClick={() => setMode("balas")} className="text-muted-foreground hover:text-foreground">
                  <MessageSquareReply aria-hidden="true" />
                  Balas
                </Button>
                <Button
                  id={idT("status")}
                  type="button"
                  size="xs"
                  variant="ghost"
                  aria-disabled={proses || undefined}
                  onClick={() =>
                    void jalankan(
                      () => aksi.ubah(c, { status: c.status === "selesai" ? "terbuka" : "selesai" }, c.status === "selesai" ? "Komentar dibuka lagi" : "Komentar ditandai selesai"),
                      () => fokus("status"),
                    )
                  }
                  className={cn(c.status === "selesai" ? "text-muted-foreground hover:text-foreground" : "text-emerald-800 hover:bg-emerald-50")}
                >
                  {proses ? <Spinner className="size-3" aria-hidden="true" /> : c.status === "selesai" ? <CircleDot aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
                  {c.status === "selesai" ? "Buka lagi" : "Tandai selesai"}
                </Button>
              </>
            ) : (
              <Button
                id={idT("semat")}
                type="button"
                size="xs"
                variant="ghost"
                aria-disabled={proses || undefined}
                onClick={() =>
                  void jalankan(() => aksi.ubah(c, { disematkan: !c.disematkan }, c.disematkan ? "Sematan dilepas" : "Catatan disematkan"), () => fokus("semat"))
                }
                className="text-teal-800 hover:bg-teal-50"
              >
                {proses ? <Spinner className="size-3" aria-hidden="true" /> : c.disematkan ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
                {c.disematkan ? "Lepas sematan" : "Sematkan"}
              </Button>
            )}
            {c.milikSaya && (
              <>
                <Button id={idT("ubah")} type="button" size="xs" variant="ghost" onClick={() => setMode("ubah")} className="text-muted-foreground hover:text-foreground">
                  <Pencil aria-hidden="true" />
                  Ubah
                </Button>
                <Button id={idT("hapus")} type="button" size="xs" variant="ghost" onClick={() => setMode("hapus")} className="text-muted-foreground hover:bg-rose-50 hover:text-rose-800">
                  <Trash2 aria-hidden="true" />
                  Hapus
                </Button>
              </>
            )}
            {galat && (
              <span role="alert" className="text-[11px] text-rose-800">
                {galat}
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
