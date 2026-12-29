import type { DpjpTersediaDTO } from "@/lib/schemas/bpjs/dpjpMapping";
import type { JadwalKontrolDTO } from "@/lib/schemas/jadwalKontrol/jadwalKontrol";
import { resolvePoliBpjs } from "@/lib/spri/smfPoli";

export interface PoliGrup {
  kode: string;
  nama: string;
  dokter: DpjpTersediaDTO[];
}

type SuratTersimpan = Pick<JadwalKontrolDTO, "poliKontrol" | "poliNama" | "dokterId">;

const TANPA_POLI = { kode: "", nama: "Poli umum / belum dipetakan" };

export function grupPoli(daftar: readonly DpjpTersediaDTO[], tersimpan: SuratTersimpan | null): PoliGrup[] {
  const peta = new Map<string, PoliGrup>();
  const grup = ({ kode, nama }: { kode: string; nama: string }): PoliGrup => {
    const isi = peta.get(kode) ?? { kode, nama, dokter: [] };
    peta.set(kode, isi);
    return isi;
  };

  for (const dokter of daftar) grup(resolvePoliBpjs(dokter.spesialistik) ?? TANPA_POLI).dokter.push(dokter);

  if (tersimpan) {
    const { dokter } = grup({ kode: tersimpan.poliKontrol, nama: tersimpan.poliNama });
    const dokterSurat = daftar.find((d) => d.dokterId === tersimpan.dokterId);
    if (dokterSurat && !dokter.includes(dokterSurat)) dokter.push(dokterSurat);
  }

  return [...peta.values()].sort((a, b) => Number(!a.kode) - Number(!b.kode) || a.nama.localeCompare(b.nama, "id"));
}
