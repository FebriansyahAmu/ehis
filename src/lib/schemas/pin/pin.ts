import { z } from "zod";
import { Pin } from "@/lib/auth/pin";

export const AturPinInput = z.object({
  sandi: z.string().min(1, "Isi kata sandi akun").max(200),
  pin: Pin,
});
export type AturPinInput = z.infer<typeof AturPinInput>;

export interface StatusPinDTO {
  diaturAt: string | null;
}
