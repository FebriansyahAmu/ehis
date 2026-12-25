import { createHash } from "node:crypto";
import { bacaInformasi, bacaPenanda, bacaPenerjemah, bacaTtdLain } from "./isiFormulir";

export interface FormulirBersidik {
  noFormulir: string;
  tindakanNama: string;
  namaDokter: string;
  pemberiInformasi?: string | null;
  informasi?: unknown;
  pertanyaanPasien?: string | null;
  penandaHubungan: string;
  penandaNama: string;
  penandaDetail?: unknown;
  penerjemah?: unknown;
  keputusan: string;
  alasanTolak?: string | null;
  saksi1?: string | null;
  saksi2?: string | null;
  waktuPersetujuan: Date;
  signatureData?: string | null;
  ttdLain?: unknown;
}

export function hitungSidik(f: FormulirBersidik): string {
  const penanda = bacaPenanda(f.penandaDetail);
  const penerjemah = bacaPenerjemah(f.penerjemah);
  const isi = [
    f.noFormulir,
    f.tindakanNama,
    f.namaDokter,
    f.pemberiInformasi ?? null,
    bacaInformasi(f.informasi).map((b) => [b.kode, b.isi, b.dipahami]),
    f.pertanyaanPasien ?? null,
    f.penandaHubungan,
    f.penandaNama,
    penanda && [penanda.jenisKelamin ?? null, penanda.tglLahir ?? null, penanda.alamat ?? null, penanda.telepon ?? null],
    penerjemah && [penerjemah.nama, penerjemah.bahasa],
    f.keputusan,
    f.alasanTolak ?? null,
    f.saksi1 ?? null,
    f.saksi2 ?? null,
    f.waktuPersetujuan.toISOString(),
    f.signatureData ?? null,
    bacaTtdLain(f.ttdLain, "dokter"),
    bacaTtdLain(f.ttdLain, "saksi"),
  ];
  return createHash("sha256").update(JSON.stringify(isi)).digest("hex");
}
