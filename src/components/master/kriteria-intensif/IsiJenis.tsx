import { useState } from "react";
import { useCan } from "@/components/auth/Can";
import { gantiParamUrl, useParamUrl } from "@/hooks/useParamUrl";
import type { Arah, IsiKriteria, Kriteria } from "@/lib/intensif/kriteria/kriteria";
import { LABEL_KELAS } from "@/lib/ruangan/jenisRuangan";
import type { KriteriaIntensifDTO, KriteriaJenisDTO } from "@/lib/schemas/master/kriteriaIntensif";
import { toast } from "@/lib/ui/toastStore";
import { DaftarKriteria } from "./DaftarKriteria";
import { DialogBerlakukan } from "./DialogBerlakukan";
import { DialogHapus } from "./DialogHapus";
import { DialogKriteria } from "./DialogKriteria";
import { KartuVersi } from "./KartuVersi";
import { MulaiDraf } from "./MulaiDraf";
import { RiwayatVersi } from "./RiwayatVersi";
import type { AksiKriteria } from "./useKriteriaIntensif";

type Dialog =
  | { jenis: "kriteria"; arah: Arah; kriteria: Kriteria | null }
  | { jenis: "hapus-kriteria"; arah: Arah; kriteria: Kriteria }
  | { jenis: "hapus-draf" | "berlakukan" | "riwayat" };

const gantiArah = (isi: IsiKriteria, arah: Arah, ubah: (daftar: Kriteria[]) => Kriteria[]): IsiKriteria =>
  arah === "Masuk" ? { ...isi, masuk: ubah(isi.masuk) } : { ...isi, keluar: ubah(isi.keluar) };

const pasang = (daftar: readonly Kriteria[], baru: Kriteria): Kriteria[] =>
  daftar.some((k) => k.id === baru.id) ? daftar.map((k) => (k.id === baru.id ? baru : k)) : [...daftar, baru];

export function IsiJenis({ kriteria, aksi }: { kriteria: KriteriaJenisDTO; aksi: AksiKriteria }) {
  const { jenis, draf, berlaku } = kriteria;
  const can = useCan();
  const [lihat] = useParamUrl("lihat");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const nama = LABEL_KELAS[jenis];
  const izin = {
    buat: can("master.skala", "create"),
    ubah: can("master.skala", "update"),
    hapus: can("master.skala", "delete"),
  };
  const tampil: KriteriaIntensifDTO | null = lihat === "draf" ? draf ?? berlaku : berlaku ?? draf;
  const lihatVersi = (status: string) => gantiParamUrl({ lihat: status === "Draf" ? "draf" : null });

  async function buatDraf(dari: Parameters<AksiKriteria["buatDraf"]>[1]) {
    await aksi.buatDraf(jenis, dari);
    lihatVersi("Draf");
    toast.success("Draf dibuat", `Kriteria ${nama} bisa diubah sebelum diberlakukan`);
  }

  if (!tampil) return <MulaiDraf jenis={jenis} bolehBuat={izin.buat} onMulai={buatDraf} />;
  const bisaDiubah = tampil.status === "Draf" && izin.ubah;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <KartuVersi
        tampil={tampil}
        kriteria={kriteria}
        izin={izin}
        onLihat={lihatVersi}
        onUbah={() => buatDraf("berlaku")}
        onBerlakukan={() => setDialog({ jenis: "berlakukan" })}
        onHapusDraf={() => setDialog({ jenis: "hapus-draf" })}
        onRiwayat={() => setDialog({ jenis: "riwayat" })}
      />
      <DaftarKriteria
        isi={tampil}
        ubah={bisaDiubah ? {
          tambah: (arah) => setDialog({ jenis: "kriteria", arah, kriteria: null }),
          ubah: (arah, k) => setDialog({ jenis: "kriteria", arah, kriteria: k }),
          hapus: (arah, k) => setDialog({ jenis: "hapus-kriteria", arah, kriteria: k }),
        } : undefined}
      />

      {dialog?.jenis === "kriteria" && draf && (
        <DialogKriteria
          ruangan={nama}
          arah={dialog.arah}
          kriteria={dialog.kriteria}
          onSimpan={(baru) => aksi.simpanDraf(draf, gantiArah(draf, dialog.arah, (daftar) => pasang(daftar, baru)))}
          onTutup={() => setDialog(null)}
        />
      )}
      {dialog?.jenis === "hapus-kriteria" && draf && (
        <DialogHapus
          judul="Hapus kriteria ini?"
          deskripsi={dialog.kriteria.teks}
          aksi="Hapus kriteria"
          onHapus={() => aksi.simpanDraf(draf, gantiArah(draf, dialog.arah, (daftar) => daftar.filter((k) => k.id !== dialog.kriteria.id)))}
          onTutup={() => setDialog(null)}
        />
      )}
      {dialog?.jenis === "hapus-draf" && draf && (
        <DialogHapus
          judul={`Hapus draf kriteria ${nama}?`}
          deskripsi={berlaku ? "Semua perubahan di draf ini hilang. Kriteria yang berlaku tidak berubah." : "Semua isinya hilang, dan rekam medis tidak punya kriteria untuk dipakai."}
          aksi="Hapus draf"
          onHapus={() => aksi.hapusDraf(draf)}
          onTutup={() => setDialog(null)}
        />
      )}
      {dialog?.jenis === "berlakukan" && draf && (
        <DialogBerlakukan
          draf={draf}
          berlaku={berlaku}
          onBerlakukan={async (isi) => {
            await aksi.berlakukan(draf, isi);
            lihatVersi("Berlaku");
            toast.success(`Kriteria ${nama} berlaku`, "Penilaian berikutnya di rekam medis memakai versi ini");
          }}
          onTutup={() => setDialog(null)}
        />
      )}
      {dialog?.jenis === "riwayat" && <RiwayatVersi ruangan={nama} lama={kriteria.lama} onTutup={() => setDialog(null)} />}
    </div>
  );
}
