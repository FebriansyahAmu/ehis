"use client";

import { DialogCetakA4 } from "@/components/cetakan/DialogCetakA4";
import type { LabOrder } from "@/components/lab/labShared";
import { NilaiKritisSheet } from "./NilaiKritisSheet";
import { PermintaanLabSheet } from "./PermintaanLabSheet";

const LEMBAR = {
  permintaan: { judul: "Cetak lembar permintaan lab", Isi: PermintaanLabSheet },
  kritis: { judul: "Cetak catatan nilai kritis", Isi: NilaiKritisSheet },
};

export type LembarCetakLab = keyof typeof LEMBAR;

export function CetakLabDialog({ order, lembar, onTutup }: { order: LabOrder; lembar: LembarCetakLab | null; onTutup: () => void }) {
  if (!lembar) return null;
  const { judul, Isi } = LEMBAR[lembar];
  return (
    <DialogCetakA4 judul={judul} ket={`${order.namaPasien} · ${order.noRM}`} onTutup={onTutup}>
      <Isi order={order} />
    </DialogCetakA4>
  );
}
