/** `name` as a key: Windows ignores the case of variable names. */
export const nameKey = (name: string) => name.toUpperCase();

/** Whether two names are the same variable to Windows. */
export const sameName = (a: string, b: string) => nameKey(a) === nameKey(b);
