import mongoose, { Document, Schema } from 'mongoose';

export interface IAssignment extends Document {
  title: string;
  subject: string;
  grade: string;
  dueDate: Date;
  duration: number;
  totalMarks: number;
  questionTypes: string[];
  numberOfQuestions: number;
  difficultyDistribution: {
    easy: number;
    medium: number;
    hard: number;
  };
  additionalInstructions: string;
  uploadedFileContent: string;
  status: 'draft' | 'generating' | 'completed' | 'failed';
  generatedPaper: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const AssignmentSchema = new Schema<IAssignment>({
  title: { type: String, required: true },
  subject: { type: String, required: true },
  grade: { type: String, required: true },
  dueDate: { type: Date, required: true },
  duration: { type: Number, required: true },
  totalMarks: { type: Number, required: true },
  questionTypes: [{ type: String }],
  numberOfQuestions: { type: Number, required: true },
  difficultyDistribution: {
    easy: { type: Number, default: 30 },
    medium: { type: Number, default: 50 },
    hard: { type: Number, default: 20 }
  },
  additionalInstructions: { type: String, default: '' },
  uploadedFileContent: { type: String, default: '' },
  status: { 
    type: String, 
    enum: ['draft', 'generating', 'completed', 'failed'],
    default: 'draft' 
  },
  generatedPaper: { type: Schema.Types.ObjectId, ref: 'QuestionPaper', default: null }
}, { timestamps: true });

export default mongoose.model<IAssignment>('Assignment', AssignmentSchema);
