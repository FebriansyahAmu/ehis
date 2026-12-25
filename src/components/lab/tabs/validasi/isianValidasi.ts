import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { LabOrder } from "../../labShared";

export interface IsianValidasi {
  catatan: string;
  validatorId: string | null;
}

export const DRAF_VALIDASI = jenisDraf<IsianBerdasar<IsianValidasi>>("validasi-lab", "Validasi hasil");

export const VALIDASI_KOSONG: IsianValidasi = { catatan: "", validatorId: null };

export const bisaDivalidasi = ({ status }: Pick<LabOrder, "status">): boolean => status === "Divalidasi";
