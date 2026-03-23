import { create } from 'zustand';

export interface DifficultyDistribution {
  easy: number;
  medium: number;
  hard: number;
}

export interface AssignmentFormData {
  title: string;
  subject: string;
  grade: string;
  dueDate: string;
  duration: number;
  totalMarks: number;
  questionTypes: string[];
  numberOfQuestions: number;
  difficultyDistribution: DifficultyDistribution;
  additionalInstructions: string;
  file: File | null;
}

export interface Question {
  questionNumber: number;
  questionText: string;
  difficulty: 'easy' | 'medium' | 'hard';
  marks: number;
  type: string;
  options?: string[];
}

export interface Section {
  sectionTitle: string;
  sectionLabel: string;
  instruction: string;
  questions: Question[];
}

export interface QuestionPaper {
  _id: string;
  assignmentId: string;
  title: string;
  subject: string;
  grade: string;
  duration: number;
  totalMarks: number;
  sections: Section[];
  generalInstructions: string[];
}

export interface Assignment {
  _id: string;
  title: string;
  subject: string;
  grade: string;
  dueDate: string;
  duration: number;
  totalMarks: number;
  questionTypes: string[];
  numberOfQuestions: number;
  difficultyDistribution: DifficultyDistribution;
  additionalInstructions: string;
  status: 'draft' | 'generating' | 'completed' | 'failed';
  generatedPaper: string | null;
  createdAt: string;
}

interface GenerationProgress {
  status: string;
  progress: number;
  message: string;
}

interface AssessmentStore {
  // Form state
  formData: AssignmentFormData;
  setFormField: (field: keyof AssignmentFormData, value: any) => void;
  resetForm: () => void;

  // Assignments
  assignments: Assignment[];
  currentAssignment: Assignment | null;
  setAssignments: (assignments: Assignment[]) => void;
  setCurrentAssignment: (assignment: Assignment | null) => void;

  // Question Paper
  questionPaper: QuestionPaper | null;
  setQuestionPaper: (paper: QuestionPaper | null) => void;

  // Generation status
  generationProgress: GenerationProgress;
  setGenerationProgress: (progress: GenerationProgress) => void;

  // UI
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  error: string | null;
  setError: (error: string | null) => void;

  // WebSocket status
  wsConnected: boolean;
  setWsConnected: (connected: boolean) => void;
}

const initialFormData: AssignmentFormData = {
  title: '',
  subject: '',
  grade: '',
  dueDate: '',
  duration: 60,
  totalMarks: 100,
  questionTypes: ['mcq'],
  numberOfQuestions: 10,
  difficultyDistribution: { easy: 30, medium: 50, hard: 20 },
  additionalInstructions: '',
  file: null,
};

export const useAssessmentStore = create<AssessmentStore>((set) => ({
  // Form
  formData: { ...initialFormData },
  setFormField: (field, value) =>
    set((state) => ({
      formData: { ...state.formData, [field]: value },
    })),
  resetForm: () => set({ formData: { ...initialFormData } }),

  // Assignments
  assignments: [],
  currentAssignment: null,
  setAssignments: (assignments) => set({ assignments }),
  setCurrentAssignment: (assignment) => set({ currentAssignment: assignment }),

  // Question Paper
  questionPaper: null,
  setQuestionPaper: (paper) => set({ questionPaper: paper }),

  // Generation status
  generationProgress: { status: 'idle', progress: 0, message: '' },
  setGenerationProgress: (progress) => set({ generationProgress: progress }),

  // UI
  isLoading: false,
  setIsLoading: (loading) => set({ isLoading: loading }),
  error: null,
  setError: (error) => set({ error }),

  // WebSocket
  wsConnected: false,
  setWsConnected: (connected) => set({ wsConnected: connected }),
}));
