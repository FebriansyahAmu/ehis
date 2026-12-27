"use client";

import { useState } from "react";
import { RotateCw, UserPlus, Users, UserRoundX } from "lucide-react";
import { DeretTab, Halaman, KepalaHalaman, SENTUH, TOMBOL_UTAMA, type OpsiTab } from "@/components/antrean/shared/antreanUi";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useDialog } from "@/hooks/useDialog";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { useTabUrl } from "@/hooks/useParamUrl";
import { useSegarSaatTerlihat } from "@/hooks/useSegarSaatTerlihat";
import type { PegawaiListItemDTO } from "@/lib/api/pegawai";
import { getRingkasanAkun, type RingkasanAkunDTO, type UserListItemDTO } from "@/lib/api/users";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { PERAN_ADMIN } from "@/lib/pengguna/peran";
import { cn } from "@/lib/ui/utils";
import { DaftarAkun } from "./akun/DaftarAkun";
import { DetailAkun } from "./akun/DetailAkun";
import { SEMUA, useDaftarAkun, type SaringanAkun } from "./akun/useDaftarAkun";
import { useHakAkun, type AksiAkun } from "./akun/useHakAkun";
import { DialogAkun } from "./dialog/DialogAkun";
import { DialogSandi } from "./dialog/DialogSandi";
import { DialogSandiBaru, type SandiBaru } from "./dialog/DialogSandiBaru";
import { DialogStatus } from "./dialog/DialogStatus";
import { DialogTambah } from "./dialog/DialogTambah";
import { DaftarTanpaAkun } from "./pegawai/DaftarTanpaAkun";
import { DialogPegawai } from "./pegawai/DialogPegawai";
import { RingkasanPengguna, type TujuanRingkasan } from "./RingkasanPengguna";

type TabPengguna = "akun" | "belum";

type IsiDialog =
  | { jenis: "tambah"; pegawai: PegawaiListItemDTO | null }
  | { jenis: "pegawai"; pegawaiId: string; nama: string }
  | { jenis: Exclude<AksiAkun, "pegawai">; akun: UserListItemDTO };

const ingatanRingkasan = makeIngatan<RingkasanAkunDTO>({ maks: 1 });
const ambilRingkasan = (signal: AbortSignal) => getRingkasanAkun(signal);

const SARINGAN_UBIN: Record<Exclude<TujuanRingkasan, "belum">, SaringanAkun> = {
  Active: { status: "Active", peran: SEMUA, unit: SEMUA },
  Suspended: { status: "Suspended", peran: SEMUA, unit: SEMUA },
  Locked: { status: "Locked", peran: SEMUA, unit: SEMUA },
  admin: { status: "Active", peran: PERAN_ADMIN, unit: SEMUA },
};

const ubinTerpilih = (saringan: SaringanAkun): TujuanRingkasan | null =>
  (Object.keys(SARINGAN_UBIN) as (keyof typeof SARINGAN_UBIN)[]).find((ubin) => {
    const { status, peran, unit } = SARINGAN_UBIN[ubin];
    return status === saringan.status && peran === saringan.peran && unit === saringan.unit;
  }) ?? null;

export default function PenggunaPage() {
  const hak = useHakAkun();
  const [tab, setTab] = useTabUrl<TabPengguna>(hak.lihatPegawai ? ["akun", "belum"] : ["akun"]);
  const muatan = useDaftarAkun();
  const { data: ringkasan, galat: galatRingkasan, muat: muatRingkasan } = useMuatIngat(ingatanRingkasan, "ringkasan", ambilRingkasan);
  const [versi, setVersi] = useState(0);
  const detail = useDialog<UserListItemDTO>();
  const dialog = useDialog<IsiDialog>();
  const sandiBaru = useDialog<SandiBaru>();

  function muatSemua() {
    void muatan.muat();
    void muatRingkasan();
    setVersi((lama) => lama + 1);
  }
  useSegarSaatTerlihat(muatan.terkini, () => !sandiBaru.buka && muatSemua());

  function pilihUbin(tujuan: TujuanRingkasan) {
    if (tujuan === "belum") return setTab("belum");
    setTab("akun");
    if (tab === "akun" && ubinTerpilih(muatan.saringan) === tujuan) muatan.hapusSaringan();
    else muatan.saring(SARINGAN_UBIN[tujuan]);
  }

  function mulaiAksi(aksi: AksiAkun, akun: UserListItemDTO) {
    if (aksi === "pegawai") dialog.tampilkan({ jenis: "pegawai", pegawaiId: akun.pegawaiId, nama: akun.namaTampil });
    else dialog.tampilkan({ jenis: aksi, akun });
  }

  const perbaruiDetail = (akun: UserListItemDTO) => detail.perbarui((lama) => (lama.id === akun.id ? akun : lama));

  function akunBerubah(akun: UserListItemDTO) {
    perbaruiDetail(akun);
    muatSemua();
  }

  function tutupSandiBaru(buka: boolean) {
    sandiBaru.setBuka(buka);
    if (buka || !sandiBaru.isi) return;
    perbaruiDetail(sandiBaru.isi.akun);
    muatSemua();
  }

  const opsiTab: OpsiTab<TabPengguna>[] = [
    { value: "akun", label: "Akun", ikon: Users },
    {
      value: "belum",
      label: "Belum berakun",
      ikon: UserRoundX,
      lencana: ringkasan?.belumBerakun ? { teks: ringkasan.belumBerakun, tone: "amber", ket: "pegawai" } : undefined,
    },
  ];
  const { isi } = dialog;
  const propsDialog = { buka: dialog.buka, onBuka: dialog.setBuka };

  return (
    <Halaman>
      <KepalaHalaman ikon={Users} judul="Pengguna" deskripsi="Akun untuk masuk ke sistem, perannya, dan data pegawainya">
        <Button type="button" variant="outline" size="xs" onClick={muatSemua} className={SENTUH}>
          <RotateCw aria-hidden="true" className={cn(muatan.memuat && "motion-safe:animate-spin")} />
          Muat ulang
        </Button>
        {hak.tambahPegawai && (
          <Button type="button" size="xs" onClick={() => dialog.tampilkan({ jenis: "tambah", pegawai: null })} className={cn(SENTUH, TOMBOL_UTAMA)}>
            <UserPlus aria-hidden="true" />
            {hak.tambahAkun ? "Tambah pengguna" : "Tambah pegawai"}
          </Button>
        )}
      </KepalaHalaman>

      <RingkasanPengguna
        ringkasan={ringkasan}
        galat={galatRingkasan}
        terpilih={tab === "belum" ? "belum" : ubinTerpilih(muatan.saringan)}
        bisaBelum={hak.lihatPegawai}
        onPilih={pilihUbin}
        onUlang={() => void muatRingkasan()}
      />

      <Tabs value={tab} onValueChange={setTab} activationMode="manual" className="gap-3">
        {hak.lihatPegawai && <DeretTab label="Daftar pengguna" opsi={opsiTab} />}
        <TabsContent value="akun">
          <DaftarAkun muatan={muatan} hak={hak} onBuka={detail.tampilkan} onAksi={mulaiAksi} />
        </TabsContent>
        <TabsContent value="belum">
          <DaftarTanpaAkun
            versi={versi}
            hak={hak}
            onBuatkan={(pegawai) => dialog.tampilkan({ jenis: "tambah", pegawai })}
            onUbah={({ id, namaTampil }) => dialog.tampilkan({ jenis: "pegawai", pegawaiId: id, nama: namaTampil })}
          />
        </TabsContent>
      </Tabs>

      <DetailAkun akun={detail.isi} buka={detail.buka} onBuka={detail.setBuka} hak={hak} onAksi={mulaiAksi} />

      {isi?.jenis === "tambah" && (
        <DialogTambah
          key={dialog.ke}
          {...propsDialog}
          awal={isi.pegawai}
          hak={hak}
          onPegawaiTersimpan={muatSemua}
          onAkunDibuat={(akun, sandi) => sandiBaru.tampilkan({ akun, sandi, akunBaru: true })}
        />
      )}
      {isi?.jenis === "pegawai" && (
        <DialogPegawai
          key={dialog.ke}
          {...propsDialog}
          pegawaiId={isi.pegawaiId}
          nama={isi.nama}
          onTersimpan={({ id, namaTampil, nip, profesi, spesialistik, unitKerja, email }) => {
            detail.perbarui((lama) => (lama.pegawaiId === id ? { ...lama, namaTampil, nip, profesi, spesialistik, unitKerja, email } : lama));
            muatSemua();
          }}
        />
      )}
      {isi?.jenis === "akun" && <DialogAkun key={dialog.ke} {...propsDialog} akun={isi.akun} pelaku={hak.pelaku} onTersimpan={akunBerubah} />}
      {isi?.jenis === "status" && <DialogStatus key={dialog.ke} {...propsDialog} akun={isi.akun} onTersimpan={akunBerubah} />}
      {isi?.jenis === "sandi" && (
        <DialogSandi
          key={dialog.ke}
          {...propsDialog}
          akun={isi.akun}
          sendiri={isi.akun.id === hak.pelaku.userId}
          onTersimpan={(akun, sandi) => sandiBaru.tampilkan({ akun, sandi, akunBaru: false })}
        />
      )}
      {sandiBaru.isi && <DialogSandiBaru hasil={sandiBaru.isi} buka={sandiBaru.buka} onBuka={tutupSandiBaru} />}
    </Halaman>
  );
}
