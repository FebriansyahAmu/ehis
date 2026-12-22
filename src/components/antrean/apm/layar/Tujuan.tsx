"use client";

import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { FieldError } from "@/components/ui/field";
import { RadioGroup } from "@/components/ui/radio-group";
import { cariDokter, type Rencana } from "@/lib/antrean/apm/rencana";
import { teksJam } from "@/lib/antrean/apm/tiket";
import { estimasiDilayani, getPoli, listDokterByPoli, POLI_ONSITE, sisaKuota, type DokterOnsite } from "@/lib/antrean/onsiteMock";
import type { CaraBayar } from "@/lib/antrean/types";
import { fmtJam } from "../../board/boardShared";
import { useWaktu } from "../../display/displayShared";
import { KartuRadio } from "../KartuRadio";
import { Layar } from "../Layar";
import { POLI_IKON } from "../poliIkon";

const tersedia = (poliKode: string, caraBayar: CaraBayar) => listDokterByPoli(poliKode).filter((d) => sisaKuota(d, caraBayar) > 0);

/** Poliklinik dan dokter dalam satu layar: dokter muncul begitu polikliniknya disentuh. */
export function LayarTujuan({ rencana, onPilih, onKembali, onMulaiLagi }: {
  rencana: Rencana;
  onPilih: (d: DokterOnsite) => void;
  onKembali: () => void;
  onMulaiLagi: () => void;
}) {
  const { caraBayar } = rencana;
  const [poli, setPoli] = useState(rencana.poliKode ?? "");
  const [dokter, setDokter] = useState(tersedia(poli, caraBayar).some((d) => d.kode === rencana.kodeDokter) ? (rencana.kodeDokter ?? "") : "");
  const [galat, setGalat] = useState<"poli" | "dokter" | null>(null);
  const refDokter = useRef<HTMLElement>(null);
  const kini = useWaktu(60_000)?.getTime() ?? 0;

  const gantiPoli = (kode: string) => {
    const ada = tersedia(kode, caraBayar);
    setPoli(kode);
    setDokter(ada.length === 1 ? ada[0].kode : "");
    setGalat(null);
    // Layar potret: daftar dokter ada di bawah poliklinik.
    requestAnimationFrame(() => refDokter.current?.scrollIntoView({ block: "nearest" }));
  };

  const lanjut = () => {
    const d = cariDokter(dokter);
    if (d) return onPilih(d);
    const kurang = poli ? "dokter" : "poli";
    setGalat(kurang);
    const pertama = poli ? tersedia(poli, caraBayar)[0]?.kode : POLI_ONSITE.find((p) => tersedia(p.kode, caraBayar).length > 0)?.kode;
    document.getElementById(`${kurang}-${pertama}`)?.focus();
  };

  return (
    <Layar
      luas
      judul="Pilih poliklinik dan dokter"
      ket={`Sisa nomor yang tampil untuk pasien ${caraBayar === "BPJS" ? "BPJS Kesehatan" : "Umum"}.`}
      utama={{ label: "Lanjut", ikon: <ArrowRight aria-hidden /> }}
      onKirim={lanjut}
      onKembali={onKembali}
      onMulaiLagi={onMulaiLagi}
    >
      <div className="grid items-start gap-x-8 gap-y-6 @4xl:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
        <section aria-labelledby="judul-poli">
          <h2 id="judul-poli" className="sr-only">Poliklinik</h2>
          {galat === "poli" && <FieldError className="mb-3 text-lg">Pilih poliklinik dulu.</FieldError>}
          <RadioGroup value={poli} onValueChange={gantiPoli} aria-labelledby="judul-poli" className="grid-cols-1 gap-2 @lg:grid-cols-2">
            {POLI_ONSITE.map((p) => {
              const sisa = tersedia(p.kode, caraBayar).reduce((n, d) => n + sisaKuota(d, caraBayar), 0);
              return (
                <KartuRadio key={p.kode} id={`poli-${p.kode}`} nilai={p.kode} judul={p.nama} ikon={POLI_IKON[p.icon]} nonaktif={sisa === 0} ket={sisa === 0 ? "Penuh hari ini" : `Sisa ${sisa} nomor`} />
              );
            })}
          </RadioGroup>
        </section>

        <section ref={refDokter} aria-labelledby="judul-dokter" className="scroll-my-4 rounded-3xl bg-slate-100 p-5 @4xl:sticky @4xl:top-6">
          <h2 id="judul-dokter" aria-live="polite" className="text-xl leading-snug font-semibold">
            {poli ? `Dokter ${getPoli(poli)?.nama ?? ""}` : "Dokter"}
          </h2>
          {galat === "dokter" && <FieldError className="mt-2 text-lg">Pilih salah satu dokter.</FieldError>}
          {poli ? (
            <RadioGroup value={dokter} onValueChange={(v) => { setDokter(v); setGalat(null); }} aria-labelledby="judul-dokter" className="mt-3 gap-2">
              {listDokterByPoli(poli).map((d) => {
                const sisa = sisaKuota(d, caraBayar);
                const perkiraan = estimasiDilayani(d, caraBayar);
                return (
                  <KartuRadio
                    key={d.kode} id={`dokter-${d.kode}`} nilai={d.kode} judul={d.nama} nonaktif={sisa === 0}
                    ket={<>Praktik {teksJam(d.jamPraktik)}<span className="block">{sisa === 0 ? "Penuh hari ini" : perkiraan > kini ? `Perkiraan dilayani ${fmtJam(perkiraan)}` : `Sisa ${sisa} nomor`}</span></>}
                  />
                );
              })}
            </RadioGroup>
          ) : (
            <p className="mt-2 text-lg leading-snug text-muted-foreground">Sentuh poliklinik, lalu pilih dokternya di sini.</p>
          )}
        </section>
      </div>
    </Layar>
  );
}
