interface KunjunganSelesai {
  unit: string;
  status: string;
  disposisi: string | null;
}

export const menungguRanap = ({ unit, status, disposisi }: KunjunganSelesai): boolean =>
  unit === "IGD" && status === "Completed" && disposisi === "Rawat_Inap";
