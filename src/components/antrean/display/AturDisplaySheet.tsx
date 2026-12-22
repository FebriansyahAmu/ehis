"use client";

import { useId, useState, type ReactNode } from "react";
import { Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Segmen } from "@/components/shared/landing/Segmen";
import {
  JEDA_OPSI, MAKS_PESAN, rapikanPesan, ubahAturan, type AturanDisplay, type BentukMedia, type IsiVideo,
} from "@/lib/antrean/display/aturDisplayStore";
import type { TahapTampil } from "@/lib/antrean/display/panggilan";
import type { SumberSuara } from "@/lib/antrean/display/pengumuman";
import type { useVideoDisplay } from "@/lib/antrean/display/videoStore";
import { AturVideo } from "./AturVideo";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  aturan: AturanDisplay;
  video: ReturnType<typeof useVideoDisplay>;
  sumberSuara: SumberSuara | null;
  onSuara: (v: boolean) => void;
  onContoh: () => void;
}

const KET_SUARA: Record<SumberSuara, string> = {
  server: "Bel, lalu nomor dibacakan.",
  peramban: "Server suara tidak menjawab. Nomor dibacakan oleh suara browser.",
  bel: "Server suara tidak menjawab dan browser ini tidak punya suara bahasa Indonesia. Hanya bel yang berbunyi.",
};

export function AturDisplaySheet({ open, onOpenChange, aturan, video, sumberSuara, onSuara, onContoh }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent data-accent="teal" className="w-full gap-0 border-0 p-0 sm:max-w-md">
        <SheetHeader className="gap-1 px-5 pt-5 pr-12 pb-4">
          <SheetTitle className="text-sm">Atur tampilan</SheetTitle>
          <SheetDescription className="text-xs/relaxed">Langsung diterapkan dan tersimpan di perangkat ini saja.</SheetDescription>
        </SheetHeader>
        <div className="relative flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 pb-6">
          <Bagian judul="Panggilan">
            <Pilihan label="Panggilan yang tampil" ket="Pilih sesuai ruang tunggu tempat layar ini dipasang.">
              <Segmen<TahapTampil>
                label="Panggilan yang tampil"
                value={aturan.tahap}
                onChange={(tahap) => ubahAturan({ tahap })}
                opsi={[
                  { value: "Admisi", label: "Pendaftaran" },
                  { value: "Poli", label: "Poliklinik" },
                  { value: "Farmasi", label: "Farmasi" },
                  { value: "Semua", label: "Semua" },
                ]}
              />
            </Pilihan>
            <Sakelar label="Suara panggilan" ket={KET_SUARA[sumberSuara ?? "server"]} checked={aturan.suaraPanggilan} onChange={onSuara} />
            <Button type="button" variant="secondary" size="xs" className="self-start" onClick={onContoh}>
              <Megaphone aria-hidden="true" />
              Tampilkan contoh panggilan
            </Button>
          </Bagian>

          <Bagian judul="Video">
            <AturVideo video={video} />
            <Pilihan label="Bentuk area video" ket="Otomatis mengikuti orientasi video yang sedang diputar.">
              <Segmen<BentukMedia>
                label="Bentuk area video"
                value={aturan.bentuk}
                onChange={(bentuk) => ubahAturan({ bentuk })}
                opsi={[
                  { value: "otomatis", label: "Otomatis" },
                  { value: "landscape", label: "Landscape" },
                  { value: "potret", label: "Potret" },
                ]}
              />
            </Pilihan>
            <Pilihan label="Ukuran video" ket="Penuhi area dapat memotong tepi video.">
              <Segmen<IsiVideo>
                label="Ukuran video"
                value={aturan.isi}
                onChange={(isi) => ubahAturan({ isi })}
                opsi={[
                  { value: "utuh", label: "Tampil utuh" },
                  { value: "penuh", label: "Penuhi area" },
                ]}
              />
            </Pilihan>
            <Sakelar
              label="Suara video"
              ket="Dipelankan otomatis saat nomor diumumkan."
              checked={aturan.suaraVideo}
              onChange={(suaraVideo) => ubahAturan({ suaraVideo })}
            />
          </Bagian>

          <Bagian judul="Jadwal dokter">
            <Sakelar label="Tampilkan jadwal dokter" checked={aturan.jadwal} onChange={(jadwal) => ubahAturan({ jadwal })} />
            <Sakelar
              label="Sertakan hari praktik berikutnya"
              ket="Bergantian dengan jadwal hari ini."
              checked={aturan.berikut}
              disabled={!aturan.jadwal}
              onChange={(berikut) => ubahAturan({ berikut })}
            />
            <Pilihan label="Ganti halaman setiap" ket="Berlaku juga untuk info layanan.">
              <Segmen
                label="Ganti halaman setiap"
                value={String(aturan.jeda)}
                onChange={(v) => ubahAturan({ jeda: JEDA_OPSI.find((j) => String(j) === v) ?? aturan.jeda })}
                opsi={JEDA_OPSI.map((j) => ({ value: String(j), label: `${j} detik` }))}
              />
            </Pilihan>
          </Bagian>

          <Bagian judul="Teks berjalan">
            <TeksBerjalan pesan={aturan.pesan} />
          </Bagian>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="text-xs font-semibold">
        {judul}
      </h3>
      {children}
    </section>
  );
}

function Pilihan({ label, ket, children }: { label: string; ket?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <p className="text-xs font-medium">{label}</p>
      {children}
      {ket && <p className="text-xs text-muted-foreground">{ket}</p>}
    </div>
  );
}

function Sakelar({
  label, ket, checked, disabled, onChange,
}: {
  label: string;
  ket?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <Label htmlFor={id} className="text-xs">
          {label}
        </Label>
        {ket && (
          <p id={`${id}-ket`} className="mt-1 text-xs text-muted-foreground">
            {ket}
          </p>
        )}
      </div>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} aria-describedby={ket ? `${id}-ket` : undefined} />
    </div>
  );
}

/** Satu baris = satu pesan. Disimpan saat isian ditinggalkan; kosong = pesan bawaan. */
function TeksBerjalan({ pesan }: { pesan: string[] }) {
  const id = useId();
  const [teks, setTeks] = useState(pesan.join("\n"));
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs">
        Pesan, satu per baris
      </Label>
      <Textarea
        id={id}
        value={teks}
        rows={4}
        aria-describedby={`${id}-ket`}
        placeholder="Poli Gigi tutup tanggal 25 Desember"
        className="max-h-48 text-xs md:text-xs"
        onChange={(e) => setTeks(e.target.value)}
        onBlur={() => {
          const rapi = rapikanPesan(teks.split("\n"));
          setTeks(rapi.join("\n"));
          ubahAturan({ pesan: rapi });
        }}
      />
      <p id={`${id}-ket`} className="text-xs text-muted-foreground">
        Kosongkan untuk memakai pesan bawaan. Maksimal {MAKS_PESAN} baris.
      </p>
    </div>
  );
}
