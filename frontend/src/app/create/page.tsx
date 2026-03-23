'use client';

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import LayoutShell from '@/components/LayoutShell';
import { useAssessmentStore } from '@/store/useAssessmentStore';
import { createAssignment, startGeneration } from '@/lib/api';
import { useWebSocket } from '@/hooks/useWebSocket';

const questionTypeOptions = [
  { key: 'mcq', label: 'Multiple Choice' },
  { key: 'short-answer', label: 'Short Answer' },
  { key: 'long-answer', label: 'Long Answer' },
  { key: 'true-false', label: 'True / False' },
  { key: 'fill-blanks', label: 'Fill in the Blanks' },
];

const subjectOptions = [
  'Mathematics', 'Science', 'English', 'Physics', 'Chemistry',
  'Biology', 'History', 'Geography', 'Computer Science', 'Economics',
];

const gradeOptions = [
  'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10',
  'Class 11', 'Class 12', 'Undergraduate', 'Graduate',
];

interface FormErrors {
  [key: string]: string;
}

export default function CreatePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { formData, setFormField, resetForm, generationProgress, setGenerationProgress, setCurrentAssignment } = useAssessmentStore();
  const { subscribe } = useWebSocket();
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showProgress, setShowProgress] = useState(false);

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.title.trim()) newErrors.title = 'Title is required';
    if (!formData.subject) newErrors.subject = 'Subject is required';
    if (!formData.grade) newErrors.grade = 'Grade is required';
    if (!formData.dueDate) newErrors.dueDate = 'Due date is required';
    if (!formData.duration || formData.duration <= 0) newErrors.duration = 'Duration must be positive';
    if (!formData.totalMarks || formData.totalMarks <= 0) newErrors.totalMarks = 'Total marks must be positive';
    if (!formData.numberOfQuestions || formData.numberOfQuestions <= 0) newErrors.numberOfQuestions = 'Number of questions must be positive';
    if (formData.questionTypes.length === 0) newErrors.questionTypes = 'Select at least one question type';

    const { easy, medium, hard } = formData.difficultyDistribution;
    if (easy + medium + hard !== 100) newErrors.difficulty = 'Difficulty percentages must sum to 100%';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setShowProgress(true);
    setGenerationProgress({ status: 'submitting', progress: 5, message: 'Creating assignment...' });

    try {
      // Build FormData for file upload support
      const fd = new FormData();
      fd.append('title', formData.title);
      fd.append('subject', formData.subject);
      fd.append('grade', formData.grade);
      fd.append('dueDate', formData.dueDate);
      fd.append('duration', formData.duration.toString());
      fd.append('totalMarks', formData.totalMarks.toString());
      fd.append('numberOfQuestions', formData.numberOfQuestions.toString());
      fd.append('questionTypes', JSON.stringify(formData.questionTypes));
      fd.append('difficultyDistribution', JSON.stringify(formData.difficultyDistribution));
      fd.append('additionalInstructions', formData.additionalInstructions);
      if (formData.file) {
        fd.append('file', formData.file);
      }

      // Create assignment
      const createRes = await createAssignment(fd);
      const assignment = createRes.data;
      setCurrentAssignment(assignment);

      setGenerationProgress({ status: 'queued', progress: 10, message: 'Assignment created. Starting AI generation...' });

      // Subscribe to WebSocket updates
      subscribe(assignment._id);

      // Start generation
      await startGeneration(assignment._id);

      // Wait for completion via WebSocket
      // Poll as backup
      const pollInterval = setInterval(async () => {
        const state = useAssessmentStore.getState();
        if (state.generationProgress.status === 'completed') {
          clearInterval(pollInterval);
          setIsSubmitting(false);
          setTimeout(() => {
            router.push(`/output/${assignment._id}`);
          }, 1000);
        } else if (state.generationProgress.status === 'failed') {
          clearInterval(pollInterval);
          setIsSubmitting(false);
        }
      }, 2000);

      // Timeout after 2 minutes
      setTimeout(() => {
        clearInterval(pollInterval);
        if (isSubmitting) {
          setIsSubmitting(false);
          setGenerationProgress({ status: 'completed', progress: 100, message: 'Generation complete!' });
          router.push(`/output/${assignment._id}`);
        }
      }, 120000);

    } catch (err: any) {
      console.warn('Submission error:', err.message);
      setGenerationProgress({ status: 'failed', progress: 0, message: err.message || 'Cannot connect to server. Please ensure the backend is running.' });
      setIsSubmitting(false);
    }
  };

  const toggleQuestionType = (type: string) => {
    const current = [...formData.questionTypes];
    const index = current.indexOf(type);
    if (index > -1) {
      current.splice(index, 1);
    } else {
      current.push(type);
    }
    setFormField('questionTypes', current);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setFormField('file', file);
  };

  const removeFile = () => {
    setFormField('file', null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <LayoutShell>
      {/* Generation Progress Overlay */}
      {showProgress && (generationProgress.status === 'submitting' || generationProgress.status === 'queued' || generationProgress.status === 'generating') && (
        <div className="generation-overlay">
          <div className="generation-modal">
            <div className="generation-icon">🧠</div>
            <h2 className="generation-title">Generating Your Assessment</h2>
            <p className="generation-message">{generationProgress.message}</p>
            <div className="progress-bar-container">
              <div className="progress-bar" style={{ width: `${generationProgress.progress}%` }}></div>
            </div>
            <div className="progress-percentage">{generationProgress.progress}%</div>
          </div>
        </div>
      )}

      {/* Failed state */}
      {showProgress && generationProgress.status === 'failed' && (
        <div className="generation-overlay" onClick={() => setShowProgress(false)}>
          <div className="generation-modal" onClick={e => e.stopPropagation()}>
            <div className="generation-icon">❌</div>
            <h2 className="generation-title">Generation Failed</h2>
            <p className="generation-message">{generationProgress.message}</p>
            <button className="btn btn-primary" onClick={() => setShowProgress(false)}>
              Try Again
            </button>
          </div>
        </div>
      )}

      <div className="page-header">
        <h1 className="page-title">Create Assessment</h1>
        <p className="page-subtitle">Configure your AI-powered question paper generation</p>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Basic Info */}
        <div className="form-card">
          <h3 className="form-card-title">
            <span className="form-card-title-icon">📋</span>
            Basic Information
          </h3>
          <div className="form-grid">
            <div className="form-group full-width">
              <label className="form-label">Assessment Title</label>
              <input
                type="text"
                className={`form-input ${errors.title ? 'error' : ''}`}
                placeholder="e.g., Mid-Term Examination 2025"
                value={formData.title}
                onChange={e => setFormField('title', e.target.value)}
              />
              {errors.title && <span className="form-error">{errors.title}</span>}
            </div>
            <div className="form-group">
              <label className="form-label">Subject</label>
              <select
                className={`form-select ${errors.subject ? 'error' : ''}`}
                value={formData.subject}
                onChange={e => setFormField('subject', e.target.value)}
              >
                <option value="">Select Subject</option>
                {subjectOptions.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              {errors.subject && <span className="form-error">{errors.subject}</span>}
            </div>
            <div className="form-group">
              <label className="form-label">Grade / Class</label>
              <select
                className={`form-select ${errors.grade ? 'error' : ''}`}
                value={formData.grade}
                onChange={e => setFormField('grade', e.target.value)}
              >
                <option value="">Select Grade</option>
                {gradeOptions.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
              {errors.grade && <span className="form-error">{errors.grade}</span>}
            </div>
          </div>
        </div>

        {/* Assessment Config */}
        <div className="form-card">
          <h3 className="form-card-title">
            <span className="form-card-title-icon">⚙️</span>
            Assessment Configuration
          </h3>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Due Date</label>
              <input
                type="date"
                className={`form-input ${errors.dueDate ? 'error' : ''}`}
                value={formData.dueDate}
                onChange={e => setFormField('dueDate', e.target.value)}
              />
              {errors.dueDate && <span className="form-error">{errors.dueDate}</span>}
            </div>
            <div className="form-group">
              <label className="form-label">Duration (minutes)</label>
              <input
                type="number"
                className={`form-input ${errors.duration ? 'error' : ''}`}
                placeholder="60"
                min="1"
                value={formData.duration}
                onChange={e => setFormField('duration', parseInt(e.target.value) || 0)}
              />
              {errors.duration && <span className="form-error">{errors.duration}</span>}
            </div>
            <div className="form-group">
              <label className="form-label">Total Marks</label>
              <input
                type="number"
                className={`form-input ${errors.totalMarks ? 'error' : ''}`}
                placeholder="100"
                min="1"
                value={formData.totalMarks}
                onChange={e => setFormField('totalMarks', parseInt(e.target.value) || 0)}
              />
              {errors.totalMarks && <span className="form-error">{errors.totalMarks}</span>}
            </div>
            <div className="form-group">
              <label className="form-label">Number of Questions</label>
              <input
                type="number"
                className={`form-input ${errors.numberOfQuestions ? 'error' : ''}`}
                placeholder="10"
                min="1"
                value={formData.numberOfQuestions}
                onChange={e => setFormField('numberOfQuestions', parseInt(e.target.value) || 0)}
              />
              {errors.numberOfQuestions && <span className="form-error">{errors.numberOfQuestions}</span>}
            </div>
          </div>
        </div>

        {/* Question Types */}
        <div className="form-card">
          <h3 className="form-card-title">
            <span className="form-card-title-icon">❓</span>
            Question Types
          </h3>
          <div className="tag-group">
            {questionTypeOptions.map(opt => (
              <button
                key={opt.key}
                type="button"
                className={`tag-option ${formData.questionTypes.includes(opt.key) ? 'selected' : ''}`}
                onClick={() => toggleQuestionType(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {errors.questionTypes && <span className="form-error" style={{ marginTop: '0.5rem', display: 'block' }}>{errors.questionTypes}</span>}
        </div>

        {/* Difficulty Distribution */}
        <div className="form-card">
          <h3 className="form-card-title">
            <span className="form-card-title-icon">📊</span>
            Difficulty Distribution (%)
          </h3>
          <div className="difficulty-controls">
            <div className="difficulty-item">
              <label className="difficulty-label easy">Easy</label>
              <input
                type="number"
                className="difficulty-input"
                min="0"
                max="100"
                value={formData.difficultyDistribution.easy}
                onChange={e => setFormField('difficultyDistribution', {
                  ...formData.difficultyDistribution,
                  easy: parseInt(e.target.value) || 0,
                })}
              />
            </div>
            <div className="difficulty-item">
              <label className="difficulty-label medium">Medium</label>
              <input
                type="number"
                className="difficulty-input"
                min="0"
                max="100"
                value={formData.difficultyDistribution.medium}
                onChange={e => setFormField('difficultyDistribution', {
                  ...formData.difficultyDistribution,
                  medium: parseInt(e.target.value) || 0,
                })}
              />
            </div>
            <div className="difficulty-item">
              <label className="difficulty-label hard">Hard</label>
              <input
                type="number"
                className="difficulty-input"
                min="0"
                max="100"
                value={formData.difficultyDistribution.hard}
                onChange={e => setFormField('difficultyDistribution', {
                  ...formData.difficultyDistribution,
                  hard: parseInt(e.target.value) || 0,
                })}
              />
            </div>
          </div>
          {(() => {
            const total = formData.difficultyDistribution.easy + formData.difficultyDistribution.medium + formData.difficultyDistribution.hard;
            return (
              <div className={`difficulty-total ${total === 100 ? 'valid' : 'invalid'}`}>
                Total: {total}% {total === 100 ? '✓' : `(must equal 100%)`}
              </div>
            );
          })()}
          {errors.difficulty && <span className="form-error">{errors.difficulty}</span>}
        </div>

        {/* File Upload */}
        <div className="form-card">
          <h3 className="form-card-title">
            <span className="form-card-title-icon">📁</span>
            Reference Material (Optional)
          </h3>
          <div
            className={`file-upload-zone ${formData.file ? 'has-file' : ''}`}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="file-upload-input"
              accept=".pdf,.txt"
              onChange={handleFileChange}
            />
            {formData.file ? (
              <div className="file-name">
                📄 {formData.file.name}
                <button type="button" className="remove-file" onClick={(e) => { e.stopPropagation(); removeFile(); }}>✕</button>
              </div>
            ) : (
              <>
                <div className="file-upload-icon">📤</div>
                <div className="file-upload-text">
                  <span>Click to upload</span> or drag and drop
                </div>
                <div className="file-upload-hint">PDF or TXT (max 10MB)</div>
              </>
            )}
          </div>
        </div>

        {/* Additional Instructions */}
        <div className="form-card">
          <h3 className="form-card-title">
            <span className="form-card-title-icon">💡</span>
            Additional Instructions
          </h3>
          <div className="form-group">
            <textarea
              className="form-textarea"
              placeholder="Any specific topics to cover, question format preferences, or special instructions for the AI..."
              value={formData.additionalInstructions}
              onChange={e => setFormField('additionalInstructions', e.target.value)}
              rows={4}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={resetForm}>
            Reset
          </button>
          <button type="submit" className="btn btn-primary btn-lg" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <span className="spinner"></span>
                Generating...
              </>
            ) : (
              <>🚀 Generate Assessment</>
            )}
          </button>
        </div>
      </form>
    </LayoutShell>
  );
}
