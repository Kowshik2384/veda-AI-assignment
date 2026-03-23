import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

interface GenerationParams {
  subject: string;
  grade: string;
  totalMarks: number;
  numberOfQuestions: number;
  questionTypes: string[];
  difficultyDistribution: { easy: number; medium: number; hard: number };
  duration: number;
  additionalInstructions: string;
  uploadedFileContent: string;
  title: string;
}

interface GeneratedQuestion {
  questionNumber: number;
  questionText: string;
  difficulty: 'easy' | 'medium' | 'hard';
  marks: number;
  type: string;
  options?: string[];
}

interface GeneratedSection {
  sectionTitle: string;
  sectionLabel: string;
  instruction: string;
  questions: GeneratedQuestion[];
}

interface GeneratedPaper {
  title: string;
  subject: string;
  grade: string;
  duration: number;
  totalMarks: number;
  sections: GeneratedSection[];
  generalInstructions: string[];
}

export async function generateQuestionPaper(params: GenerationParams): Promise<GeneratedPaper> {
  const prompt = buildPrompt(params);

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
      },
    });

    const result = await model.generateContent(prompt);
    const response = result.response;
    const content = response.text();

    if (!content) {
      throw new Error('Empty response from Gemini');
    }

    const parsed = JSON.parse(content);
    return validateAndStructure(parsed, params);
  } catch (error: any) {
    console.error('AI Generation error:', error.message);
    // Fallback: generate a mock paper for demo
    return generateMockPaper(params);
  }
}

function buildPrompt(params: GenerationParams): string {
  const easyCount = Math.round(params.numberOfQuestions * params.difficultyDistribution.easy / 100);
  const mediumCount = Math.round(params.numberOfQuestions * params.difficultyDistribution.medium / 100);
  const hardCount = params.numberOfQuestions - easyCount - mediumCount;

  let contextNote = '';
  if (params.uploadedFileContent) {
    contextNote = `\n\nReference Content (use this as source material for generating questions):\n${params.uploadedFileContent.substring(0, 3000)}`;
  }

  return `You are an expert exam paper creator. Generate a structured question paper in JSON format.

Create a question paper with the following specifications:

Subject: ${params.subject}
Grade/Class: ${params.grade}
Title: ${params.title}
Total Marks: ${params.totalMarks}
Duration: ${params.duration} minutes
Total Questions: ${params.numberOfQuestions}
Question Types: ${params.questionTypes.join(', ')}

Difficulty Distribution:
- Easy: ${easyCount} questions (${params.difficultyDistribution.easy}%)
- Medium: ${mediumCount} questions (${params.difficultyDistribution.medium}%)
- Hard: ${hardCount} questions (${params.difficultyDistribution.hard}%)

Additional Instructions: ${params.additionalInstructions || 'None'}
${contextNote}

Return a JSON object with this EXACT structure (no markdown, no code blocks, just raw JSON):
{
  "sections": [
    {
      "sectionTitle": "Section A - Multiple Choice Questions",
      "sectionLabel": "A",
      "instruction": "Choose the correct option for each question.",
      "questions": [
        {
          "questionNumber": 1,
          "questionText": "What is...",
          "difficulty": "easy",
          "marks": 1,
          "type": "mcq",
          "options": ["Option A", "Option B", "Option C", "Option D"]
        }
      ]
    }
  ],
  "generalInstructions": [
    "All questions are compulsory.",
    "Write neat and legible answers."
  ]
}

RULES:
- Group questions into appropriate sections based on question types.
- Distribute marks appropriately to reach the total of ${params.totalMarks}.
- Make questions relevant to ${params.subject} for ${params.grade} level.
- Ensure variety and educational value in questions.
- For MCQ type questions, always include 4 options.
- Return ONLY valid JSON, nothing else.`;
}

function validateAndStructure(parsed: any, params: GenerationParams): GeneratedPaper {
  const sections: GeneratedSection[] = (parsed.sections || []).map((section: any, idx: number) => ({
    sectionTitle: section.sectionTitle || `Section ${String.fromCharCode(65 + idx)}`,
    sectionLabel: section.sectionLabel || String.fromCharCode(65 + idx),
    instruction: section.instruction || 'Answer all questions in this section.',
    questions: (section.questions || []).map((q: any, qIdx: number) => ({
      questionNumber: q.questionNumber || qIdx + 1,
      questionText: q.questionText || 'Question text not available',
      difficulty: ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'medium',
      marks: q.marks || 1,
      type: q.type || 'short-answer',
      options: q.options || undefined,
    }))
  }));

  return {
    title: params.title,
    subject: params.subject,
    grade: params.grade,
    duration: params.duration,
    totalMarks: params.totalMarks,
    sections,
    generalInstructions: parsed.generalInstructions || [
      'All questions are compulsory.',
      'Write your answers neatly and legibly.',
      'Marks are indicated against each question.',
    ]
  };
}

function generateMockPaper(params: GenerationParams): GeneratedPaper {
  const sections: GeneratedSection[] = [];
  const types = params.questionTypes.length > 0 ? params.questionTypes : ['mcq', 'short-answer', 'long-answer'];

  let questionCounter = 1;
  let remainingMarks = params.totalMarks;
  let remainingQuestions = params.numberOfQuestions;

  const sectionConfigs = [
    { type: 'mcq', label: 'A', title: 'Multiple Choice Questions', instruction: 'Choose the correct option for each question.', defaultMarks: 1 },
    { type: 'short-answer', label: 'B', title: 'Short Answer Questions', instruction: 'Answer the following questions briefly (2-3 sentences).', defaultMarks: 2 },
    { type: 'true-false', label: 'C', title: 'True or False', instruction: 'State whether the following statements are True or False.', defaultMarks: 1 },
    { type: 'long-answer', label: 'D', title: 'Long Answer Questions', instruction: 'Answer the following questions in detail.', defaultMarks: 5 },
    { type: 'fill-blanks', label: 'E', title: 'Fill in the Blanks', instruction: 'Fill in the blanks with appropriate words.', defaultMarks: 1 },
  ];

  const activeSections = sectionConfigs.filter(s => types.includes(s.type));
  if (activeSections.length === 0) {
    activeSections.push(sectionConfigs[0], sectionConfigs[1]);
  }

  const questionsPerSection = Math.ceil(remainingQuestions / activeSections.length);

  const sampleQuestions: Record<string, string[]> = {
    'Mathematics': [
      'Solve the equation: 2x + 5 = 15',
      'What is the area of a circle with radius 7 cm?',
      'Find the derivative of f(x) = 3x² + 2x - 1',
      'Calculate the compound interest on Rs. 10,000 at 8% per annum for 2 years',
      'If sin θ = 3/5, find the value of cos θ',
      'Solve the quadratic equation: x² - 5x + 6 = 0',
      'What is the probability of getting a sum of 7 when two dice are thrown?',
      'Find the median of the data set: 3, 7, 2, 9, 5, 1, 8',
      'Calculate the volume of a cone with height 12 cm and radius 5 cm',
      'Simplify: (a² - b²) / (a - b)',
    ],
    'Science': [
      'What is the chemical formula for water?',
      'Explain the process of photosynthesis in plants',
      'Define Newton\'s Second Law of Motion',
      'What is the difference between mitosis and meiosis?',
      'Explain how a concave mirror forms images',
      'What are the three states of matter? Give examples of each',
      'Describe the structure of an atom',
      'What is Ohm\'s Law? State its mathematical expression',
      'Explain the concept of pH and its importance',
      'What are renewable and non-renewable sources of energy?',
    ],
    'English': [
      'Identify the parts of speech in the sentence: "The quick brown fox jumps over the lazy dog."',
      'Write a paragraph on the importance of education in modern society',
      'What is the difference between active and passive voice? Give examples.',
      'Explain the use of metaphor and simile with relevant examples',
      'Read the passage and answer: summarize the main idea in your own words',
      'Convert the following sentences from direct to indirect speech',
      'Write an essay on the impact of technology on daily life',
      'Identify the literary devices used in the given poem',
      'What is the significance of the title in the story you have read?',
      'Write a formal letter to the principal requesting permission for a school event',
    ],
    'default': [
      `What are the fundamental concepts of ${params.subject}?`,
      `Explain the key principles that govern ${params.subject}`,
      `Describe the historical development of ${params.subject}`,
      `How does ${params.subject} relate to real-world applications?`,
      `What are the major theories in ${params.subject}?`,
      `Compare and contrast two important concepts in ${params.subject}`,
      `Analyze the significance of recent developments in ${params.subject}`,
      `Evaluate the impact of ${params.subject} on modern society`,
      `What are the ethical considerations in ${params.subject}?`,
      `Discuss the future prospects and challenges in ${params.subject}`,
    ]
  };

  const subjectQuestions = sampleQuestions[params.subject] || sampleQuestions['default'];
  const difficulties: Array<'easy' | 'medium' | 'hard'> = ['easy', 'medium', 'hard'];

  activeSections.forEach((config, sectionIdx) => {
    const sectionQuestionCount = Math.min(questionsPerSection, remainingQuestions);
    if (sectionQuestionCount <= 0) return;

    const questions: GeneratedQuestion[] = [];
    for (let i = 0; i < sectionQuestionCount; i++) {
      const marksForQ = Math.min(config.defaultMarks, remainingMarks);
      const diffIdx = i % 3;

      const qText = subjectQuestions[(questionCounter - 1) % subjectQuestions.length];

      const question: GeneratedQuestion = {
        questionNumber: questionCounter,
        questionText: qText,
        difficulty: difficulties[diffIdx],
        marks: marksForQ,
        type: config.type,
      };

      if (config.type === 'mcq') {
        question.options = ['Option A', 'Option B', 'Option C', 'Option D'];
      }

      questions.push(question);
      questionCounter++;
      remainingMarks -= marksForQ;
      remainingQuestions--;
    }

    sections.push({
      sectionTitle: `Section ${config.label} - ${config.title}`,
      sectionLabel: config.label,
      instruction: config.instruction,
      questions
    });
  });

  return {
    title: params.title,
    subject: params.subject,
    grade: params.grade,
    duration: params.duration,
    totalMarks: params.totalMarks,
    sections,
    generalInstructions: [
      'All questions are compulsory unless stated otherwise.',
      'Write your answers neatly and legibly.',
      'Marks for each question are indicated on the right side.',
      `Total time allowed: ${params.duration} minutes.`,
      'Use of calculators is not permitted unless specified.',
    ]
  };
}
