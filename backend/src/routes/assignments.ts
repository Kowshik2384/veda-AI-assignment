import { Router, Request, Response } from 'express';
import multer from 'multer';
import Assignment from '../models/Assignment';
import QuestionPaper from '../models/QuestionPaper';
import { redis } from '../config/redis';
import { generationQueue } from '../config/queue';

const router = Router();

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'text/plain'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and text files are allowed'));
    }
  }
});

// POST /api/assignments - Create a new assignment
router.post('/', upload.single('file'), async (req: Request, res: Response) => {
  try {
    const {
      title, subject, grade, dueDate, duration, totalMarks,
      questionTypes, numberOfQuestions, difficultyDistribution,
      additionalInstructions,
    } = req.body;

    // Validation
    if (!title || !subject || !grade || !dueDate || !totalMarks || !numberOfQuestions) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: title, subject, grade, dueDate, totalMarks, numberOfQuestions'
      });
    }

    let fileContent = '';
    if (req.file) {
      if (req.file.mimetype === 'text/plain') {
        fileContent = req.file.buffer.toString('utf-8');
      } else {
        try {
          const pdfParse = require('pdf-parse');
          const pdfData = await pdfParse(req.file.buffer);
          fileContent = pdfData.text;
        } catch {
          fileContent = `[Uploaded file: ${req.file.originalname}]`;
        }
      }
    }

    const assignment = new Assignment({
      title,
      subject,
      grade,
      dueDate: new Date(dueDate),
      duration: parseInt(duration) || 60,
      totalMarks: parseInt(totalMarks),
      questionTypes: typeof questionTypes === 'string' ? JSON.parse(questionTypes) : questionTypes || ['mcq', 'short-answer'],
      numberOfQuestions: parseInt(numberOfQuestions),
      difficultyDistribution: typeof difficultyDistribution === 'string' ? JSON.parse(difficultyDistribution) : difficultyDistribution || { easy: 30, medium: 50, hard: 20 },
      additionalInstructions: additionalInstructions || '',
      uploadedFileContent: fileContent,
      status: 'draft',
    });

    await assignment.save();
    res.status(201).json({ success: true, data: assignment, message: 'Assignment created successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/assignments/:id/generate - Start AI generation
router.post('/:id/generate', async (req: Request, res: Response) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found' });
    }

    if (assignment.status === 'generating') {
      return res.status(409).json({ success: false, message: 'Generation already in progress' });
    }

    // Delete old paper if regenerating
    if (assignment.generatedPaper) {
      await QuestionPaper.findByIdAndDelete(assignment.generatedPaper);
      await redis.del(`paper:${assignment._id}`);
    }

    // Update status
    await Assignment.findByIdAndUpdate(assignment._id, { status: 'generating', generatedPaper: null });

    // Add job to queue
    const job = await generationQueue.add('generate', { assignmentId: assignment._id.toString() }, { priority: 1 });

    // Cache initial state
    await redis.set(`job:${assignment._id}:status`, 'queued', 'EX', 3600);

    res.json({ success: true, message: 'Generation started', data: { jobId: job.id, assignmentId: assignment._id } });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/assignments
router.get('/', async (req: Request, res: Response) => {
  try {
    const assignments = await Assignment.find().sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, data: assignments });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/assignments/:id
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ success: false, message: 'Assignment not found' });
    res.json({ success: true, data: assignment });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/assignments/:id/paper
router.get('/:id/paper', async (req: Request, res: Response) => {
  try {
    // Check cache
    const cached = await redis.get(`paper:${req.params.id}`);
    if (cached) {
      return res.json({ success: true, data: JSON.parse(cached), cached: true });
    }

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ success: false, message: 'Assignment not found' });
    if (!assignment.generatedPaper) return res.status(404).json({ success: false, message: 'No question paper generated yet' });

    const paper = await QuestionPaper.findById(assignment.generatedPaper);
    if (!paper) return res.status(404).json({ success: false, message: 'Question paper not found' });

    // Cache it
    await redis.set(`paper:${req.params.id}`, JSON.stringify(paper.toJSON()), 'EX', 3600);

    res.json({ success: true, data: paper, cached: false });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/assignments/:id/status
router.get('/:id/status', async (req: Request, res: Response) => {
  try {
    const status = await redis.get(`job:${req.params.id}:status`);
    const assignment = await Assignment.findById(req.params.id).select('status');
    
    res.json({ success: true, data: { jobStatus: status || 'unknown', assignmentStatus: assignment?.status || 'unknown' } });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/assignments/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ success: false, message: 'Assignment not found' });

    if (assignment.generatedPaper) {
      await QuestionPaper.findByIdAndDelete(assignment.generatedPaper);
    }

    await Assignment.findByIdAndDelete(req.params.id);
    await redis.del(`paper:${req.params.id}`);
    await redis.del(`job:${req.params.id}:status`);

    res.json({ success: true, message: 'Assignment deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
