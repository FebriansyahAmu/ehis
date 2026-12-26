import { KematianInput, type JenisKematian, type KematianDTO } from "@/lib/schemas/disposisi/kematian";

export interface IsianKematian {
  noSurat: string;
  sebabLangsung: string;
  sebabDasar: string;
  kondisiLain: string;
  selang: string;
  jenis: JenisKematian | null;
  pemeriksaId: string;
  pemeriksaNama: string;
  penerimaNama: string;
  penerimaHubungan: string;
  penerimaTelepon: string;
}

interface Keluarga {
  nama: string;
  hubungan: string;
  telepon: string;
}

const MEDAN_PENERIMA: Record<string, keyof IsianKematian> = {
  nama: "penerimaNama", hubungan: "penerimaHubungan", telepon: "penerimaTelepon",
};

export function isianKematianAwal(tersimpan?: KematianDTO, keluarga?: Keluarga): IsianKematian {
  const penerima = tersimpan?.penerima ?? keluarga;
  return {
    noSurat: tersimpan?.noSurat ?? "",
    sebabLangsung: tersimpan?.sebabLangsung ?? "",
    sebabDasar: tersimpan?.sebabDasar ?? "",
    kondisiLain: tersimpan?.kondisiLain ?? "",
    selang: tersimpan?.selang ?? "",
    jenis: tersimpan?.jenis ?? null,
    pemeriksaId: tersimpan?.pemeriksa.pegawaiId ?? "",
    pemeriksaNama: tersimpan?.pemeriksa.nama ?? "",
    penerimaNama: penerima?.nama ?? "",
    penerimaHubungan: penerima?.hubungan ?? "",
    penerimaTelepon: penerima?.telepon ?? "",
  };
}

type GalatKematian = Partial<Record<keyof IsianKematian, string>>;

export function periksaKematian(isian: IsianKematian): { data: KematianInput } | { galat: GalatKematian } {
  const { penerimaNama, penerimaHubungan, penerimaTelepon, ...isi } = isian;
  const hasil = KematianInput.safeParse({
    ...isi, penerima: { nama: penerimaNama, hubungan: penerimaHubungan, telepon: penerimaTelepon },
  });
  if (hasil.success) return { data: hasil.data };
  const galat: GalatKematian = {};
  for (const { path, message } of hasil.error.issues) {
    const medan = path[0] === "penerima" ? MEDAN_PENERIMA[String(path[1])] : (path[0] as keyof IsianKematian);
    galat[medan] ??= message;
  }
  return { galat };
}
