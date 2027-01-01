import type { BalansHari } from "@/lib/cairan/balans";
import type { JamCairan } from "@/lib/cairan/perJam";
import type { BelumTercatat } from "@/lib/cairan/terapiMasuk";
import type { IOEntryDTO, IOTargetDTO } from "@/lib/schemas/intakeOutput/intakeOutput";

export interface LajuUrineDTO {
  pada: string;
  jam: number;
  perKgJam: number;
  kurangJam: number;
  kurang: boolean;
}

export type JamCairanDTO = JamCairan<IOEntryDTO> & { laju: LajuUrineDTO | null };

export interface CairanLembarDTO {
  jam: JamCairanDTO[];
  hari: BalansHari;
  laju: LajuUrineDTO | null;
  target: IOTargetDTO | null;
  bolehTarget: boolean;
  belumTercatat: BelumTercatat[];
}
