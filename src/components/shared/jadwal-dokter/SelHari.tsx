import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { namaHari } from "@/lib/antrean/aturan/hari";
import { sedangPraktik } from "@/lib/antrean/kapasitas";
import type { JadwalDokterDTO, JadwalSlotDTO } from "@/lib/schemas/master/jadwalDokter";
import { cn } from "@/lib/ui/utils";

export interface AksiSesi {
  onTambah: (jadwal: JadwalDokterDTO, hari: number) => void;
  onUbah: (jadwal: JadwalDokterDTO, slot: JadwalSlotDTO) => void;
}

function IsiSesi({ slot, libur }: { slot: JadwalSlotDTO; libur: boolean }) {
  return (
    <>
      <span className={cn("block font-medium whitespace-nowrap", libur && "text-muted-foreground line-through")}>
        {slot.jamMulai}–{slot.jamSelesai}
      </span>
      <span className="block text-[11px] font-normal whitespace-nowrap text-muted-foreground">
        {slot.kuotaJkn} JKN, {slot.kuotaNonJkn} non
      </span>
    </>
  );
}

export function SelHari({
  jadwal,
  hari,
  hariIni,
  aksi,
}: {
  jadwal: JadwalDokterDTO;
  hari: number;
  hariIni: boolean;
  aksi?: AksiSesi;
}) {
  const slots = jadwal.slots.filter((s) => s.hari === hari);
  const libur = !sedangPraktik(jadwal);
  const nama = namaHari(hari);

  return (
    <td
      className={cn(
        "px-1.5 py-2 align-top tabular-nums @max-4xl:rounded-lg @max-4xl:bg-slate-50 @max-4xl:px-2 @max-4xl:py-1.5",
        slots.length === 0 && "@max-4xl:hidden",
        hariIni && "bg-emerald-50/60 @max-4xl:bg-emerald-50",
      )}
    >
      <span className="block px-1.5 text-[11px] font-medium @4xl:sr-only">{nama}</span>
      {slots.length === 0 && <span className="sr-only">Tidak praktik</span>}
      {slots.length > 0 && (
        <ul className="flex flex-col gap-1">
          {slots.map((s) => (
            <li key={s.id}>
              {aksi ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => aksi.onUbah(jadwal, s)}
                  className={cn(SENTUH, "block h-auto w-full rounded-md px-1.5 py-1 text-left text-xs")}
                >
                  <span className="sr-only">Ubah sesi {nama} </span>
                  <IsiSesi slot={s} libur={libur} />
                </Button>
              ) : (
                <span className="block px-1.5 py-1">
                  <IsiSesi slot={s} libur={libur} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {aksi && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={() => aksi.onTambah(jadwal, hari)}
          className={cn(SENTUH, "text-slate-400 hover:text-emerald-800")}
        >
          <Plus aria-hidden="true" />
          <span className="sr-only">
            Tambah sesi {nama} untuk {jadwal.dokter.nama}
          </span>
        </Button>
      )}
    </td>
  );
}
