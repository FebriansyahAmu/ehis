import type { LabOrder } from "@/components/lab/labShared";
import { fmtWaktuLab, LembarLab, TabelCetak, TandaTangan } from "./LembarLab";

const KOLOM = ["Pemeriksaan", "Nilai", "Batas kritis", "Dilaporkan kepada", "Cara", "Waktu lapor"];

export function NilaiKritisSheet({ order }: { order: LabOrder }) {
  const notif = order.criticalNotifs ?? [];
  return (
    <LembarLab judul="CATATAN PELAPORAN NILAI KRITIS LABORATORIUM" order={order}>
      <p className="mt-3">Hasil disimpan: <span className="font-semibold tabular-nums">{fmtWaktuLab(order.timestamps.analisa)}</span></p>
      <TabelCetak
        kolom={KOLOM}
        baris={notif.map((n) => [
          n.testNama, n.nilai, n.threshold,
          n.confirmed ? (n.konfirmasiOleh ?? "—") : "Belum dilaporkan", n.metode ?? "—", n.waktu ?? "—",
        ])}
      />
      <TandaTangan kiri={["Pelapor", order.analis ?? ""]} kanan={["Dokter penanggung jawab laboratorium", order.validator ?? ""]} />
    </LembarLab>
  );
}
