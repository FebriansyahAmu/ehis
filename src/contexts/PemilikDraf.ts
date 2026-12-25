import { createContext } from "react";

export const PemilikDraf = createContext<string | undefined>(undefined);

export const sebutPasien = ({ name, noRM }: { name: string; noRM: string }): string => `${name} (${noRM})`;
