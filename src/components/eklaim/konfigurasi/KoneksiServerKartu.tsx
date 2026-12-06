"use client";

// Kartu "Server E-Klaim" — alamat ws.php + kunci enkripsi TULIS-SAJA (kunci tersimpan tidak pernah dikirim ke
// browser; isian kosong = tidak diganti). Wadah lebar (@2xl) = dua kolom berdampingan. Alamat yang sah diurai jadi
// pratinjau protokol · host · jalur (ws.php ditandai); kunci punya meter panjang 0–64. Galat tampil sesudah interaksi
// (blur dengan isi berubah, atau Simpan), `aria-invalid` + id galat di `aria-describedby` hanya saat galat tampil.
// Kunci bisa ditampilkan lewat tombol ber-`aria-pressed`; spasi/baris baru dari salinan dibuang otomatis.
// Komponen shadcn: Card · Input · Button (+ Isian: Label).

import { useState, type ReactNode, type Ref } from "react";
import { CircleCheck, Eye, EyeOff, Globe, KeyRound, Route, Server, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { KonfigurasiEklaimDTO } from "@/lib/schemas/eklaim/klaimInput";
import { cn } from "@/lib/ui/utils";
import { waktu } from "../shared/klaimLabel";
import { BadgeNada, KARTU, Meter } from "../shared/klaimUi";
import { Isian } from "./Isian";
import { BAGIAN, KepalaKartu, SOROT } from "./KepalaKartu";
import { saranUrl, uraiUrl } from "./konfigurasiForm";
import { LabelSumber } from "./LabelSumber";

const MATIKAN_KOREKSI = { autoComplete: "off", autoCorrect: "off", autoCapitalize: "none", spellCheck: false } as const;

export default function KoneksiServerKartu({
  data,
  url,
  kunci,
  galat,
  hanyaBaca,
  sorot,
  refUrl,
  refKunci,
  onUrl,
  onKunci,
  onBlur,
}: {
  data: KonfigurasiEklaimDTO;
  url: string;
  kunci: string;
  /** Galat yang SEDANG ditampilkan (sudah melewati aturan "sesudah interaksi"). */
  galat: { url?: string; kunci?: string };
  hanyaBaca: boolean;
  sorot: boolean;
  refUrl: Ref<HTMLInputElement>;
  refKunci: Ref<HTMLInputElement>;
  onUrl: (v: string) => void;
  onKunci: (v: string) => void;
  onBlur: (isian: "url" | "kunci") => void;
}) {
  const id = BAGIAN.server;
  const [lihatKunci, setLihatKunci] = useState(false);
  const urlBerubah = url.trim() !== (data.baseUrl ?? "");
  const saran = urlBerubah && !galat.url ? saranUrl(url) : null;
  const urai = uraiUrl(url);
  const tiruan = data.mode === "mock";
  const kunciHex = /^[0-9a-fA-F]*$/.test(kunci);
  const nadaKunci = !kunciHex ? "rose" : kunci.length === 64 ? "emerald" : kunci.length > 64 ? "rose" : "amber";

  const kunciStatus: Record<KonfigurasiEklaimDTO["kunciSumber"], ReactNode> = {
    konfigurasi: <>Kunci tersimpan terenkripsi{data.kunciDiubahAt ? ` · diganti ${waktu(data.kunciDiubahAt)}` : ""}</>,
    env: <>Kunci dari env server (EKLAIM_KEY) — isi di bawah untuk menggantinya dari sini</>,
    tiruan: <>Kunci tiruan otomatis (mode tiruan)</>,
    kosong: <span className="text-amber-800">Belum ada kunci — koneksi tidak bisa dipakai</span>,
  };

  return (
    <Card className={cn(KARTU, "transition-shadow duration-300", sorot && SOROT)}>
      <section id={id} aria-labelledby={`${id}-judul`} className="@container flex flex-col gap-4 px-4 py-4">
        <KepalaKartu
          idJudul={`${id}-judul`}
          ikon={Server}
          nada="sky"
          judul="Server E-Klaim"
          ket="Web service E-Klaim di jaringan RS. Alamat dan kunci diambil dari aplikasi E-Klaim, menu Setup → Integrasi SIMRS."
        />

        {tiruan && (
          <p className="rounded-lg bg-sky-50 px-3 py-2 text-[11px] text-sky-950">
            Mode tiruan: alamat dan kunci belum dipakai — baru berlaku saat server EHIS dipindah ke mode uji atau produksi.
          </p>
        )}

        <div className="grid grid-cols-1 gap-x-6 gap-y-4 @2xl:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-2">
            <Isian
              idInput={`${id}-url`}
              label="Alamat ws.php"
              ikon={<Globe aria-hidden="true" className="size-3.5 text-muted-foreground" />}
              lencana={<LabelSumber sumber={data.baseUrlSumber} />}
              hint="Tulis lengkap, mis. http://192.168.1.10/E-Klaim/ws.php"
              galat={galat.url}
            >
              {(described) => (
                <Input
                  ref={refUrl}
                  id={`${id}-url`}
                  name="baseUrl"
                  type="url"
                  inputMode="url"
                  enterKeyHint="next"
                  {...MATIKAN_KOREKSI}
                  value={url}
                  readOnly={hanyaBaca}
                  onChange={(e) => onUrl(e.target.value)}
                  onBlur={() => onBlur("url")}
                  placeholder="http://…/E-Klaim/ws.php"
                  aria-invalid={galat.url ? true : undefined}
                  aria-describedby={described}
                  className="h-8 bg-white text-xs"
                />
              )}
            </Isian>
            {urai && !galat.url && (
              <ul aria-label="Uraian alamat" className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <Keping nada={urai.protokol === "HTTPS" ? "emerald" : "slate"}>{urai.protokol}</Keping>
                <Keping nada="slate" ikon={<Server aria-hidden="true" className="size-3" />}>
                  {urai.host}
                </Keping>
                <Keping nada={urai.wsPhp ? "emerald" : "amber"} ikon={<Route aria-hidden="true" className="size-3" />}>
                  {urai.jalur}
                </Keping>
              </ul>
            )}
            {saran && <Peringatan>{saran}</Peringatan>}
            {urlBerubah && data.baseUrl && !tiruan && (
              <Peringatan>Klaim yang sudah dibuat hanya dikenal server E-Klaim lama. Ganti alamat hanya bila server E-Klaim RS memang pindah.</Peringatan>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-2">
            <Isian
              idInput={`${id}-kunci`}
              label="Ganti kunci enkripsi"
              ikon={<KeyRound aria-hidden="true" className="size-3.5 text-muted-foreground" />}
              lencana={data.kunciSumber === "tiruan" ? <BadgeNada tone="sky">Tiruan</BadgeNada> : <LabelSumber sumber={data.kunciSumber} />}
              hint="64 karakter 0–9 / a–f. Kosongkan bila kunci tidak diganti — kunci tersimpan tidak pernah ditampilkan."
              galat={galat.kunci}
              status={<span className="text-[11px] text-slate-600">{kunciStatus[data.kunciSumber]}</span>}
            >
              {(described) => (
                <div className="flex items-center gap-1.5">
                  <Input
                    ref={refKunci}
                    id={`${id}-kunci`}
                    name="kunci"
                    type={lihatKunci ? "text" : "password"}
                    {...MATIKAN_KOREKSI}
                    data-1p-ignore
                    data-lpignore="true"
                    value={kunci}
                    readOnly={hanyaBaca}
                    onChange={(e) => onKunci(e.target.value.replace(/\s+/g, ""))}
                    onBlur={() => onBlur("kunci")}
                    placeholder={hanyaBaca ? "" : "Tempel kunci dari aplikasi E-Klaim"}
                    aria-invalid={galat.kunci ? true : undefined}
                    aria-describedby={described}
                    className="h-8 min-w-0 flex-1 bg-white text-xs tabular-nums"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    aria-pressed={lihatKunci}
                    aria-controls={`${id}-kunci`}
                    onClick={() => setLihatKunci((v) => !v)}
                    className="shrink-0 bg-white"
                  >
                    {lihatKunci ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    <span className="sr-only">Tampilkan kunci</span>
                  </Button>
                </div>
              )}
            </Isian>
            {kunci.length > 0 && (
              <div className="flex items-center gap-2">
                <Meter value={Math.min(kunci.length, 64)} max={64} tone={nadaKunci} label="Panjang kunci baru" className="flex-1" />
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex shrink-0 items-center gap-1 text-[11px] tabular-nums",
                    nadaKunci === "emerald" ? "text-emerald-700" : nadaKunci === "rose" ? "text-rose-700" : "text-muted-foreground",
                  )}
                >
                  {nadaKunci === "emerald" && <CircleCheck className="size-3" />}
                  {kunci.length}/64
                </span>
              </div>
            )}
          </div>
        </div>
      </section>
    </Card>
  );
}

const NADA_KEPING = {
  slate: "bg-slate-100 text-slate-700",
  emerald: "bg-emerald-50 text-emerald-800",
  amber: "bg-amber-50 text-amber-900",
} as const;

function Keping({ nada, ikon, children }: { nada: keyof typeof NADA_KEPING; ikon?: ReactNode; children: ReactNode }) {
  return (
    <li className={cn("flex max-w-full min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5", NADA_KEPING[nada])}>
      {ikon}
      <span className="truncate">{children}</span>
    </li>
  );
}

function Peringatan({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-[11px] text-amber-900">
      <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0 text-amber-700" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
