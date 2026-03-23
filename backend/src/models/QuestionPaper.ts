import mongoose, { Document, Schema } from 'mongoose';

export interface IQuestion {
  questionNumber: number;
  questionText: string;
  difficulty: 'easy' | 'medium' | 'hard';
  marks: number;
  type: string;
  options?: string[];
  correctAnswer?: string;
}

export interface ISection {
  sectionTitle: string;
  sectionLabel: string;
  instruction: string;
  questions: IQuestion[];
}

export interface IQuestionPaper extends Document {
  assignmentId: mongoose.Types.ObjectId;
  title: string;
  subject: string;
  grade: string;
  duration: number;
  totalMarks: number;
  sections: ISection[];
  generalInstructions: string[];
  createdAt: Date;
  updatedAt: Date;
}

const QuestionSchema = new Schema<IQuestion>({
  questionNumber: { type: Number, required: true },
  questionText: { type: String, required: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
  marks: { type: Number, required: true },
  type: { type: String, required: true },
  options: [{ type: String }],
  correctAnswer: { type: String }
});

const SectionSchema = new Schema<ISection>({
  sectionTitle: { type: String, required: true },
  sectionLabel: { type: String, required: true },
  instruction: { type: String, required: true },
  questions: [QuestionSchema]
});

const QuestionPaperSchema = new Schema<IQuestionPaper>({
  assignmentId: { type: Schema.Types.ObjectId, ref: 'Assignment', required: true },
  title: { type: String, required: true },
  subject: { type: String, required: true },
  grade: { type: String, required: true },
  duration: { type: Number, required: true },
  totalMarks: { type: Number, required: true },
  sections: [SectionSchema],
  generalInstructions: [{ type: String }]
}, { timestamps: true });

export default mongoose.model<IQuestionPaper>('QuestionPaper', QuestionPaperSchema);
