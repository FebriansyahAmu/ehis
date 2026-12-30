import { z } from "zod";
import type { LocationNode, OrganizationNode } from "@/components/master/ruangan/ruanganShared";
import { galatIsian, type GalatIsian } from "@/lib/schemas/galatIsian";
import { CreateBedInput, CreateRuanganInput, CreateUnitInput, type AlamatDTO } from "@/lib/schemas/ruangan";
import { alamatTerisi } from "./alamat";
import { isianBed, ruanganBaru, unitBaru } from "./isian";

const IsiRuangan = CreateRuanganInput.extend({ beds: z.array(CreateBedInput) });

const galatAlamat = (medan: string, alamat: AlamatDTO | undefined): GalatIsian =>
  alamat && !alamatTerisi(alamat) ? { [medan]: "Alamatnya masih kosong. Isi alamatnya, atau nyalakan pilihan di atas." } : {};

export const galatUnit = (n: OrganizationNode): GalatIsian => ({
  ...galatIsian(CreateUnitInput.safeParse(unitBaru(n))),
  ...galatAlamat("alamat", n.ikutAlamatRs ? undefined : n.alamat),
});

export const galatRuangan = (n: LocationNode): GalatIsian => ({
  ...galatIsian(IsiRuangan.safeParse({ ...ruanganBaru(n), beds: n.beds.map(isianBed) })),
  ...galatAlamat("alamatOverride", n.alamatOverride),
});
