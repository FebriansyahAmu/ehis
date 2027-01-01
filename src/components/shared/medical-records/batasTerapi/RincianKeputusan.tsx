import { DaftarKet, type BarisKet } from "@/components/shared/medical-records/mutasi/IsiLembar";
import { ARTI_DASAR, INFORMASI } from "@/lib/batas-terapi/dasar";
import { tanpaResusitasi } from "@/lib/batas-terapi/status";
import { tulisDibatasi } from "@/lib/batas-terapi/terapi";
import type { DokterTercatat, KeputusanBatasDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import { tanggalKalender } from "@/lib/time/localTime";

const gabung = (bagian: readonly (string | null | false)[]): string => bagian.filter(Boolean).join(", ");

const tulisDokter = (dokter: readonly DokterTercatat[]): string => dokter.map(({ nama }) => nama).join(", ");

const tulisKonsultasi = ({ konsultan, konsultasiPada }: KeputusanBatasDTO): string =>
  gabung([tulisDokter(konsultan), konsultasiPada && tanggalKalender(konsultasiPada)]);

const susunBaris = (k: KeputusanBatasDTO): BarisKet[] => [
  ["Dasar", k.dasar && ARTI_DASAR[k.dasar].label],
  [tanpaResusitasi(k.status) ? "Dasar medis" : "Alasan", k.alasan],
  ["Wali", gabung([k.waliNama, k.waliHubungan, k.waliKontak])],
  ["Dijelaskan", k.informasi.map((kode) => INFORMASI[kode]).join("\n")],
  ["Tetap diberikan", k.perawatan],
  ["Terapi dibatasi", tulisDibatasi(k.terapi)],
  ["Tim dokter", tulisDokter(k.tim)],
  ["Konsultasi", tulisKonsultasi(k)],
  ["SK Direktur", k.nomorSk],
  ["Saksi", k.saksi],
  ["Catatan", k.catatan],
  ...k.isianLama.map(({ label, isi }): BarisKet => [label, isi]),
];

export const adaRincian = (keputusan: KeputusanBatasDTO): boolean => susunBaris(keputusan).some(([, isi]) => isi);

export const RincianKeputusan = ({ keputusan }: { keputusan: KeputusanBatasDTO }) => <DaftarKet baris={susunBaris(keputusan)} />;
