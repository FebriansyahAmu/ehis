import type { KonsultasiJawabInput } from "@/lib/schemas/konsultasi/konsultasi";

export type IsianJawaban = Required<KonsultasiJawabInput>;

export const JAWABAN_KOSONG: IsianJawaban = { asesmen: "", rekomendasi: "", tindakLanjut: "", followUp: "" };

export const isiJawaban = ({ followUp, ...isian }: IsianJawaban): KonsultasiJawabInput => ({ ...isian, followUp: followUp || undefined });
