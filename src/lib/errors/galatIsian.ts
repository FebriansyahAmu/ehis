import { Errors } from "./appError";

export const galatIsian = (fields: Readonly<Record<string, string>>) => Errors.validation(Object.values(fields)[0], { fields });
