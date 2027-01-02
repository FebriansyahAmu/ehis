import { useCallback, useMemo } from "react";
import { useAturanShift } from "@/hooks/useAturanShift";
import { useMuat } from "@/hooks/useMuat";
import { useSaat } from "@/hooks/useSaat";
import { getCairanBerjalan } from "@/lib/api/intakeOutput/intakeOutput";
import { usulanVolume, type UsulanVolume } from "@/lib/cairan/terapiMasuk";
import { rentangLembar } from "@/lib/intensif/pantau/lembar";
import type { ObatInfusDTO, TerapiBerjalanDTO } from "@/lib/schemas/intakeOutput/intakeOutput";
import { dinasPada } from "@/lib/shift/jamShift";
import { localInputToIso, toLocalInputValue } from "@/lib/time/localTime";

export interface TerapiDiusulkan extends TerapiBerjalanDTO {
  usulan: UsulanVolume;
}

export interface CairanBerjalan {
  terapi: readonly TerapiDiusulkan[];
  obat: readonly ObatInfusDTO[];
}

const KOSONG: CairanBerjalan = { terapi: [], obat: [] };
const keMs = (waktuLokal: string): number => Date.parse(localInputToIso(waktuLokal) ?? "");

export function useCairanBerjalan(kunjunganId: string, waktu: string | null) {
  const ambil = useCallback((signal: AbortSignal) => getCairanBerjalan(kunjunganId, signal), [kunjunganId]);
  const { data, galat, muat } = useMuat(ambil);
  const aturan = useAturanShift();
  const kini = useSaat();

  const berjalan = useMemo((): CairanBerjalan => {
    const jam = waktu ?? toLocalInputValue(new Date(kini).toISOString());
    const sampai = waktu ? keMs(waktu) : kini;
    if (!data || Number.isNaN(sampai)) return KOSONG;
    const awalHari = keMs(rentangLembar(aturan, dinasPada(aturan, jam).tanggal).mulai);
    return {
      terapi: data.terapi.flatMap((satu) => {
        const usulan = usulanVolume(satu, { hingga: satu.hingga === null ? null : Date.parse(satu.hingga), awalHari, sampai });
        return usulan ? [{ ...satu, usulan }] : [];
      }),
      obat: data.obat.filter(({ pada }) => Date.parse(pada) <= sampai),
    };
  }, [aturan, data, kini, waktu]);

  return { berjalan, galat, muat };
}
