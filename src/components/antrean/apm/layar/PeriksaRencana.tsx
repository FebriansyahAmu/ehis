import { ClipboardList, Pencil, ShieldCheck, Stethoscope, Ticket, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { RadioGroup } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { cariPilihan, sisaSlot, type Pilihan, type Rencana } from "@/lib/antrean/apm/rencana";
import { perkiraanLayan, teksJam } from "@/lib/antrean/apm/tiket";
import type { CaraBayar } from "@/lib/schemas/antrean/nilai";
import { fmtJam } from "../../board/boardShared";
import { useWaktu } from "../../display/displayShared";
import type { PasienTerbuka } from "../apmState";
import { IkonPoli } from "../IkonPoli";
import { KartuRadio } from "../KartuRadio";
import { Layar } from "../Layar";
import { Pemberitahuan } from "../Pemberitahuan";

interface Props {
  pasien: PasienTerbuka;
  rencana: Rencana;
  onPenjamin: (caraBayar: CaraBayar) => void;
  onUbahTujuan: () => void;
  onAmbil: (slotId: string) => void;
  onKembali: () => void;
  onMulaiLagi: () => void;
}

export function PeriksaRencana({
  pasien,
  rencana: { caraBayar, slotId },
  onPenjamin,
  onUbahTujuan,
  onAmbil,
  onKembali,
  onMulaiLagi,
}: Props) {
  const pilihan = cariPilihan(pasien.jadwal, slotId);
  const siap = pilihan !== null && sisaSlot(pilihan.slot, caraBayar) > 0;

  return (
    <Layar
      judul={`Halo, ${pasien.nama}`}
      ket="Periksa sebentar. Bila sudah benar, ambil nomor antrean."
      onKembali={onKembali}
      onMulaiLagi={onMulaiLagi}
      utama={
        siap
          ? { label: "Ambil nomor antrean", ikon: <Ticket aria-hidden />, onTekan: () => onAmbil(pilihan.slot.slotId) }
          : { label: "Pilih dokter lain", ikon: <Pencil aria-hidden />, onTekan: onUbahTujuan }
      }
    >
      <Card className="gap-6 rounded-3xl py-6 shadow-xs">
        <CardContent className="flex flex-wrap items-center gap-x-5 gap-y-4 px-6">
          <TujuanTerpilih pilihan={pilihan} siap={siap} caraBayar={caraBayar} kontrol={slotId === pasien.slotKontrolId} />
          <Button
            variant="outline"
            className="h-12 rounded-xl px-5 text-base has-[>svg]:px-5"
            onClick={onUbahTujuan}
          >
            <Pencil aria-hidden />
            Ubah<span className="sr-only"> poliklinik atau dokter</span>
          </Button>
        </CardContent>
        <Separator />
        <CardContent className="px-6">
          <FieldSet className="gap-3">
            <FieldLegend className="mb-3 text-lg data-[variant=legend]:text-lg">Penjamin</FieldLegend>
            <RadioGroup
              value={caraBayar}
              onValueChange={(v) => onPenjamin(v as CaraBayar)}
              aria-label="Penjamin"
              className="gap-3 @2xl:grid-cols-2"
            >
              <KartuRadio
                id="penjamin-BPJS"
                nilai="BPJS"
                judul="BPJS Kesehatan"
                ikon={ShieldCheck}
                ket="Kartu dan rujukan diperiksa di loket"
              />
              <KartuRadio id="penjamin-Umum" nilai="Umum" judul="Umum" ikon={Wallet} ket="Biaya dibayar di kasir" />
            </RadioGroup>
          </FieldSet>
        </CardContent>
      </Card>

      {siap && caraBayar === "BPJS" && (
        <Pemberitahuan ikon={ClipboardList} judul="Sesudah ini ke loket admisi dulu" className="mt-4">
          Siapkan KTP, kartu BPJS, dan surat rujukan atau surat kontrol untuk diperiksa petugas.
        </Pemberitahuan>
      )}
    </Layar>
  );
}

function TujuanTerpilih({ pilihan, siap, caraBayar, kontrol }: {
  pilihan: Pilihan | null;
  siap: boolean;
  caraBayar: CaraBayar;
  kontrol: boolean;
}) {
  const kini = useWaktu(60_000)?.getTime() ?? 0;
  if (!pilihan) {
    return (
      <p className="min-w-0 flex-1 basis-72 text-lg leading-snug font-medium text-amber-800">
        <Stethoscope className="mr-3 inline size-6" aria-hidden />
        Jadwal dokter pilihan Anda sudah tutup. Pilih dokter lain.
      </p>
    );
  }

  const { poli, slot } = pilihan;
  const perkiraan = perkiraanLayan(slot.estimasiAt, kini);
  return (
    <>
      <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <IkonPoli kode={poli.kode} className="size-8" />
      </span>
      <div className="min-w-0 flex-1 basis-72">
        <h2 className="text-2xl leading-tight font-semibold">{poli.nama}</h2>
        <p className="mt-1 text-lg leading-snug tabular-nums">
          {slot.dokter}
          <span className="text-muted-foreground">, praktik {teksJam(`${slot.jamMulai}–${slot.jamSelesai}`)}</span>
        </p>
        {siap && perkiraan !== null && (
          <p className="text-lg leading-snug">
            Perkiraan dilayani <strong className="font-semibold tabular-nums">{fmtJam(perkiraan)}</strong>
          </p>
        )}
        {siap && kontrol && (
          <p className="mt-1 text-base leading-snug text-muted-foreground">Sesuai surat kontrol Anda hari ini.</p>
        )}
        {!siap && (
          <p role="alert" className="mt-1 text-lg leading-snug font-medium text-amber-800">
            Nomor {caraBayar} untuk dokter ini sudah habis hari ini. Pilih yang lain, atau tanyakan di loket admisi.
          </p>
        )}
      </div>
    </>
  );
}
