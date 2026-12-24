// Talking to the game server. What it offers is listed in shared/api.ts.
import type { Getters, Posts, Problem } from '../../../shared/api.ts';

/** Throws what the server says if it didn't work. */
async function ask<T>(what: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`/api/${what}`, init);
  const answer = await r.json() as T | Problem;
  if (!r.ok) throw new Error((answer as Problem).error);
  return answer as T;
}

export const get = <K extends keyof Getters>(what: K) => ask<Getters[K]>(what);
export const post = <K extends keyof Posts>(what: K, body: Posts[K]['body']) => ask<Posts[K]['answer']>(what, { method: 'POST', body: JSON.stringify(body) });
export const deleteLevel = (id: string) => ask<{ ok: true }>(`custom/${id}`, { method: 'DELETE' });
