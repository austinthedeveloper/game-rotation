// One thread of inParallel in lab.ts: runs jobs for whichever tool started it.
import { parentPort, workerData } from 'node:worker_threads';
import { messageOf } from '../shared/text.ts';
import type { Answer, Failure, Task } from './lab.ts';
import type { Shot } from './sheet.ts';

type Result = { shots?: Shot[] } | Failure;
const { run } = await import(workerData as string) as { run: (job: unknown) => Promise<Result> };
if (!parentPort) throw new Error('This only runs as a thread of another tool');
const port = parentPort;

async function work(task: Task<unknown>) {
  let result: Result;
  try { result = await run(task.job); } catch (e) { result = { error: messageOf(e) }; }
  const pictures = 'shots' in result && result.shots ? result.shots.map((s) => s.px.buffer) : [];
  port.postMessage({ i: task.i, result } satisfies Answer<Result>, pictures);
}
port.on('message', (task: Task<unknown> | null) => { if (task) void work(task); else port.close(); });
