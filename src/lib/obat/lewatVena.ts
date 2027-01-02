import { RUTE_CFG } from "@/lib/master/obatMock";

const INFUS = "IV Drip";
const BOLUS = "IV Bolus";
const TANPA_CARA: readonly string[] = ["IV", RUTE_CFG.IV.label];

export const RUTE_INFUS: readonly string[] = [INFUS];

export const bisaInfus = (rute: string): boolean => RUTE_INFUS.includes(rute) || TANPA_CARA.includes(rute);

export const lewatVena = (rute: string): boolean => bisaInfus(rute) || rute === BOLUS;
