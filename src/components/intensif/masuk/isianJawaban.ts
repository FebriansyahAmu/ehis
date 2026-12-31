import { periksaJawaban, perluAlasanJawaban, type Jawaban } from "@/lib/intensif/jawaban";
import type { Prioritas } from "@/lib/intensif/kriteria/penilaian";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import type { BedPilihanDTO, JawabInput, PermintaanStateDTO } from "@/lib/schemas/intensif/permintaan";
import type { DokterDipilih } from "../kriteria/DokterKeputusan";
import { butirIsian, hitungButir, type IsianPenilaian } from "../kriteria/isianPenilaian";

export interface IsianJawaban {
  jawaban: Jawaban | null;
  nilaiKriteria: boolean | null;
  tanda: IsianPenilaian["tanda"];
  prioritas: Prioritas | null;
  alasan: string;
  dokter: DokterDipilih | null;
  bedId: string | null;
  sudahTiba: boolean | null;
}

export const JAWABAN_KOSONG: IsianJawaban = {
  jawaban: null, nilaiKriteria: null, tanda: {}, prioritas: null, alasan: "", dokter: null, bedId: null, sudahTiba: null,
};

export const bedBisaDipilih = (bed: readonly BedPilihanDTO[]): BedPilihanDTO[] => bed.filter(({ state }) => state === "available" || state === "target");

export function turunkanJawaban(isian: IsianJawaban, { permintaan, bahan, dokterSendiri }: PermintaanStateDTO) {
  const { jawaban } = isian;
  const bed = bedBisaDipilih(permintaan.bed);
  const berlaku = bahan?.kriteria.status === "Berlaku";
  const menilai = bahan !== null && bahan.masuk.length > 0 && (isian.nilaiKriteria ?? (berlaku && jawaban !== "Tunda" && jawaban !== "Tolak"));
  const butir = menilai ? butirIsian(bahan.masuk, isian.tanda) : [];
  const dinilai = menilai ? hitungButir(butir) : null;
  const diterima = jawaban === "Terima";
  const darurat = diterima && berlaku && !menilai;
  return {
    menilai,
    butir,
    dinilai,
    diterima,
    darurat,
    perluPrioritas: diterima && menilai,
    perluAlasan: perluAlasanJawaban(jawaban, dinilai),
    perluDokter: dokterSendiri === null,
    bed,
    bedId: bed.find(({ id }) => id === isian.bedId)?.id ?? permintaan.bedId,
    sudahTiba: diterima && (isian.sudahTiba ?? darurat),
  };
}

export function periksaIsian(isian: IsianJawaban, state: PermintaanStateDTO): GalatIsian {
  const { dinilai, diterima, darurat, perluDokter, bed, bedId } = turunkanJawaban(isian, state);
  const bedWajib = diterima && !darurat && !bedId && state.permintaan.bed.some((b) => b.state !== "unavailable");
  return {
    ...periksaJawaban(isian, dinilai),
    ...(bedWajib && { bedId: bed.length > 0 ? "Pilih bed untuk pasien ini" : "Semua bed terisi. Kosongkan satu bed dulu, atau pilih Tunda." }),
    ...(perluDokter && !isian.dokter && { dokterPegawaiId: "Pilih dokter yang memutuskan" }),
  };
}

export function isiJawaban(isian: IsianJawaban, state: PermintaanStateDTO, jawaban: Jawaban): JawabInput {
  const { menilai, butir, diterima, perluPrioritas, perluAlasan, perluDokter, bedId } = turunkanJawaban(isian, state);
  return {
    mutasiId: state.permintaan.mutasiId,
    jawabanSebelumnya: state.jawaban?.id ?? null,
    jawaban,
    nilaiKriteria: menilai,
    sidik: menilai && state.bahan ? state.bahan.sidik : null,
    terpenuhi: butir.filter((b) => b.terpenuhi).map(({ id }) => id),
    prioritas: perluPrioritas ? isian.prioritas : null,
    alasan: perluAlasan ? isian.alasan.trim() : "",
    dokterPegawaiId: perluDokter ? isian.dokter?.pegawaiId ?? null : null,
    bedId: diterima ? bedId : null,
  };
}
