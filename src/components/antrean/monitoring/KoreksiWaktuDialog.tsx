import { useId, useState } from "react";
import { MEDAN_INPUT } from "@/components/inventory/barang/InputAngka";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TASK_LABEL } from "@/lib/antrean/aturan/task";
import { batasWaktu, parseJam, periksaWaktu, samaDetik, type BatasWaktu } from "@/lib/antrean/aturan/waktuTask";
import { urutanWaktu } from "@/lib/antrean/monitoring/monitoring";
import { nomorTampil } from "@/lib/antrean/nomorAntrean";
import { namaPasien } from "@/lib/antrean/papan/papan";
import type { AntreanDTO, TaskDTO } from "@/lib/schemas/antrean/antrean";
import { KoreksiWaktuInput } from "@/lib/schemas/antrean/monitoring";
import { cn } from "@/lib/ui/utils";
import { useSekarang } from "../board/boardShared";
import { SENTUH } from "../shared/antreanUi";
import { fmtJamDetik } from "./monitoringShared";

const MENIT = 60_000;
const GESER = [-5, -1, 1, 5];
const ALASAN = ["Terlambat menekan tombol", "Tertekan sebelum waktunya", "Komputer atau jaringan terganggu"];

function teksBatas({ min, max }: BatasWaktu): string {
  const awal = min ? `dari ${fmtJamDetik(min.waktu)} (task ${min.taskid}) ` : "";
  return `Boleh ${awal}sampai ${max ? `${fmtJamDetik(max.waktu)} (task ${max.taskid})` : "sekarang"}`;
}

const galatAlasan = (alasan: string): string | null =>
  KoreksiWaktuInput.shape.alasan.safeParse(alasan).error?.issues[0].message ?? null;

export function KoreksiWaktuDialog({
  antrean,
  task,
  buka,
  onBuka,
  onSimpan,
}: {
  antrean: AntreanDTO;
  task: TaskDTO;
  buka: boolean;
  onBuka: (buka: boolean) => void;
  onSimpan: (waktu: number, alasan: string) => HasilSimpan;
}) {
  const id = useId();
  const sekarang = useSekarang(1000);
  const [jam, setJam] = useState(() => fmtJamDetik(task.waktu));
  const [alasan, setAlasan] = useState("");
  const [ditinggal, setDitinggal] = useState(false);
  const [dikirim, setDikirim] = useState(false);

  const tercatat = Date.parse(task.waktu);
  const urutan = urutanWaktu(antrean);
  const batas = teksBatas(batasWaktu(urutan, task.taskid));
  const waktu = parseJam(jam, tercatat);
  const hasil = waktu === null ? null : periksaWaktu(urutan, task.taskid, waktu, sekarang);

  function galatJam(): string | null {
    if (hasil === null) return "Tulis jam seperti 08.05 atau 08.05.30";
    if (!hasil.ok) return `${hasil.error}. ${batas}`;
    return dikirim && samaDetik(hasil.waktu, tercatat) ? "Jam masih sama dengan yang tercatat" : null;
  }

  function geser(menit: number) {
    setJam(fmtJamDetik((waktu ?? tercatat) + menit * MENIT));
    setDitinggal(true);
  }

  function simpan() {
    setDikirim(true);
    if (!hasil?.ok || samaDetik(hasil.waktu, tercatat)) {
      document.getElementById(`${id}-jam`)?.focus();
      return null;
    }
    if (galatAlasan(alasan)) {
      document.getElementById(`${id}-alasan`)?.focus();
      return null;
    }
    return onSimpan(hasil.waktu, alasan);
  }

  return (
    <DialogIsian
      buka={buka}
      onBuka={onBuka}
      judul={`Koreksi waktu task ${task.taskid}`}
      deskripsi={`${TASK_LABEL[task.taskid]}, antrean ${nomorTampil(antrean)} (${namaPasien(antrean)}). Tercatat ${fmtJamDetik(task.waktu)}.`}
      simpan="Simpan koreksi"
      onSimpan={simpan}
    >
      <Medan id={`${id}-jam`} label="Jam sebenarnya" galat={ditinggal || dikirim ? galatJam() : null} ket={batas}>
        {(atribut) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <Input
              {...atribut}
              value={jam}
              autoComplete="off"
              onChange={(e) => setJam(e.target.value)}
              onBlur={() => setDitinggal(true)}
              className={cn(MEDAN_INPUT, "w-28 text-center font-semibold tabular-nums")}
            />
            {GESER.map((menit) => (
              <Button
                key={menit}
                type="button"
                variant="secondary"
                size="xs"
                className={cn(SENTUH, "tabular-nums")}
                onClick={() => geser(menit)}
              >
                <span aria-hidden="true">
                  {menit > 0 ? "+" : "−"}
                  {Math.abs(menit)} mnt
                </span>
                <span className="sr-only">
                  {menit > 0 ? "Tambah" : "Kurangi"} {Math.abs(menit)} menit
                </span>
              </Button>
            ))}
          </div>
        )}
      </Medan>
      <Medan
        id={`${id}-alasan`}
        label="Alasan koreksi"
        galat={dikirim ? galatAlasan(alasan) : null}
        ket="Tersimpan di riwayat antrean bersama nama Anda"
      >
        {(atribut) => (
          <>
            <Input
              {...atribut}
              value={alasan}
              autoComplete="off"
              maxLength={200}
              onChange={(e) => setAlasan(e.target.value)}
              className={MEDAN_INPUT}
            />
            <div role="group" aria-label="Alasan yang sering dipakai" className="flex flex-wrap gap-1.5">
              {ALASAN.map((teks) => (
                <Button key={teks} type="button" variant="secondary" size="xs" className={SENTUH} onClick={() => setAlasan(teks)}>
                  {teks}
                </Button>
              ))}
            </div>
          </>
        )}
      </Medan>
    </DialogIsian>
  );
}
