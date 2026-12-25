import { HUBUNGAN_SENDIRI } from "@/lib/informed-consent/aturanIc";
import type { IsianIc, PeranTtd } from "./icForm";

export const PERAN_TTD: readonly PeranTtd[] = ["penanda", "dokter", "saksi"];

export function sidikTtd(i: IsianIc, peran: PeranTtd): string {
  const sendiri = i.penandaHubungan === HUBUNGAN_SENDIRI;
  return JSON.stringify([
    i.tindakan.nama.trim(),
    i.dokterPelaksanaId,
    i.pemberiSama ? null : i.pemberiInformasiId,
    Object.entries(i.informasi).map(([kode, b]) => [kode, b.isi.trim(), !!b.isi.trim() && b.dipahami]),
    i.pertanyaanPasien.trim(),
    i.penandaHubungan,
    sendiri ? null : [i.penandaNama.trim(), i.penandaJk, i.penandaTglLahir],
    i.penandaAlamat.trim(),
    i.penandaTelepon.trim(),
    i.pakaiPenerjemah ? [i.penerjemahNama.trim(), i.penerjemahBahasa.trim()] : null,
    i.keputusan,
    i.keputusan === "menolak" ? i.alasanTolak.trim() : null,
    i.waktu,
    peran === "saksi" ? i.saksiPetugas.trim() : null,
  ]);
}

export const ttdBasi = (i: IsianIc): PeranTtd[] =>
  PERAN_TTD.filter((peran) => {
    const ttd = i.ttd[peran];
    return !!ttd && ttd.sidik !== sidikTtd(i, peran);
  });

export function tanpaTtd(ttd: IsianIc["ttd"], peran: PeranTtd): IsianIc["ttd"] {
  const sisa = { ...ttd };
  delete sisa[peran];
  return sisa;
}
