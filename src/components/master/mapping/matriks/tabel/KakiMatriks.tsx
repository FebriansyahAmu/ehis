import { Checkbox } from "@/components/ui/checkbox";
import { kapital, useSebutan } from "../sebutan";

export function KakiMatriks({ bisaUbah, adaTakBerlaku }: { bisaUbah: boolean; adaTakBerlaku: boolean }) {
  const { terisi } = useSebutan();
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 px-3 py-1.5 m-mini text-slate-600">
      <Contoh isi label={kapital(terisi)} />
      <Contoh label="Belum" />
      {adaTakBerlaku && (
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="text-slate-400">
            –
          </span>
          Tidak berlaku
        </span>
      )}
      <span className="ml-auto hidden text-slate-500 @2xl:block">
        {bisaUbah ? "Tombol panah untuk berpindah sel, spasi untuk mengubah" : "Hanya lihat. Akun ini tidak punya izin mengubah pemetaan"}
      </span>
    </div>
  );
}

function Contoh({ isi = false, label }: { isi?: boolean; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <Checkbox checked={isi} disabled aria-hidden="true" className="size-3 border-slate-400 bg-white disabled:opacity-100" />
      {label}
    </span>
  );
}
