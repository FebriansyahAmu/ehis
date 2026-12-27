import { useId, useState } from "react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { DOT } from "@/components/bpjs/shared/badge";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { Medan } from "@/components/shared/Medan";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { updateUser, type UserListItemDTO } from "@/lib/api/users";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { ALASAN_STATUS_MAKS, StatusAkun, UpdateUserInput } from "@/lib/schemas/user";
import { fokusMedan, kunciMedan } from "@/lib/ui/fokusMedan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { STATUS_AKUN, pesanAkun } from "../akun/akunUi";

const TERPILIH: Record<StatusAkun, string> = {
  Active: "has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-emerald-600",
  Suspended: "has-data-[state=checked]:bg-amber-50 has-data-[state=checked]:ring-amber-500",
  Locked: "has-data-[state=checked]:bg-slate-100 has-data-[state=checked]:ring-slate-500",
};

export function DialogStatus({ akun, buka, onBuka, onTersimpan }: {
  akun: UserListItemDTO;
  buka: boolean;
  onBuka: (buka: boolean) => void;
  onTersimpan: (akun: UserListItemDTO) => void;
}) {
  const id = useId();
  const [status, setStatus] = useState(akun.status);
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | undefined>();
  const ditutup = status !== akun.status && status !== "Active";

  function simpan(): HasilSimpan {
    if (status === akun.status) return Promise.resolve(null);
    const perubahan = { status, alasan: ditutup ? alasan.trim() || undefined : undefined };
    const salah = galatIsian(UpdateUserInput.safeParse(perubahan));
    setGalat(salah.alasan);
    if (salah.alasan) {
      fokusMedan(id, salah);
      return null;
    }
    return updateUser(akun.id, perubahan).then((baru) => {
      toast.success(`Akun ${STATUS_AKUN[baru.status].label.toLowerCase()}`, baru.namaTampil);
      onTersimpan(baru);
      return null;
    }, pesanAkun);
  }

  return (
    <DialogIsian buka={buka} onBuka={onBuka} judul="Ubah status akun" deskripsi={`${akun.namaTampil} · @${akun.username}`} simpan="Simpan" onSimpan={simpan}>
      <RadioGroup value={status} onValueChange={(v) => setStatus(StatusAkun.parse(v))} aria-label="Status akun" className="gap-1.5">
        {StatusAkun.options.map((pilihan) => {
          const { label, nada, arti } = STATUS_AKUN[pilihan];
          return (
            <Label
              key={pilihan}
              htmlFor={`${id}-${pilihan}`}
              className={cn(
                "flex cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium ring-1 ring-slate-200 transition-colors ring-inset hover:bg-slate-50",
                TERPILIH[pilihan],
              )}
            >
              <RadioGroupItem id={`${id}-${pilihan}`} value={pilihan} className="mt-px" />
              <span className="min-w-0 leading-snug">
                <span className="flex items-center gap-1.5">
                  <span aria-hidden="true" className={cn("size-1.5 rounded-full", DOT[nada])} />
                  {label}
                  {pilihan === akun.status && <span className="font-normal text-muted-foreground">(sekarang)</span>}
                </span>
                <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">{arti}</span>
              </span>
            </Label>
          );
        })}
      </RadioGroup>
      {ditutup && (
        <div data-medan={kunciMedan(id, "alasan")}>
          <Medan id={`${id}-alasan`} label="Alasan" galat={galat} ket="Tersimpan di riwayat akun">
            {(atribut) => (
              <Textarea
                {...atribut}
                rows={2}
                maxLength={ALASAN_STATUS_MAKS}
                value={alasan}
                onChange={(e) => {
                  setAlasan(e.target.value);
                  setGalat(undefined);
                }}
                className="text-xs md:text-xs"
              />
            )}
          </Medan>
        </div>
      )}
      {ditutup && akun.status === "Active" && (
        <Catatan nada="amber">Akun ini langsung tidak bisa masuk lagi, dan pekerjaan yang sedang terbuka di komputernya ikut berhenti.</Catatan>
      )}
    </DialogIsian>
  );
}
