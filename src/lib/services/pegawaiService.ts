// pegawaiService — business rules domain master/kepegawaian (FLOWS §2). Tak import
// prisma langsung (pakai `transaction` + DAL). PII (NIK) di-enc/hash di sini (boundary),
// DTO mapping di sini (mask NIK). Non-determinisme via `clock` yang di-inject (FLOWS §14).

import { transaction } from "@/lib/db/prisma";
import * as defaultDal from "@/lib/dal/pegawaiDal";
import { systemClock, type Clock } from "@/lib/core/clock";
import { encryptPii, hashPii, decryptPii, maskPii } from "@/lib/crypto/pii";
import { Errors } from "@/lib/errors/appError";
import { rsDayKey } from "@/lib/time/rsTime";
import { usiaTahun } from "@/lib/pasien/usia";
import { akunPegawaiService } from "@/lib/services/pengguna/akunPegawaiService";
import type { Actor } from "@/lib/auth/actor";
import type {
  CreatePegawaiInput,
  UpdatePegawaiInput,
  ListQuery,
  PegawaiDTO,
  PegawaiListItemDTO,
} from "@/lib/schemas/pegawai";
import type { PegawaiEntity, PegawaiListEntity, UpdatePegawaiData } from "@/lib/dal/pegawaiDal";

type Dal = typeof defaultDal;
type NonNullEntity = NonNullable<PegawaiEntity>;

export function makePegawaiService(deps: { clock?: Clock; dal?: Dal; akunPegawai?: typeof akunPegawaiService } = {}) {
  const clock = deps.clock ?? systemClock;
  const dal = deps.dal ?? defaultDal;
  const akunPegawai = deps.akunPegawai ?? akunPegawaiService;

  // ── Helpers ─────────────────────────────────────────────────────────────---
  /** Parse ISO date (UTC eksplisit, deterministik). `noFuture` utk tanggal lahir. */
  function toDate(iso: string | undefined, opts: { noFuture?: boolean } = {}): Date | undefined {
    if (!iso) return undefined;
    const d = new Date(`${iso}T00:00:00.000Z`);
    if (Number.isNaN(d.getTime())) throw Errors.validation("Tanggal tidak valid");
    if (opts.noFuture && d.getTime() > clock.now().getTime()) {
      throw Errors.validation("Tanggal tidak boleh di masa depan");
    }
    return d;
  }

  function namaTampil(p: { gelarDepan: string | null; namaLengkap: string; gelarBelakang: string | null }): string {
    const depan = p.gelarDepan ? `${p.gelarDepan} ` : "";
    const belakang = p.gelarBelakang ? `, ${p.gelarBelakang}` : "";
    return `${depan}${p.namaLengkap}${belakang}`;
  }

  // "User ini dokter?" → punya tautan Practitioner ATAU profesi termasuk kelompok dokter
  // (intent saat provisioning, sebelum master Dokter dibuat). Selaras DOCTOR_PROFESI di wizard.
  const DOKTER_PROFESI = new Set(["Dokter", "Dokter Gigi", "Dokter Spesialis"]);
  function isDokter(p: { practitionerId: string | null; profesi: string | null }): boolean {
    return p.practitionerId !== null || (p.profesi !== null && DOKTER_PROFESI.has(p.profesi));
  }

  // Spesialistik hanya bermakna saat profesi = "Dokter Spesialis" → di luar itu dipaksa kosong
  // (anti data-stranded saat profesi diganti). Jaga integritas di sini, tak bergantung FE.
  const SPESIALIS_PROFESI = "Dokter Spesialis";

  function umur(tgl: Date | null): number | null {
    return usiaTahun(tgl?.toISOString(), rsDayKey(clock.now()));
  }

  // ── DTO mapping (mask PII; entity Prisma TIDAK bocor) ─────────────────────---
  function toListDTO(p: PegawaiListEntity): PegawaiListItemDTO {
    return {
      id: p.id,
      nip: p.nip,
      nikMasked: p.nikEnc ? maskPii(decryptPii(p.nikEnc)) : null,
      namaLengkap: p.namaLengkap,
      namaTampil: namaTampil(p),
      jenisKelamin: p.jenisKelamin,
      statusPegawai: p.statusPegawai,
      profesi: p.profesi,
      spesialistik: p.spesialistik,
      unitKerja: p.unitKerja,
      practitionerId: p.practitionerId,
      isDokter: isDokter(p),
      punyaAkun: p.user !== null,
      isActive: p.isActive,
      version: p.version,
      createdAt: p.createdAt.toISOString(),
    };
  }

  function toDTO(p: NonNullEntity): PegawaiDTO {
    return {
      id: p.id,
      nip: p.nip,
      nikMasked: p.nikEnc ? maskPii(decryptPii(p.nikEnc)) : null,
      namaLengkap: p.namaLengkap,
      namaTampil: namaTampil(p),
      gelarDepan: p.gelarDepan,
      gelarBelakang: p.gelarBelakang,
      spesialistik: p.spesialistik,
      agama: p.agama,
      jenisKelamin: p.jenisKelamin,
      tempatLahir: p.tempatLahir,
      tanggalLahir: p.tanggalLahir ? p.tanggalLahir.toISOString().slice(0, 10) : null,
      umur: umur(p.tanggalLahir),
      statusPegawai: p.statusPegawai,
      profesi: p.profesi,
      unitKerja: p.unitKerja,
      tglMasuk: p.tglMasuk ? p.tglMasuk.toISOString().slice(0, 10) : null,
      alamat: p.alamat,
      noHp: p.noHp,
      email: p.email,
      foto: p.foto,
      practitionerId: p.practitionerId,
      isDokter: isDokter(p),
      punyaAkun: p.user !== null,
      isActive: p.isActive,
      version: p.version,
      createdAt: p.createdAt.toISOString(),
      kontakDarurat: p.kontakDarurat.map((k) => ({
        nama: k.nama,
        hubungan: k.hubungan,
        noHp: k.noHp,
        alamat: k.alamat,
      })),
    };
  }

  // ── Operasi domain ─────────────────────────────────────────────────────────
  async function pastikanUnik(
    { nik, nip, email }: { nik?: string; nip?: string; email?: string | null },
    pemilikId?: string,
  ): Promise<void> {
    const kembar = async (medan: string, cari: Promise<{ id: string } | null>, pesan: string) => {
      const ada = await cari;
      if (ada && ada.id !== pemilikId) throw Errors.conflict(pesan, { fields: { [medan]: pesan } });
    };
    if (nik) await kembar("nik", dal.findByNikHash(hashPii(nik)), "NIK sudah terdaftar pada pegawai lain");
    if (nip) await kembar("nip", dal.findByNip(nip), `NIP ${nip} sudah dipakai pegawai lain`);
    if (email) await kembar("email", dal.findByEmail(email), "Email sudah dipakai pegawai lain");
  }

  async function createPegawai(input: CreatePegawaiInput, _actor: Actor): Promise<PegawaiDTO> {
    await pastikanUnik(input);

    const created = await dal.create({
      nip: input.nip,
      nikEnc: encryptPii(input.nik),
      nikHash: hashPii(input.nik),
      namaLengkap: input.namaLengkap,
      gelarDepan: input.gelarDepan,
      gelarBelakang: input.gelarBelakang,
      jenisKelamin: input.jenisKelamin,
      agama: input.agama,
      tempatLahir: input.tempatLahir,
      tanggalLahir: toDate(input.tanggalLahir, { noFuture: true }),
      statusPegawai: input.statusPegawai,
      profesi: input.profesi,
      spesialistik: input.profesi === SPESIALIS_PROFESI ? input.spesialistik : undefined,
      unitKerja: input.unitKerja,
      tglMasuk: toDate(input.tglMasuk),
      alamat: input.alamat,
      noHp: input.noHp,
      email: input.email,
      foto: input.foto,
      practitionerId: input.practitionerId,
      kontakDarurat: input.kontakDarurat ?? [],
    });
    return toDTO(created);
  }

  /** Detail pegawai. */
  async function getPegawai(id: string, _actor: Actor): Promise<PegawaiDTO> {
    const found = await dal.findById(id);
    if (!found) throw Errors.notFound("Pegawai tidak ditemukan");
    return toDTO(found);
  }

  /** List/cari pegawai (cursor pagination). */
  async function listPegawai(query: ListQuery): Promise<{ items: PegawaiListItemDTO[]; cursor: string | null }> {
    const { items, nextCursor } = await dal.list({
      q: query.q,
      status: query.status,
      profesi: query.profesi,
      aktif: query.aktif === undefined ? undefined : query.aktif === "true",
      tanpaAkun: query.akun === "belum",
      cursor: query.cursor,
      limit: query.limit,
    });
    return { items: items.map(toListDTO), cursor: nextCursor };
  }

  /** Ubah pegawai. Version guard (optimistic concurrency). NIK/NIP unik dijaga. */
  async function updatePegawai(id: string, input: UpdatePegawaiInput, actor: Actor): Promise<PegawaiDTO> {
    const existing = await dal.findById(id);
    if (!existing) throw Errors.notFound("Pegawai tidak ditemukan");

    await pastikanUnik(input, id);

    // Profesi efektif setelah patch (input bisa skip → pakai existing). Bila bukan
    // "Dokter Spesialis" → spesialistik dipaksa null (kosongkan); bila ya → pass-through
    // (undefined skip · null kosong · string set).
    const effProfesi = input.profesi !== undefined ? input.profesi : existing.profesi;
    const spesialistikPatch = effProfesi === SPESIALIS_PROFESI ? input.spesialistik : null;

    const patch: UpdatePegawaiData = {
      nip: input.nip,
      namaLengkap: input.namaLengkap,
      gelarDepan: input.gelarDepan,
      gelarBelakang: input.gelarBelakang,
      jenisKelamin: input.jenisKelamin,
      agama: input.agama,
      tempatLahir: input.tempatLahir,
      tanggalLahir: input.tanggalLahir === null ? null : toDate(input.tanggalLahir, { noFuture: true }),
      statusPegawai: input.statusPegawai,
      profesi: input.profesi,
      spesialistik: spesialistikPatch,
      unitKerja: input.unitKerja,
      tglMasuk: input.tglMasuk === null ? null : toDate(input.tglMasuk),
      alamat: input.alamat,
      noHp: input.noHp,
      email: input.email,
      foto: input.foto,
      practitionerId: input.practitionerId, // null = lepas tautan; undefined = skip
      isActive: input.isActive,
      ...(input.nik ? { nikEnc: encryptPii(input.nik), nikHash: hashPii(input.nik) } : {}),
    };

    const updated = await transaction(async (tx) => {
      const count = await dal.updateWithVersion(id, input.expectedVersion, patch, tx);
      if (count === 0) throw Errors.conflictVersion();
      if (input.kontakDarurat !== undefined) await dal.replaceKontakDarurat(id, input.kontakDarurat, tx);
      const fresh = await dal.findById(id, tx);
      if (!fresh) throw Errors.notFound("Pegawai tidak ditemukan");
      const berhenti = existing.isActive && !fresh.isActive;
      await akunPegawai.selaraskan(
        { pegawaiId: id, unitLama: existing.unitKerja, unitBaru: fresh.unitKerja, alasanBerhenti: berhenti ? "Data pegawainya dinonaktifkan" : null },
        actor,
        tx,
      );
      return fresh;
    });
    return toDTO(updated);
  }

  async function deletePegawai(id: string, expectedVersion: number, actor: Actor): Promise<void> {
    const existing = await dal.findById(id);
    if (!existing) throw Errors.notFound("Pegawai tidak ditemukan");
    await transaction(async (tx) => {
      const count = await dal.softDeleteWithVersion(id, expectedVersion, clock.now(), tx);
      if (count === 0) throw Errors.conflictVersion();
      const { unitKerja } = existing;
      await akunPegawai.selaraskan(
        { pegawaiId: id, unitLama: unitKerja, unitBaru: unitKerja, alasanBerhenti: "Data pegawainya dihapus" },
        actor,
        tx,
      );
    });
  }

  return { createPegawai, getPegawai, listPegawai, updatePegawai, deletePegawai };
}

export const pegawaiService = makePegawaiService();
