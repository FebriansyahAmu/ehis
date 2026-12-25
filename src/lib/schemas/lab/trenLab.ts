export interface TitikTrenDTO {
  labOrderId: string;
  noOrder: string;
  waktu: string;
  nilai: string;
  flag: "N" | "H" | "L" | "C" | null;
  divalidasi: boolean;
}

export interface TrenParameterDTO {
  kunci: string;
  nama: string;
  kategori: string;
  satuan: string;
  rujukan: string;
  nilaiMin: number | null;
  nilaiMax: number | null;
  titik: TitikTrenDTO[];
}

export interface TrenLabDTO {
  labOrderId: string;
  kunjunganId: string;
  waktu: string;
  parameter: TrenParameterDTO[];
}
