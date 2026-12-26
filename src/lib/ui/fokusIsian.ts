export function fokusIsian(id: string): void {
  requestAnimationFrame(() => {
    const bagian = document.getElementById(id);
    (bagian?.querySelector<HTMLElement>('[role="radio"]') ?? bagian)?.focus();
  });
}
