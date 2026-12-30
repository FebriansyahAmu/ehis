import type { LocationNode, OrganizationNode } from "@/components/master/ruangan/ruanganShared";
import { galatIsian, type GalatIsian } from "@/lib/schemas/galatIsian";
import { CreateRuanganInput, CreateUnitInput, type AlamatDTO } from "@/lib/schemas/ruangan";
import { alamatTerisi } from "./alamat";
import { galatBed } from "./bed";
import { ruanganBaru, unitBaru } from "./isian";

const galatAlamat = (medan: string, alamat: AlamatDTO | undefined): GalatIsian =>
  alamat && !alamatTerisi(alamat) ? { [medan]: "Alamatnya masih kosong. Isi alamatnya, atau nyalakan pilihan di atas." } : {};

export const galatUnit = (n: OrganizationNode): GalatIsian => ({
  ...galatIsian(CreateUnitInput.safeParse(unitBaru(n))),
  ...galatAlamat("alamat", n.ikutAlamatRs ? undefined : n.alamat),
});

export function galatRuangan(n: LocationNode): GalatIsian {
  const isian = ruanganBaru(n);
  return {
    ...galatBed(isian),
    ...galatIsian(CreateRuanganInput.safeParse(isian)),
    ...galatAlamat("alamatOverride", n.alamatOverride),
  };
}
