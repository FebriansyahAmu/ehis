import { MapPin, Plus } from "lucide-react";
import { KosongData } from "@/components/bpjs/shared/daftarUi";
import { Button } from "@/components/ui/button";
import { useDialog } from "@/hooks/useDialog";
import { hapusLoket, hapusPos } from "@/lib/api/antrean/pengaturan";
import { peringatanLoket } from "@/lib/antrean/pengaturan/pengaturan";
import { terbaru } from "@/lib/core/daftar";
import type { LayananLoket } from "@/lib/schemas/antrean/nilai";
import type { LoketDTO, PosDTO } from "@/lib/schemas/antrean/pengaturan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { Catatan, DialogKonfirmasi, SENTUH, TOMBOL_UTAMA } from "../shared/antreanUi";
import { KartuPos } from "./KartuPos";
import { PosBaruDialog } from "./PosBaruDialog";
import type { PropsPengaturan } from "./usePengaturan";

const TEMPAT_TUTUP: Record<LayananLoket, string> = {
  Admisi: "dari Antrean list",
  Farmasi: "dari tab Antrean di Farmasi",
};

interface Hapus {
  pos: PosDTO;
  loket?: LoketDTO;
}

function teksHapus({ pos, loket }: Hapus) {
  if (!loket) {
    const isi =
      pos.layanan === "Farmasi"
        ? "Nomor farmasi tetap terbit dan bisa dipanggil dari pos farmasi lain bila ada."
        : "Poli yang dilayani pos ini perlu dipindahkan ke pos lain.";
    return { judul: `Hapus ${pos.nama}?`, isi };
  }
  return {
    judul: `Hapus ${loket.nama}?`,
    isi: `Petugas tidak bisa lagi membuka loket ini di ${pos.nama}${loket.huruf ? `, dan huruf ${loket.huruf} bisa dipakai loket lain` : ""}.`,
  };
}

export function PosLoketTab({ onAturPoli, ...bersama }: PropsPengaturan & { onAturPoli: () => void }) {
  const { data, kirim, boleh } = bersama;
  const { pos, depo } = data;
  const baru = useDialog<true>();
  const hapus = useDialog<Hapus>();
  const jumlahLoket = pos.reduce((n, p) => n + p.loket.length, 0);
  const peringatan = pos.length > 0 ? peringatanLoket(pos, depo) : [];
  const konfirmasi = hapus.isi && teksHapus(hapus.isi);

  function mintaHapusPos(p: PosDTO) {
    if (p.loket.length > 0) toast.info("Pos ini masih punya loket", `Hapus ${p.loket.length} loketnya dahulu.`);
    else hapus.tampilkan({ pos: p });
  }

  function mintaHapusLoket(p: PosDTO, loket: LoketDTO) {
    const sesi = data.sesi.find((s) => s.loket.id === loket.id);
    if (sesi) toast.info(`${loket.nama} masih dibuka ${sesi.petugas}`, `Tutup loketnya dahulu ${TEMPAT_TUTUP[p.layanan]}.`);
    else hapus.tampilkan({ pos: p, loket });
  }

  async function jalankanHapus({ pos: p, loket }: Hapus) {
    const galat = await kirim((kini) => {
      const segar = terbaru(kini.pos, p);
      return loket ? hapusLoket(loket.id, terbaru(segar.loket, loket).version) : hapusPos(p.id, segar.version);
    });
    const nama = loket?.nama ?? p.nama;
    if (galat) toast.error(`${nama} belum dihapus`, galat);
    else toast.success(`${nama} dihapus`);
  }

  const tombolTambah = boleh.buat && (
    <Button size="xs" className={cn(SENTUH, TOMBOL_UTAMA)} onClick={() => baru.tampilkan(true)}>
      <Plus aria-hidden="true" />
      Tambah pos
    </Button>
  );

  return (
    <div className="@container flex flex-col gap-3">
      {pos.length === 0 ? (
        <KosongData
          ikon={MapPin}
          judul="Belum ada pos antrean"
          deskripsi="Pos adalah tempat pendaftaran atau farmasi berisi satu atau beberapa loket. Anjungan memerlukan minimal satu loket untuk menerbitkan nomor."
        >
          {tombolTambah}
        </KosongData>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <p className="min-w-0 flex-1 basis-48 text-xs text-muted-foreground tabular-nums">
              {pos.length} pos dengan {jumlahLoket} loket. Tiap loket pendaftaran punya huruf nomor struk sendiri.
            </p>
            {tombolTambah}
          </div>
          {peringatan.map((p) => (
            <Catatan key={p} nada="amber">
              {p}
            </Catatan>
          ))}
          <ul className="grid grid-cols-1 items-start gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
            {pos.map((p) => (
              <li key={p.id}>
                <KartuPos
                  pos={p}
                  {...bersama}
                  onAturPoli={onAturPoli}
                  onHapusPos={() => mintaHapusPos(p)}
                  onHapusLoket={(loket) => mintaHapusLoket(p, loket)}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      {baru.isi && (
        <PosBaruDialog key={baru.ke} buka={baru.buka} onBuka={baru.setBuka} poli={data.poli} kirim={kirim} />
      )}
      {konfirmasi && (
        <DialogKonfirmasi
          open={hapus.buka}
          onOpenChange={hapus.setBuka}
          judul={konfirmasi.judul}
          deskripsi={konfirmasi.isi}
          aksi="Hapus"
          bahaya
          onSetuju={() => hapus.isi && void jalankanHapus(hapus.isi)}
        />
      )}
    </div>
  );
}
