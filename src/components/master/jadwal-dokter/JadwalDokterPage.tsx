"use client";

import { CalendarClock, Plus, RotateCcw } from "lucide-react";
import {
  DialogKonfirmasi,
  Halaman,
  KepalaHalaman,
  KerangkaHalaman,
  SENTUH,
  TOMBOL_UTAMA,
} from "@/components/antrean/shared/antreanUi";
import { useCan } from "@/components/auth/Can";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { JadwalPekan } from "@/components/shared/jadwal-dokter/JadwalPekan";
import { Button } from "@/components/ui/button";
import { useDialog } from "@/hooks/useDialog";
import { useKirim } from "@/hooks/useKirim";
import { useMuat } from "@/hooks/useMuat";
import { hapusJadwalDokter, listJadwalDokter, ubahJadwalDokter } from "@/lib/api/master/jadwalDokter";
import { namaHari } from "@/lib/antrean/aturan/hari";
import { gantiSatu, terbaru } from "@/lib/core/daftar";
import { gantiSesi } from "@/lib/master/jadwalDokter/isianSesi";
import type { JadwalDokterDTO, JadwalSlotDTO, StatusJadwal } from "@/lib/schemas/master/jadwalDokter";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { JadwalBaruDialog } from "./JadwalBaruDialog";
import { MenuJadwal } from "./MenuJadwal";
import { SesiDialog } from "./SesiDialog";

interface SesiDibuka {
  jadwal: JadwalDokterDTO;
  slot?: JadwalSlotDTO;
  hari?: number;
}

interface Hapus {
  jadwal: JadwalDokterDTO;
  slot?: JadwalSlotDTO;
}

const muatSemua = (signal: AbortSignal) => listJadwalDokter({}, signal);

function teksHapus({ jadwal, slot }: Hapus) {
  const pemilik = `${jadwal.dokter.nama} di ${jadwal.poli.nama}`;
  if (!slot) {
    return {
      judul: "Hapus jadwal ini?",
      isi: `Jadwal ${pemilik} dan ${jadwal.slots.length} sesinya dihapus. Untuk libur sementara, ubah statusnya menjadi Cuti.`,
      aksi: "Hapus jadwal",
    };
  }
  return {
    judul: "Hapus sesi ini?",
    isi: `Sesi ${namaHari(slot.hari)} ${slot.jamMulai}–${slot.jamSelesai} milik ${pemilik} tidak lagi ditawarkan ke pasien. Nomor yang sudah terbit tetap berlaku.`,
    aksi: "Hapus sesi",
  };
}

export function JadwalDokterPage({ awal }: { awal: JadwalDokterDTO[] | null }) {
  const can = useCan();
  const boleh = {
    buat: can("master.dokter", "create"),
    ubah: can("master.dokter", "update"),
    hapus: can("master.dokter", "delete"),
  };
  const muatan = useMuat(muatSemua, awal);
  const { tampil, sibuk, kirim } = useKirim(muatan);
  const baru = useDialog<true>();
  const sesi = useDialog<SesiDibuka>();
  const hapus = useDialog<Hapus>();

  async function gantiStatus(jadwal: JadwalDokterDTO, status: StatusJadwal) {
    const galat = await kirim(
      (kini) => ubahJadwalDokter(jadwal.id, { expectedVersion: terbaru(kini, jadwal).version, status }),
      (lama) => gantiSatu(lama, jadwal.id, { status }),
    );
    if (galat) toast.error("Status jadwal belum berubah", galat);
  }

  async function jalankanHapus({ jadwal, slot }: Hapus) {
    const galat = await kirim((kini) => {
      const { slots, version } = terbaru(kini, jadwal);
      if (!slot) return hapusJadwalDokter(jadwal.id, version);
      return ubahJadwalDokter(jadwal.id, { expectedVersion: version, slots: gantiSesi(slots, [], slot.id) });
    });
    if (galat) toast.error(slot ? "Sesi belum dihapus" : "Jadwal belum dihapus", galat);
    else toast.success(slot ? "Sesi praktik dihapus" : "Jadwal dokter dihapus", jadwal.dokter.nama);
  }

  if (tampil === null && muatan.galat === null) return <KerangkaHalaman />;

  const tombolTambah = boleh.buat && (
    <Button size="xs" className={cn(SENTUH, TOMBOL_UTAMA)} onClick={() => baru.tampilkan(true)}>
      <Plus aria-hidden="true" />
      Tambah jadwal
    </Button>
  );
  const konfirmasi = hapus.isi && teksHapus(hapus.isi);

  return (
    <Halaman>
      <KepalaHalaman
        ikon={CalendarClock}
        judul="Jadwal Dokter"
        deskripsi="Hari, jam, dan kuota praktik dokter di tiap poliklinik"
      >
        <Button
          variant="ghost"
          size="xs"
          className={SENTUH}
          disabled={muatan.memuat || sibuk}
          onClick={() => void muatan.muat()}
        >
          <RotateCcw aria-hidden="true" />
          Muat ulang
        </Button>
        {tombolTambah}
      </KepalaHalaman>

      {muatan.galat && (
        <GalatSederhana judul="Jadwal belum termuat" pesan={muatan.galat} onUlang={() => void muatan.muat()} />
      )}
      {tampil && (
        <JadwalPekan
          jadwal={tampil}
          kosong={tombolTambah}
          aksi={
            boleh.ubah
              ? {
                  onTambah: (jadwal, hari) => sesi.tampilkan({ jadwal, hari }),
                  onUbah: (jadwal, slot) => sesi.tampilkan({ jadwal, slot }),
                }
              : undefined
          }
          menu={
            boleh.ubah || boleh.hapus
              ? (jadwal) => (
                  <MenuJadwal
                    jadwal={jadwal}
                    onTambah={boleh.ubah ? () => sesi.tampilkan({ jadwal }) : undefined}
                    onStatus={boleh.ubah ? (status) => void gantiStatus(jadwal, status) : undefined}
                    onHapus={boleh.hapus ? () => hapus.tampilkan({ jadwal }) : undefined}
                  />
                )
              : undefined
          }
        />
      )}

      {baru.isi && (
        <JadwalBaruDialog key={`baru-${baru.ke}`} buka={baru.buka} onBuka={baru.setBuka} semua={tampil ?? []} kirim={kirim} />
      )}
      {sesi.isi && (
        <SesiDialog
          key={`sesi-${sesi.ke}`}
          buka={sesi.buka}
          onBuka={sesi.setBuka}
          jadwal={terbaru(tampil ?? [], sesi.isi.jadwal)}
          slot={sesi.isi.slot}
          hari={sesi.isi.hari}
          semua={tampil ?? []}
          kirim={kirim}
          onHapus={() => {
            sesi.setBuka(false);
            if (sesi.isi) hapus.tampilkan(sesi.isi);
          }}
        />
      )}
      {hapus.isi && konfirmasi && (
        <DialogKonfirmasi
          open={hapus.buka}
          onOpenChange={hapus.setBuka}
          judul={konfirmasi.judul}
          deskripsi={konfirmasi.isi}
          aksi={konfirmasi.aksi}
          bahaya
          onSetuju={() => hapus.isi && void jalankanHapus(hapus.isi)}
        />
      )}
    </Halaman>
  );
}
