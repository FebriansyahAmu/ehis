export const akhirRawat = (selesaiAt: Date | null, bedDilepasAt: Date | undefined): Date | null =>
  selesaiAt && bedDilepasAt && bedDilepasAt > selesaiAt ? bedDilepasAt : selesaiAt;
