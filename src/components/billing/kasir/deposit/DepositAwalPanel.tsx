import { ArrowLeft } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { useKataTagihan } from "../../tagihan/useKataTagihan";
import { DEPOSIT_AWAL, type LayarDeposit } from "../layarKasir";
import type { PembayaranTercatat } from "../pembayaran/catatPembayaran";
import { DRAF_DEPOSIT } from "../pembayaran/isianPembayaran";
import { IsianTertahan } from "../pembayaran/IsianTertahan";
import QuickSearchInput from "../quick/QuickSearchInput";
import { DaftarMenunggu } from "./DaftarMenunggu";
import { PasienTerpilih } from "./PasienTerpilih";

interface Props {
  shiftId: string;
  layar: LayarDeposit;
  onLayar: (layar: LayarDeposit) => void;
  onTercatat: (hasil: PembayaranTercatat) => void;
  onGagal: () => void;
}

export default function DepositAwalPanel({ shiftId, layar: { cari, pilihan }, onLayar, onTercatat, onGagal }: Props) {
  const { q } = useKataTagihan(cari);
  const pilih = (id: string) => onLayar({ cari, pilihan: id });

  function selesai(tercatat: PembayaranTercatat) {
    onLayar(DEPOSIT_AWAL);
    onTercatat(tercatat);
  }

  if (pilihan) {
    return (
      <div className="flex flex-col gap-3">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => onLayar({ cari, pilihan: null })}
          className={`${SENTUH} self-start`}
        >
          <ArrowLeft aria-hidden="true" /> Kembali ke daftar pasien
        </Button>
        <PasienTerpilih key={pilihan} id={pilihan} shiftId={shiftId} onTercatat={selesai} onGagal={onGagal} />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-3">
        <QuickSearchInput
          value={cari}
          onChange={(teks) => onLayar({ cari: teks, pilihan: null })}
          placeholder="Cari nama, No. RM, atau nomor kunjungan…"
        />
        <IsianTertahan jenis={[DRAF_DEPOSIT]} onLanjut={({ subjek }) => pilih(subjek)} />
        <DaftarMenunggu q={q} onPilih={pilih} />
      </div>
      <aside className="rounded-xl bg-amber-50 px-4 py-3 text-xs/relaxed text-amber-950 lg:self-start">
        <h3 className="font-semibold">Deposit awal</h3>
        <p className="mt-1">
          Uang muka sebelum pelayanan rawat inap dimulai. Nominalnya disarankan dari kelas dan perkiraan lama rawat, dan bisa
          diubah. Deposit tercatat sebagai pembayaran pertama di tagihan pasien.
        </p>
      </aside>
    </div>
  );
}
