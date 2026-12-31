export function gulirKe(id: string, { fokus = false } = {}): void {
  const sasaran = document.getElementById(id);
  if (!sasaran) return;
  const tenang = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  sasaran.scrollIntoView({ block: "start", behavior: tenang ? "auto" : "smooth" });
  if (fokus) sasaran.focus({ preventScroll: true });
}
