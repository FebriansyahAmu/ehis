import { hashPii } from "@/lib/crypto/pii";
import type { PenandaPasien } from "@/lib/dal/antrean/identitasDal";
import type { IdentitasPasienInput } from "@/lib/schemas/antrean/anjungan";

type Penanda = Pick<IdentitasPasienInput, "jenis" | "nomor">;

export function penandaDari({ jenis, nomor }: Penanda): PenandaPasien {
  if (jenis === "noRm") return { noRm: nomor };
  return jenis === "nik" ? { nikHash: hashPii(nomor) } : { kartuHash: hashPii(nomor) };
}

export const sidikIdentitas = ({ jenis, nomor }: Penanda): string => hashPii(`${jenis}:${nomor}`);
