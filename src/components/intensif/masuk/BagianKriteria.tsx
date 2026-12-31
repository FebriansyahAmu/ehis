import { useId } from "react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { LABEL_KELAS } from "@/lib/ruangan/jenisRuangan";
import type { PermintaanStateDTO } from "@/lib/schemas/intensif/permintaan";
import type { StatusKriteria } from "@/lib/schemas/master/kriteriaIntensif";
import { cn } from "@/lib/ui/utils";
import { DaftarButir } from "../kriteria/DaftarButir";
import { tandai } from "../kriteria/isianPenilaian";
import { LencanaKriteria } from "../kriteria/kriteriaUi";
import type { IsianJawaban, turunkanJawaban } from "./isianJawaban";

function ketNilai(status: StatusKriteria, jawaban: IsianJawaban["jawaban"]): string {
  if (jawaban === "Tunda" || jawaban === "Tolak") return "Tidak wajib saat permintaan ditunda atau ditolak.";
  return status === "Draf" ? "Kriterianya masih draf, jadi penilaian ini boleh dilewati." : "Boleh ditunda hanya bila pasien harus masuk segera.";
}

export function BagianKriteria({ state: { bahan, permintaan }, isian, turunan: { menilai, butir, darurat }, onUbah }: {
  state: PermintaanStateDTO;
  isian: IsianJawaban;
  turunan: ReturnType<typeof turunkanJawaban>;
  onUbah: (patch: Partial<IsianJawaban>) => void;
}) {
  const id = useId();
  const nama = LABEL_KELAS[permintaan.jenis];
  if (!bahan || bahan.masuk.length === 0) return <Catatan>Kriteria masuk {nama} belum diisi di Master, jadi permintaan ini dijawab tanpa penilaian kriteria.</Catatan>;
  const { status, pengesahan } = bahan.kriteria;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Card className={cn(KARTU, "flex-row flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3")}>
        <div className="min-w-0 flex-1 basis-52">
          <Label htmlFor={id} className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
            Nilai kriteria masuk {nama} sekarang <LencanaKriteria status={status} versi={pengesahan?.versi ?? null} />
          </Label>
          <p id={`${id}-ket`} className="mt-0.5 text-[11px]/relaxed text-muted-foreground">
            {ketNilai(status, isian.jawaban)}
          </p>
        </div>
        <Switch id={id} aria-describedby={`${id}-ket`} checked={menilai} onCheckedChange={(nilaiKriteria) => onUbah({ nilaiKriteria })} />
      </Card>
      {darurat && <Catatan nada="amber">Dicatat sebagai masuk darurat. Pasien diberi tanda Kriteria belum diisi di papan sampai kriterianya dinilai.</Catatan>}
      {menilai && <DaftarButir arah="Masuk" butir={butir} onTandai={(b, terpenuhi) => onUbah({ tanda: tandai(isian.tanda, b, terpenuhi) })} />}
    </div>
  );
}
