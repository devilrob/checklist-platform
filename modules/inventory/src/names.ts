/**
 * Several devices may have one name while only one of them is in service: the new laptop takes the name of the one it replaces. What the systems, the
 * scans and the notes say of a name is of whoever holds it, the one in service first; the others are kept `aside`, under a key that no system can write. Pure.
 */

/** No normalized name has a space. */
const APART = ' ';
/** The name a key is of, whoever holds it. */
export const nameOfKey = (key: string): string => key.split(APART, 1)[0]!;
export const aside = (name: string, id: string): string => `${name}${APART}${id}`;
export const holds = (key: string): boolean => !key.includes(APART);
