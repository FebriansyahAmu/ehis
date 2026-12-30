import {
  genKode, getRSRoot, newId, ruanganKodes, unitKodes, type AnyNode, type OrganizationNode,
} from "@/components/master/ruangan/ruanganShared";
import { ALAMAT_KOSONG, alamatUnitBaru } from "./alamat";

export type JenisNodeBaru = "unit" | "sub-org" | "location";

export function nodeBaru(jenis: JenisNodeBaru, induk: OrganizationNode, nodes: AnyNode[]): AnyNode {
  if (jenis === "location") {
    return {
      id: newId("loc"),
      type: "Location",
      name: "Ruangan Baru",
      kode: genKode("R", ruanganKodes(nodes)),
      locationType: "Rawat_Inap",
      kelas: "—",
      kapasitas: 4,
      parentId: induk.id,
      beds: [],
    };
  }
  return {
    id: newId("org"),
    type: "Organization",
    name: jenis === "unit" ? "Unit Baru" : "Sub-Unit Baru",
    kode: genKode("UN", unitKodes(nodes)),
    orgType: "dept",
    active: true,
    telp: "",
    ...alamatUnitBaru(getRSRoot(nodes)?.alamat ?? ALAMAT_KOSONG, induk),
    parentId: induk.id,
  };
}
