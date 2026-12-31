import { describe, expect, it } from "vitest";
import { barisResep, bodyResep, obatDiresepkan, obatRisikoTinggi, resepKosong, salinanOrder, sudahDisalin, type IsianObat } from "@/components/shared/resep/isianResep";
import type { LabOrderDTO } from "@/lib/api/lab/labOrder";
import type { RadOrderDTO } from "@/lib/api/rad/radOrder";
import type { ResepOrderDTO } from "@/lib/api/resep/resep";
import { bodyOrderBmhp, ORDER_BMHP_KOSONG, sesudahKirimBmhp, tambahBmhp } from "../orderBmhp/isianOrderBmhp";
import { bodyOrderLab, ORDER_LAB_KOSONG, salinOrderLab, tambahTes } from "../orderLab/isianOrderLab";
import { bodyOrderRad, ORDER_RAD_KOSONG, salinOrderRad, tambahPemeriksaan } from "../orderRad/isianOrderRad";

const TES_ID = "11111111-1111-4111-8111-111111111111";
const tes = { id: TES_ID, kode: "DR", nama: "Darah rutin", kategori: "Hematologi" as const, waktuTunggu: "1 jam", harga: 50_000 };
const foto = { id: "rad-1", kode: "RAD-0001", nama: "Foto thorax", modalitas: "X-Ray" as const, modalitasFhir: "XR", waktuTunggu: "30 mnt" };
const kasa = { id: TES_ID, kode: "BHP-1", nama: "Kasa steril", satuan: "pcs", kategori: "Balut", harga: 2_000 };
const morfin: IsianObat = {
  namaObat: "Morfin", kodeObat: "OBT-1", dosis: "10 mg", signa: "PRN", jumlah: 1, rute: "IV Bolus", aturanPakai: "", kategori: "Narkotika",
  isHAM: true, durasiHari: 1,
};

describe("order lab", () => {
  it("tes yang sama tidak masuk dua kali, termasuk dari salinan", () => {
    const items = tambahTes(tambahTes([], [tes]), [tes]);
    const order = { catatan: "puasa", prioritas: "CITO", items: [{ labTestId: TES_ID, kodeTes: "DR", namaTes: "Darah rutin", kategori: "?" }] } as unknown as LabOrderDTO;
    const isian = salinOrderLab({ ...ORDER_LAB_KOSONG, items }, order);
    expect(isian.items).toHaveLength(1);
    expect(isian).toMatchObject({ catatan: "puasa", prioritas: "Cito" });
  });

  it("mengirim id katalog hanya bila id-nya sah, dan tidak pernah mengirim harga", () => {
    const items = tambahTes([], [tes, { ...tes, id: "contoh", kode: "ELE" }]);
    const body = bodyOrderLab({ ...ORDER_LAB_KOSONG, items, prioritas: "Cito" });
    expect(body.items.some((b) => "harga" in b)).toBe(false);
    expect(body).toMatchObject({
      prioritas: "CITO",
      catatan: undefined,
      items: [{ labTestId: TES_ID }, { labTestId: undefined }],
    });
  });
});

describe("order radiologi", () => {
  it("mengirim modalitas asli, bukan nama tampilannya", () => {
    const items = tambahPemeriksaan([], [foto]);
    expect(bodyOrderRad({ ...ORDER_RAD_KOSONG, items }).items).toMatchObject([{ radCatalogId: "rad-1", modalitas: "XR", region: "" }]);
    const order = { items: [{ kode: "RAD-0001" }, { kode: "RAD-0010", modalitas: "CT" }] } as unknown as RadOrderDTO;
    expect(salinOrderRad(items, order).map((b) => b.modalitas)).toEqual(["X-Ray", "CT Scan"]);
  });
});

describe("order BMHP", () => {
  it("barang yang sama menambah jumlah", () => {
    const items = tambahBmhp(tambahBmhp([], kasa), kasa);
    expect(items).toMatchObject([{ kode: "BHP-1", jumlah: 2 }]);
    expect(bodyOrderBmhp({ ...ORDER_BMHP_KOSONG, items }, { depoKode: "DEPO" }).items).toMatchObject([{ jumlah: 2, keterangan: undefined }]);
  });

  it("depo yang dipilih bertahan untuk order berikutnya", () => {
    expect(sesudahKirimBmhp({ ...ORDER_BMHP_KOSONG, depo: "Depo IGD", catatan: "x" })).toEqual({ ...ORDER_BMHP_KOSONG, depo: "Depo IGD" });
  });
});

describe("resep", () => {
  it("tanda risiko tinggi ikut terkirim", () => {
    const items = [barisResep(morfin), barisResep({ ...morfin, namaObat: "Parasetamol", isHAM: false })];
    expect(obatRisikoTinggi(items).map((b) => b.namaObat)).toEqual(["Morfin"]);
    const body = bodyResep({ ...resepKosong(morfin), items }, { depoKode: "DEPO" });
    expect(body.items.map((b) => b.isHAM)).toEqual([true, false]);
    expect(body.items[0]).toMatchObject({ aturanPakai: undefined, durasiHari: 1 });
  });

  it("obat yang sudah dihentikan tidak ikut disalin", () => {
    const henti = { pada: "2026-12-26T01:00:00Z", oleh: "dr. Sari", alasan: "Alergi", catatan: null, sebelumSerah: false };
    const order = { items: [{ ...morfin, id: "a", henti }, { ...morfin, id: "b", namaObat: "Parasetamol", henti: null }] } as unknown as ResepOrderDTO;
    expect(salinanOrder(order).map((b) => b.namaObat)).toEqual(["Parasetamol"]);
  });

  it("obat yang sudah diresepkan dikenali dari kode atau namanya, kecuali resepnya batal atau dikembalikan", () => {
    const milik = (status: string, ...items: object[]) => ({ status, items }) as unknown as ResepOrderDTO;
    const diresepkan = obatDiresepkan([
      milik("Selesai", { kodeObat: "OBT-1", namaObat: "Morfin" }), milik("Menunggu", { kodeObat: "", namaObat: "Racikan salep" }),
      milik("Dibatalkan", { kodeObat: "OBT-2", namaObat: "Furosemid" }), milik("Dikembalikan", { kodeObat: "OBT-3", namaObat: "Heparin" }),
    ]);
    expect([...diresepkan]).toEqual(["OBT-1", "Racikan salep"]);
  });

  it("salinan memakai id baru, dan asalnya tercatat", () => {
    const order = { items: [{ ...morfin, id: "lama", harga: 5_000, keterangan: null }] } as unknown as ResepOrderDTO;
    const [baris] = salinanOrder(order);
    expect(baris.id).not.toBe("lama");
    expect(baris).toMatchObject({ namaObat: "Morfin", isHAM: true, keterangan: "" });
    expect(baris).not.toHaveProperty("harga");
    expect([...sudahDisalin([baris, barisResep(morfin, "r-1")])]).toEqual(["lama", "r-1"]);
  });
});
