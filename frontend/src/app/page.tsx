'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import LayoutShell from '@/components/LayoutShell';
import { useAssessmentStore } from '@/store/useAssessmentStore';
import { getAssignments, deleteAssignment } from '@/lib/api';

export default function HomePage() {
  const router = useRouter();
  const { assignments, setAssignments, isLoading, setIsLoading, setError } = useAssessmentStore();
  const [backendOffline, setBackendOffline] = useState(false);

  useEffect(() => {
    fetchAssignments();
  }, []);

  const fetchAssignments = async () => {
    setIsLoading(true);
    setBackendOffline(false);
    try {
      const res = await getAssignments();
      setAssignments(res.data || []);
    } catch (err: any) {
      // Backend not running — show empty state gracefully
      setAssignments([]);
      if (err.message?.includes('Cannot connect')) {
        setBackendOffline(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this assignment?')) return;
    try {
      await deleteAssignment(id);
      setAssignments(assignments.filter(a => a._id !== id));
    } catch (err: any) {
      setError(err.message);
    }
  };

  const completedCount = assignments.filter(a => a.status === 'completed').length;
  const generatingCount = assignments.filter(a => a.status === 'generating').length;

  return (
    <LayoutShell>
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">Overview of your AI-generated assessments</p>
      </div>

      {/* Backend offline banner */}
      {backendOffline && (
        <div style={{
          background: 'rgba(253, 203, 110, 0.1)',
          border: '1px solid rgba(253, 203, 110, 0.3)',
          borderRadius: '12px',
          padding: '1rem 1.5rem',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          color: '#fdcb6e',
          fontSize: '0.9rem',
        }}>
          <span style={{ fontSize: '1.2rem' }}>⚠️</span>
          <div>
            <strong>Backend server is offline.</strong> Start the backend with{' '}
            <code style={{ background: 'rgba(255,255,255,0.1)', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>
              cd backend && npm run dev
            </code>{' '}
            to enable full functionality.
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="dashboard-stats">
        <div className="stat-card">
          <div className="stat-value">{assignments.length}</div>
          <div className="stat-label">Total Assessments</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{completedCount}</div>
          <div className="stat-label">Completed</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{generatingCount}</div>
          <div className="stat-label">In Progress</div>
        </div>
      </div>

      {/* Assignments List */}
      {isLoading ? (
        <div className="loading-container">
          <div className="spinner"></div>
          <p style={{ color: 'var(--text-muted)' }}>Loading assessments...</p>
        </div>
      ) : assignments.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📝</div>
          <h3 className="empty-state-title">No assessments yet</h3>
          <p className="empty-state-text">Create your first AI-powered assessment to get started</p>
          <button className="btn btn-primary btn-lg" onClick={() => router.push('/create')}>
            ✏️ Create Assessment
          </button>
        </div>
      ) : (
        <div className="assignment-list">
          {assignments.map((assignment) => (
            <div
              key={assignment._id}
              className="assignment-card"
              onClick={() => {
                if (assignment.status === 'completed') {
                  router.push(`/output/${assignment._id}`);
                }
              }}
            >
              <div className="assignment-info">
                <h3>{assignment.title}</h3>
                <div className="assignment-info-meta">
                  <span>📚 {assignment.subject}</span>
                  <span>🎓 {assignment.grade}</span>
                  <span>❓ {assignment.numberOfQuestions} questions</span>
                  <span>📊 {assignment.totalMarks} marks</span>
                </div>
              </div>
              <div className="assignment-card-actions">
                <span className={`status-badge ${assignment.status}`}>
                  {assignment.status}
                </span>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={(e) => handleDelete(assignment._id, e)}
                >
                  🗑️
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </LayoutShell>
  );
}
