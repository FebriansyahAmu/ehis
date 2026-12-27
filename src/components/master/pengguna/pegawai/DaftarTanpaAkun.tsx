import { useCallback, useMemo, useState } from "react";
import { UserPlus, Users } from "lucide-react";
import { KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { useDaftarHalaman } from "@/hooks/useDaftarHalaman";
import { useKataCari } from "@/hooks/useKataCari";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { listPegawai, type PegawaiListItemDTO } from "@/lib/api/pegawai";
import type { DaftarHalaman, SumberHalaman } from "@/lib/daftar/halaman";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { cn } from "@/lib/ui/utils";
import { AvatarNama } from "../akun/akunUi";
import { BATAS_KATA } from "../akun/useDaftarAkun";
import type { HakAkun } from "../akun/useHakAkun";
import { BingkaiDaftar } from "../BingkaiDaftar";
import { BARIS, ISI_TABEL, KEPALA, KEPALA_TABEL, NAMA_REGANG, SEL, SEL_AKSI, SEL_NAMA, TABEL } from "../tabelUi";

const KUNCI = "tanpa-akun";
const PER_HALAMAN = 25;

const ingatanDaftar = makeIngatan<DaftarHalaman<PegawaiListItemDTO>>({ maks: 1 });

interface Aksi {
  hak: HakAkun;
  onBuatkan: (pegawai: PegawaiListItemDTO) => void;
  onUbah: (pegawai: PegawaiListItemDTO) => void;
}

function BarisPegawai({ pegawai, hak, onBuatkan, onUbah }: Aksi & { pegawai: PegawaiListItemDTO }) {
  return (
    <tr className={BARIS}>
      <th scope="row" className={SEL_NAMA}>
        <div className="flex items-center gap-2.5">
          <AvatarNama nama={pegawai.namaTampil} />
          <div className="min-w-0">
            {hak.ubahPegawai ? (
              <button type="button" data-regang="" onClick={() => onUbah(pegawai)} className={NAMA_REGANG}>
                {pegawai.namaTampil}
                <span className="sr-only">, ubah data pegawai</span>
              </button>
            ) : (
              <p className="text-[13px] font-semibold text-slate-900">{pegawai.namaTampil}</p>
            )}
            <p className="text-xs text-muted-foreground tabular-nums">NIP {pegawai.nip}</p>
          </div>
        </div>
      </th>
      <td data-label="Profesi" className={SEL}>
        <p className="text-slate-900">{pegawai.profesi ?? <span className="text-muted-foreground">Belum diisi</span>}</p>
        {pegawai.spesialistik && <p className="text-[11px] text-muted-foreground">{pegawai.spesialistik}</p>}
      </td>
      <td data-label="Unit kerja" className={cn(SEL, "text-slate-700")}>
        {pegawai.unitKerja || <span className="text-muted-foreground">Belum diisi</span>}
      </td>
      <td data-label="Status pegawai" className={SEL}>
        {pegawai.statusPegawai}
      </td>
      {hak.tambahAkun && (
        <td className={cn(SEL_AKSI, "@max-3xl:self-end")}>
          <Button type="button" size="xs" variant="outline" onClick={() => onBuatkan(pegawai)} className={cn(SENTUH, "z-10 bg-white")}>
            <UserPlus aria-hidden="true" />
            Buatkan akun<span className="sr-only"> untuk {pegawai.namaTampil}</span>
          </Button>
        </td>
      )}
    </tr>
  );
}

export function DaftarTanpaAkun({ versi, ...aksi }: Aksi & { versi: number }) {
  const [kata, ubahKata] = useState("");
  const { q, cariSekarang, kurang } = useKataCari(kata, BATAS_KATA);
  const sumber = useMemo<SumberHalaman<PegawaiListItemDTO>>(
    () => ({
      kunci: q,
      sebutan: "pegawai",
      perHalaman: PER_HALAMAN,
      ambil: (halaman, signal) => listPegawai({ aktif: "true", akun: "belum", q: q || undefined, ...halaman }, signal),
      idDari: ({ id }) => id,
    }),
    [q],
  );
  const { muat, ...daftar } = useDaftarHalaman(ingatanDaftar, KUNCI, sumber);
  useSaatBerubah(versi, useCallback(() => void muat(), [muat]));

  return (
    <BingkaiDaftar
      muatan={{ ...daftar, muat, q, kata, kurang, ubahKata, cariSekarang }}
      sebutan="pegawai"
      placeholder="Nama atau NIP pegawai…"
      kosong={
        q ? (
          <SaringKosong pesan="Tidak ada pegawai tanpa akun dengan nama atau NIP ini." onReset={() => ubahKata("")} />
        ) : (
          <KosongData ikon={Users} judul="Semua pegawai sudah punya akun" deskripsi="Pegawai baru yang disimpan tanpa akun akan tampil di sini." />
        )
      }
    >
      {(baris, judul) => (
        <div className="@container">
          <table className={TABEL}>
            <caption className="sr-only">{judul}</caption>
            <thead className={KEPALA_TABEL}>
              <tr>
                {["Pegawai", "Profesi", "Unit kerja", "Status pegawai"].map((kolom) => (
                  <th key={kolom} scope="col" className={KEPALA}>
                    {kolom}
                  </th>
                ))}
                {aksi.hak.tambahAkun && (
                  <th scope="col" className={KEPALA}>
                    <span className="sr-only">Aksi</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className={ISI_TABEL}>
              {baris.map((pegawai) => (
                <BarisPegawai key={pegawai.id} pegawai={pegawai} {...aksi} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </BingkaiDaftar>
  );
}
