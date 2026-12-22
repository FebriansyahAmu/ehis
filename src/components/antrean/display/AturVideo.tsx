"use client";

// Daftar putar video layar display: tambah dari berkas perangkat, urutkan, sembunyikan, hapus.
// Orientasi dibaca dari videonya. Berkas tersimpan di browser perangkat ini (lib videoStore).

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Film, RectangleHorizontal, RectangleVertical, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { orientasi, teksDurasi, teksUkuran } from "@/lib/antrean/display/susunan";
import {
  geserVideo, hapusVideo, ruangVideo, setAktifVideo, tambahVideo, type useVideoDisplay, type VideoDisplay,
} from "@/lib/antrean/display/videoStore";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { DialogKonfirmasi, SENTUH } from "../shared/antreanUi";

function gagalSimpan() {
  toast.error("Perubahan tidak tersimpan", "Penyimpanan browser menolak. Coba lagi.");
}

export function AturVideo({ video: { daftar, siap, galat } }: { video: ReturnType<typeof useVideoDisplay> }) {
  const input = useRef<HTMLInputElement>(null);
  const [proses, setProses] = useState<string | null>(null);
  const [hapus, setHapus] = useState<VideoDisplay | null>(null);
  const [ruang, setRuang] = useState<Awaited<ReturnType<typeof ruangVideo>>>(null);

  useEffect(() => {
    let batal = false;
    void ruangVideo().then((r) => {
      if (!batal) setRuang(r);
    });
    return () => {
      batal = true;
    };
  }, [daftar]);

  async function tambah(files: File[]) {
    let berhasil = 0;
    for (const [i, f] of files.entries()) {
      setProses(files.length > 1 ? `Menyimpan ${i + 1} dari ${files.length}` : "Menyimpan video");
      try {
        await tambahVideo(f);
        berhasil += 1;
      } catch (e) {
        toast.error(`${f.name} tidak ditambahkan`, e instanceof Error ? e.message : undefined);
      }
    }
    setProses(null);
    if (berhasil > 0) toast.success(berhasil > 1 ? `${berhasil} video ditambahkan` : "Video ditambahkan", "Langsung ikut diputar di layar.");
  }

  return (
    <div className="flex flex-col gap-2">
      {galat ? (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-900">
          {galat}
        </p>
      ) : siap && daftar.length === 0 ? (
        <div className="flex items-start gap-2.5 rounded-lg bg-slate-50 px-3 py-3 text-xs">
          <Film className="mt-0.5 size-4 shrink-0 text-teal-700" aria-hidden="true" />
          <p className="text-slate-700">Belum ada video, jadi layar menampilkan info layanan. Video landscape dan potret sama-sama bisa dipakai.</p>
        </div>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {daftar.map((v, i) => (
            <Baris key={v.id} v={v} pertama={i === 0} terakhir={i === daftar.length - 1} onHapus={() => setHapus(v)} />
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={input}
          type="file"
          accept="video/*"
          multiple
          hidden
          aria-label="Pilih berkas video"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = ""; // berkas yang sama boleh dipilih lagi
            if (files.length > 0) void tambah(files);
          }}
        />
        <Button type="button" size="xs" className={SENTUH} disabled={proses !== null || galat !== null} onClick={() => input.current?.click()}>
          {proses ? <Spinner aria-hidden="true" /> : <Upload aria-hidden="true" />}
          {proses ?? "Tambah video"}
        </Button>
        <span className="text-xs text-muted-foreground tabular-nums">
          {daftar.length > 0 && ruang ? `${teksUkuran(ruang.terpakai)} terpakai, sisa ${teksUkuran(ruang.kuota - ruang.terpakai)}` : "MP4 atau WebM"}
        </span>
        <span role="status" className="sr-only">
          {proses}
        </span>
      </div>

      <DialogKonfirmasi
        open={hapus !== null}
        onOpenChange={(v) => !v && setHapus(null)}
        judul="Hapus video ini?"
        deskripsi={`${hapus?.nama ?? "Video"} dihapus dari perangkat ini. Berkas aslinya di komputer Anda tidak berubah.`}
        aksi="Hapus video"
        bahaya
        onSetuju={() => hapus && void hapusVideo(hapus.id).catch(gagalSimpan)}
      />
    </div>
  );
}

function Baris({ v, pertama, terakhir, onHapus }: { v: VideoDisplay; pertama: boolean; terakhir: boolean; onHapus: () => void }) {
  const potret = orientasi(v.lebar, v.tinggi) === "potret";
  const Bentuk = potret ? RectangleVertical : RectangleHorizontal;
  return (
    <li className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
      <div className={cn("min-w-0 flex-1", !v.aktif && "text-muted-foreground")}>
        <p className="truncate text-xs font-medium" title={v.nama}>
          {v.nama}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
          <Badge className={cn("px-1.5 py-0 text-[10px]", potret ? "bg-amber-100 text-amber-900" : "bg-sky-100 text-sky-900")}>
            <Bentuk aria-hidden="true" />
            {potret ? "Potret" : "Landscape"}
          </Badge>
          {[teksDurasi(v.durasi), teksUkuran(v.ukuran)].filter(Boolean).join(", ")}
        </p>
      </div>
      <Switch size="sm" checked={v.aktif} aria-label={`Putar ${v.nama}`} onCheckedChange={(a) => void setAktifVideo(v.id, a).catch(gagalSimpan)} />
      <div className="flex">
        <Ikon label={`Naikkan ${v.nama}`} disabled={pertama} onClick={() => void geserVideo(v.id, -1).catch(gagalSimpan)}>
          <ArrowUp />
        </Ikon>
        <Ikon label={`Turunkan ${v.nama}`} disabled={terakhir} onClick={() => void geserVideo(v.id, 1).catch(gagalSimpan)}>
          <ArrowDown />
        </Ikon>
        <Ikon label={`Hapus ${v.nama}`} onClick={onHapus} className="text-rose-700 hover:bg-rose-50 hover:text-rose-800">
          <Trash2 />
        </Ikon>
      </div>
    </li>
  );
}

function Ikon({ label, className, ...props }: { label: string } & Omit<React.ComponentProps<typeof Button>, "size" | "variant">) {
  return <Button type="button" variant="ghost" size="icon-xs" aria-label={label} title={label} className={className} {...props} />;
}
