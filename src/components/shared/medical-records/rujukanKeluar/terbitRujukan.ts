import { ApiError } from "@/lib/api/client";
import type { RujukanEksternalDTO, RujukanEksternalInput, RujukanKonteksDTO } from "@/lib/api/rujukanEksternal/rujukanEksternal";
import { MASA_BERLAKU_HARI, tambahHari, type FieldRujukan, type IsianRujukan } from "./rujukanKeluarShared";

const FIELD_SERVER: Readonly<Record<string, FieldRujukan>> = {
  tujuanRujukan: "tujuan",
  poliTujuan: "poli",
  jnsPelayanan: "jnsPelayanan",
  tglRujukan: "tglRujukan",
  tglRencanaKunjungan: "tglRencana",
  diagnosa: "diagKode",
};

const TANPA_KODE = { kode: "", nama: "" };

export function keInputRujukan(isian: IsianRujukan): RujukanEksternalInput {
  const prb = isian.tipeRujukan === "2";
  return {
    tglRujukan: isian.tglRujukan,
    tglRencanaKunjungan: isian.tglRencana,
    jnsPelayanan: isian.jnsPelayanan,
    tipeRujukan: isian.tipeRujukan,
    catatan: isian.catatan.trim(),
    tujuanRujukan: isian.tujuan ?? TANPA_KODE,
    poliTujuan: prb ? TANPA_KODE : (isian.poli ?? TANPA_KODE),
    diagnosa: { kode: isian.diagKode },
  };
}

export function suratContoh(isian: IsianRujukan, konteks: RujukanKonteksDTO, urutan: number): RujukanEksternalDTO {
  const input = keInputRujukan(isian);
  const nomor = `DEMO-${String(urutan).padStart(3, "0")}`;
  const kini = new Date().toISOString();
  return {
    id: `demo-${Date.now()}`,
    nomor,
    pencatat: konteks.user,
    createdAt: kini,
    detail: {
      jenis: konteks.jenis,
      noRujukan: nomor,
      tglRujukan: input.tglRujukan,
      tglRencanaKunjungan: input.tglRencanaKunjungan,
      tglBerlakuKunjungan: tambahHari(input.tglRujukan, MASA_BERLAKU_HARI),
      jnsPelayanan: input.jnsPelayanan,
      tipeRujukan: input.tipeRujukan,
      catatan: input.catatan || undefined,
      asalRujukan: konteks.asal,
      tujuanRujukan: input.tujuanRujukan,
      poliTujuan: input.poliTujuan,
      diagnosa: { kode: isian.diagKode, nama: konteks.diagnosa.find((d) => d.kode === isian.diagKode)?.nama ?? "" },
      peserta: { ...konteks.peserta, noKartu: konteks.peserta.noKartuSamar },
      dokterPerujuk: konteks.dokterPerujuk,
      noSep: konteks.sep?.noSep,
      terbitAt: kini,
      pencatat: konteks.user,
    },
  };
}

export function galatDariServer(e: unknown): Partial<Record<FieldRujukan, string>> {
  const fields = e instanceof ApiError ? (e.details as { fields?: Record<string, string> } | undefined)?.fields : undefined;
  return Object.fromEntries(
    Object.entries(fields ?? {}).flatMap(([nama, pesan]) => (FIELD_SERVER[nama] ? [[FIELD_SERVER[nama], pesan]] : [])),
  );
}
