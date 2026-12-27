import { IdCard, KeyRound, MoreVertical, ToggleRight, UserCog, type LucideIcon } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { UserListItemDTO } from "@/lib/api/users";
import { cn } from "@/lib/ui/utils";
import type { AksiAkun } from "./useHakAkun";

export const AKSI_AKUN: readonly { aksi: AksiAkun; label: string; ikon: LucideIcon }[] = [
  { aksi: "akun", label: "Ubah akun dan peran", ikon: UserCog },
  { aksi: "sandi", label: "Atur ulang kata sandi", ikon: KeyRound },
  { aksi: "status", label: "Ubah status akun", ikon: ToggleRight },
  { aksi: "pegawai", label: "Ubah data pegawai", ikon: IdCard },
];

export function MenuAkun({ akun, boleh, onAksi }: {
  akun: UserListItemDTO;
  boleh: Record<AksiAkun, boolean>;
  onAksi: (aksi: AksiAkun) => void;
}) {
  const pilihan = AKSI_AKUN.filter(({ aksi }) => boleh[aksi]);
  if (pilihan.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-xs" className={cn(SENTUH, "z-10 text-muted-foreground")}>
          <MoreVertical aria-hidden="true" />
          <span className="sr-only">Atur akun {akun.namaTampil}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent data-accent="emerald" align="end" className="w-52">
        {pilihan.map(({ aksi, label, ikon: Ikon }) => (
          <DropdownMenuItem key={aksi} onSelect={() => onAksi(aksi)} className="text-xs">
            <Ikon aria-hidden="true" />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
