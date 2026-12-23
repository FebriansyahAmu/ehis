import { MoreVertical, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { StatusJadwal, type JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";
import { cn } from "@/lib/ui/utils";

export function MenuJadwal({
  jadwal,
  onTambah,
  onStatus,
  onHapus,
}: {
  jadwal: JadwalDokterDTO;
  onTambah?: () => void;
  onStatus?: (status: StatusJadwal) => void;
  onHapus?: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-xs" className={cn(SENTUH, "-mt-0.5 text-muted-foreground")}>
          <MoreVertical aria-hidden="true" />
          <span className="sr-only">
            Atur jadwal {jadwal.dokter.nama} di {jadwal.poli.nama}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent data-accent="emerald" align="end" className="w-44 text-xs">
        {onTambah && (
          <DropdownMenuItem onSelect={onTambah} className="text-xs">
            <Plus aria-hidden="true" />
            Tambah sesi
          </DropdownMenuItem>
        )}
        {onStatus && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[11px] font-normal text-muted-foreground">Status jadwal</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={jadwal.status} onValueChange={(v) => onStatus(StatusJadwal.parse(v))}>
              {StatusJadwal.options.map((status) => (
                <DropdownMenuRadioItem key={status} value={status} className="text-xs">
                  {status}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        )}
        {onHapus && (
          <>
            {onTambah && <DropdownMenuSeparator />}
            <DropdownMenuItem variant="destructive" onSelect={onHapus} className="text-xs">
              <Trash2 aria-hidden="true" />
              Hapus jadwal
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
