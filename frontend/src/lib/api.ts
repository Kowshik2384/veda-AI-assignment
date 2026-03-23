const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

async function safeFetch(url: string, options?: RequestInit): Promise<Response> {
  try {
    const res = await fetch(url, options);
    return res;
  } catch {
    throw new Error('Cannot connect to server. Please ensure the backend is running on port 5000.');
  }
}

export async function createAssignment(formData: FormData) {
  const res = await safeFetch(`${API_BASE}/assignments`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: 'Failed to create assignment' }));
    throw new Error(err.message || 'Failed to create assignment');
  }
  return res.json();
}

export async function startGeneration(assignmentId: string) {
  const res = await safeFetch(`${API_BASE}/assignments/${assignmentId}/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: 'Failed to start generation' }));
    throw new Error(err.message || 'Failed to start generation');
  }
  return res.json();
}

export async function getAssignments() {
  const res = await safeFetch(`${API_BASE}/assignments`);
  if (!res.ok) throw new Error('Failed to fetch assignments');
  return res.json();
}

export async function getAssignment(id: string) {
  const res = await safeFetch(`${API_BASE}/assignments/${id}`);
  if (!res.ok) throw new Error('Failed to fetch assignment');
  return res.json();
}

export async function getQuestionPaper(assignmentId: string) {
  const res = await safeFetch(`${API_BASE}/assignments/${assignmentId}/paper`);
  if (!res.ok) throw new Error('Failed to fetch question paper');
  return res.json();
}

export async function getJobStatus(assignmentId: string) {
  const res = await safeFetch(`${API_BASE}/assignments/${assignmentId}/status`);
  if (!res.ok) throw new Error('Failed to fetch job status');
  return res.json();
}

export async function deleteAssignment(id: string) {
  const res = await safeFetch(`${API_BASE}/assignments/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete assignment');
  return res.json();
}
