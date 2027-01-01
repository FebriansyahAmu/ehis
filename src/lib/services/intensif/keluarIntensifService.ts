import type { Actor } from "@/lib/auth/actor";
import { bisaMenandatangani } from "@/lib/auth/penandaTangan";
import * as penilaianDal from "@/lib/dal/intensif/penilaianIntensifDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as rekonsiliasiDal from "@/lib/dal/rekonsiliasi/rekonsiliasiDal";
import * as resepDal from "@/lib/dal/resep/resepDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { galatIsian } from "@/lib/errors/galatIsian";
import { perluAlasanMalam, sebutBelumDiputuskan, susunSyarat } from "@/lib/intensif/keluar";
import { galatKeputusan } from "@/lib/intensif/keputusan";
import { labelHenti } from "@/lib/resep/henti";
import { ruangIntensif, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { KeluarIntensifDTO, ObatDihentikanDTO, PutuskanKeluarInput } from "@/lib/schemas/intensif/keluar";
import { resolveActorNama } from "@/lib/services/actorName";
import { ringkasResusitasi } from "@/lib/services/batasTerapi/statusBerlaku";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { mutasiService } from "@/lib/services/mutasiService";
import { hentikanDalam } from "@/lib/services/resep/hentiObat";
import { rsParts } from "@/lib/time/rsTime";
import { keKeadaan, muatBahanKeluar, type BahanKeluar, type Kunjungan, type ObatBerjalan } from "./bahanKeluar";
import { kePenilaianDTO } from "./penilaianIntensifService";

type Keputusan = PutuskanKeluarInput["obat"][number];

interface Tempat {
  nama: string;
  jenis: JenisIntensif;
}

async function cariPasien(kunjunganId: string, tx?: Tx): Promise<{ kunjungan: Kunjungan; tempat: Tempat | null }> {
  const kunjungan = await penilaianDal.kunjungan(kunjunganId, tx);
  if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
  const ruangan = kunjungan.ruanganId ? await penilaianDal.ruangan(kunjungan.ruanganId, tx) : null;
  return { kunjungan, tempat: ruangan && ruangIntensif(ruangan.locationType) ? { nama: ruangan.nama, jenis: ruangan.locationType } : null };
}

const aturanPakai = ({ dosisSekali, dosis, signa, rute }: ObatBerjalan["obat"]): string =>
  [dosisSekali ?? dosis, signa, rute].filter(Boolean).join(" · ");

const daftarDihentikan = ({ keputusan }: BahanKeluar): ObatDihentikanDTO[] =>
  keputusan.flatMap((k) => k.obatList).filter((o) => o.acuanJenis === "Obat" && o.keputusan !== "Lanjut").map((o) => ({
    id: o.id, nama: o.namaObat, keputusan: o.keputusan as ObatDihentikanDTO["keputusan"], alasan: o.alasan,
  }));

async function state(kunjunganId: string, actor: Actor, kini = new Date()): Promise<KeluarIntensifDTO> {
  const [{ kunjungan, tempat }, mutasi] = await Promise.all([cariPasien(kunjunganId), mutasiService.getState(kunjunganId, actor)]);
  const bisaMemutuskan = bisaMenandatangani(actor);
  if (!tempat) {
    return { tempat: null, mutasi, resusitasi: null, penilaian: null, obat: [], alat: [], dihentikan: [], diputuskan: null, syarat: [], perluAlasanMalam: false, bisaMemutuskan };
  }
  const [bahan, resusitasi] = await Promise.all([muatBahanKeluar(kunjungan, tempat.jenis, kini), ringkasResusitasi(kunjunganId)]);
  const { obat, alat, dilanjutkan, keputusan: [terakhir], penilaian, masukAt } = bahan;
  const { pending } = mutasi;
  return {
    tempat: { ...tempat, masukAt: masukAt.toISOString() },
    mutasi,
    resusitasi,
    penilaian: penilaian && kePenilaianDTO(penilaian),
    obat: obat.map(({ obat: o, diresepkanAt }) => ({
      id: o.id, nama: o.namaObat, aturan: aturanPakai(o), isHAM: o.isHAM, diresepkanAt: diresepkanAt.toISOString(), dilanjutkan: dilanjutkan.has(o.id),
    })),
    alat: alat.map(({ sejakAt, ...a }) => ({ ...a, sejakAt: sejakAt.toISOString(), dilanjutkan: dilanjutkan.has(a.id) })),
    dihentikan: daftarDihentikan(bahan),
    diputuskan: terakhir ? { pada: terakhir.createdAt.toISOString(), oleh: terakhir.petugas, catatan: terakhir.catatan } : null,
    syarat: susunSyarat(keKeadaan(bahan, pending), kini),
    perluAlasanMalam: pending !== null && perluAlasanMalam(pending.dari.kelas, pending.ke.kelas, rsParts(kini).hour),
    bisaMemutuskan,
  };
}

function pastikanSesuaiDaftar({ obat, alat }: BahanKeluar, input: PutuskanKeluarInput): void {
  const dikirim = new Set([...input.obat, ...input.alat].map(({ id }) => id));
  const berjalan = [...obat.map(({ obat: { id, namaObat } }) => ({ id, nama: namaObat })), ...alat];
  const terlewat = berjalan.filter(({ id }) => !dikirim.has(id)).map(({ nama }) => nama);
  if (terlewat.length > 0) throw Errors.conflict(`Daftarnya baru saja berubah: ${sebutBelumDiputuskan(terlewat)}. Muat ulang, lalu periksa lagi.`);
  if (dikirim.size > berjalan.length) throw Errors.conflict("Daftarnya baru saja berubah: ada obat atau infus yang sudah dihentikan. Muat ulang, lalu periksa lagi.");
}

const tulisAlasan = ({ keputusan, alasan, catatan }: Keputusan): string | null =>
  [keputusan === "Stop" && labelHenti(alasan), catatan].filter(Boolean).join(". ") || null;

async function hentikan({ resepId, obat }: ObatBerjalan, { keputusan, alasan, catatan }: Keputusan, kunjunganId: string, dokter: string, actor: Actor, kini: Date, tx: Tx) {
  const resep = await resepDal.kunci(resepId, kunjunganId, tx);
  const terkini = resep?.items.find((i) => i.id === obat.id);
  if (!resep || !terkini) throw Errors.conflict("Resepnya baru saja berubah. Muat ulang, lalu periksa lagi.");
  const pemberi = { sumber: "Langsung", dokter, dokterPegawaiId: actor.pegawaiId, pencatat: dokter } as const;
  await hentikanDalam(tx, resep, terkini, { alasan: keputusan === "Tunda" ? "Ditunda" : alasan ?? "Lainnya", catatan: catatan || undefined }, pemberi, actor, kini);
}

async function catat(kunjunganId: string, input: PutuskanKeluarInput, actor: Actor, permintaanId: string | undefined, kini: Date) {
  const dokter = await resolveActorNama(actor);
  return transaction(async (tx) => {
    await kunjunganDal.kunci(kunjunganId, tx);
    const { kunjungan, tempat } = await cariPasien(kunjunganId, tx);
    if (!tempat || kunjungan.status !== "InService") throw Errors.forbiddenState("Pasien ini tidak sedang dirawat di ruangan intensif");
    const bahan = await muatBahanKeluar(kunjungan, tempat.jenis, kini, tx);
    pastikanSesuaiDaftar(bahan, input);

    const keputusan = new Map(input.obat.map((k) => [k.id, k]));
    const diputuskan = bahan.obat.flatMap((baris) => {
      const milik = keputusan.get(baris.obat.id);
      return milik ? [{ baris, milik }] : [];
    });
    for (const { baris, milik } of diputuskan.toSorted((a, b) => a.baris.resepId.localeCompare(b.baris.resepId))) {
      if (milik.keputusan !== "Lanjut") await hentikan(baris, milik, kunjunganId, dokter, actor, kini, tx);
    }

    return rekonsiliasiDal.create({
      id: permintaanId,
      kunjunganId,
      fase: "transfer",
      selesai: true,
      catatan: input.catatan || null,
      waktu: kini,
      petugas: dokter,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
      obatList: [
        ...diputuskan.map(({ baris: { obat }, milik }) => ({
          namaObat: obat.namaObat, dosis: obat.dosisSekali ?? obat.dosis, rute: obat.rute, frekuensi: obat.signa, sumber: "Resep rawat inap",
          keputusan: milik.keputusan, alasan: tulisAlasan(milik), isHAM: obat.isHAM, acuan: { jenis: "Obat", id: obat.id } as const,
        })),
        ...bahan.alat.map(({ jenis, id, nama }) => ({ namaObat: nama, sumber: "Infus dan alat", keputusan: "Lanjut", isHAM: false, acuan: { jenis, id } })),
      ],
    }, tx);
  });
}

async function putuskan(kunjunganId: string, input: PutuskanKeluarInput, actor: Actor, permintaanId?: string, kini = new Date()): Promise<KeluarIntensifDTO> {
  if (!bisaMenandatangani(actor)) throw Errors.forbidden("Obat, infus, dan alat hanya bisa diputuskan oleh dokter");
  const salah = Object.fromEntries(input.obat.flatMap((k) => {
    const galat = galatKeputusan(k);
    return galat ? [[k.id, galat]] : [];
  }));
  if (Object.keys(salah).length > 0) throw galatIsian(salah);
  await simpanKiriman(
    () => catat(kunjunganId, input, actor, permintaanId, kini),
    () => kirimanMilik(permintaanId, actor, async (id) => {
      const tersimpan = await rekonsiliasiDal.findById(id);
      return tersimpan?.kunjunganId === kunjunganId ? tersimpan : null;
    }),
  );
  return state(kunjunganId, actor);
}

export const keluarIntensifService = { state, putuskan };
