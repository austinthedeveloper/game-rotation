// Talking to the game server. What it offers is listed in shared/api.ts.
import type { Getters, Ghost, Posts, Problem } from '../../../shared/api.ts';

/** Throws what the server says if it didn't work. */
async function ask<T>(what: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`/${what}`, init);
  const answer = await r.json() as T | Problem;
  if (!r.ok) throw new Error((answer as Problem).error);
  return answer as T;
}

export const get = <K extends keyof Getters>(what: K) => ask<Getters[K]>(`api/${what}`);
export const post = <K extends keyof Posts>(what: K, body: Posts[K]['body']) => ask<Posts[K]['answer']>(`api/${what}`, { method: 'POST', body: JSON.stringify(body) });
export const deleteLevel = (id: string) => ask<{ ok: true }>(`api/custom/${id}`, { method: 'DELETE' });
/** The run to play against on a level, or null if there isn't one. */
export const getGhost = (level: string, seconds: number) => ask<Ghost | null>(`ghost/${level}/${seconds}`);
