import type { AuthUser, DashboardStats } from '../types/erp';

// In-memory Bearer token (never persisted to localStorage/sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const res = await fetch(`/api${path}`, {
    ...init,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const erpApi = {
  login: (email: string, password: string) =>
    request<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean; message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  getDashboard: (year?: string) =>
    request<DashboardStats>(`/dashboard${year ? `?year=${encodeURIComponent(year)}` : ''}`),

  globalSearch: (q: string) =>
    request<{
      results: Array<{ type: string; id: number; title: string; subtitle: string; targetView: string }>;
    }>(`/search?q=${encodeURIComponent(q)}`),

  askAiAssistant: (question: string) =>
    request<{ answer: string }>('/ai/assistant', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  // Students
  getStudents: (params?: { q?: string; status?: string; programmeId?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.status) qs.set('status', params.status);
    if (params?.programmeId) qs.set('programmeId', params.programmeId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ students: any[] }>(`/students${suffix}`);
  },
  createStudent: (payload: Record<string, unknown>) =>
    request<{ id: number; studentNumber: string; email: string }>('/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateStudentStatus: (id: number, status: string) =>
    request<{ ok: boolean }>(`/students/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  getStudentTranscript: (id: number) => request<any>(`/students/${id}/transcript`),

  // Staff
  getStaff: () => request<{ staff: any[]; leaves: any[] }>('/staff'),
  createStaff: (payload: Record<string, unknown>) =>
    request<{ id: number; staffNumber: string; email: string }>('/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createLeaveRequest: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/leave-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  reviewLeaveRequest: (id: number, status: 'Approved' | 'Rejected') =>
    request<{ ok: boolean }>(`/leave-requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Academics
  getAcademics: () => request<any>('/academics/overview'),
  createProgramme: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/academics/programmes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createIntake: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/academics/intakes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createModule: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/academics/modules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Exams & Marks
  getExamsOverview: () => request<{ exams: any[]; marks: any[]; auditTrail: any[] }>('/exams/overview'),
  scheduleExam: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/exams/schedule', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  enterMarks: (payload: Record<string, unknown>) =>
    request<{ id: number; totalMark: number; grade: string; status: string }>('/marks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  transitionMarkStatus: (id: number, nextStatus: 'MODERATED' | 'APPROVED', notes: string) =>
    request<{ ok: boolean; status: string }>(`/marks/${id}/transition`, {
      method: 'PATCH',
      body: JSON.stringify({ nextStatus, notes }),
    }),

  // Finance
  getFinanceOverview: () => request<any>('/finance/overview'),
  recordPayment: (payload: Record<string, unknown>) =>
    request<{ id: number; receiptNumber: string; allocations: any[] }>('/finance/payments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createInvoice: (payload: Record<string, unknown>) =>
    request<{ id: number; invoiceNumber: string }>('/finance/invoices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  testSageConnection: () =>
    request<{ connected: boolean; status?: number; error?: string }>('/finance/sage-test', {
      method: 'POST',
    }),

  // Attendance
  getAttendance: () => request<{ records: any[]; summary: any[] }>('/attendance'),
  recordAttendance: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/attendance', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Library
  getLibrary: () => request<{ books: any[]; loans: any[] }>('/library'),
  createBook: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/library/books', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  issueLoan: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/library/loans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  returnLoan: (id: number) =>
    request<{ ok: boolean }>(`/library/loans/${id}/return`, { method: 'PATCH' }),

  // Residence
  getResidence: () => request<{ residences: any[]; beds: any[]; applications: any[] }>('/residence'),
  submitAccommodationApp: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/residence/applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  allocateBed: (payload: { bedId: number; studentId: number; applicationId?: number | null }) =>
    request<{ ok: boolean }>('/residence/allocate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  checkoutBed: (bedId: number) =>
    request<{ ok: boolean }>(`/residence/checkout/${bedId}`, { method: 'POST' }),

  // Communication
  getCommunication: () => request<{ notices: any[]; events: any[] }>('/communication'),
  createNotice: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/communication/notices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createEvent: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/communication/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Reports & Settings
  getReports: () => request<any>('/reports/summary'),
  getSettings: () => request<{ settings: Record<string, string>; users: any[]; auditLogs: any[] }>('/settings'),
  updateSettings: (settings: Record<string, string>) =>
    request<{ ok: boolean }>('/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings }),
    }),
  triggerBackup: () => request<any>('/settings/backup', { method: 'POST' }),

  // Portals
  getStudentPortal: () => request<any>('/portal/student'),
  updateStudentContact: (phone: string, address: string) =>
    request<{ ok: boolean }>('/portal/student/contact', {
      method: 'PATCH',
      body: JSON.stringify({ phone, address }),
    }),
  getStaffPortal: () => request<any>('/portal/staff'),
};
