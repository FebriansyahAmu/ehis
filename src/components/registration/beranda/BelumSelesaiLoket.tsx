import { CalendarClock, XCircle } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { usePembatalan } from "@/components/shared/kunjungan/usePembatalan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { teksTanggal } from "@/lib/antrean/apm/tiket";
import type { KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { pilahTindakLanjut, type BelumSelesai } from "@/lib/kunjungan/belumSelesai";
import { bolehTransisi } from "@/lib/kunjungan/izinTransisi";
import { localYmd } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { DaftarKunjungan, PanelTindakLanjut } from "./DaftarTindakLanjut";

interface Props {
  data: BelumSelesai;
  onBerubah: () => void;
}

const rincian = ({ poli, waktuKunjungan }: KunjunganListItemDTO) => [poli, teksTanggal(localYmd(waktuKunjungan))];

export function BelumSelesaiLoket({ data: { daftar, lebih }, onBerubah }: Props) {
  const can = useCan();
  const { batalkan, dialog } = usePembatalan(daftar, onBerubah);
  const tindakLanjut = pilahTindakLanjut(daftar);

  return (
    <PanelTindakLanjut
      ikon={<CalendarClock />}
      judul={`${daftar.length}${lebih ? "+" : ""} kunjungan hari sebelumnya belum ditutup`}
      ket={`Selama belum ditutup, pasiennya tidak bisa check-in atau didaftarkan untuk hari ini.${lebih ? ` Yang tampil ${daftar.length} terlama.` : ""}`}
    >
      <Kelompok
        judul="Menunggu dokter menekan Selesaikan"
        ket="Pasien sudah dilayani. Ingatkan dokter polinya untuk menutup rekam medisnya."
        daftar={tindakLanjut.selesaikan}
      />
      <Kelompok
        judul="Tidak pernah dilayani"
        ket="Batalkan bila pasien memang tidak datang atau pulang sebelum dilayani."
        daftar={tindakLanjut.batalkan}
        aksi={(k) =>
          bolehTransisi(can, "cancel", k.status) && (
            <Button
              variant="ghost"
              size="xs"
              className={cn(SENTUH, "text-rose-700 hover:bg-rose-50 hover:text-rose-800")}
              onClick={() => batalkan(k.id)}
            >
              <XCircle aria-hidden="true" />
              Batalkan<span className="sr-only"> kunjungan {k.pasien.nama}</span>
            </Button>
          )
        }
      />
      {dialog}
    </PanelTindakLanjut>
  );
}

interface KelompokProps extends Pick<Parameters<typeof DaftarKunjungan>[0], "daftar" | "aksi"> {
  judul: string;
  ket: string;
}

function Kelompok({ judul, ket, daftar, aksi }: KelompokProps) {
  if (daftar.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-xs font-semibold tabular-nums">
        {judul} <span className="font-normal text-slate-600">({daftar.length})</span>
      </h3>
      <p className="text-[11px] text-slate-600">{ket}</p>
      <DaftarKunjungan daftar={daftar} rincian={rincian} aksi={aksi} />
    </div>
  );
}
