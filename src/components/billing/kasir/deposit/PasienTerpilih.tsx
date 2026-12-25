import { useCallback } from "react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { DrafTerkunci } from "@/components/shared/draf/DrafTerkunci";
import { PemilikDraf, sebutPasien } from "@/contexts/PemilikDraf";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { cariTagihan } from "@/lib/api/billing/cariTagihan";
import type { PasienAdmisi } from "@/lib/billing/depositMock";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { PembayaranTercatat } from "../pembayaran/catatPembayaran";
import { DRAF_DEPOSIT } from "../pembayaran/isianPembayaran";
import { MenungguPilihan } from "../pembayaran/MenungguPilihan";
import { keAdmisi } from "./admisi";
import DepositForm from "./DepositForm";

const ingatanTerpilih = makeIngatan<PasienAdmisi[]>({ maks: 1 });

export function PasienTerpilih({
  id, shiftId, onTercatat, onGagal,
}: {
  id: string;
  shiftId: string;
  onTercatat: (hasil: PembayaranTercatat) => void;
  onGagal: () => void;
}) {
  const ambil = useCallback(
    async (signal: AbortSignal) =>
      (await cariTagihan({ kunjunganId: id, status: "menunggu-deposit", limit: 1 }, signal)).items.map(keAdmisi),
    [id],
  );
  const { data, galat, muat } = useMuatIngat(ingatanTerpilih, id, ambil);

  if (!data) return <MenungguPilihan sebutan="Pasien" galat={galat} onUlang={() => void muat()} />;

  const [pasien] = data;
  if (!pasien) {
    return (
      <div className="flex flex-col gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Pasien ini tidak menunggu deposit lagi</h3>
          <p className="text-xs text-muted-foreground">Sudah ada pembayaran di tagihannya, atau pasiennya sudah pulang.</p>
        </div>
        <DrafTerkunci draf={[DRAF_DEPOSIT]} subjek={id} alasan="Isian ini tidak bisa disimpan lagi." />
      </div>
    );
  }

  return (
    <PemilikDraf value={sebutPasien({ name: pasien.pasien.nama, noRM: pasien.pasien.noRM })}>
      <GalatMuatan sebutan="Pasien" adaData galat={galat} onUlang={() => void muat()} />
      <DepositForm
        pasien={pasien}
        shiftId={shiftId}
        onTercatat={onTercatat}
        onGagal={() => {
          onGagal();
          void muat();
        }}
      />
    </PemilikDraf>
  );
}
