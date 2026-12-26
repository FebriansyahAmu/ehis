// Accession Number (ACSN) radiologi — murni (tanpa I/O), dipakai radOrderService + test.
// Batas DICOM Accession Number (0008,0050) = VR SH, maks 16 karakter → format ini ≤12 karakter
// sampai 99.999 pemeriksaan/hari. Sumber: contoh resmi SatuSehat ServiceRequest rad (identifier
// type v2-0203 `ACSN`, system `http://sys-ids.kemkes.go.id/acsn/{Org_id}`), FHIR L17.

import { rsKodeHari } from "@/lib/time/rsTime";

export const ACSN_MAX_LEN = 16;

export function acsnScope(at: Date): string {
  return `R${rsKodeHari(at)}`;
}

/** Nomor ACSN dari scope + urutan, mis. `R2611180007`. */
export function formatAcsn(scope: string, seq: number): string {
  if (!Number.isInteger(seq) || seq < 1) throw new RangeError("Urutan ACSN harus bilangan bulat ≥ 1");
  const acsn = `${scope}${String(seq).padStart(4, "0")}`;
  if (acsn.length > ACSN_MAX_LEN) throw new RangeError(`ACSN melebihi ${ACSN_MAX_LEN} karakter (batas DICOM)`);
  return acsn;
}

/** ACSN sah = pola EHIS + panjang ≤16 (dipakai gerbang FHIR sebelum ServiceRequest rad dikirim). */
export function isAcsnValid(v: string | null | undefined): v is string {
  return !!v && v.length <= ACSN_MAX_LEN && /^R\d{10,}$/.test(v);
}
