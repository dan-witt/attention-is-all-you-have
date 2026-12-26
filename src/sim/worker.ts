import { parentPort } from 'node:worker_threads';
import '../layers/index.ts';
import { playJob, type Job } from './play.ts';

parentPort!.on('message', (job: Job) => parentPort!.postMessage(playJob(job)));
