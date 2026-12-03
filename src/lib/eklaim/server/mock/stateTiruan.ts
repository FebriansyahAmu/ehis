import "server-only";

/**
 * State E-Klaim TIRUAN (mode `mock`) — pengganti database server E-Klaim RS selama instance uji belum ada.
 * In-memory per proses (globalThis, tahan HMR). Hilang saat server dev di-restart → method yang menyebut
 * No. SEP yang belum dikenal membuat ulang kerangka klaim secara malas ([`klaimAtauKerangka`]) agar
 * klaim yang sudah tercatat di DB EHIS tetap bisa dilanjutkan. Perilaku ini KHUSUS tiruan.
 */

export type StatusCd = "normal" | "final";

export interface HasilGrouperTiruan {
  kode: string;
  deskripsi: string;
  mdc: string | null;
  costWeight: number | null;
  tarif: number;
  valid: boolean;
  opsi: { kode: string; deskripsi: string; tarif: number }[];
  /** Kode opsi terpilih di stage 2. */
  pilihan: string[];
  stage: "1" | "2";
}

export interface KlaimTiruan {
  nomorSep: string;
  nomorRm: string;
  nomorKartu: string;
  namaPasien: string;
  /** `YYYY-MM-DD HH:mm:ss`. */
  tglLahir: string;
  gender: "1" | "2";
  patientId: string;
  admissionId: string;
  hospitalAdmissionId: string;
  /** Isian `set_claim_data` terakhir (inkremental, di-merge). */
  data: Record<string, unknown>;
  coderNik: string | null;
  idrgDx: string[];
  idrgPx: string[];
  inacbgDx: string[];
  inacbgPx: string[];
  idrg: HasilGrouperTiruan | null;
  idrgStatus: StatusCd;
  inacbgDiimpor: boolean;
  inacbg: HasilGrouperTiruan | null;
  inacbgStatus: StatusCd;
  klaimStatus: StatusCd;
  kemkesTerkirim: boolean;
  bpjsTerkirim: boolean;
  dikirimAt: number | null;
  sitbRegister: string | null;
  dibuatKerangka: boolean;
}

interface StateTiruan {
  klaim: Map<string, KlaimTiruan>;
  nomor: number;
}

const g = globalThis as unknown as { __ehisEklaimTiruan?: StateTiruan };
export const state: StateTiruan = (g.__ehisEklaimTiruan ??= { klaim: new Map(), nomor: 0 });

/** NIK koder yang SENGAJA tidak terdaftar di E-Klaim tiruan → uji jalur E2006. */
export const NIK_TIDAK_TERDAFTAR = "0000000000000000";

export function klaimBaru(p: Pick<KlaimTiruan, "nomorSep" | "nomorRm" | "nomorKartu" | "namaPasien" | "tglLahir" | "gender">, kerangka = false): KlaimTiruan {
  state.nomor += 1;
  const n = String(state.nomor).padStart(6, "0");
  const k: KlaimTiruan = {
    ...p,
    patientId: `P${n}`,
    admissionId: `A${n}`,
    hospitalAdmissionId: `H${n}`,
    data: {},
    coderNik: null,
    idrgDx: [],
    idrgPx: [],
    inacbgDx: [],
    inacbgPx: [],
    idrg: null,
    idrgStatus: "normal",
    inacbgDiimpor: false,
    inacbg: null,
    inacbgStatus: "normal",
    klaimStatus: "normal",
    kemkesTerkirim: false,
    bpjsTerkirim: false,
    dikirimAt: null,
    sitbRegister: null,
    dibuatKerangka: kerangka,
  };
  state.klaim.set(p.nomorSep, k);
  return k;
}

/** Klaim tiruan untuk No. SEP; dibuat ulang (kerangka) bila hilang karena restart. */
export function klaimAtauKerangka(nomorSep: string): KlaimTiruan {
  return (
    state.klaim.get(nomorSep) ??
    klaimBaru({ nomorSep, nomorRm: "-", nomorKartu: "-", namaPasien: "-", tglLahir: "1980-01-01 00:00:00", gender: "1" }, true)
  );
}

/** Notasi C-T5: "" = tanpa perubahan · "#" = kosongkan · "A#B" = ganti seluruh daftar. `88.38+2` = 2×. */
export function terapkanNotasi(lama: string[], notasi: string): string[] {
  const t = notasi.trim();
  if (t === "") return lama;
  if (t === "#") return [];
  const hasil: string[] = [];
  for (const bagian of t.split("#")) {
    const s = bagian.trim();
    if (!s) continue;
    const m = /^(.+?)\+(\d+)$/.exec(s);
    if (m) for (let i = 0; i < Math.min(99, Number(m[2])); i++) hasil.push(m[1]);
    else hasil.push(s);
  }
  return hasil;
}

/** Atur ulang state tiruan (uji / tombol admin). */
export function aturUlangTiruan(): void {
  state.klaim.clear();
  state.nomor = 0;
}
