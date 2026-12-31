import { useParamUrl } from "@/hooks/useParamUrl";
import { SARINGAN_INTENSIF, type SaringanIntensif } from "@/lib/intensif/ringkasan";

export function useSaringanIntensif(): [SaringanIntensif | null, (saringan: SaringanIntensif | null) => void] {
  const [mentah, ubah] = useParamUrl("saring");
  return [SARINGAN_INTENSIF.find((s) => s === mentah) ?? null, ubah];
}
