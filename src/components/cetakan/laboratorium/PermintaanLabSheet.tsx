import type { LabOrder } from "@/components/lab/labShared";
import { LembarLab, TabelCetak, TandaTangan } from "./LembarLab";

const KOLOM = ["No.", "Pemeriksaan", "Kategori", "Waktu tunggu"];

export function PermintaanLabSheet({ order }: { order: LabOrder }) {
  return (
    <LembarLab judul="PERMINTAAN PEMERIKSAAN LABORATORIUM" order={order}>
      <p className="mt-3">Prioritas: <span className="font-semibold">{order.prioritas}</span></p>
      <TabelCetak
        kolom={KOLOM}
        baris={order.items.map((item, i) => [String(i + 1), item.nama, item.kategori, item.waktuTunggu])}
      />
      <section className="mt-3">
        <h2 className="font-bold">Catatan klinis</h2>
        <p className="mt-0.5 leading-relaxed whitespace-pre-wrap">{order.catatan || "—"}</p>
      </section>
      <TandaTangan kiri={["Pengirim", order.pengirim]} kanan={["Penerima di laboratorium", order.diterima_oleh ?? ""]} />
    </LembarLab>
  );
}
