// In-memory storage fallback when MongoDB/Redis are not available
// This module provides the same interface as MongoDB models but stores data in memory

import { v4 as uuidv4 } from 'uuid';

interface StoredAssignment {
  _id: string;
  title: string;
  subject: string;
  grade: string;
  dueDate: Date;
  duration: number;
  totalMarks: number;
  questionTypes: string[];
  numberOfQuestions: number;
  difficultyDistribution: { easy: number; medium: number; hard: number };
  additionalInstructions: string;
  uploadedFileContent: string;
  status: 'draft' | 'generating' | 'completed' | 'failed';
  generatedPaper: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredPaper {
  _id: string;
  assignmentId: string;
  title: string;
  subject: string;
  grade: string;
  duration: number;
  totalMarks: number;
  sections: any[];
  generalInstructions: string[];
  createdAt: Date;
  updatedAt: Date;
}

class InMemoryStore {
  public assignments: Map<string, StoredAssignment> = new Map();
  public papers: Map<string, StoredPaper> = new Map();
  public cache: Map<string, { value: string; expiry: number }> = new Map();

  // Assignment operations
  createAssignment(data: Omit<StoredAssignment, '_id' | 'createdAt' | 'updatedAt'>): StoredAssignment {
    const id = uuidv4().replace(/-/g, '').substring(0, 24);
    const assignment: StoredAssignment = {
      ...data,
      _id: id,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.assignments.set(id, assignment);
    return assignment;
  }

  findAssignment(id: string): StoredAssignment | null {
    return this.assignments.get(id) || null;
  }

  findAllAssignments(): StoredAssignment[] {
    return Array.from(this.assignments.values())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  updateAssignment(id: string, data: Partial<StoredAssignment>): StoredAssignment | null {
    const assignment = this.assignments.get(id);
    if (!assignment) return null;
    const updated = { ...assignment, ...data, updatedAt: new Date() };
    this.assignments.set(id, updated);
    return updated;
  }

  deleteAssignment(id: string): boolean {
    return this.assignments.delete(id);
  }

  // Paper operations
  createPaper(data: Omit<StoredPaper, '_id' | 'createdAt' | 'updatedAt'>): StoredPaper {
    const id = uuidv4().replace(/-/g, '').substring(0, 24);
    const paper: StoredPaper = {
      ...data,
      _id: id,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.papers.set(id, paper);
    return paper;
  }

  findPaper(id: string): StoredPaper | null {
    return this.papers.get(id) || null;
  }

  deletePaper(id: string): boolean {
    return this.papers.delete(id);
  }

  // Cache operations (Redis-like)
  setCache(key: string, value: string, ttlSeconds: number = 3600): void {
    this.cache.set(key, {
      value,
      expiry: Date.now() + ttlSeconds * 1000,
    });
  }

  getCache(key: string): string | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiry) {
      this.cache.delete(key);
      return null;
    }
    return entry.value;
  }

  delCache(key: string): void {
    this.cache.delete(key);
  }
}

// Singleton instance
export const memoryStore = new InMemoryStore();
export default memoryStore;
