"use client";

import { useId, useState, type ReactNode } from "react";
import { Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Segmen } from "@/components/shared/landing/Segmen";
import {
  JEDA_OPSI,
  MAKS_PESAN,
  rapikanPesan,
  type AturanDisplay,
  type BentukMedia,
  type IsiVideo,
  type UbahAturan,
} from "@/lib/antrean/display/aturDisplayStore";
import type { SumberSuara } from "@/lib/antrean/display/pengumuman";
import type { useVideoDisplay } from "@/lib/antrean/display/videoStore";
import { AturVideo } from "./AturVideo";
import { Bagian, Pilihan, Sakelar } from "./aturUi";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  aturan: AturanDisplay;
  onUbah: UbahAturan;
  video: ReturnType<typeof useVideoDisplay>;
  sumberSuara: SumberSuara | null;
  onContoh: () => void;
  pilihanPanggilan: ReactNode;
}

const KET_SUARA: Record<SumberSuara, string> = {
  server: "Bel, lalu nomor dibacakan.",
  peramban: "Server suara tidak menjawab. Nomor dibacakan oleh suara browser.",
  bel: "Server suara tidak menjawab dan browser ini tidak punya suara bahasa Indonesia. Hanya bel yang berbunyi.",
};

export function AturDisplaySheet({
  open,
  onOpenChange,
  aturan,
  onUbah,
  video,
  sumberSuara,
  onContoh,
  pilihanPanggilan,
}: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent data-accent="teal" className="w-full gap-0 border-0 p-0 sm:max-w-md">
        <SheetHeader className="gap-1 px-5 pt-5 pr-12 pb-4">
          <SheetTitle className="text-sm">Atur tampilan</SheetTitle>
          <SheetDescription className="text-xs/relaxed">Langsung diterapkan dan tersimpan di perangkat ini saja.</SheetDescription>
        </SheetHeader>
        <div className="relative flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 pb-6">
          <Bagian judul="Panggilan">
            {pilihanPanggilan}
            <Sakelar
              label="Suara panggilan"
              ket={KET_SUARA[sumberSuara ?? "server"]}
              checked={aturan.suaraPanggilan}
              onChange={(suaraPanggilan) => onUbah({ suaraPanggilan })}
            />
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
                onChange={(bentuk) => onUbah({ bentuk })}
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
                onChange={(isi) => onUbah({ isi })}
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
              onChange={(suaraVideo) => onUbah({ suaraVideo })}
            />
          </Bagian>

          <Bagian judul="Jadwal dokter">
            <Sakelar label="Tampilkan jadwal dokter" checked={aturan.jadwal} onChange={(jadwal) => onUbah({ jadwal })} />
            <Sakelar
              label="Sertakan hari praktik berikutnya"
              ket="Bergantian dengan jadwal hari ini."
              checked={aturan.berikut}
              disabled={!aturan.jadwal}
              onChange={(berikut) => onUbah({ berikut })}
            />
            <Pilihan label="Ganti halaman setiap" ket="Berlaku juga untuk info layanan.">
              <Segmen
                label="Ganti halaman setiap"
                value={String(aturan.jeda)}
                onChange={(v) => onUbah({ jeda: JEDA_OPSI.find((j) => String(j) === v) ?? aturan.jeda })}
                opsi={JEDA_OPSI.map((j) => ({ value: String(j), label: `${j} detik` }))}
              />
            </Pilihan>
          </Bagian>

          <Bagian judul="Teks berjalan">
            <TeksBerjalan pesan={aturan.pesan} onSimpan={(pesan) => onUbah({ pesan })} />
          </Bagian>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function TeksBerjalan({ pesan, onSimpan }: { pesan: string[]; onSimpan: (pesan: string[]) => void }) {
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
          onSimpan(rapi);
        }}
      />
      <p id={`${id}-ket`} className="text-xs text-muted-foreground">
        Kosongkan untuk memakai pesan bawaan. Maksimal {MAKS_PESAN} baris.
      </p>
    </div>
  );
}
