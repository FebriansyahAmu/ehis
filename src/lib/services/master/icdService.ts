// icdService — Master Referensi ICD-10/ICD-9 (WHO) + ICD-10 IM/ICD-9 IM (Kemenkes). Business
// rule + map entity→DTO + vocab FE⇄DB ("ICD-10-IM"⇄ICD_10_IM · status "Aktif"⇄active ·
// nama⇄display · version⇄cs_version). Atribut IM (kode2 + 4 flag) diteruskan apa adanya.
// Reference leaf (tanpa optimistic-version). RBAC `master.icd` di Route; ABAC tak relevan
// (data global RS). Import massal = createMany skipDuplicates ter-chunk.

import * as defaultDal from "@/lib/dal/master/icdDal";
import { Errors } from "@/lib/errors/appError";
import type { Actor } from "@/lib/auth/actor";
import type { IcdEntity, CreateIcdData, UpdateIcdData, IcdJenisDb } from "@/lib/dal/master/icdDal";
import {
  DEFAULT_ICD_VERSION, JENIS_PER_KATEGORI, kodeSesuaiJenis,
  type CreateIcdInput, type UpdateIcdInput, type ImportIcdInput, type ImportIcdResult,
  type IcdQuery, type IcdDTO, type IcdJenisDTO,
} from "@/lib/schemas/master/icd";

type Dal = typeof defaultDal;

const DEFAULT_LIMIT = 50;
const IMPORT_CHUNK = 1000; // ukuran batch createMany (hindari statement raksasa)

// ── Vocab map FE ⇄ DB ─────────────────────────────────────────────────────────
const JENIS_DB: Record<IcdJenisDTO, IcdJenisDb> = {
  "ICD-10": "ICD_10",
  "ICD-9": "ICD_9",
  "ICD-10-IM": "ICD_10_IM",
  "ICD-9-IM": "ICD_9_IM",
};
const JENIS_FE = Object.fromEntries(
  Object.entries(JENIS_DB).map(([fe, dbv]) => [dbv, fe]),
) as Record<IcdJenisDb, IcdJenisDTO>;

function jenisToDb(j: IcdJenisDTO): IcdJenisDb {
  return JENIS_DB[j];
}
function jenisToFe(j: string): IcdJenisDTO {
  const fe = JENIS_FE[j as IcdJenisDb];
  if (!fe) throw Errors.internal(`Jenis ICD tak dikenal: ${j}`);
  return fe;
}

/** Katalog WHO: tolak kode yang bentuknya tak sesuai jenis (A09 sebagai ICD-9, 00.01 sebagai ICD-10). */
function pastikanBentukKode(jenis: IcdJenisDTO, kode: string) {
  if (!kodeSesuaiJenis(jenis, kode)) {
    const dx = jenis === "ICD-10" || jenis === "ICD-10-IM";
    throw Errors.validation(
      `Kode "${kode}" bukan bentuk ${jenis}: kode ${dx ? "diagnosis diawali huruf (A09)" : "prosedur diawali angka (89.52)"}.`,
    );
  }
}

/** Atribut berkas Kemenkes (CODE2 + flag) dari input → kolom DB. undefined tetap undefined. */
function atributKemenkes(i: {
  kode2?: string; validCode?: boolean | null; accPdx?: boolean | null; asterisk?: boolean | null; im?: boolean | null;
}) {
  return { kode2: i.kode2, validCode: i.validCode, accPdx: i.accPdx, asterisk: i.asterisk, im: i.im };
}

function toDTO(e: IcdEntity): IcdDTO {
  return {
    id: e.id,
    jenis: jenisToFe(e.jenis),
    kode: e.kode,
    nama: e.display,
    version: e.csVersion,
    namaInggris: e.namaInggris ?? undefined,
    chapter: e.chapter ?? undefined,
    blok: e.blok ?? undefined,
    inaCbg: e.inaCbg ?? undefined,
    kode2: e.kode2 ?? undefined,
    validCode: e.validCode ?? undefined,
    accPdx: e.accPdx ?? undefined,
    asterisk: e.asterisk ?? undefined,
    im: e.im ?? undefined,
    status: e.active ? "Aktif" : "Non_Aktif",
  };
}

/** undefined → null (kolom tak dibawa sumber) untuk insert. */
function nullkan<T extends Record<string, unknown>>(o: T): { [K in keyof T]: Exclude<T[K], undefined> | null } {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v ?? null])) as never;
}

// set hanya bila terdefinisi (patch parsial; allow-list anti mass-assign).
function setDefined<T extends object, K extends keyof T>(t: T, k: K, v: T[K] | undefined) {
  if (v !== undefined) t[k] = v;
}

export function makeIcdService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  /** List + filter (jenis/status/q) + keyset cursor. */
  async function list(query: IcdQuery, _actor: Actor): Promise<{ items: IcdDTO[]; cursor: string | null }> {
    const limit = query.limit ?? DEFAULT_LIMIT;
    const active = query.status === "Aktif" ? true : query.status === "Non_Aktif" ? false : undefined;

    // `jenis` menang atas `kategori` (kategori = WHO + IM satu kelompok sekaligus).
    const jenis = query.jenis
      ? jenisToDb(query.jenis)
      : query.kategori
        ? JENIS_PER_KATEGORI[query.kategori].map(jenisToDb)
        : undefined;
    const rows = await dal.list({
      jenis,
      q: query.q || undefined,
      active,
      cursorId: query.cursor,
      limit: limit + 1, // +1 → deteksi halaman berikutnya
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    return { items: page.map(toDTO), cursor: hasMore ? page[page.length - 1].id : null };
  }

  /** Tambah 1 kode. Konflik (jenis,kode) → P2002 dipetakan handleError jadi 409. */
  async function create(input: CreateIcdInput, _actor: Actor): Promise<IcdDTO> {
    pastikanBentukKode(input.jenis, input.kode);
    const data: CreateIcdData = {
      jenis: jenisToDb(input.jenis),
      kode: input.kode,
      display: input.nama,
      csVersion: input.version,
      namaInggris: input.namaInggris ?? null,
      chapter: input.chapter ?? null,
      blok: input.blok ?? null,
      inaCbg: input.inaCbg ?? null,
      ...nullkan(atributKemenkes(input)),
      active: input.status ? input.status === "Aktif" : true,
    };
    const row = await dal.create(data);
    return toDTO(row);
  }

  /** Ubah 1 kode (parsial). jenis tak diubah (jaga natural key). */
  async function update(id: string, input: UpdateIcdInput, _actor: Actor): Promise<IcdDTO> {
    const existing = await dal.findById(id);
    if (!existing) throw Errors.notFound("Kode ICD tidak ditemukan");
    if (input.kode !== undefined) pastikanBentukKode(jenisToFe(existing.jenis), input.kode);

    const patch: UpdateIcdData = {};
    setDefined(patch, "kode", input.kode);
    setDefined(patch, "display", input.nama);
    setDefined(patch, "csVersion", input.version);
    setDefined(patch, "namaInggris", input.namaInggris ?? undefined);
    setDefined(patch, "chapter", input.chapter ?? undefined);
    setDefined(patch, "blok", input.blok ?? undefined);
    setDefined(patch, "inaCbg", input.inaCbg ?? undefined);
    setDefined(patch, "kode2", input.kode2);
    setDefined(patch, "validCode", input.validCode); // null = kosongkan
    setDefined(patch, "accPdx", input.accPdx);
    setDefined(patch, "asterisk", input.asterisk);
    setDefined(patch, "im", input.im);
    if (input.status !== undefined) patch.active = input.status === "Aktif";

    if (Object.keys(patch).length > 0) {
      const count = await dal.update(id, patch);
      if (count === 0) throw Errors.notFound("Kode ICD tidak ditemukan");
    }

    const fresh = await dal.findById(id);
    if (!fresh) throw Errors.internal("Gagal memuat ulang kode ICD pasca update");
    return toDTO(fresh);
  }

  /** Soft-delete 1 kode. */
  async function remove(id: string, _actor: Actor): Promise<void> {
    const count = await dal.softDelete(id);
    if (count === 0) throw Errors.notFound("Kode ICD tidak ditemukan");
  }

  /**
   * Import massal 1 jenis. Dedup via unique (jenis,kode) — duplikat dilewati. Berkas campuran
   * (ICD-9 IM + ICD-10 IM) dipecah klien per jenis; baris berbentuk jenis lain ditolak utuh.
   */
  async function importBatch(input: ImportIcdInput, _actor: Actor): Promise<ImportIcdResult> {
    const salah = input.items.filter((r) => !kodeSesuaiJenis(input.jenis, r.kode));
    if (salah.length > 0) {
      throw Errors.validation(
        `${salah.length} kode bukan bentuk ${input.jenis} (mis. "${salah[0].kode}") — pisahkan per jenis sebelum diimpor.`,
        { contoh: salah.slice(0, 5).map((r) => r.kode) },
      );
    }
    const jenisDb = jenisToDb(input.jenis);
    const fallbackVersion = DEFAULT_ICD_VERSION[input.jenis];

    const data: CreateIcdData[] = input.items.map((r) => ({
      jenis: jenisDb,
      kode: r.kode,
      display: r.display,
      csVersion: r.version || fallbackVersion,
      namaInggris: r.namaInggris ?? null,
      chapter: r.chapter ?? null,
      blok: r.blok ?? null,
      inaCbg: r.inaCbg ?? null,
      ...nullkan(atributKemenkes(r)),
      active: true,
    }));

    let inserted = 0;
    for (let i = 0; i < data.length; i += IMPORT_CHUNK) {
      inserted += await dal.createManySkip(data.slice(i, i + IMPORT_CHUNK));
    }

    return { received: data.length, inserted, skipped: data.length - inserted };
  }

  return { list, create, update, remove, importBatch };
}

export const icdService = makeIcdService();
