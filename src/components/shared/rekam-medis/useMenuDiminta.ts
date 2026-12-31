import { useSearchParams } from "next/navigation";

export function useMenuDiminta(menu: readonly { id: string }[]): string | null {
  const diminta = useSearchParams().get("menu");
  return menu.find(({ id }) => id === diminta)?.id ?? null;
}
