import { useCallback, useEffect, useMemo, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { ApiError } from "@/lib/api/client";
import { galatMedan } from "@/lib/api/galatMedan";
import * as ruanganApi from "@/lib/api/ruangan";
import { useDrafSejenis } from "@/lib/draf/simpananDraf";
import { DRAF_NODE, belumTersimpan, pilahDraf, sebutNode } from "@/lib/master/ruangan/drafNode";
import { nodeBaru, type JenisNodeBaru } from "@/lib/master/ruangan/nodeBaru";
import { toast } from "@/lib/ui/toastStore";
import { getNodeById, getRSRoot, isRSRoot, type AnyNode } from "./ruanganShared";

const BENTROK = "CONFLICT_VERSION";
const POHON_BASI = [BENTROK, "CONFLICT", "NOT_FOUND", "FORBIDDEN_STATE"];

const pesanKirim = (e: unknown): string => Object.values(galatMedan(e))[0] ?? pesanGalat(e);

const kirimNode = (node: AnyNode): Promise<AnyNode> => {
  if (node.type === "Organization") return belumTersimpan(node) ? ruanganApi.createUnit(node) : ruanganApi.updateUnit(node);
  return belumTersimpan(node) ? ruanganApi.createRuangan(node) : ruanganApi.updateRuangan(node);
};

export function useRuangan(awal: AnyNode[]) {
  const [tersimpan, setTersimpan] = useState(awal);
  const [aktif, setAktif] = useState<AnyNode | null>(() => pilahDraf(awal).lanjutan[0] ?? null);
  const [tujuan, setTujuan] = useState<AnyNode | null>(null);
  const draf = useDrafSejenis([DRAF_NODE]);

  const nodes = useMemo(() => (aktif && belumTersimpan(aktif) ? [...tersimpan, aktif] : tersimpan), [tersimpan, aktif]);
  const root = getRSRoot(tersimpan);
  const terpilih = (aktif && getNodeById(nodes, aktif.id)) ?? root ?? null;
  const berdraf = draf.find((d) => d.subjek === terpilih?.id)?.subjek ?? null;

  const pasangPohon = useCallback((pohon: AnyNode[]) => {
    const { lanjutan, yatim } = pilahDraf(pohon);
    yatim.forEach(DRAF_NODE.buang);
    setTersimpan(pohon);
    if (lanjutan[0]) setAktif(lanjutan[0]);
  }, []);

  useEffect(() => {
    if (pilahDraf(awal).yatim.length > 0) ruanganApi.getTree().then(pasangPohon, () => undefined);
  }, [awal, pasangPohon]);

  async function laporGagal(judul: string, e: unknown) {
    const kode = e instanceof ApiError ? e.code : "";
    const dimuat = POHON_BASI.includes(kode) && (await ruanganApi.getTree().then(pasangPohon).then(() => true, () => false));
    if (dimuat && kode === BENTROK) toast.warning("Baru saja diubah petugas lain", "Data terbarunya sudah dimuat. Periksa lagi, lalu ulangi.");
    else toast.error(judul, pesanKirim(e));
  }

  function buka(node: AnyNode) {
    if (node.id === terpilih?.id) return;
    if (berdraf) setTujuan(node);
    else setAktif(node);
  }

  function pilih(id: string) {
    const node = getNodeById(nodes, id);
    if (node) buka(node);
  }

  function pindah() {
    if (berdraf) DRAF_NODE.buang(berdraf);
    setAktif(tujuan);
    setTujuan(null);
  }

  function tambah(jenis: JenisNodeBaru, induk: AnyNode | undefined = root) {
    if (induk?.type !== "Organization") return;
    if (belumTersimpan(induk)) {
      toast.warning("Simpan unitnya dulu", `${induk.name} belum tersimpan, jadi belum bisa diisi sub-unit atau ruangan.`);
      return;
    }
    buka(nodeBaru(jenis, induk, tersimpan));
  }

  function batalTambah(node: AnyNode) {
    DRAF_NODE.buang(node.id);
    setAktif(node.parentId ? getNodeById(tersimpan, node.parentId) ?? null : null);
  }

  async function kirim(node: AnyNode): Promise<AnyNode> {
    try {
      const hasil = await kirimNode(node);
      toast.success(belumTersimpan(node) ? `${sebutNode(node)} dibuat` : "Perubahan disimpan", hasil.name);
      return hasil;
    } catch (e) {
      await laporGagal("Gagal menyimpan", e);
      throw e;
    }
  }

  function terapkan(asal: AnyNode, hasil: AnyNode) {
    if (asal.id !== hasil.id) DRAF_NODE.buang(asal.id);
    setTersimpan((lama) => (getNodeById(lama, hasil.id) ? lama.map((n) => (n.id === hasil.id ? hasil : n)) : [...lama, hasil]));
    setAktif((kini) => (kini?.id === asal.id ? hasil : kini));
    setTujuan(null);
  }

  async function hapus(node: AnyNode): Promise<void> {
    if (isRSRoot(node) || node.version === undefined) return;
    try {
      if (node.type === "Organization") await ruanganApi.deleteUnit(node.id, node.version);
      else await ruanganApi.deleteRuangan(node.id, node.version);
      DRAF_NODE.buang(node.id);
      setTersimpan((lama) => lama.filter((n) => n.id !== node.id));
      setAktif(node.parentId ? getNodeById(tersimpan, node.parentId) ?? null : null);
      toast.success(`${sebutNode(node)} dihapus`, node.name);
    } catch (e) {
      await laporGagal("Gagal menghapus", e);
    }
  }

  return {
    nodes, tersimpan, terpilih, berdraf,
    tujuan: berdraf ? tujuan : null,
    pilih, tambah, batalTambah, pindah, tetap: () => setTujuan(null), kirim, terapkan, hapus,
  };
}
