import { useCallback, useId, useRef, useState } from "react";
import { Check, UserPlus } from "lucide-react";
import { Bagian } from "@/components/registration/pasien-baru/pasienBaruShared";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { createPegawai, type PegawaiListItemDTO } from "@/lib/api/pegawai";
import { createUser, type UserListItemDTO } from "@/lib/api/users";
import { samaIsi } from "@/lib/draf/gabungIsian";
import { pegawaiBaru } from "@/lib/pengguna/isianPegawai";
import { usulUsername } from "@/lib/pengguna/nama";
import { peranMenurutProfesi } from "@/lib/pengguna/peran";
import { galatSandi } from "@/lib/pengguna/sandi";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { CreateUserInput } from "@/lib/schemas/user";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { AvatarNama, pesanAkun } from "../akun/akunUi";
import type { HakAkun } from "../akun/useHakAkun";
import { FormPegawai } from "../pegawai/FormPegawai";
import { useFormPegawai } from "../pegawai/useFormPegawai";
import { IsianSandi, IsianUsername } from "./IsianAkun";
import { PilihPeran } from "./PilihPeran";

interface IsianAkun {
  username: string;
  password: string;
  roles: string[];
}

const saranPeran = ({ profesi, spesialistik }: PegawaiListItemDTO) => peranMenurutProfesi(profesi, spesialistik);

function akunUntuk(pegawai: PegawaiListItemDTO): IsianAkun {
  const saran = saranPeran(pegawai);
  return { username: usulUsername(pegawai.namaLengkap), password: "", roles: saran ? [saran] : [] };
}

function Langkah({ kini }: { kini: 1 | 2 }) {
  return (
    <ol aria-label="Langkah menambah pengguna" className="flex items-center gap-2 text-[11px]">
      {["Data pegawai", "Akun dan peran"].map((label, i) => {
        const nomor = i + 1;
        const selesai = nomor < kini;
        const aktif = nomor === kini;
        return (
          <li key={label} aria-current={aktif ? "step" : undefined} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true" className={cn("h-px w-6", aktif ? "bg-emerald-500" : "bg-slate-200")} />}
            <span
              aria-hidden="true"
              className={cn(
                "flex size-5 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums",
                aktif ? "bg-emerald-600 text-white" : selesai ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500",
              )}
            >
              {selesai ? <Check className="size-3" /> : nomor}
            </span>
            <span className={aktif ? "font-semibold text-slate-900" : "text-muted-foreground"}>
              {label}
              {selesai && <span className="sr-only"> (tersimpan)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function KartuPegawai({ pegawai }: { pegawai: PegawaiListItemDTO }) {
  return (
    <aside aria-label="Pegawai" className="flex flex-col gap-3 rounded-2xl bg-emerald-50 p-4 text-xs text-emerald-950">
      <div className="flex items-center gap-2.5">
        <AvatarNama nama={pegawai.namaTampil} />
        <div className="min-w-0">
          <p className="text-[13px] font-semibold">{pegawai.namaTampil}</p>
          <p className="tabular-nums">NIP {pegawai.nip}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2 @2xl:grid-cols-1">
        <div>
          <dt className="text-[11px] text-emerald-900/75">Profesi</dt>
          <dd>{pegawai.spesialistik ?? pegawai.profesi ?? "Belum diisi"}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-emerald-900/75">Unit kerja</dt>
          <dd>{pegawai.unitKerja || "Belum diisi"}</dd>
        </div>
      </dl>
    </aside>
  );
}

export function DialogTambah({ awal, buka, onBuka, hak, onPegawaiTersimpan, onAkunDibuat }: {
  awal: PegawaiListItemDTO | null;
  buka: boolean;
  onBuka: (buka: boolean) => void;
  hak: HakAkun;
  onPegawaiTersimpan: () => void;
  onAkunDibuat: (akun: UserListItemDTO, sandi: string) => void;
}) {
  const id = useId();
  const judulAkun = useRef<HTMLHeadingElement>(null);
  const form = useFormPegawai(id, true);
  const [pegawai, setPegawai] = useState(awal);
  const [akun, setAkun] = useState<IsianAkun>(() => (awal ? akunUntuk(awal) : { username: "", password: "", roles: [] }));
  const pembuatan = useKirimIsian(id, pesanAkun);
  useSaatBerubah(pegawai, useCallback(() => judulAkun.current?.focus(), []));

  function ubahAkun(patch: Partial<IsianAkun>) {
    setAkun((lama) => ({ ...lama, ...patch }));
    pembuatan.lupakanGalat(patch);
  }

  const simpanPegawai = (lanjut: boolean) =>
    form.kirim(async () => {
      const baru = await createPegawai(pegawaiBaru(form.isian));
      onPegawaiTersimpan();
      if (lanjut) {
        setPegawai(baru);
        setAkun(akunUntuk(baru));
      } else {
        toast.success("Pegawai disimpan tanpa akun", baru.namaTampil);
        onBuka(false);
      }
    });

  function buatAkun(pegawaiId: string) {
    const isian = { pegawaiId, ...akun };
    const sandi = galatSandi(akun.password, akun.username);
    return pembuatan.kirim({ ...galatIsian(CreateUserInput.safeParse(isian)), ...(sandi ? { password: sandi } : {}) }, async () => {
      onAkunDibuat(await createUser(isian), akun.password);
      onBuka(false);
    });
  }

  const akunDiisi = pegawai !== null && !samaIsi(akun, akunUntuk(pegawai));
  const belumDisimpan = pegawai ? (akunDiisi ? ["Akun dan peran"] : []) : form.berubah ? ["Data pegawai"] : [];

  return (
    <KerangkaDialog
      buka={buka}
      onBuka={onBuka}
      ikon={UserPlus}
      judul={awal ? "Buatkan akun" : "Tambah pengguna"}
      deskripsi={awal ? "Pegawai ini belum bisa masuk ke sistem" : "Simpan data pegawainya dulu, lalu buatkan akun untuk masuk"}
      kepala={!awal && <Langkah kini={pegawai ? 2 : 1} />}
      simpan={pegawai ? "Buat akun" : hak.tambahAkun ? "Simpan dan lanjut" : "Simpan pegawai"}
      memproses={form.memproses || pembuatan.memproses}
      galat={pegawai ? pembuatan.pesan : form.pesan}
      belumDisimpan={belumDisimpan}
      onSimpan={() => void (pegawai ? buatAkun(pegawai.id) : simpanPegawai(hak.tambahAkun))}
      tombolLain={
        !pegawai && hak.tambahAkun && (
          <Button type="button" variant="outline" size="xs" onClick={() => void simpanPegawai(false)} aria-disabled={form.memproses} className={SENTUH}>
            Simpan tanpa akun
          </Button>
        )
      }
    >
      {pegawai ? (
        <div className="grid gap-3 @2xl:grid-cols-[13rem_minmax(0,1fr)] @2xl:items-start">
          <KartuPegawai pegawai={pegawai} />
          <div className="flex min-w-0 flex-col gap-3">
            <h3 ref={judulAkun} tabIndex={-1} className="sr-only">
              Akun dan peran {pegawai.namaTampil}
            </h3>
            <Bagian judul="Untuk masuk">
              <div data-medan={kunciMedan(id, "username")}>
                <IsianUsername id={`${id}-username`} nilai={akun.username} galat={pembuatan.galat.username} onUbah={(username) => ubahAkun({ username })} />
              </div>
              <div data-medan={kunciMedan(id, "password")}>
                <IsianSandi id={`${id}-sandi`} nilai={akun.password} galat={pembuatan.galat.password} onUbah={(password) => ubahAkun({ password })} />
              </div>
            </Bagian>
            <PilihPeran
              id={id}
              nilai={akun.roles}
              onUbah={(roles) => ubahAkun({ roles })}
              bolehAdmin={hak.pelaku.isSuperuser}
              unitKerja={pegawai.unitKerja}
              saran={saranPeran(pegawai)}
              galat={pembuatan.galat.roles}
            />
          </div>
        </div>
      ) : (
        <FormPegawai id={id} isian={form.isian} galat={form.galat} ubah={form.ubah} />
      )}
    </KerangkaDialog>
  );
}
