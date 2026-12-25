const SEJUTA = 1_000_000;
const PENUH = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const RINGKAS = new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", notation: "compact", maximumFractionDigits: 1,
});

export const rp = (nominal: number): string => PENUH.format(nominal);
export const rpRingkas = (nominal: number): string => (Math.abs(nominal) < SEJUTA ? PENUH : RINGKAS).format(nominal);
