import Link from "next/link";
import { BedDouble, ClipboardList } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { LABEL_KELAS } from "@/lib/ruangan/jenisRuangan";
import type { PenilaianStateDTO } from "@/lib/schemas/intensif/penilaian";

export function TanpaKriteria({ tempat }: Pick<PenilaianStateDTO, "tempat">) {
  const bolehBuat = useCan()("master.skala", "create");
  const Ikon = tempat ? ClipboardList : BedDouble;
  return (
    <Card className={KARTU}>
      <Empty className="gap-3 p-8 md:p-10">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="mb-0 bg-slate-100 text-slate-600"><Ikon aria-hidden="true" /></EmptyMedia>
          <EmptyTitle className="text-sm">{tempat ? `Kriteria ${LABEL_KELAS[tempat.jenis]} belum dibuat` : "Pasien tidak sedang di ruangan intensif"}</EmptyTitle>
          <EmptyDescription className="text-xs/relaxed">
            {tempat ? "Penilaian masuk dan keluar bisa diisi sesudah kriterianya dibuat di Master, Kriteria Intensif." : "Penilaian baru hanya bisa dibuat selama pasien menempati ruangan intensif."}
          </EmptyDescription>
        </EmptyHeader>
        {tempat && bolehBuat && (
          <EmptyContent>
            <Button asChild variant="outline" size="xs" className={SENTUH}>
              <Link href={`/ehis-master/kriteria-intensif?jenis=${tempat.jenis}`}>Buat kriteria {LABEL_KELAS[tempat.jenis]}</Link>
            </Button>
          </EmptyContent>
        )}
      </Empty>
    </Card>
  );
}
