export interface NotaKoreksiItemDTO {
  id: string;
  nama: string;
  kategori: string;
  qty: number;
  satuan: string;
  nilai: number;
}

export interface NotaKoreksiDTO {
  id: string;
  nomor: string;
  alasan: string;
  total: number;
  dibuatOleh: string;
  dibuatPada: string;
  items: NotaKoreksiItemDTO[];
}

export interface NotaTerbitDTO {
  nomor: string;
  total: number;
  lebihBayar: number;
}
