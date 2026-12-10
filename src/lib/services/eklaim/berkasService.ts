import "server-only";

/**
 * Berkas klaim — C-A26 (tabel C-S09). Berkas pendukung klaim di ruang kerja: ditarik dari RME (termasuk SEP), PDF klaim
 * E-Klaim, atau diunggah pengguna. Data internal RS — belum dikirim ke E-Klaim (`file_upload` = EG-22 menyusul).
 *
 * Aturan:
 * • Tarik dari RME: server menyusun PDF dari data TERKINI (dokumenKlaim.ts). Satu berkas tarikan hidup per jenis;
 *   tarik ulang mengganti isi (versi naik), keterangan dipertahankan. Sidik isi (`sumber_hash`, tanpa waktu cetak)
 *   dibandingkan dengan data kini → "Berubah di RME" bila rekam medis berubah sesudah ditarik.
 * • PDF klaim E-Klaim: hanya klaim Final/Terkirim (reuse cetakKlaim — kunci SEP + audit `claim_print`). Sidik =
 *   waktu final; final ulang sesudah ditarik → ditandai berubah.
 * • Unggah: PDF/JPG/PNG ≤ 10 MB, jenis dikenali dari BYTE AWAL (bukan nama/Content-Type kiriman klien).
 * • Isi disimpan terenkripsi AES-256-GCM terpisah dari metadata; SHA-256 isi asli diperiksa saat dibuka.
 * • Klaim terkirim: berkas tidak bisa dihapus (bukti pendukung yang sudah diajukan); tambah/ubah keterangan tetap boleh.
 * • Pesan galat berbahasa pengguna — tidak membocorkan detail teknis.
 */

import { createHash } from "node:crypto";
import type { Actor } from "@/lib/auth/actor";
import { decryptBytes, encryptBytes } from "@/lib/crypto/pii";
import { transaction } from "@/lib/db/prisma";
import * as berkasDal from "@/lib/dal/eklaim/berkasDal";
import * as sumberDok from "@/lib/dal/eklaim/dokumenSumberDal";
import { AppError, Errors } from "@/lib/errors/appError";
import { buatPdf, type KopPdf } from "@/lib/pdf/pdfSederhana";
import {
  BATAS_UKURAN_BERKAS,
  JENIS_TARIK,
  type BerkasDTO,
  type BerkasKlaimDTO,
  type JenisBerkas,
  type JenisTarik,
  type SumberDokumenDTO,
  type TarikSemuaHasilDTO,
  type UbahBerkasInput,
} from "@/lib/schemas/eklaim/berkas";
import { UnggahBerkasSchema } from "@/lib/schemas/eklaim/berkasInput";
import { billingInvoiceService } from "@/lib/services/billing/billingInvoiceService";
import { rsProfilService } from "@/lib/services/master/rsProfilService";
import { resolveActorNama } from "@/lib/services/actorName";
import { rsTimeZone } from "@/lib/time/rsTime";
import { mimeDariIsi, namaBerkasAman } from "./berkasIsi";
import { cetakKlaim } from "./cetakKlaimService";
import {
  pilihResume,
  susunCppt,
  susunLab,
  susunRad,
  susunResume,
  susunSep,
  susunTagihan,
  susunTriase,
  type FormatDok,
  type HasilSusun,
  type IdentitasDok,
  type IsiDok,
  type TagihanSumber,
} from "./dokumenKlaim";
import { dpjpDari, idsAnggota, masukDari, muatKonteks, pasienDari, pulangDari, type Episode, type KonteksEpisode } from "./episodeService";
import { tahapDari } from "./klaimMapper";
import { episodeKlaim, muatKlaim } from "./klaimService";
import { sudahFinalKlaim } from "./langkahKlaim";

type KlaimRow = Awaited<ReturnType<typeof muatKlaim>>;
type BarisBerkas = Awaited<ReturnType<typeof berkasDal.listByKlaim>>[number];

/** Hasil penyusunan satu jenis + sidik isinya (null = tidak tersedia). */
type Susunan = HasilSusun & { sidik: string | null };

const NAMA_BERKAS: Record<JenisTarik, string> = {
  sep: "sep",
  resume_medis: "resume-medis",
  laboratorium: "hasil-laboratorium",
  radiologi: "hasil-radiologi",
  cppt: "cppt",
  triase: "triase-igd",
  tagihan: "rincian-tagihan",
  klaim_eklaim: "klaim",
};

// ── Format & identitas ──────────────────────────────────────────────────────

function formatDok(): FormatDok {
  const tz = rsTimeZone();
  const w = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: tz });
  const t = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: tz });
  const n = new Intl.NumberFormat("id-ID");
  return { waktu: (d) => w.format(d), tanggal: (d) => t.format(d), rp: (x) => `Rp ${n.format(Math.round(x))}` };
}

const UNIT: Record<string, string> = { IGD: "IGD", RawatInap: "Rawat inap", RawatJalan: "Rawat jalan" };

function identitasDari(ep: Episode, ctx: KonteksEpisode, k: KlaimRow, f: FormatDok): IdentitasDok {
  const p = pasienDari(ep);
  const pulang = pulangDari(ep, ctx);
  const alur = ep.anggota.map((a) => UNIT[a.k.unit] ?? a.k.unit).join(" → ");
  return {
    nama: p.nama,
    noRm: p.noRm,
    jenisKelamin: p.gender === "P" ? "Perempuan" : "Laki-laki",
    umur: p.umurTahun == null ? "umur tidak tercatat" : `${p.umurTahun} th`,
    noSep: k.noSep,
    rawat: `${alur} · ${f.tanggal(masukDari(ep))}${pulang ? ` s.d. ${f.tanggal(pulang)}` : " (belum pulang)"}`,
    dpjp: dpjpDari(ep, ctx),
  };
}

async function kopRs(): Promise<KopPdf> {
  const p = await rsProfilService.get();
  const a = p.alamat;
  const alamat = p.kop.alamatKop?.trim() || [a.jalan, a.kelurahan, a.kecamatan, a.kota, a.provinsi, a.kodePos].filter(Boolean).join(", ");
  return { nama: p.nama, baris: [alamat, [p.telp && `Telp. ${p.telp}`, p.email].filter(Boolean).join(" · ")].filter(Boolean) };
}

const sidikIsi = (isi: IsiDok) => createHash("sha256").update(JSON.stringify(isi)).digest("hex");
const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

// ── Penyusunan sumber ───────────────────────────────────────────────────────

interface Bahan {
  k: KlaimRow;
  ep: Episode;
  ctx: KonteksEpisode;
  f: FormatDok;
  id: IdentitasDok;
  ids: string[];
}

async function muatBahan(k: KlaimRow): Promise<Bahan> {
  const ep = await episodeKlaim(k);
  const ctx = await muatKonteks([ep]);
  const f = formatDok();
  return { k, ep, ctx, f, id: identitasDari(ep, ctx, k, f), ids: idsAnggota(ep) };
}

async function invoiceEpisode(ids: string[]): Promise<TagihanSumber[]> {
  const hasil = await Promise.allSettled(ids.map((id) => billingInvoiceService.getInvoiceState(id)));
  return hasil.flatMap((h) => (h.status === "fulfilled" ? [h.value] : []));
}

/** Satu penyusun per jenis — hanya data jenis itu yang dimuat. */
async function susun(jenis: JenisTarik, b: Bahan): Promise<Susunan> {
  const dgnSidik = (h: HasilSusun): Susunan => ({ ...h, sidik: h.isi ? sidikIsi(h.isi) : null });
  const { ep, ctx, f, id, ids } = b;
  switch (jenis) {
    case "sep": {
      const [sep, profil] = await Promise.all([sumberDok.findSepCetak(ep.sep.kunjunganId), rsProfilService.get()]);
      const kode = sep?.diagAwal ?? sep?.rujukan?.diagnosaKode ?? null;
      const diagAwalNama = kode ? (ctx.diagnosa.find((d) => d.kodeIcd10 === kode)?.namaDiagnosis ?? null) : null;
      return dgnSidik(susunSep(sep, { id, f, rsNama: profil.nama, diagAwalNama }));
    }
    case "resume_medis": {
      const ada = new Set(ids);
      return dgnSidik(
        susunResume(pilihResume(await sumberDok.listResume(ids), ep.utama.id), {
          id,
          f,
          diagnosa: ctx.diagnosa.filter((d) => ada.has(d.kunjunganId)),
          prosedur: ctx.prosedur.filter((p) => ada.has(p.kunjunganId)),
        }),
      );
    }
    case "laboratorium":
      return dgnSidik(susunLab(await sumberDok.listLab(ids), { id, f }));
    case "radiologi":
      return dgnSidik(susunRad(await sumberDok.listRad(ids), { id, f }));
    case "cppt":
      return dgnSidik(susunCppt(await sumberDok.listCppt(ids), { id, f, rawatInap: ep.utama.unit === "RawatInap" }));
    case "triase": {
      const igd = ep.anggota.filter((a) => a.k.unit === "IGD").map((a) => a.k.id);
      const t = igd.length ? (await sumberDok.listTriase(igd))[0] ?? null : null;
      return dgnSidik(susunTriase(t, { id, f, lewatIgd: igd.length > 0 }));
    }
    case "tagihan":
      return dgnSidik(susunTagihan(await invoiceEpisode(ids), { id, f }));
    case "klaim_eklaim": {
      const final = sudahFinalKlaim(tahapDari(b.k.tahap));
      return {
        status: final ? "tersedia" : "belum_siap",
        ringkas: final ? `Klaim final ${b.k.finalAt ? f.waktu(b.k.finalAt) : ""}`.trim() : "Tersedia sesudah final klaim",
        wajib: true,
        isi: null,
        sidik: final ? (b.k.finalAt?.toISOString() ?? "final") : null,
      };
    }
  }
}

async function susunSemua(b: Bahan): Promise<Map<JenisTarik, Susunan>> {
  const hasil = await Promise.all(JENIS_TARIK.map(async (j) => [j, await susun(j, b)] as const));
  return new Map(hasil);
}

// ── DTO ─────────────────────────────────────────────────────────────────────

const TTE = new Set(["ber_tte", "tanpa_tte"]);

function keDto(r: BarisBerkas, sidikKini: ReadonlyMap<JenisTarik, Susunan> | null): BerkasDTO {
  const kini = r.sumber !== "unggahan" && sidikKini ? sidikKini.get(r.jenis as JenisTarik) : undefined;
  return {
    id: r.id,
    jenis: r.jenis as JenisBerkas,
    sumber: r.sumber as BerkasDTO["sumber"],
    namaFile: r.namaFile,
    mime: r.mime,
    ukuran: r.ukuran,
    hashPendek: r.hashIsi.slice(0, 12),
    keterangan: r.keterangan,
    versi: r.versi,
    sumberRingkas: r.sumberRingkas,
    tteStatus: r.tteStatus && TTE.has(r.tteStatus) ? (r.tteStatus as BerkasDTO["tteStatus"]) : null,
    dibuatOleh: r.dibuatOleh,
    dibuatAt: r.createdAt.toISOString(),
    diperbaruiOleh: r.diperbaruiOleh,
    diperbaruiAt: r.updatedAt.toISOString(),
    berubahDiRme: !!kini && kini.status === "tersedia" && kini.sidik !== null && kini.sidik !== r.sumberHash,
  };
}

function rangkai(sumber: Map<JenisTarik, Susunan>, baris: BarisBerkas[]): BerkasKlaimDTO {
  const berkas = baris.map((r) => keDto(r, sumber));
  const tarikan = new Map(berkas.filter((b) => b.sumber !== "unggahan").map((b) => [b.jenis, b]));
  const daftar: SumberDokumenDTO[] = JENIS_TARIK.map((jenis) => {
    const s = sumber.get(jenis)!;
    const b = tarikan.get(jenis);
    return { jenis, status: s.status, ringkas: s.ringkas, wajib: s.wajib, berkasId: b?.id ?? null, berubah: b?.berubahDiRme ?? false };
  });
  return { sumber: daftar, berkas };
}

// ── API Service ─────────────────────────────────────────────────────────────

export async function listBerkas(id: string): Promise<BerkasKlaimDTO> {
  const k = await muatKlaim(id);
  const [sumber, baris] = await Promise.all([muatBahan(k).then(susunSemua), berkasDal.listByKlaim(k.id)]);
  return rangkai(sumber, baris);
}

const ALASAN_BELUM: Record<JenisTarik, string> = {
  sep: "SEP belum bisa ditarik",
  resume_medis: "Resume medis belum bisa ditarik",
  laboratorium: "Hasil laboratorium belum bisa ditarik",
  radiologi: "Hasil radiologi belum bisa ditarik",
  cppt: "CPPT belum bisa ditarik",
  triase: "Triase belum bisa ditarik",
  tagihan: "Rincian tagihan belum bisa ditarik",
  klaim_eklaim: "PDF klaim belum bisa ditarik",
};

/** Tarik satu jenis: buat baru, atau perbarui tarikan lama (versi naik, keterangan tetap). */
async function tarikSatu(b: Bahan, jenis: JenisTarik, s: Susunan, actorNama: string, actor: Actor): Promise<void> {
  if (s.status !== "tersedia") throw Errors.forbiddenState(`${ALASAN_BELUM[jenis]} — ${s.ringkas.charAt(0).toLowerCase()}${s.ringkas.slice(1)}`);
  const kini = new Date();
  let isi: Buffer;
  let sumber: "rme" | "eklaim" = "rme";
  if (jenis === "klaim_eklaim") {
    isi = (await cetakKlaim(b.k.id, actor)).isi;
    sumber = "eklaim";
  } else {
    isi = buatPdf({
      judul: s.isi!.judul,
      subjudul: s.isi!.subjudul,
      kop: await kopRs(),
      blok: s.isi!.blok,
      kaki: `${jenis === "sep" ? "Disusun EHIS dari data SEP tersimpan" : "Disusun EHIS dari rekam medis elektronik"} · ${b.f.waktu(kini)} · ${actorNama}`,
      dibuat: kini,
    });
  }
  const data = {
    namaFile: `${NAMA_BERKAS[jenis]}-${b.k.noSep}.pdf`,
    mime: "application/pdf",
    ukuran: isi.byteLength,
    hashIsi: sha256(isi),
    sumberHash: s.sidik,
    sumberRingkas: s.ringkas.slice(0, 300),
    tteStatus: s.isi?.tteStatus ?? null,
  };
  const enc = encryptBytes(isi);
  try {
    await transaction(async (tx) => {
      const lama = await berkasDal.findTarikan(b.k.id, jenis, tx);
      if (lama) await berkasDal.perbaruiTarikan(lama.id, { ...data, diperbaruiOleh: actorNama }, enc, tx);
      else
        await berkasDal.create(
          { klaimId: b.k.id, jenis, sumber, ...data, keterangan: null, dibuatOleh: actorNama, dibuatOlehUserId: actor.userId },
          enc,
          tx,
        );
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") throw Errors.conflictVersion("Berkas ini baru saja ditarik pengguna lain — muat ulang daftar berkas");
    throw e;
  }
}

export async function tarik(id: string, jenis: JenisTarik, actor: Actor): Promise<BerkasKlaimDTO> {
  const k = await muatKlaim(id);
  const b = await muatBahan(k);
  const [s, actorNama] = await Promise.all([susun(jenis, b), resolveActorNama(actor)]);
  await tarikSatu(b, jenis, s, actorNama, actor);
  return listBerkas(id);
}

/** Tarik semua yang tersedia & belum ditarik / berubah di RME. Yang gagal tidak menggagalkan yang lain. */
export async function tarikSemua(id: string, actor: Actor): Promise<TarikSemuaHasilDTO> {
  const k = await muatKlaim(id);
  const b = await muatBahan(k);
  const [sumber, baris, actorNama] = await Promise.all([susunSemua(b), berkasDal.listByKlaim(k.id), resolveActorNama(actor)]);
  const awal = rangkai(sumber, baris);
  const ditarik: JenisTarik[] = [];
  const dilewati: TarikSemuaHasilDTO["dilewati"] = [];
  for (const d of awal.sumber) {
    if (d.status !== "tersedia") continue;
    if (d.berkasId && !d.berubah) continue;
    try {
      await tarikSatu(b, d.jenis, sumber.get(d.jenis)!, actorNama, actor);
      ditarik.push(d.jenis);
    } catch (e) {
      dilewati.push({ jenis: d.jenis, alasan: e instanceof AppError ? e.message : "Gagal disusun — coba tarik satu per satu" });
    }
  }
  return { berkas: await listBerkas(id), ditarik, dilewati };
}

// ── Unggah ──────────────────────────────────────────────────────────────────

const mb = (n: number) => `${(n / (1024 * 1024)).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;

export async function unggah(id: string, form: FormData, actor: Actor): Promise<BerkasKlaimDTO> {
  const k = await muatKlaim(id);
  const file = form.get("berkas");
  if (!(file instanceof File)) throw Errors.validation("Pilih berkas yang akan diunggah");
  if (file.size === 0) throw Errors.validation("Berkas kosong — pilih berkas lain");
  if (file.size > BATAS_UKURAN_BERKAS) throw Errors.validation(`Ukuran berkas ${mb(file.size)} melebihi batas ${mb(BATAS_UKURAN_BERKAS)} — kecilkan atau pisah berkasnya`);

  const p = UnggahBerkasSchema.safeParse({ jenis: form.get("jenis") ?? undefined, keterangan: form.get("keterangan") ?? undefined });
  if (!p.success) throw Errors.validation(p.error.issues[0]?.message ?? "Isian berkas belum lengkap");

  const isi = Buffer.from(await file.arrayBuffer());
  const jenisIsi = mimeDariIsi(isi);
  if (!jenisIsi) throw Errors.validation("Format berkas tidak didukung — unggah PDF, JPG, atau PNG");

  const actorNama = await resolveActorNama(actor);
  const keterangan = p.data.keterangan?.trim() || null;
  await transaction((tx) =>
    berkasDal.create(
      {
        klaimId: k.id,
        jenis: p.data.jenis,
        sumber: "unggahan",
        namaFile: namaBerkasAman(file.name, jenisIsi.ext),
        mime: jenisIsi.mime,
        ukuran: isi.byteLength,
        hashIsi: sha256(isi),
        sumberHash: null,
        sumberRingkas: null,
        tteStatus: null,
        keterangan,
        dibuatOleh: actorNama,
        dibuatOlehUserId: actor.userId,
      },
      encryptBytes(isi),
      tx,
    ),
  );
  return listBerkas(id);
}

// ── Ubah / hapus / isi ──────────────────────────────────────────────────────

async function muatBerkas(klaimId: string, berkasId: string) {
  const r = await berkasDal.findHidup(klaimId, berkasId);
  if (!r) throw Errors.notFound("Berkas tidak ditemukan — mungkin sudah dihapus pengguna lain");
  return r;
}

/** Ubah keterangan (semua berkas) / jenis (unggahan saja). `berubahDiRme` tidak dihitung ulang — klien mempertahankan nilai lamanya. */
export async function ubah(id: string, berkasId: string, input: UbahBerkasInput, actor: Actor): Promise<BerkasDTO> {
  const k = await muatKlaim(id);
  const r = await muatBerkas(k.id, berkasId);
  if (input.jenis && r.sumber !== "unggahan") throw Errors.validation("Jenis berkas yang ditarik dari RME atau E-Klaim tidak bisa diubah");
  const baru = await berkasDal.ubah(r.id, {
    ...(input.keterangan !== undefined ? { keterangan: input.keterangan } : {}),
    ...(input.jenis ? { jenis: input.jenis } : {}),
    diperbaruiOleh: await resolveActorNama(actor),
  });
  return keDto(baru, null);
}

export async function hapus(id: string, berkasId: string, actor: Actor): Promise<void> {
  const k = await muatKlaim(id);
  if (k.tahap === "Terkirim") throw Errors.forbiddenState("Klaim sudah terkirim — berkas pendukungnya dikunci dan tidak bisa dihapus");
  const r = await muatBerkas(k.id, berkasId);
  const nama = await resolveActorNama(actor);
  await transaction((tx) => berkasDal.hapus(r.id, nama, tx));
}

export interface IsiBerkas {
  isi: Buffer;
  mime: string;
  namaFile: string;
  kunjunganId: string;
  patientId: string;
}

export async function isi(id: string, berkasId: string): Promise<IsiBerkas> {
  const k = await muatKlaim(id);
  const r = await muatBerkas(k.id, berkasId);
  const baris = await berkasDal.findIsi(r.id);
  if (!baris) throw Errors.notFound("Isi berkas tidak ditemukan — hapus lalu tarik atau unggah ulang");
  let plain: Buffer;
  try {
    plain = decryptBytes(baris.isiEnc);
  } catch {
    throw Errors.forbiddenState("Berkas tidak bisa dibuka (rusak atau kunci penyimpanan berubah) — hapus lalu tarik atau unggah ulang");
  }
  if (sha256(plain) !== r.hashIsi) throw Errors.forbiddenState("Isi berkas tidak cocok dengan sidiknya — hapus lalu tarik atau unggah ulang");
  return { isi: plain, mime: r.mime, namaFile: r.namaFile, kunjunganId: k.kunjunganUtamaId, patientId: k.patientId };
}
