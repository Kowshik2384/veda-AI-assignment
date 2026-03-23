import { Worker, Job } from 'bullmq';
import { redisConnection } from '../config/redis';
import { redis } from '../config/redis';
import Assignment from '../models/Assignment';
import QuestionPaper from '../models/QuestionPaper';
import { generateQuestionPaper } from '../services/aiService';
import wsManager from '../services/websocket';

const worker = new Worker(
  'question-generation',
  async (job: Job) => {
    const { assignmentId } = job.data;

    try {
      console.log(`🔄 Processing job for assignment: ${assignmentId}`);

      // Update status to generating
      await Assignment.findByIdAndUpdate(assignmentId, { status: 'generating' });
      await redis.set(`job:${assignmentId}:status`, 'generating', 'EX', 3600);

      // Notify frontend via WebSocket
      wsManager.notifyAssignment(assignmentId, 'generation:started', {
        status: 'generating',
        progress: 10,
        message: 'Starting question generation...'
      });

      // Fetch assignment details
      const assignment = await Assignment.findById(assignmentId);
      if (!assignment) {
        throw new Error('Assignment not found');
      }

      // Update progress
      wsManager.notifyAssignment(assignmentId, 'generation:progress', {
        status: 'generating',
        progress: 30,
        message: 'Analyzing requirements and building prompt...'
      });

      await job.updateProgress(30);

      // Generate the question paper
      wsManager.notifyAssignment(assignmentId, 'generation:progress', {
        status: 'generating',
        progress: 50,
        message: 'AI is generating questions...'
      });

      const generatedPaper = await generateQuestionPaper({
        subject: assignment.subject,
        grade: assignment.grade,
        totalMarks: assignment.totalMarks,
        numberOfQuestions: assignment.numberOfQuestions,
        questionTypes: assignment.questionTypes,
        difficultyDistribution: assignment.difficultyDistribution,
        duration: assignment.duration,
        additionalInstructions: assignment.additionalInstructions,
        uploadedFileContent: assignment.uploadedFileContent,
        title: assignment.title,
      });

      await job.updateProgress(80);

      wsManager.notifyAssignment(assignmentId, 'generation:progress', {
        status: 'generating',
        progress: 80,
        message: 'Structuring and saving question paper...'
      });

      // Save the generated paper
      const questionPaper = new QuestionPaper({
        assignmentId,
        ...generatedPaper,
      });
      await questionPaper.save();

      // Update assignment
      await Assignment.findByIdAndUpdate(assignmentId, {
        status: 'completed',
        generatedPaper: questionPaper._id,
      });

      // Cache the result
      await redis.set(
        `paper:${assignmentId}`,
        JSON.stringify(questionPaper.toJSON()),
        'EX',
        3600
      );
      await redis.set(`job:${assignmentId}:status`, 'completed', 'EX', 3600);

      await job.updateProgress(100);

      // Notify completion
      wsManager.notifyAssignment(assignmentId, 'generation:completed', {
        status: 'completed',
        progress: 100,
        message: 'Question paper generated successfully!',
        paperId: questionPaper._id,
      });

      console.log(`✅ Job completed for assignment: ${assignmentId}`);
      return { paperId: questionPaper._id };

    } catch (error: any) {
      console.error(`❌ Job failed for assignment: ${assignmentId}`, error.message);

      await Assignment.findByIdAndUpdate(assignmentId, { status: 'failed' });
      await redis.set(`job:${assignmentId}:status`, 'failed', 'EX', 3600);

      wsManager.notifyAssignment(assignmentId, 'generation:failed', {
        status: 'failed',
        progress: 0,
        message: `Generation failed: ${error.message}`,
      });

      throw error;
    }
  },
  {
    connection: redisConnection,
    concurrency: 2,
  }
);

worker.on('completed', (job) => {
  console.log(`✅ Worker completed job: ${job.id}`);
});

worker.on('failed', (job, err) => {
  console.error(`❌ Worker failed job: ${job?.id}`, err.message);
});

export default worker;
