import { localYmd } from "@/lib/time/localTime";
import { useSekarang } from "../board/boardShared";

export function useHariIni(hariIniServer: string): string {
  const diPeramban = localYmd(new Date(useSekarang()));
  return diPeramban > hariIniServer ? diPeramban : hariIniServer;
}
