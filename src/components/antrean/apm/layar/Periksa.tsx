"use client";

// Layar terakhir sebelum tiket: pasien memeriksa data yang sudah terisi, bukan mengisinya.

import { CircleCheck, Pencil, ShieldCheck, Ticket, TriangleAlert, Wallet } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { RadioGroup } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { namaTersamar } from "@/lib/antrean/apm/isian";
import { adaKuota, cariDokter, dasarDipakai, type PasienAnjungan, type Rencana } from "@/lib/antrean/apm/rencana";
import { teksJam } from "@/lib/antrean/apm/tiket";
import { estimasiDilayani, getPoli, listDokterByPoli } from "@/lib/antrean/onsiteMock";
import type { AntreanRecord, CaraBayar } from "@/lib/antrean/types";
import { fmtJam } from "../../board/boardShared";
import { useWaktu } from "../../display/displayShared";
import { KartuRadio } from "../KartuRadio";
import { Layar } from "../Layar";
import { POLI_IKON } from "../poliIkon";
import { RincianAntrean } from "../RincianAntrean";

/** Dari mana poliklinik dan dokternya berasal, supaya pasien tahu mengapa sudah terisi. */
function asalPilihan(r: Rencana): string {
  const dasar = dasarDipakai(r);
  const kalimat = [
    dasar?.jenis === "kontrol" && "Sesuai surat kontrol Anda hari ini.",
    dasar?.jenis === "rujukan" && `Rujukan dari ${dasar.asal}.`,
    r.dokterOtomatis && listDokterByPoli(r.poliKode ?? "").length > 1 && "Dokternya dipilihkan yang antreannya paling cepat.",
  ];
  return kalimat.filter(Boolean).join(" ");
}

function ketBpjs(p: PasienAnjungan): string {
  if (!p.bpjs) return "Kartu belum tercatat, daftarkan di loket admisi";
  return p.bpjs.aktif ? `Kartu berakhiran ${p.bpjs.noKartu.slice(-4)}` : "Kepesertaan tidak aktif, tanyakan di loket admisi";
}

export function PeriksaRencana({ pasien, rencana, onPenjamin, onUbah, onAmbil, onKembali, onMulaiLagi }: {
  pasien: PasienAnjungan;
  rencana: Rencana;
  onPenjamin: (c: CaraBayar) => void;
  onUbah: () => void;
  onAmbil: () => void;
  onKembali: () => void;
  onMulaiLagi: () => void;
}) {
  const { caraBayar, poliKode, kodeDokter } = rencana;
  const kini = useWaktu(60_000)?.getTime() ?? 0;
  const poli = getPoli(poliKode ?? "");
  const dokter = cariDokter(kodeDokter);
  const siap = adaKuota(kodeDokter, caraBayar);
  const penjamin = caraBayar === "BPJS" ? "BPJS" : "Umum";
  const perkiraan = dokter ? estimasiDilayani(dokter, caraBayar) : 0;
  const Ikon = POLI_IKON[poli?.icon ?? "stethoscope"];
  const asal = asalPilihan(rencana);

  return (
    <Layar
      judul={`Halo, ${namaTersamar(pasien.nama)}`}
      ket="Periksa sebentar. Bila sudah benar, ambil nomor antrean."
      onKembali={onKembali}
      onMulaiLagi={onMulaiLagi}
      utama={siap ? { label: "Ambil nomor antrean", ikon: <Ticket aria-hidden />, onTekan: onAmbil } : { label: "Pilih dokter lain", ikon: <Pencil aria-hidden />, onTekan: onUbah }}
    >
      <Card className="gap-6 rounded-3xl py-6 shadow-xs">
        <CardContent className="flex flex-wrap items-center gap-x-5 gap-y-4 px-6">
          <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Ikon className="size-8" aria-hidden /></span>
          <div className="min-w-0 flex-1 basis-72">
            <h2 className="text-2xl leading-tight font-semibold">{poli?.nama}</h2>
            {dokter && (
              <p className="mt-1 text-lg leading-snug tabular-nums">
                {dokter.nama}
                <span className="text-muted-foreground">, praktik {teksJam(dokter.jamPraktik)}</span>
              </p>
            )}
            {siap && perkiraan > kini && <p className="text-lg leading-snug">Perkiraan dilayani <strong className="font-semibold tabular-nums">{fmtJam(perkiraan)}</strong></p>}
            {siap && asal && <p className="mt-1 text-base leading-snug text-muted-foreground">{asal}</p>}
            {!siap && (
              <p role="alert" className="mt-1 text-lg leading-snug font-medium text-amber-800">
                {dokter ? `Nomor ${penjamin} untuk dokter ini sudah habis hari ini.` : `Nomor ${penjamin} di poliklinik ini sudah habis hari ini.`} Pilih yang lain, atau tanyakan di loket admisi.
              </p>
            )}
          </div>
          <Button variant="outline" className="h-12 rounded-xl px-5 text-base has-[>svg]:px-5" onClick={onUbah}>
            <Pencil aria-hidden />Ubah<span className="sr-only"> poliklinik atau dokter</span>
          </Button>
        </CardContent>
        <Separator />
        <CardContent className="px-6">
          <FieldSet className="gap-3">
            <FieldLegend className="mb-3 text-lg data-[variant=legend]:text-lg">Penjamin</FieldLegend>
            <RadioGroup value={caraBayar} onValueChange={(v) => onPenjamin(v as CaraBayar)} aria-label="Penjamin" className="gap-3 @2xl:grid-cols-2">
              <KartuRadio id="penjamin-BPJS" nilai="BPJS" judul="BPJS Kesehatan" ikon={ShieldCheck} nonaktif={!pasien.bpjs?.aktif} ket={ketBpjs(pasien)} />
              <KartuRadio id="penjamin-Umum" nilai="Umum" judul="Umum" ikon={Wallet} ket="Biaya dibayar di kasir" />
            </RadioGroup>
            {pasien.penjaminLain && <p className="text-base leading-snug text-muted-foreground">Penjamin terakhir Anda {pasien.penjaminLain}. Untuk memakainya lagi, daftar di loket admisi.</p>}
          </FieldSet>
        </CardContent>
      </Card>

      {siap && caraBayar === "BPJS" && !rencana.dasar && (
        <Alert className="mt-4 rounded-2xl border-amber-300 bg-amber-50 p-5 text-amber-950 has-[>svg]:grid-cols-[1.5rem_1fr] [&>svg]:size-6">
          <TriangleAlert className="text-amber-700" aria-hidden />
          <AlertTitle className="line-clamp-none text-lg">Rujukan Anda belum ditemukan</AlertTitle>
          <AlertDescription className="text-base text-amber-900">Nomor tetap bisa diambil. Sesudah itu ke loket admisi dulu, bawa surat rujukan atau surat kontrol.</AlertDescription>
        </Alert>
      )}
    </Layar>
  );
}

/** Booking Mobile JKN: datanya milik booking, jadi hanya bisa dibenarkan petugas. */
export function PeriksaBooking({ rec, dariKode, onCheckin, onKembali }: {
  rec: AntreanRecord;
  /** Dibuka lewat kode booking, bukan lewat data pasien. */
  dariKode: boolean;
  onCheckin: () => void;
  onKembali: () => void;
}) {
  return (
    <Layar
      judul={dariKode ? "Ini antrean Anda?" : "Anda sudah booking untuk hari ini"}
      ket={dariKode ? "Bila bukan milik Anda, tekan Kembali dan masukkan kode yang benar." : "Tidak perlu mengambil nomor baru, cukup check-in. Bila ada yang salah, minta petugas loket mengubahnya."}
      onKembali={onKembali}
      utama={{ label: "Ya, check-in sekarang", ikon: <CircleCheck aria-hidden />, onTekan: onCheckin }}
    >
      <Card className="rounded-3xl py-7 shadow-xs">
        <CardContent className="grid items-center gap-6 px-7 @2xl:grid-cols-[auto_1fr] @2xl:gap-10">
          <div>
            <p className="text-base text-muted-foreground">Nomor antrean</p>
            <p className="text-6xl leading-tight font-semibold tracking-tight tabular-nums">{rec.nomorAntrean}</p>
          </div>
          <div className="border-border @2xl:border-l @2xl:pl-10"><RincianAntrean rec={rec} denganKode /></div>
        </CardContent>
      </Card>
    </Layar>
  );
}
