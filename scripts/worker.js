// One thread of inParallel in lab.js: runs jobs for whichever tool started it.
import { parentPort, workerData } from 'node:worker_threads';

const { run } = await import(workerData);
parentPort.on('message', async (message) => {
  if (!message) return parentPort.close();
  let result;
  try { result = await run(message.job); } catch (e) { result = { error: e.message }; }
  parentPort.postMessage({ i: message.i, result }, result.shots?.map((s) => s.px.buffer) ?? []);
});
