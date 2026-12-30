import { useId } from "react";
import { X } from "lucide-react";
import { Medan } from "@/components/shared/Medan";
import { DatePicker } from "@/components/shared/inputs/DatePicker";
import { Segmen, SENTUH, type OpsiSegmen } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import type { RingkasanTagihanDTO } from "@/lib/api/billing/cariTagihan";
import { PENJAMIN_TAGIHAN, UNIT_TAGIHAN } from "@/lib/billing/saringanTagihan";
import { KELAS_RAWAT, labelKelas } from "@/lib/ruangan/jenisRuangan";
import { LABEL_PENJAMIN, labelUnit } from "./petaTagihan";
import { SEMUA, jumlahSaringan, type Periode, type SaringanLayar, type StatusDaftar } from "./saringanLayar";

type Ubah = (patch: Partial<SaringanLayar>) => void;

const STATUS: { value: StatusDaftar; label: string; dot: string }[] = [
  { value: "belum-lunas", label: "Belum lunas", dot: "bg-rose-500" },
  { value: "dibayar-sebagian", label: "Dibayar sebagian", dot: "bg-amber-500" },
  { value: "lunas", label: "Lunas", dot: "bg-emerald-500" },
  { value: "perlu-dikembalikan", label: "Lebih bayar", dot: "bg-orange-500" },
  { value: "tanpa-biaya", label: "Belum ada biaya", dot: "bg-slate-400" },
];

const UNIT: OpsiSegmen<SaringanLayar["unit"]>[] = [
  { value: SEMUA, label: "Semua unit" },
  ...UNIT_TAGIHAN.map((unit) => ({ value: unit, label: labelUnit(unit) })),
];

const KELAS: OpsiSegmen<SaringanLayar["kelas"]>[] = [
  { value: SEMUA, label: "Semua kelas" },
  ...KELAS_RAWAT.map((kelas) => ({ value: kelas, label: labelKelas(kelas) })),
];

const PENJAMIN: OpsiSegmen<SaringanLayar["penjamin"]>[] = [
  { value: SEMUA, label: "Semua penjamin" },
  ...PENJAMIN_TAGIHAN.map((penjamin) => ({ value: penjamin, label: LABEL_PENJAMIN[penjamin] })),
];

const PERIODE: OpsiSegmen<Periode>[] = [
  { value: SEMUA, label: "Semua waktu" },
  { value: "hari-ini", label: "Hari ini" },
  { value: "7-hari", label: "7 hari" },
  { value: "bulan-ini", label: "Bulan ini" },
  { value: "rentang", label: "Rentang" },
];

function Rentang({ dari, sampai, ubah }: Pick<SaringanLayar, "dari" | "sampai"> & { ubah: Ubah }) {
  const id = useId();
  const pilihDari = (tanggal: string) => ubah({ dari: tanggal, sampai: sampai && tanggal > sampai ? tanggal : sampai });
  const pilihSampai = (tanggal: string) => ubah({ sampai: tanggal, dari: tanggal && dari > tanggal ? tanggal : dari });
  return (
    <div className="flex flex-wrap gap-3">
      <Medan id={`${id}-dari`} label="Kunjungan dari" className="w-44">
        {({ id: medan }) => <DatePicker id={medan} value={dari} onChange={pilihDari} />}
      </Medan>
      <Medan id={`${id}-sampai`} label="Sampai" className="w-44">
        {({ id: medan }) => <DatePicker id={medan} value={sampai} onChange={pilihSampai} />}
      </Medan>
    </div>
  );
}

export function SaringTagihan({
  saringan, ubah, onHapus, ringkasan,
}: {
  saringan: SaringanLayar;
  ubah: Ubah;
  onHapus: () => void;
  ringkasan: RingkasanTagihanDTO | null;
}) {
  const { status, unit, penjamin, kelas, periode, dari, sampai } = saringan;
  const dipakai = jumlahSaringan(saringan);
  const opsiStatus: OpsiSegmen<SaringanLayar["status"]>[] = [
    { value: SEMUA, label: "Semua status", n: ringkasan?.semua.jumlah },
    ...STATUS.map((s) => ({ ...s, n: ringkasan?.perStatus[s.value].jumlah })),
  ];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 pointer-coarse:gap-y-4">
        <Segmen label="Saring status pembayaran" value={status} onChange={(v) => ubah({ status: v })} opsi={opsiStatus} />
        {dipakai > 0 && (
          <Button type="button" variant="ghost" size="xs" onClick={onHapus} className={SENTUH}>
            <X aria-hidden="true" /> Hapus {dipakai} saringan
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 pointer-coarse:gap-y-4">
        <Segmen label="Saring penjamin" value={penjamin} onChange={(v) => ubah({ penjamin: v })} opsi={PENJAMIN} />
        <Segmen label="Saring unit" value={unit} onChange={(v) => ubah({ unit: v })} opsi={UNIT} />
        {unit === "RawatInap" && <Segmen label="Saring kelas rawat" value={kelas} onChange={(v) => ubah({ kelas: v })} opsi={KELAS} />}
        <Segmen label="Saring tanggal kunjungan" value={periode} onChange={(v) => ubah({ periode: v })} opsi={PERIODE} />
      </div>
      {periode === "rentang" && <Rentang dari={dari} sampai={sampai} ubah={ubah} />}
    </div>
  );
}
