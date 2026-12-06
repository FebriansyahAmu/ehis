"use client";

// Kartu "Bulan wajib RME" — bulan layanan pertama yang syarat SEB 30 Jul 2026 (resume medis ber-TTE, NIK pasien
// terverifikasi, kunjungan terkirim ke SATUSEHAT) MENAHAN final klaim; bulan sebelumnya hanya peringatan
// (`hitungKesiapan`). Diketik "BB/TTTT" (tanpa pemilih tanggal) dengan pratinjau nama bulan + jarak dari bulan
// berjalan; di sebelahnya garis waktu sebelum/mulai dan tiga syarat SEB. Wadah lebar (@2xl) = dua kolom.
// Komponen shadcn: Card · Input · Button (+ Isian: Label).

import { useState, type Ref } from "react";
import { CalendarClock, IdCard, Send, Signature } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { KonfigurasiEklaimDTO } from "@/lib/schemas/eklaim/klaimInput";
import { cn } from "@/lib/ui/utils";
import { KARTU } from "../shared/klaimUi";
import { Isian } from "./Isian";
import { BAGIAN, KepalaKartu, SOROT } from "./KepalaKartu";
import { indeksBulan, jarakBulan, labelBulan, teksKeBulan } from "./konfigurasiForm";
import { LabelSumber } from "./LabelSumber";

/** Bawaan SEB 30 Jul 2026: klaim bulan layanan Juni 2027. */
const BAWAAN_SEB = "06/2027";

const SYARAT = [
  { ikon: Signature, teks: "Resume medis ditandatangani elektronik (TTE)" },
  { ikon: IdCard, teks: "NIK pasien terverifikasi Dukcapil" },
  { ikon: Send, teks: "Kunjungan terkirim ke SATUSEHAT" },
] as const;

export default function BulanRmeKartu({
  data,
  nilai,
  galat,
  hanyaBaca,
  sorot,
  refInput,
  onUbah,
  onBlur,
}: {
  data: KonfigurasiEklaimDTO;
  nilai: string;
  galat?: string;
  hanyaBaca: boolean;
  sorot: boolean;
  refInput: Ref<HTMLInputElement>;
  onUbah: (v: string) => void;
  onBlur: () => void;
}) {
  const id = BAGIAN.bulan;
  const [kini] = useState(() => indeksBulan(new Date()));
  const bulan = teksKeBulan(nilai);
  const jarak = bulan ? jarakBulan(bulan, kini) : null;
  const label = bulan ? labelBulan(bulan) : "bulan wajib";

  return (
    <Card className={cn(KARTU, "transition-shadow duration-300", sorot && SOROT)}>
      <section id={id} aria-labelledby={`${id}-judul`} className="@container flex flex-col gap-4 px-4 py-4">
        <KepalaKartu
          idJudul={`${id}-judul`}
          ikon={CalendarClock}
          nada="amber"
          judul="Bulan wajib RME"
          lencana={<LabelSumber sumber={data.bulanWajibRmeSumber} />}
          ket="Bulan layanan pertama yang klaimnya wajib memenuhi syarat SEB 30 Juli 2026 sebelum bisa difinalkan."
        />

        <div className="grid grid-cols-1 gap-x-6 gap-y-4 @2xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-2">
            <Isian
              idInput={`${id}-input`}
              label="Bulan layanan pertama"
              hint="Format BB/TTTT, mis. 06/2027."
              galat={galat}
            >
              {(described) => (
                <Input
                  ref={refInput}
                  id={`${id}-input`}
                  name="bulanWajibRme"
                  autoComplete="off"
                  enterKeyHint="done"
                  value={nilai}
                  readOnly={hanyaBaca}
                  onChange={(e) => onUbah(e.target.value)}
                  onBlur={onBlur}
                  placeholder="06/2027"
                  aria-invalid={galat ? true : undefined}
                  aria-describedby={described}
                  className="h-8 w-32 bg-white text-xs tabular-nums"
                />
              )}
            </Isian>
            {bulan && jarak && (
              <p className="text-xs text-slate-700">
                <span className="font-semibold text-slate-900">{labelBulan(bulan)}</span>
                <span className={cn("ml-1.5", jarak.selisih > 0 ? "text-amber-800" : "text-emerald-800")}>· {jarak.teks}</span>
              </p>
            )}
            {!hanyaBaca && nilai.trim() !== BAWAAN_SEB && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => onUbah(BAWAAN_SEB)}
                className="self-start bg-white text-amber-900 hover:bg-amber-50"
              >
                Pakai bawaan SEB · Juni 2027
              </Button>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <ol aria-label="Perlakuan klaim menurut bulan layanan" className="grid grid-cols-1 overflow-hidden rounded-lg ring-1 ring-slate-200 @md:grid-cols-2">
              <li className="flex flex-col gap-0.5 bg-slate-50 px-3 py-2">
                <span className="text-[11px] font-semibold text-slate-800">Sebelum {label}</span>
                <span className="text-[11px] text-muted-foreground">Syarat belum lengkap → peringatan saja, final klaim tetap bisa.</span>
              </li>
              <li className="flex flex-col gap-0.5 border-t border-amber-100 bg-amber-50 px-3 py-2 @md:border-t-0 @md:border-l">
                <span className="text-[11px] font-semibold text-amber-950">Mulai {label}</span>
                <span className="text-[11px] text-amber-900">Final klaim ditahan sampai ketiga syarat lengkap.</span>
              </li>
            </ol>
            <ul aria-label="Syarat SEB 30 Juli 2026" className="grid grid-cols-1 gap-1.5 @md:grid-cols-3">
              {SYARAT.map(({ ikon: Ikon, teks }) => (
                <li key={teks} className="flex items-start gap-2 rounded-lg bg-white px-2.5 py-2 text-[11px] text-slate-700 ring-1 ring-slate-200 ring-inset">
                  <Ikon aria-hidden="true" className="mt-px size-3.5 shrink-0 text-amber-700" />
                  <span className="min-w-0">{teks}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </Card>
  );
}
