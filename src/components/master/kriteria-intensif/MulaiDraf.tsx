import { BookOpenCheck, ClipboardPlus } from "lucide-react";
import { TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { useAksi } from "@/hooks/useAksi";
import { ACUAN_KRITERIA } from "@/lib/intensif/kriteria/acuan";
import { LABEL_KELAS, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { AsalDraf } from "@/lib/schemas/master/kriteriaIntensif";
import { cn } from "@/lib/ui/utils";

export function MulaiDraf({ jenis, bolehBuat, onMulai }: { jenis: JenisIntensif; bolehBuat: boolean; onMulai: (dari: AsalDraf) => Promise<void> }) {
  const { memproses, galat, jalankan } = useAksi();
  const acuan = ACUAN_KRITERIA[jenis];
  const mulai = (dari: AsalDraf) => void jalankan(() => onMulai(dari));

  return (
    <Card className={KARTU}>
      <Empty className="gap-3 p-8 md:p-10">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="mb-0 bg-emerald-50 text-emerald-700">
            <ClipboardPlus aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle className="text-sm">{LABEL_KELAS[jenis]} belum punya kriteria</EmptyTitle>
          <EmptyDescription className="text-xs/relaxed">
            {bolehBuat
              ? acuan
                ? `Acuannya berisi ${acuan.masuk.length} kriteria masuk dan ${acuan.keluar.length} kriteria keluar dari pedoman dan aturan rumah sakit lain. Hasilnya berstatus Draf, dan tim ruangan memeriksanya sebelum diberlakukan.`
                : "Belum ada acuan untuk jenis ruangan ini. Mulai dari daftar kosong."
              : "Pengelola Master perlu membuatnya sebelum penilaian masuk dan keluar bisa diisi di rekam medis."}
          </EmptyDescription>
        </EmptyHeader>
        {bolehBuat && (
          <EmptyContent className="gap-2">
            <div className="flex flex-wrap justify-center gap-1.5">
              {acuan && (
                <Button type="button" size="xs" aria-disabled={memproses} onClick={() => mulai("acuan")} className={cn(SENTUH, TOMBOL_UTAMA)}>
                  {memproses ? <Spinner aria-hidden="true" /> : <BookOpenCheck aria-hidden="true" />} Mulai dari acuan
                </Button>
              )}
              <Button type="button" variant="outline" size="xs" aria-disabled={memproses} onClick={() => mulai("kosong")} className={SENTUH}>
                Mulai dari daftar kosong
              </Button>
            </div>
            <p role="alert" className="text-xs text-rose-700 empty:hidden">{galat}</p>
          </EmptyContent>
        )}
      </Empty>
    </Card>
  );
}
