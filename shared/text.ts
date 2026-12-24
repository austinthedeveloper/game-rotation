// Small helpers for words.

/** What an error says, whatever was thrown. */
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** "1 level", "3 levels". */
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
