import type { ReactNode } from "react";
import { History, IdCard, Info, LockKeyhole, TriangleAlert } from "lucide-react";
import { DeretTab, type OpsiTab } from "@/components/antrean/shared/antreanUi";
import { BADGE } from "@/components/bpjs/shared/badge";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import type { UserListItemDTO } from "@/lib/api/users";
import { perhatianAkun } from "@/lib/pengguna/akun";
import { cfgPeran } from "@/lib/pengguna/peran";
import { jamLokal, tanggalInstan, waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { AvatarNama, STATUS_AKUN } from "./akunUi";
import { AKSI_AKUN } from "./MenuAkun";
import { RiwayatAkun } from "./RiwayatAkun";
import type { AksiAkun, HakAkun } from "./useHakAkun";

const CATATAN = "flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs/relaxed";
const PANEL = "relative min-h-0 flex-1 overflow-y-auto px-5 py-4";
const TAB: readonly OpsiTab<"rincian" | "riwayat">[] = [
  { value: "rincian", label: "Rincian", ikon: IdCard },
  { value: "riwayat", label: "Riwayat", ikon: History },
];

function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-semibold text-slate-900">{judul}</h3>
      {children}
    </section>
  );
}

function Baris({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-slate-900">{children}</dd>
    </div>
  );
}

function IsiDetail({ akun, hak }: { akun: UserListItemDTO; hak: HakAkun }) {
  const status = STATUS_AKUN[akun.status];
  const perhatian = perhatianAkun(akun);
  const halangan = hak.halangan(akun);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className={cn("rounded-xl px-3 py-2.5 text-xs", BADGE[status.nada])}>
          <p className="font-semibold">{status.label}</p>
          <p className="text-[11px]">{status.arti}</p>
        </div>
        {akun.terkunciSampai && (
          <p className={cn(CATATAN, "bg-rose-50 text-rose-900")}>
            <LockKeyhole aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            Terkunci sampai pukul {jamLokal(akun.terkunciSampai)} karena salah kata sandi berkali-kali. Mengatur ulang kata sandi langsung membukanya.
          </p>
        )}
        {perhatian && (
          <p className={cn(CATATAN, "bg-amber-50 text-amber-900")}>
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            {perhatian}
          </p>
        )}
        {halangan && (
          <p className={cn(CATATAN, "bg-slate-50 text-slate-700")}>
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            {halangan}
          </p>
        )}
      </div>

      <Bagian judul="Peran">
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {akun.roles.map((kunci) => {
            const { label, desc, bg, text } = cfgPeran(kunci);
            return (
              <li key={kunci} className={cn("rounded-lg px-3 py-2 text-xs", bg, text)}>
                <p className="font-semibold">{label}</p>
                <p className="text-[11px]">{desc}</p>
              </li>
            );
          })}
        </ul>
      </Bagian>

      <Bagian judul="Pegawai">
        <dl className="divide-y divide-slate-100 text-xs">
          <Baris label="NIP">
            <span className="tabular-nums">{akun.nip}</span>
          </Baris>
          <Baris label="Profesi">{[akun.profesi, akun.spesialistik].filter(Boolean).join(" · ") || "Belum diisi"}</Baris>
          <Baris label="Unit kerja">{akun.unitKerja || "Belum diisi"}</Baris>
          <Baris label="Email">{akun.email ?? "Belum diisi"}</Baris>
        </dl>
      </Bagian>

      <Bagian judul="Pemakaian">
        <dl className="divide-y divide-slate-100 text-xs tabular-nums">
          <Baris label="Terakhir masuk">
            {akun.lastLoginAt ? <time dateTime={akun.lastLoginAt}>{waktuSingkat(akun.lastLoginAt)}</time> : "Belum pernah"}
          </Baris>
          <Baris label="Akun dibuat">
            <time dateTime={akun.createdAt}>{tanggalInstan(akun.createdAt)}</time>
          </Baris>
        </dl>
      </Bagian>
    </div>
  );
}

export function DetailAkun({ akun, buka, onBuka, hak, onAksi }: {
  akun: UserListItemDTO | null;
  buka: boolean;
  onBuka: (buka: boolean) => void;
  hak: HakAkun;
  onAksi: (aksi: AksiAkun, akun: UserListItemDTO) => void;
}) {
  if (!akun) return null;
  const boleh = hak.boleh(akun);
  const aksi = AKSI_AKUN.filter(({ aksi: a }) => boleh[a]);
  return (
    <Sheet open={buka} onOpenChange={onBuka}>
      <SheetContent data-accent="emerald" className="w-full gap-0 border-0 p-0 text-foreground sm:max-w-md">
        <SheetHeader className="border-b border-slate-100 px-5 py-4 text-left">
          <div className="flex items-center gap-3 pr-8">
            <AvatarNama nama={akun.namaTampil} roles={akun.roles} besar />
            <div className="min-w-0">
              <SheetTitle className="text-sm/snug font-semibold">{akun.namaTampil}</SheetTitle>
              <div className="flex items-center gap-1">
                <SheetDescription className="truncate text-xs">@{akun.username}</SheetDescription>
                <CopyValueButton value={akun.username} label="username" />
              </div>
            </div>
          </div>
        </SheetHeader>
        <Tabs key={akun.id} defaultValue="rincian" activationMode="manual" className="min-h-0 flex-1 gap-0">
          <DeretTab label="Bagian akun" opsi={TAB} />
          <TabsContent value="rincian" className={PANEL}>
            <IsiDetail akun={akun} hak={hak} />
          </TabsContent>
          <TabsContent value="riwayat" className={PANEL}>
            <RiwayatAkun akun={akun} />
          </TabsContent>
        </Tabs>
        {aksi.length > 0 && (
          <SheetFooter className="grid grid-cols-1 gap-1.5 border-t border-slate-100 px-5 py-3 min-[24rem]:grid-cols-2">
            {aksi.map(({ aksi: a, label, ikon: Ikon }) => (
              <Button key={a} type="button" size="xs" variant="outline" onClick={() => onAksi(a, akun)} className={cn(SENTUH, "justify-start")}>
                <Ikon aria-hidden="true" />
                {label}
              </Button>
            ))}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
