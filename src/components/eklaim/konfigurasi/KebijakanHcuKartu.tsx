"use client";

// Kartu "Hari rawat HCU" — kebijakan klaim RS: hari di HCU ikut dihitung hari ICU (`icu_los`) dan akomodasinya masuk
// `rawat_intensif`, atau tidak (bawaan, KMK 834/2010: HCU = unit peralihan terpisah dari ICU). Dua pilihan radio
// berupa kartu (Radix Item = kartu, pola Kode tarif RS); tanda terpilih memakai ring + ikon centang, tanpa mengubah
// ukuran kartu. Di bawahnya aturan hari ICU yang selalu berlaku (sensus 24.00, ICU < semalam = 1 hari) agar admin
// paham apa yang diatur dan apa yang tidak. Wadah lebar (@2xl) = dua pilihan berdampingan.
// Komponen shadcn: Card · RadioGroup (Radix Item).

import type { ReactNode } from "react";
import { BedDouble, Check, Moon, Receipt, TriangleAlert, Timer } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Card } from "@/components/ui/card";
import { RadioGroup } from "@/components/ui/radio-group";
import type { KonfigurasiEklaimDTO } from "@/lib/schemas/eklaim/klaimInput";
import { cn } from "@/lib/ui/utils";
import { BadgeNada, KARTU } from "../shared/klaimUi";
import { BAGIAN, KepalaKartu, SOROT } from "./KepalaKartu";

const ATURAN = [
  { ikon: Moon, teks: "Hari dihitung per sensus 24.00 — ruangan tempat pasien berada tengah malam." },
  { ikon: Timer, teks: "ICU kurang dari semalam tetap 1 hari, diambil dari hari ruangan lain; total = lama rawat." },
  { ikon: Receipt, teks: "Aturan yang sama dipakai tagihan akomodasi, jadi hari ICU klaim = tagihan." },
] as const;

export default function KebijakanHcuKartu({
  data,
  nilai,
  hanyaBaca,
  sorot,
  onUbah,
}: {
  data: KonfigurasiEklaimDTO;
  nilai: boolean;
  hanyaBaca: boolean;
  sorot: boolean;
  onUbah: (v: boolean) => void;
}) {
  const id = BAGIAN.hcu;
  const idJudul = `${id}-judul`;
  const idKet = `${id}-ket`;
  const diganti = nilai !== data.hcuDihitungIcu;

  return (
    <Card className={cn(KARTU, "transition-shadow duration-300", sorot && SOROT)}>
      <section id={id} aria-labelledby={idJudul} className="@container flex flex-col gap-3.5 px-4 py-4">
        <KepalaKartu
          idJudul={idJudul}
          ikon={BedDouble}
          nada="sky"
          judul="Hari rawat HCU"
          lencana={
            data.hcuDihitungIcu ? (
              <BadgeNada tone="amber" titik>
                Dihitung ICU
              </BadgeNada>
            ) : (
              <BadgeNada tone="slate" titik>
                Bawaan
              </BadgeNada>
            )
          }
          ket={
            <span id={idKet}>
              Apakah hari di HCU ikut dihitung hari rawat ICU di klaim, dan tarif kamarnya masuk kategori rawat intensif.
            </span>
          }
        />

        <RadioGroup
          value={nilai ? "icu" : "pisah"}
          onValueChange={(v) => onUbah(v === "icu")}
          disabled={hanyaBaca}
          aria-labelledby={idJudul}
          aria-describedby={idKet}
          className="grid grid-cols-1 gap-2 @2xl:grid-cols-2"
        >
          <Pilihan
            value="pisah"
            judul="HCU terpisah dari ICU"
            tanda={<span className="rounded bg-slate-100 px-1 text-[10px] font-medium text-slate-600">Bawaan</span>}
            tersimpan={!data.hcuDihitungIcu}
          >
            KMK 834/2010: HCU ruang peralihan, bukan ICU. Hari HCU tidak masuk hari ICU; tarif kamarnya masuk kategori kamar.
          </Pilihan>
          <Pilihan value="icu" judul="HCU dihitung ICU" tersimpan={data.hcuDihitungIcu}>
            Hanya bila disepakati verifikator BPJS setempat, mis. HCU menyatu dengan ICU. Hari HCU masuk hari ICU; tarif kamarnya
            masuk rawat intensif.
          </Pilihan>
        </RadioGroup>

        <ul aria-label="Aturan hari ICU yang selalu berlaku" className="grid grid-cols-1 gap-1.5 @2xl:grid-cols-3">
          {ATURAN.map(({ ikon: Ikon, teks }) => (
            <li key={teks} className="flex items-start gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-700">
              <Ikon aria-hidden="true" className="mt-px size-3.5 shrink-0 text-sky-700" />
              <span className="min-w-0">{teks}</span>
            </li>
          ))}
        </ul>

        {diganti && data.klaimTerdampak > 0 && (
          <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
            <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0 text-amber-700" />
            <span className="min-w-0">
              Sesudah disimpan, klaim yang pernah dirawat di HCU dan datanya sudah dikirim ke E-Klaim ditandai perlu kirim ulang data.
            </span>
          </p>
        )}
      </section>
    </Card>
  );
}

function Pilihan({
  value,
  judul,
  tanda,
  tersimpan,
  children,
}: {
  value: string;
  judul: string;
  tanda?: ReactNode;
  tersimpan: boolean;
  children: ReactNode;
}) {
  return (
    <RadioGroupPrimitive.Item
      value={value}
      className={cn(
        "group/hcu flex min-w-0 items-start gap-2.5 rounded-lg bg-white px-3 py-2.5 text-left ring-1 ring-slate-200 ring-inset transition-[background-color,box-shadow]",
        "hover:bg-slate-50 hover:ring-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600",
        "disabled:cursor-not-allowed disabled:hover:bg-white",
        "data-[state=checked]:bg-teal-50 data-[state=checked]:ring-2 data-[state=checked]:ring-teal-600",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "mt-px grid size-4 shrink-0 place-items-center rounded-full bg-white ring-1 ring-slate-300 ring-inset transition-colors",
          "group-data-[state=checked]/hcu:bg-teal-600 group-data-[state=checked]/hcu:ring-teal-600",
        )}
      >
        <Check className="hidden size-2.5 text-white group-data-[state=checked]/hcu:block" strokeWidth={3.5} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="text-xs font-semibold text-slate-900">{judul}</span>
          {tanda}
          {tersimpan && <span className="rounded bg-sky-50 px-1 text-[10px] font-medium text-sky-800">Tersimpan</span>}
        </span>
        <span className="text-[11px] leading-snug text-muted-foreground">{children}</span>
      </span>
    </RadioGroupPrimitive.Item>
  );
}
