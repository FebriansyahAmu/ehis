// State form persetujuan tindakan (klien) — isian awal, urutan field, konversi ke input API, draf
// pratinjau cetak. Aturan kelengkapan = periksaIc (lib/informed-consent/aturanIc, dipakai server juga).

import {
  BUTIR_INFORMASI, HUBUNGAN_SENDIRI, periksaIc,
  type FieldIc, type IsianDiperiksa, type KodeButir,
} from "@/lib/informed-consent/aturanIc";
import { samaIsi, type IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { DokterKunjunganDTO } from "@/lib/api/dokterKunjungan/dokterKunjungan";
import type {
  InformedConsentDetailDTO, InformedConsentInput,
} from "@/lib/schemas/informedConsent/informedConsent";

export interface ICPatient {
  /** kunjunganId — UUID → tersimpan ke DB; selain itu pasien demo (lokal). */
  id: string;
  name: string;
  noRM: string;
  /** DPJP header — opsi awal dokter pelaksana. */
  dpjp?: string;
  gender?: "L" | "P";
  age?: number;
  tanggalLahir?: string;
}

export interface GambarTtd { metode: "draw" | "webcam"; data: string }
export interface TtdIc extends GambarTtd { sidik: string }
export type PeranTtd = "penanda" | "dokter" | "saksi";

export interface IsianIc {
  tindakan: { id?: string; nama: string; kategori?: string };
  dokterPelaksana: string;
  dokterPelaksanaId: string;
  pemberiSama: boolean;
  pemberiInformasi: string;
  pemberiInformasiId: string;
  informasi: Record<KodeButir, { isi: string; dipahami: boolean }>;
  pertanyaanPasien: string;
  penandaHubungan: string;
  penandaNama: string;
  penandaJk: "" | "L" | "P";
  penandaTglLahir: string;
  penandaAlamat: string;
  penandaTelepon: string;
  pakaiPenerjemah: boolean;
  penerjemahNama: string;
  penerjemahBahasa: string;
  keputusan: "" | "setuju" | "menolak";
  alasanTolak: string;
  saksiPetugas: string;
  saksiPasien: string;
  /** Jam dinding "YYYY-MM-DDTHH:mm". */
  waktu: string;
  ttd: Partial<Record<PeranTtd, TtdIc>>;
}

export const DRAF_IC = jenisDraf<IsianBerdasar<IsianIc>>("informed-consent", "Persetujuan tindakan");

export const samaIc = (a: IsianIc, b: IsianIc): boolean => samaIsi({ ...a, waktu: "" }, { ...b, waktu: "" });

export type BawaanIc = Pick<IsianIc, "saksiPetugas" | "dokterPelaksana" | "dokterPelaksanaId">;

export const bawaanIc = (saksiPetugas: string, dpjp?: DokterKunjunganDTO): BawaanIc => ({
  saksiPetugas,
  dokterPelaksana: dpjp?.nama ?? "",
  dokterPelaksanaId: dpjp?.pegawaiId ?? "",
});

export const pasangIc = ({ isian }: IsianBerdasar<IsianIc>, terbaru: IsianIc): IsianIc => ({
  ...isian,
  saksiPetugas: isian.saksiPetugas || terbaru.saksiPetugas,
  ...(!isian.dokterPelaksanaId && {
    dokterPelaksana: terbaru.dokterPelaksana,
    dokterPelaksanaId: terbaru.dokterPelaksanaId,
  }),
});

export const URUTAN_FIELD: FieldIc[] = [
  "tindakan", "dokter", "pemberi",
  ...BUTIR_INFORMASI.map((b) => `informasi.${b.kode}` as const),
  "penanda.hubungan", "penanda.nama", "penerjemah", "keputusan", "saksiPetugas", "waktu",
];

const pad = (n: number) => String(n).padStart(2, "0");
export function jamSekarang(): string {
  const n = new Date();
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}T${pad(n.getHours())}:${pad(n.getMinutes())}`;
}

export function isianAwal(bawaan: BawaanIc): IsianIc {
  const informasi = Object.fromEntries(
    BUTIR_INFORMASI.map((b) => [b.kode, { isi: "", dipahami: false }]),
  ) as IsianIc["informasi"];
  return {
    tindakan: { nama: "" },
    ...bawaan,
    pemberiSama: true,
    pemberiInformasi: "",
    pemberiInformasiId: "",
    informasi,
    pertanyaanPasien: "",
    penandaHubungan: HUBUNGAN_SENDIRI,
    penandaNama: "",
    penandaJk: "",
    penandaTglLahir: "",
    penandaAlamat: "",
    penandaTelepon: "",
    pakaiPenerjemah: false,
    penerjemahNama: "",
    penerjemahBahasa: "",
    keputusan: "",
    alasanTolak: "",
    saksiPasien: "",
    waktu: jamSekarang(),
    ttd: {},
  };
}

export function untukPeriksa(i: IsianIc): IsianDiperiksa {
  return {
    tindakanNama: i.tindakan.nama,
    dokterPelaksana: i.dokterPelaksanaId && i.dokterPelaksana,
    pemberiInformasi: i.pemberiSama ? null : i.pemberiInformasi,
    informasi: BUTIR_INFORMASI.map((b) => ({ kode: b.kode, ...i.informasi[b.kode] })),
    penandaHubungan: i.penandaHubungan,
    penandaNama: i.penandaNama,
    pakaiPenerjemah: i.pakaiPenerjemah,
    penerjemahNama: i.penerjemahNama,
    penerjemahBahasa: i.penerjemahBahasa,
    keputusan: i.keputusan,
    saksiPetugas: i.saksiPetugas,
    waktu: i.waktu,
  };
}

export const periksaIsian = (i: IsianIc) => periksaIc(untukPeriksa(i), jamSekarang());

const kosongJadiUndef = (s: string) => (s.trim() ? s.trim() : undefined);

export function keInput(i: IsianIc): InformedConsentInput {
  const sendiri = i.penandaHubungan === HUBUNGAN_SENDIRI;
  return {
    tindakan: { id: i.tindakan.id, nama: i.tindakan.nama.trim(), kategori: i.tindakan.kategori },
    dokterPelaksanaId: i.dokterPelaksanaId,
    pemberiInformasiId: i.pemberiSama ? undefined : i.pemberiInformasiId,
    informasi: BUTIR_INFORMASI
      .map((b) => ({ kode: b.kode, isi: i.informasi[b.kode].isi.trim(), dipahami: i.informasi[b.kode].dipahami }))
      .filter((b) => b.isi),
    pertanyaanPasien: kosongJadiUndef(i.pertanyaanPasien),
    penanda: {
      hubungan: i.penandaHubungan,
      nama: sendiri ? "" : i.penandaNama.trim(),
      jenisKelamin: sendiri || !i.penandaJk ? undefined : i.penandaJk,
      tglLahir: sendiri ? undefined : kosongJadiUndef(i.penandaTglLahir),
      alamat: kosongJadiUndef(i.penandaAlamat),
      telepon: kosongJadiUndef(i.penandaTelepon),
    },
    penerjemah: i.pakaiPenerjemah ? { nama: i.penerjemahNama.trim(), bahasa: i.penerjemahBahasa.trim() } : null,
    keputusan: i.keputusan === "menolak" ? "menolak" : "setuju",
    alasanTolak: i.keputusan === "menolak" ? kosongJadiUndef(i.alasanTolak) : undefined,
    saksiPetugas: i.saksiPetugas.trim(),
    saksiPasien: kosongJadiUndef(i.saksiPasien),
    ttd: i.ttd,
    waktuPersetujuan: i.waktu,
  };
}

/** Jam dinding form → ISO untuk pratinjau (zona browser = zona RS di kebanyakan kasus). */
function isoDariJam(jam: string): string {
  const d = new Date(jam);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

/** Detail sementara untuk pratinjau cetak sebelum disimpan. */
export function draftDetail(i: IsianIc, p: ICPatient, petugas: string): InformedConsentDetailDTO {
  const input = keInput(i);
  const sendiri = i.penandaHubungan === HUBUNGAN_SENDIRI;
  const kini = new Date().toISOString();
  return {
    id: "draf",
    noFormulir: "DRAF",
    format: 2,
    tindakanId: i.tindakan.id ?? null,
    tindakanNama: i.tindakan.nama,
    tindakanKategori: i.tindakan.kategori ?? null,
    informasi: input.informasi,
    pertanyaanPasien: input.pertanyaanPasien ?? null,
    tujuan: null, manfaat: null, risiko: [], risikoLain: null, alternatif: null, konsekuensiTolak: null,
    keputusan: input.keputusan,
    alasanTolak: input.alasanTolak ?? null,
    penandaHubungan: i.penandaHubungan,
    penandaNama: sendiri ? p.name : i.penandaNama,
    penandaDetail: sendiri
      ? { jenisKelamin: p.gender, tglLahir: p.tanggalLahir, alamat: input.penanda.alamat, telepon: input.penanda.telepon }
      : { jenisKelamin: input.penanda.jenisKelamin, tglLahir: input.penanda.tglLahir, alamat: input.penanda.alamat, telepon: input.penanda.telepon },
    penerjemah: input.penerjemah ?? null,
    saksi1: input.saksiPetugas || null,
    saksi2: input.saksiPasien ?? null,
    namaDokter: i.dokterPelaksana,
    pemberiInformasi: i.pemberiSama ? null : i.pemberiInformasi,
    signatureMethod: i.ttd.penanda?.metode ?? null,
    hasSignature: !!i.ttd.penanda,
    signedAt: null,
    waktuPersetujuan: isoDariJam(i.waktu),
    petugas,
    createdAt: kini,
    signatureData: i.ttd.penanda?.data ?? null,
    ttdDokter: i.ttd.dokter?.data ?? null,
    ttdSaksi: i.ttd.saksi?.data ?? null,
    sidik: null,
    isiUtuh: true,
    pasien: { nama: p.name, noRm: p.noRM, tanggalLahir: p.tanggalLahir ?? null, jenisKelamin: p.gender ?? null },
  };
}

/** Kunci galat server (fields dari periksaIc server) memakai nama yang sama dengan FieldIc. */
export function petaGalatServer(fields: unknown): Partial<Record<FieldIc, string>> {
  if (!fields || typeof fields !== "object") return {};
  const out: Partial<Record<FieldIc, string>> = {};
  for (const [k, v] of Object.entries(fields as Record<string, unknown>)) {
    if (typeof v === "string" && (URUTAN_FIELD as string[]).includes(k)) out[k as FieldIc] = v;
  }
  return out;
}
