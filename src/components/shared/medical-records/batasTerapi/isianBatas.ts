import { membatasiTerapi, periksaKeputusan, perluTim, type IsianKeputusan } from "@/lib/batas-terapi/aturan";
import { diputuskanPasien, type Dasar, type KodeInformasi } from "@/lib/batas-terapi/dasar";
import { tanpaResusitasi, type StatusResusitasi } from "@/lib/batas-terapi/status";
import type { TerapiDibatasi } from "@/lib/batas-terapi/terapi";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { DokterTercatat, KeputusanBatasDTO, TetapkanInput } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { GalatIsian } from "@/lib/schemas/galatIsian";

export interface IsianBatas {
  menggantikan: string | null;
  status: StatusResusitasi | null;
  dasar: Dasar | null;
  alasan: string;
  waliNama: string;
  waliHubungan: string;
  waliKontak: string;
  informasi: readonly KodeInformasi[];
  perawatan: string;
  terapi: TerapiDibatasi;
  tim: readonly DokterTercatat[];
  konsultan: readonly DokterTercatat[];
  konsultasiPada: string;
  catatan: string;
}

const KOSONG: IsianBatas = {
  menggantikan: null,
  status: null,
  dasar: null,
  alasan: "",
  waliNama: "",
  waliHubungan: "",
  waliKontak: "",
  informasi: [],
  perawatan: "",
  terapi: {},
  tim: [],
  konsultan: [],
  konsultasiPada: "",
  catatan: "",
};

export const DRAF_BATAS_TERAPI = jenisDraf<IsianBerdasar<IsianBatas>>("batas-terapi", "Keputusan batas terapi");

export function isianAwal(berlaku: KeputusanBatasDTO | null): IsianBatas {
  if (!berlaku || !tanpaResusitasi(berlaku.status)) return { ...KOSONG, menggantikan: berlaku?.id ?? null };
  return {
    ...KOSONG,
    menggantikan: berlaku.id,
    status: berlaku.status,
    dasar: berlaku.dasar,
    alasan: berlaku.alasan ?? "",
    waliNama: berlaku.waliNama ?? "",
    waliHubungan: berlaku.waliHubungan ?? "",
    waliKontak: berlaku.waliKontak ?? "",
    perawatan: berlaku.perawatan ?? "",
    terapi: berlaku.terapi,
    tim: berlaku.tim,
    konsultan: berlaku.konsultan,
    konsultasiPada: berlaku.konsultasiPada ?? "",
  };
}

const TANPA_WALI = {
  waliNama: "", waliHubungan: "", waliKontak: "", tim: [], konsultan: [], konsultasiPada: "",
} satisfies Partial<IsianBatas>;

function yangBerlaku(isian: IsianBatas): IsianBatas {
  const { menggantikan, status, dasar, catatan } = isian;
  if (!tanpaResusitasi(status)) return { ...KOSONG, menggantikan, status, catatan };
  return { ...isian, ...(diputuskanPasien(dasar) && TANPA_WALI), ...(status !== "Kenyamanan" && { perawatan: "" }) };
}

const id = ({ pegawaiId }: DokterTercatat): string => pegawaiId;

const keKeputusan = (isian: IsianBatas): IsianKeputusan => ({
  ...isian,
  tim: isian.tim.map(id),
  konsultan: isian.konsultan.map(id),
  konsultasiPada: isian.konsultasiPada || null,
});

export interface KonteksIsian {
  hariIni: string;
  kebijakanAda: boolean;
  pemutusId: string;
  saksiAda: boolean;
}

export function periksaIsian(isian: IsianBatas, { saksiAda, ...konteks }: KonteksIsian): GalatIsian {
  return {
    ...periksaKeputusan(keKeputusan(yangBerlaku(isian)), konteks),
    ...(tanpaResusitasi(isian.status) && !saksiAda && { buktiSaksi: "Minta saksinya mengonfirmasi dengan PIN" }),
  };
}

export function keInput(isian: IsianBatas & { status: StatusResusitasi }): TetapkanInput {
  const berlaku = yangBerlaku(isian);
  return {
    ...berlaku,
    aksi: "Tetapkan",
    status: isian.status,
    informasi: [...berlaku.informasi],
    tim: berlaku.tim.map(id),
    konsultan: berlaku.konsultan.map(id),
    konsultasiPada: berlaku.konsultasiPada || null,
    buktiSaksi: null,
  };
}

interface BagianIsian {
  judul: string;
  medan: readonly string[];
  tampil?: (isian: IsianBatas) => boolean;
}

const BAGIAN: readonly BagianIsian[] = [
  { judul: "Dasar medis", medan: ["dasar", "alasan"] },
  { judul: "Pengambil keputusan", medan: ["waliNama", "waliHubungan"], tampil: ({ dasar }) => dasar !== null && !diputuskanPasien(dasar) },
  { judul: "Penjelasan", medan: ["informasi"], tampil: ({ dasar }) => dasar !== null },
  { judul: "Perawatan yang tetap diberikan", medan: ["perawatan"], tampil: ({ status }) => status === "Kenyamanan" },
  { judul: "Terapi yang dibatasi", medan: ["terapi"], tampil: ({ terapi }) => membatasiTerapi(terapi) },
  { judul: "Tim dan konsultasi", medan: ["tim", "konsultan", "konsultasiPada"], tampil: (isian) => perluTim(isian) || isian.konsultan.length > 0 || isian.konsultasiPada !== "" },
  { judul: "Saksi", medan: ["buktiSaksi"] },
];

export interface KelengkapanBagian {
  judul: string;
  medan: string | null;
}

export function kelengkapan(isian: IsianBatas, kurang: GalatIsian): KelengkapanBagian[] {
  if (isian.status === null) return [{ judul: "Status", medan: "status" }];
  if (!tanpaResusitasi(isian.status)) return [];
  const berlaku = yangBerlaku(isian);
  return BAGIAN.filter(({ tampil }) => tampil?.(berlaku) ?? true)
    .map(({ judul, medan }) => ({ judul, medan: medan.find((m) => kurang[m]) ?? null }));
}
