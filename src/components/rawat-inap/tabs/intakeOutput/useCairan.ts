import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { addIOEntry, deleteIOEntry, getIntakeOutput, setIOTarget, setIwlManual } from "@/lib/api/intakeOutput/intakeOutput";
import type { IwlManual } from "@/lib/cairan/balans";
import { adalahUuid, uuidBaru } from "@/lib/core/uuid";
import type { RawatInapPatientDetail } from "@/lib/data";
import { kirimSekali } from "@/lib/draf/kirimSekali";
import type {
  IOEntryDTO, IOEntryInput, IOTargetDTO, IOTargetInput, IntakeOutputDTO, IwlManualInput,
} from "@/lib/schemas/intakeOutput/intakeOutput";
import { ATURAN_BAWAAN, dinasPada } from "@/lib/shift/jamShift";
import { localInputToIso, toLocalInputValue } from "@/lib/time/localTime";

const CONTOH = "Contoh";

function entriContoh(id: string, waktu: string, isi: Pick<IOEntryDTO, "tipe" | "kategori" | "volume"> & Partial<IOEntryDTO>): IOEntryDTO {
  return {
    subKategori: "", catatan: "", pencatat: CONTOH, ...isi,
    id, pada: localInputToIso(waktu) ?? waktu, waktu: waktu.slice(11, 16), ...dinasPada(ATURAN_BAWAAN, waktu),
  };
}

const targetContoh = (target: IOTargetInput, updatedAt: string, updatedBy = CONTOH): IOTargetDTO => ({ ...target, catatan: target.catatan ?? "", updatedBy, updatedAt });

type PasienCairan = Pick<RawatInapPatientDetail, "id" | "intakeOutput" | "vitalSigns" | "admitDate">;

function dariContoh({ intakeOutput: contoh, vitalSigns: v, admitDate }: PasienCairan): IntakeOutputDTO {
  const t = contoh?.targetDPJP;
  return {
    entries: (contoh?.entries ?? []).map((e) => entriContoh(e.id, `${e.tanggal}T${e.waktu}`, { ...e, subKategori: e.subKategori ?? "", catatan: e.catatan ?? "" })),
    target: t ? targetContoh({ restriksiIntake: t.restriksiIntake ?? null, targetBalance: t.targetBalance ?? null, catatan: t.catatan }, t.updatedAt ?? "", t.updatedBy) : null,
    pengukuran: [{ tanggal: "", beratBadan: v?.beratBadan ?? null, suhu: v?.suhu ?? null }],
    iwlManual: [],
    aturanShift: ATURAN_BAWAAN,
    masa: { mulai: toLocalInputValue(admitDate), akhir: null },
  };
}

const gabungEntri = (lama: readonly IOEntryDTO[], baru: IOEntryDTO): IOEntryDTO[] =>
  [...lama.filter((e) => e.id !== baru.id), baru].sort((a, b) => a.pada.localeCompare(b.pada));

const gabungIwl = (lama: readonly IwlManual[], baru: IwlManual): IwlManual[] => [baru, ...lama.filter((m) => m.tanggal !== baru.tanggal)];

export function useCairan(pasien: PasienCairan) {
  const { id: kunjunganId } = pasien;
  const nyata = adalahUuid(kunjunganId);
  const ambil = useCallback(
    async (signal: AbortSignal, lama: IntakeOutputDTO | null) =>
      nyata ? getIntakeOutput(kunjunganId, signal) : lama ?? dariContoh(pasien),
    [nyata, kunjunganId, pasien],
  );
  const { data, terkini, galat, muat, ganti } = useMuat(ambil);

  function ubah(perubahan: (lama: IntakeOutputDTO) => Partial<IntakeOutputDTO>) {
    const lama = terkini.current;
    if (lama && ganti({ ...lama, ...perubahan(lama) })) void muat();
  }

  async function catat(isi: IOEntryInput): Promise<IOEntryDTO> {
    const baru = nyata
      ? await kirimSekali(`cairan:${kunjunganId}`, isi, (input, id) => addIOEntry(kunjunganId, input, id))
      : entriContoh(uuidBaru(), toLocalInputValue(isi.waktu), { ...isi, subKategori: isi.subKategori ?? "", catatan: isi.catatan ?? "" });
    ubah((lama) => ({ entries: gabungEntri(lama.entries, baru) }));
    return baru;
  }

  async function hapus(id: string): Promise<void> {
    if (nyata) await deleteIOEntry(kunjunganId, id);
    ubah((lama) => ({ entries: lama.entries.filter((e) => e.id !== id) }));
  }

  async function simpanTarget(isi: IOTargetInput): Promise<void> {
    const target = nyata
      ? await kirimSekali(`target-cairan:${kunjunganId}`, isi, (input, id) => setIOTarget(kunjunganId, input, id))
      : targetContoh(isi, new Date().toISOString());
    ubah(() => ({ target }));
  }

  async function simpanIwl(isi: IwlManualInput): Promise<void> {
    const iwl = nyata
      ? await kirimSekali(`iwl:${kunjunganId}`, isi, (input, id) => setIwlManual(kunjunganId, input, id))
      : { ...isi, pencatat: CONTOH };
    ubah((lama) => ({ iwlManual: gabungIwl(lama.iwlManual, iwl) }));
  }

  return { data, galat, muat, catat, hapus, simpanTarget, simpanIwl };
}
