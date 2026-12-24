import { cariPilihan, type Rencana } from "@/lib/antrean/apm/rencana";
import type {
  IdentitasPasienInput,
  JadwalAnjunganDTO,
  KesiapanAnjunganDTO,
  PasienAnjunganDTO,
  TiketDTO,
} from "@/lib/schemas/antrean/anjungan";
import type { AksiPermintaan, Galat } from "./usePermintaan";

export type NamaLayar = "beranda" | "cari" | "tujuan" | "periksa" | "baru" | "booking" | "tiket";

export interface Isian {
  kunci: string;
  lahir: string;
  kode: string;
}

export interface PasienTerbuka {
  identitas: IdentitasPasienInput;
  nama: string;
  slotKontrolId: string | null;
  jadwal: JadwalAnjunganDTO[];
}

export interface Tiket {
  data: TiketDTO;
  asal: "ambil" | "checkin" | "ulang" | "menungguObat";
}

interface Data {
  pasien: PasienTerbuka | null;
  rencana: Rencana | null;
  kesiapan: KesiapanAnjunganDTO | null;
  booking: TiketDTO | null;
  tiket: Tiket | null;
}

export interface ApmState extends Data {
  layar: NamaLayar;
  riwayat: NamaLayar[];
  arah: "maju" | "mundur";
  isian: Isian;
  sibuk: boolean;
  galat: Galat | null;
}

export const AWAL: ApmState = {
  layar: "beranda",
  riwayat: [],
  arah: "mundur",
  isian: { kunci: "", lahir: "", kode: "" },
  sibuk: false,
  galat: null,
  pasien: null,
  rencana: null,
  kesiapan: null,
  booking: null,
  tiket: null,
};

export type Aksi =
  | { type: "isi"; isian: Partial<Isian> }
  | { type: "ubah"; rencana: Rencana }
  | { type: "ke"; layar: NamaLayar; arah?: ApmState["arah"]; ubah?: Partial<Data> }
  | { type: "mundur" }
  | { type: "ulang" }
  | AksiPermintaan
  | { type: "jadwalBaru"; jadwal: JadwalAnjunganDTO[]; galat: Galat };

const TENANG = { sibuk: false, galat: null };

function pindah(s: ApmState, { layar, arah = "maju", ubah }: Extract<Aksi, { type: "ke" }>): ApmState {
  const pernah = s.riwayat.indexOf(layar);
  const riwayat = pernah < 0 ? [...s.riwayat, s.layar] : s.riwayat.slice(0, pernah);
  return { ...s, ...TENANG, ...ubah, layar, riwayat, arah };
}

function mundur(s: ApmState): ApmState {
  const layar = s.riwayat.at(-1) ?? "beranda";
  return layar === "beranda" ? AWAL : { ...s, ...TENANG, layar, riwayat: s.riwayat.slice(0, -1), arah: "mundur" };
}

export function reducer(s: ApmState, a: Aksi): ApmState {
  switch (a.type) {
    case "ulang":
      return AWAL;
    case "isi":
      return { ...s, galat: null, isian: { ...s.isian, ...a.isian } };
    case "ubah":
      return { ...s, galat: null, rencana: a.rencana };
    case "ke":
      return pindah(s, a);
    case "mundur":
      return mundur(s);
    case "mulai":
      return { ...s, sibuk: true, galat: null };
    case "gagal":
      return { ...s, sibuk: false, galat: a.galat };
    case "jadwalBaru":
      return { ...s, sibuk: false, galat: a.galat, pasien: s.pasien && { ...s.pasien, jadwal: a.jadwal } };
  }
}

export const terbit = (data: TiketDTO, asal: Tiket["asal"]): Aksi => ({
  type: "ke",
  layar: "tiket",
  ubah: { tiket: { data, asal } },
});

export const bukaTiket = (data: TiketDTO): Aksi =>
  data.status === "Booked"
    ? { type: "ke", layar: "periksa", ubah: { booking: data, pasien: null, rencana: null } }
    : terbit(data, "ulang");

export const keRencana = (data: Partial<Data> & Pick<Data, "rencana">): Aksi => ({
  type: "ke",
  layar: data.rencana?.slotId ? "periksa" : "tujuan",
  ubah: data,
});

const samaOrang = (a: IdentitasPasienInput | undefined, b: IdentitasPasienInput) =>
  a?.jenis === b.jenis && a.nomor === b.nomor;

export function bukaPasien(
  sebelumnya: Pick<ApmState, "pasien" | "rencana">,
  identitas: IdentitasPasienInput,
  { nama, caraBayar, slotKontrolId, tiket, menungguObat }: PasienAnjunganDTO,
  jadwal: JadwalAnjunganDTO[],
): Aksi {
  if (tiket) return bukaTiket(tiket);
  const lama = samaOrang(sebelumnya.pasien?.identitas, identitas) ? sebelumnya.rencana : null;
  const rencana = lama ?? { caraBayar, slotId: slotKontrolId };
  const masihAda = cariPilihan(jadwal, rencana.slotId) !== null;
  const data = {
    pasien: { identitas, nama, slotKontrolId, jadwal },
    rencana: masihAda ? rencana : { ...rencana, slotId: null },
    booking: null,
  };
  if (!menungguObat) return keRencana(data);
  return { type: "ke", layar: "tiket", ubah: { ...data, tiket: { data: menungguObat, asal: "menungguObat" } } };
}

export interface Langkah {
  label: string;
  layar: NamaLayar;
}

const PASIEN: Langkah = { label: "Data pasien", layar: "cari" };
const TUJUAN: Langkah = { label: "Poliklinik", layar: "tujuan" };
const PERIKSA: Langkah = { label: "Periksa", layar: "periksa" };
const KODE: Langkah = { label: "Kode booking", layar: "booking" };

const TANPA_LANGKAH: readonly NamaLayar[] = ["beranda", "baru", "tiket"];

export function langkahLayar({ layar, riwayat, booking }: ApmState): Langkah[] {
  if (TANPA_LANGKAH.includes(layar)) return [];
  if (layar === "booking" || riwayat.includes("booking")) return [KODE, PERIKSA];
  return booking && layar === "periksa" ? [PASIEN, PERIKSA] : [PASIEN, TUJUAN, PERIKSA];
}
