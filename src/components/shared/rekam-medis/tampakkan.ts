export const tampakkan = (elemen: HTMLElement | null): void => elemen?.scrollIntoView({ block: "nearest", inline: "nearest" });
