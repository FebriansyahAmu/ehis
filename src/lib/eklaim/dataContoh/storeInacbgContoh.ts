// Store data contoh — langkah INA-CBG (C-A09 import · C-A10 koding · C-A07 grouping sistem inacbg ·
// C-A11 final/re-edit). Meniru BFF /api/v1/eklaim/klaim/:id/inacbg/* di memori browser; galat dilempar
// sebagai ApiError dengan kode E-Klaim yang sama dengan server (C-E1).
// • Import (idrg_to_inacbg_import) menyalin koding iDRG final; kode IM yang tidak dikenal INA-CBG ditandai
//   `imTidakBerlaku` + galat E2101 — import tetap berhasil, koder mengganti kodenya.
// • Simpan koding boleh menyisakan kode IM (pekerjaan bisa dicicil); grouping ditolak E2101 sampai habis.
// • Koding berubah sesudah grouping → hasil gugur, tahap kembali InacbgKoding (pola sama dengan iDRG).
// • Final INA-CBG ditolak bila CBG berawalan X, special CMG belum diputuskan, atau data klaim basi.

import { ApiError } from "@/lib/api/client";
import type { GroupingInput, GroupingRunDTO, KlaimDetailDTO, KlaimTahap, KodeKodingInput, KodingItemDTO, SimpanKodingInput, VersiInput } from "@/lib/schemas/eklaim/klaim";
import { grouperInacbgContoh } from "./grouperInacbgContoh";
import { referensiInacbg, referensiKode } from "./referensiKodeContoh";
import { KODER_SESI, catat, cekVersi, getKlaimContoh, nomorItemBaru } from "./storeContoh";

const BISA_KODING: readonly KlaimTahap[] = ["InacbgKoding", "InacbgGrouped"];
const LOGIKA = "INA-CBG 5.10";

function tolakTahap(k: KlaimDetailDTO): never {
  if (k.tahap === "Final" || k.tahap === "Terkirim") {
    throw new ApiError("E2009", "Klaim sudah final — buka final klaim dulu untuk mengubah INA-CBG", 409);
  }
  if (k.tahap === "InacbgFinal") throw new ApiError("E2009", "INA-CBG sudah final — re-edit INA-CBG dulu", 409);
  throw new ApiError("CONFLICT", "Koding belum ada di INA-CBG — final iDRG lalu import ke INA-CBG dulu", 409);
}

const kodingInacbg = (k: KlaimDetailDTO, jenis: "dx" | "px") =>
  k.koding.filter((i) => i.sistem === "inacbg" && i.jenis === jenis).sort((a, b) => a.urutan - b.urutan);

const tandaKoding = (items: Pick<KodingItemDTO, "jenis" | "kode" | "jumlah">[]) => items.map((i) => `${i.jenis}:${i.kode}+${i.jumlah}`).join("#");

/** Perbarui galat E2101 dari kode IM yang tersisa (hilang sendiri bila semua sudah diganti). */
function segarkanGalatIm(k: KlaimDetailDTO, method: string, at: string) {
  const sisa = k.koding.filter((i) => i.sistem === "inacbg" && i.imTidakBerlaku).map((i) => i.kode);
  if (sisa.length > 0) {
    k.galat = { kode: "E2101", pesan: `IM tidak berlaku: ${sisa.join(", ")} tidak dikenal INA-CBG`, kelas: "koding_inacbg", method, at };
  } else if (k.galat?.kelas === "koding_inacbg") {
    k.galat = null;
  }
}

function selesai(k: KlaimDetailDTO, at: string) {
  k.koder = KODER_SESI;
  k.updatedAt = at;
  k.version += 1;
  return k;
}

/** C-A09 — import koding iDRG final ke INA-CBG (idrg_to_inacbg_import). */
export function importInacbgContoh(id: string, input: VersiInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (k.tahap !== "IdrgFinal") {
    if (BISA_KODING.includes(k.tahap) || k.tahap === "InacbgFinal") throw new ApiError("CONFLICT", "Koding sudah diimpor ke INA-CBG", 409);
    if (k.tahap === "Final" || k.tahap === "Terkirim") throw new ApiError("E2009", "Klaim sudah final", 409);
    throw new ApiError("E2017", "iDRG belum final — final iDRG dulu sebelum import ke INA-CBG", 422);
  }
  const at = catat(k, "idrg_to_inacbg_import", "ok");
  const salinan: KodingItemDTO[] = k.koding
    .filter((i) => i.sistem === "idrg")
    .map((i) => ({
      ...i,
      id: `${k.id}-inacbg-${i.jenis}-n${nomorItemBaru()}`,
      sistem: "inacbg",
      imTidakBerlaku: !(referensiKode(i.jenis, i.kode)?.berlakuInacbg ?? true),
      sumberKlinis: i.kode,
      oleh: KODER_SESI,
      at,
    }));
  k.koding = [...k.koding.filter((i) => i.sistem !== "inacbg"), ...salinan];
  k.inacbg = null;
  k.tahap = "InacbgKoding";
  segarkanGalatIm(k, "idrg_to_inacbg_import", at);
  return selesai(k, at);
}

/** C-A10 — simpan koding INA-CBG (inacbg_diagnosa_set + inacbg_procedure_set). */
export function simpanKodingInacbgContoh(id: string, input: SimpanKodingInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (!BISA_KODING.includes(k.tahap)) tolakTahap(k);

  const periksa = (jenis: "dx" | "px", daftar: KodeKodingInput[]) =>
    daftar.map((d) => {
      const inacbg = referensiInacbg(jenis, d.kode);
      // Kode IM hasil import boleh tetap tersimpan (ditandai) — selain itu harus kode INA-CBG.
      const ref = inacbg ?? referensiKode(jenis, d.kode);
      if (!ref) throw new ApiError("VALIDATION_ERROR", `Kode ${d.kode} tidak ada di ${jenis === "dx" ? "ICD-10 2010" : "ICD-9-CM 2010"}`, 422);
      const jumlah = jenis === "dx" ? 1 : Math.trunc(d.jumlah);
      if (!(jumlah >= 1 && jumlah <= 99)) throw new ApiError("VALIDATION_ERROR", `Jumlah prosedur ${d.kode} harus 1–99`, 422);
      return { kode: ref.kode, deskripsi: ref.deskripsi, jumlah, im: inacbg === null, sumber: d.sumberKlinis };
    });
  const dx = periksa("dx", input.diagnosa);
  const px = periksa("px", input.prosedur);
  const ganda = dx.find((d, i) => dx.findIndex((x) => x.kode === d.kode) !== i);
  if (ganda) throw new ApiError("VALIDATION_ERROR", `Diagnosa ${ganda.kode} tercatat dua kali`, 422);

  const at = new Date().toISOString();
  const lama = [...kodingInacbg(k, "dx"), ...kodingInacbg(k, "px")];
  const baris = (jenis: "dx" | "px", daftar: typeof dx): KodingItemDTO[] =>
    daftar.map((d, i) => {
      const kembar = daftar.filter((x) => x.kode === d.kode);
      const sebelumnya = lama.find((l) => l.jenis === jenis && l.kode === d.kode);
      return {
        id: `${k.id}-inacbg-${jenis}-n${nomorItemBaru()}`,
        sistem: "inacbg",
        jenis,
        urutan: i + 1,
        kode: d.kode,
        deskripsi: d.deskripsi,
        jumlah: d.jumlah,
        grupSetting: kembar.length > 1 ? daftar.slice(0, i + 1).filter((x) => x.kode === d.kode).length : null,
        imTidakBerlaku: d.im,
        sumberKlinis: d.sumber,
        oleh: sebelumnya?.oleh ?? KODER_SESI,
        at: sebelumnya?.at ?? at,
      };
    });
  const baru = [...baris("dx", dx), ...baris("px", px)];
  const berubah = tandaKoding(lama) !== tandaKoding(baru);

  k.koding = [...k.koding.filter((i) => i.sistem !== "inacbg"), ...baru];
  catat(k, "inacbg_diagnosa_set", "ok");
  catat(k, "inacbg_procedure_set", "ok");
  if (berubah && k.tahap === "InacbgGrouped") {
    k.tahap = "InacbgKoding";
    k.inacbg = null;
    if (k.galat?.kelas === "grouping") k.galat = null;
  }
  segarkanGalatIm(k, "inacbg_diagnosa_set", at);
  return selesai(k, at);
}

const runInacbg = (k: KlaimDetailDTO) => k.grouping.filter((r) => r.sistem === "inacbg");
const stage1Inacbg = (k: KlaimDetailDTO) => runInacbg(k).filter((r) => r.stage === 1).at(-1) ?? null;

function specialCmgMenunggu(k: KlaimDetailDTO): boolean {
  const akhir = runInacbg(k).at(-1);
  return k.inacbg !== null && akhir?.stage === 1 && akhir.opsi.length > 0;
}

/** C-A07 (sistem inacbg) — grouping stage 1 / stage 2 (special CMG; kosong = tolak semua). */
export function groupingInacbgContoh(id: string, input: GroupingInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (!BISA_KODING.includes(k.tahap)) tolakTahap(k);
  const dx = kodingInacbg(k, "dx");
  const px = kodingInacbg(k, "px");
  if (dx.length === 0) throw new ApiError("E2017", "Belum ada diagnosa INA-CBG — simpan koding dulu sebelum grouping", 422);
  const im = [...dx, ...px].filter((i) => i.imTidakBerlaku).map((i) => i.kode);
  if (im.length > 0) throw new ApiError("E2101", `Ganti dulu kode IM yang tidak berlaku di INA-CBG: ${im.join(", ")}`, 422);
  const at = new Date().toISOString();

  if (input.stage === 1) {
    const h = grouperInacbgContoh({
      dx: dx.map((i) => i.kode),
      px: px.map((i) => i.kode),
      gender: k.pasien.gender,
      umurTahun: k.pasien.umurTahun,
      jenisRawat: k.jenisRawat,
      kelasHak: k.kelasHak,
    });
    const run: GroupingRunDTO = { id: `${k.id}-inacbg-run-${nomorItemBaru()}`, sistem: "inacbg", stage: 1, ...h, pilihan: [], logicVersion: LOGIKA, oleh: KODER_SESI, at };
    k.grouping.push(run);
    catat(k, "grouper · inacbg · stage 1", "ok");
    k.tahap = "InacbgGrouped";
    k.inacbg = { sistem: "inacbg", kode: h.kode, deskripsi: h.deskripsi, tarif: h.tarif, final: false, valid: h.valid };
    if (!h.valid) {
      k.galat = { kode: h.kode, pesan: `Hasil INA-CBG tidak bisa di-grouping: ${h.deskripsi.replace(/^Ungroupable — /, "")}`, kelas: "grouping", method: "grouper · inacbg · stage 1", at };
    } else if (k.galat?.kelas === "grouping") {
      k.galat = null;
    }
  } else {
    const s1 = stage1Inacbg(k);
    if (!k.inacbg || !s1 || s1.opsi.length === 0) {
      throw new ApiError("CONFLICT", "Tidak ada opsi special CMG untuk dipilih — jalankan grouping stage 1 dulu", 409);
    }
    const asing = input.pilihan.find((p) => !s1.opsi.some((o) => o.kode === p));
    if (asing) throw new ApiError("VALIDATION_ERROR", `Special CMG ${asing} tidak ada di opsi hasil grouping`, 422);
    const tambah = s1.opsi.filter((o) => input.pilihan.includes(o.kode)).reduce((a, o) => a + o.tarif, 0);
    k.grouping.push({ ...s1, id: `${k.id}-inacbg-run-${nomorItemBaru()}`, stage: 2, pilihan: [...input.pilihan], tarif: s1.tarif + tambah, oleh: KODER_SESI, at });
    catat(k, "grouper · inacbg · stage 2", "ok");
    k.inacbg = { ...k.inacbg, tarif: s1.tarif + tambah };
  }
  return selesai(k, at);
}

/** C-A11 — final INA-CBG (inacbg_grouper_final). */
export function finalInacbgContoh(id: string, input: VersiInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (k.tahap !== "InacbgGrouped" || !k.inacbg) {
    if (k.tahap === "InacbgFinal" || k.tahap === "Final" || k.tahap === "Terkirim") throw new ApiError("E2009", "INA-CBG sudah final", 409);
    throw new ApiError("E2017", "Klaim belum di-grouping INA-CBG", 422);
  }
  if (!k.inacbg.valid) throw new ApiError("E2066", "Hasil INA-CBG tidak bisa di-grouping (X…) — perbaiki koding lalu grouping ulang", 422);
  if (specialCmgMenunggu(k)) throw new ApiError("VALIDATION_ERROR", "Putuskan opsi special CMG dulu (pilih atau tolak semua)", 422);
  if (k.basi.ya) throw new ApiError("CONFLICT", "Data EHIS berubah sesudah data klaim dikirim — kirim ulang data klaim dulu", 409);
  const at = catat(k, "inacbg_grouper_final", "ok");
  k.tahap = "InacbgFinal";
  k.inacbg = { ...k.inacbg, final: true };
  return selesai(k, at);
}

/** C-A11 — re-edit INA-CBG (inacbg_grouper_reedit): hasil tetap, kunci dibuka. */
export function reeditInacbgContoh(id: string, input: VersiInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (k.tahap === "Final" || k.tahap === "Terkirim") {
    throw new ApiError("E2039", "Klaim sudah final — buka final klaim dulu sebelum re-edit INA-CBG", 409);
  }
  if (k.tahap !== "InacbgFinal" || !k.inacbg) throw new ApiError("CONFLICT", "INA-CBG belum final", 409);
  const at = catat(k, "inacbg_grouper_reedit", "ok");
  k.tahap = "InacbgGrouped";
  k.inacbg = { ...k.inacbg, final: false };
  return selesai(k, at);
}
