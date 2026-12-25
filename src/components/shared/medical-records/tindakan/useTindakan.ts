import { useCallback, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { kabariTersimpan } from "@/hooks/useKirimanTersimpan";
import { useKirimanMasuk } from "@/hooks/useKirimanMasuk";
import { useMuat } from "@/hooks/useMuat";
import {
  addTindakanMedis, deleteTindakanMedis, getTindakanMedis, updateTindakanMedis,
  type TindakanMedisInput,
} from "@/lib/api/tindakanMedis/tindakanMedis";
import { adalahUuid } from "@/lib/core/uuid";
import { kirimPasti, perluMuatUlang, pesanKirim } from "@/lib/draf/kirimPasti";
import { ditolakServer, lupakanPermintaan } from "@/lib/draf/kirimSekali";
import { toast } from "@/lib/ui/toastStore";
import { contohToLocal, dtoToLocal, jamMenit, type CatalogEntry, type LocalTindakan, type TindakanContoh } from "./tindakanShared";

const kunciTambah = (kunjunganId: string, tindakanId = "") => `tindakan:${kunjunganId}:${tindakanId}`;

export function useTindakan(kunjunganId: string, contoh: readonly TindakanContoh[] = []) {
  const diServer = adalahUuid(kunjunganId);
  const ambil = useCallback(
    async (signal: AbortSignal, lama: LocalTindakan[] | null) =>
      diServer ? (await getTindakanMedis(kunjunganId, signal)).map(dtoToLocal) : lama ?? [],
    [diServer, kunjunganId],
  );
  const { data, terkini, galat, muat, ganti } = useMuat<LocalTindakan[]>(ambil, diServer ? null : contoh.map(contohToLocal));
  const [pilihan, setPilihan] = useState<CatalogEntry | null>(null);
  const [menambah, setMenambah] = useState(false);
  const [galatTambah, setGalatTambah] = useState<string | null>(null);
  const [belumPasti, setBelumPasti] = useState(false);

  function pilih(entry: CatalogEntry | null) {
    setPilihan(entry);
    setGalatTambah(null);
    setBelumPasti(false);
  }

  useKirimanMasuk(
    kunciTambah(kunjunganId, pilihan?.id),
    (id) => data?.some((i) => i.id === id) ?? false,
    () => {
      kabariTersimpan(pilihan?.nama ?? "Tindakan");
      pilih(null);
    },
  );

  const pasang = (perbarui: (kini: LocalTindakan[]) => LocalTindakan[]) => ganti(perbarui(terkini.current ?? []));
  const tambahBaris = (baris: LocalTindakan) => pasang((kini) => [...kini.filter((i) => i.id !== baris.id), baris]);

  async function kirim(entry: CatalogEntry, isi: TindakanMedisInput) {
    if (menambah) return;
    setMenambah(true);
    setGalatTambah(null);
    try {
      const dto = await kirimPasti(kunciTambah(kunjunganId, entry.id), isi, (x, id) => addTindakanMedis(kunjunganId, x, id));
      pilih(null);
      if (tambahBaris(dtoToLocal(dto))) await muat();
    } catch (e) {
      setGalatTambah(pesanKirim(e));
      setBelumPasti(!ditolakServer(e));
      if (perluMuatUlang(e)) await muat();
    } finally {
      setMenambah(false);
    }
  }

  function tambah(jumlah: number, pelaksana: string) {
    if (!pilihan) return;
    if (diServer) {
      void kirim(pilihan, {
        tindakanId: pilihan.id,
        kode: pilihan.kode || undefined,
        nama: pilihan.nama,
        kategori: pilihan.masterKategori,
        jumlah,
        pelaksana: pelaksana || undefined,
      });
      return;
    }
    const { id, kode, nama, kategori, harga } = pilihan;
    tambahBaris({ id: `t-${id}`, tindakanId: id, kode, nama, kategori, harga, jumlah, waktu: jamMenit(new Date()), dilakukanOleh: pelaksana || "—" });
    pilih(null);
  }

  async function ubahSeketika(perbarui: (kini: LocalTindakan[]) => LocalTindakan[], aksi: () => Promise<unknown>, pesan: string) {
    const memutus = pasang(perbarui);
    if (!diServer) return;
    try {
      await aksi();
      if (memutus) await muat();
    } catch (e) {
      toast.error(pesan, pesanGalat(e));
      await muat();
    }
  }

  const hapus = (item: LocalTindakan) => {
    lupakanPermintaan(kunciTambah(kunjunganId, item.tindakanId));
    return ubahSeketika(
      (kini) => kini.filter((i) => i.id !== item.id),
      () => deleteTindakanMedis(kunjunganId, item.id),
      "Gagal menghapus tindakan",
    );
  };

  const ubahJumlah = (item: LocalTindakan, jumlah: number) => ubahSeketika(
    (kini) => kini.map((i) => (i.id === item.id ? { ...i, jumlah } : i)),
    () => updateTindakanMedis(kunjunganId, item.id, { jumlah }),
    "Gagal mengubah jumlah",
  );

  return { items: data, galat, muat, pilihan, pilih, menambah, galatTambah, belumPasti, tambah, hapus, ubahJumlah };
}
