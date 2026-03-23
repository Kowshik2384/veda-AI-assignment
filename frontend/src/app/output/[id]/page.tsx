'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import LayoutShell from '@/components/LayoutShell';
import { useAssessmentStore, QuestionPaper } from '@/store/useAssessmentStore';
import { getQuestionPaper, startGeneration } from '@/lib/api';

export default function OutputPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const printRef = useRef<HTMLDivElement>(null);
  const { questionPaper, setQuestionPaper, setGenerationProgress } = useAssessmentStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRegenerating, setIsRegenerating] = useState(false);

  useEffect(() => {
    if (id) fetchPaper();
  }, [id]);

  const fetchPaper = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getQuestionPaper(id);
      setQuestionPaper(res.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load question paper');
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!confirm('Are you sure you want to regenerate? This will replace the current question paper.')) return;
    setIsRegenerating(true);
    try {
      await startGeneration(id);
      setGenerationProgress({ status: 'generating', progress: 10, message: 'Regenerating question paper...' });
      // Poll for completion
      const poll = setInterval(async () => {
        try {
          const res = await getQuestionPaper(id);
          if (res.data) {
            setQuestionPaper(res.data);
            clearInterval(poll);
            setIsRegenerating(false);
          }
        } catch (e) { /* still generating */ }
      }, 3000);
      setTimeout(() => { clearInterval(poll); setIsRegenerating(false); }, 120000);
    } catch (err: any) {
      setError(err.message);
      setIsRegenerating(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    // Use the browser's print-to-PDF functionality
    window.print();
  };

  if (loading) {
    return (
      <LayoutShell>
        <div className="loading-container">
          <div className="spinner"></div>
          <p style={{ color: 'var(--text-muted)' }}>Loading question paper...</p>
        </div>
      </LayoutShell>
    );
  }

  if (error || !questionPaper) {
    return (
      <LayoutShell>
        <div className="empty-state">
          <div className="empty-state-icon">⚠️</div>
          <h3 className="empty-state-title">Could not load question paper</h3>
          <p className="empty-state-text">{error || 'The paper may still be generating. Please wait and refresh.'}</p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
            <button className="btn btn-secondary" onClick={() => router.push('/')}>
              ← Back to Dashboard
            </button>
            <button className="btn btn-primary" onClick={fetchPaper}>
              🔄 Retry
            </button>
          </div>
        </div>
      </LayoutShell>
    );
  }

  return (
    <LayoutShell>
      {/* Action Bar */}
      <div className="action-bar">
        <div className="action-bar-inner">
          <div className="action-bar-left">
            <button className="btn btn-secondary btn-sm" onClick={() => router.push('/')}>
              ← Back
            </button>
            <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Question Paper Preview</h2>
          </div>
          <div className="action-bar-right">
            <button
              className="btn btn-secondary btn-sm"
              onClick={handleRegenerate}
              disabled={isRegenerating}
            >
              {isRegenerating ? (
                <><span className="spinner" style={{ width: 14, height: 14 }}></span> Regenerating...</>
              ) : '🔄 Regenerate'}
            </button>
            <button className="btn btn-primary btn-sm" onClick={handleDownloadPDF}>
              📥 Download PDF
            </button>
          </div>
        </div>
      </div>

      <div className="paper-container" ref={printRef}>
        {/* Paper Header */}
        <div className="paper-header">
          <div className="paper-school-name">Academic Assessment</div>
          <h1 className="paper-title">{questionPaper.title}</h1>
          <span className="paper-subject-badge">{questionPaper.subject}</span>
          <div className="paper-meta">
            <span className="paper-meta-item">
              <strong>Class:</strong> {questionPaper.grade}
            </span>
            <span className="paper-meta-item">
              <strong>Duration:</strong> {questionPaper.duration} minutes
            </span>
            <span className="paper-meta-item">
              <strong>Total Marks:</strong> {questionPaper.totalMarks}
            </span>
          </div>
        </div>

        {/* Student Info Section */}
        <div className="student-info-card">
          <div className="student-field">
            <label className="student-field-label">Student Name</label>
            <input type="text" className="student-field-input" placeholder="____________________" />
          </div>
          <div className="student-field">
            <label className="student-field-label">Roll Number</label>
            <input type="text" className="student-field-input" placeholder="____________________" />
          </div>
          <div className="student-field">
            <label className="student-field-label">Section</label>
            <input type="text" className="student-field-input" placeholder="____________________" />
          </div>
        </div>

        {/* General Instructions */}
        {questionPaper.generalInstructions && questionPaper.generalInstructions.length > 0 && (
          <div className="instructions-card">
            <h3 className="instructions-title">📋 General Instructions</h3>
            <ol className="instructions-list">
              {questionPaper.generalInstructions.map((instruction, i) => (
                <li key={i}>{instruction}</li>
              ))}
            </ol>
          </div>
        )}

        {/* Sections */}
        {questionPaper.sections.map((section, sectionIdx) => (
          <div key={sectionIdx} className="section-card">
            <div className="section-header">
              <div className="section-title-area">
                <span className="section-badge">{section.sectionLabel}</span>
                <h3 className="section-title">{section.sectionTitle}</h3>
              </div>
              <span className="section-instruction">{section.instruction}</span>
            </div>
            <div className="section-questions">
              {section.questions.map((question, qIdx) => (
                <div key={qIdx} className="question-item">
                  <div className="question-top-row">
                    <span className="question-number">Q{question.questionNumber}.</span>
                    <span className="question-text">{question.questionText}</span>
                    <div className="question-meta">
                      <span className={`difficulty-tag ${question.difficulty}`}>
                        {question.difficulty}
                      </span>
                      <span className="marks-badge">{question.marks} {question.marks === 1 ? 'Mark' : 'Marks'}</span>
                    </div>
                  </div>
                  {question.options && question.options.length > 0 && (
                    <div className="question-options">
                      {question.options.map((option, oIdx) => (
                        <div key={oIdx} className="question-option">
                          <span className="option-letter">{String.fromCharCode(65 + oIdx)}</span>
                          {option}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}

        {/* Footer */}
        <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          ✦ End of Question Paper ✦
          <br />
          <span style={{ fontSize: '0.75rem', marginTop: '0.5rem', display: 'block' }}>
            Generated by VedaAI Assessment Creator
          </span>
        </div>
      </div>
    </LayoutShell>
  );
}
