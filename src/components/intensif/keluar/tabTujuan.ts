export type TabTujuan = "resep" | "terapi" | "ventilator" | "mutasi" | "rujukan" | "pulang";

export type BukaTab = (tab: TabTujuan) => void;
