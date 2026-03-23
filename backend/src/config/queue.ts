import { Queue } from 'bullmq';
import { redisConnection } from './redis';

const generationQueue = new Queue('question-generation', {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 50 },
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
  },
});

export { generationQueue };
export default generationQueue;
