export const polaMengandung = (kata: string): string => `%${kata.replace(/[\\%_]/g, (huruf) => `\\${huruf}`)}%`;
