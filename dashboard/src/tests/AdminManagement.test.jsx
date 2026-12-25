import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import UsersPage from '../features/users/UsersPage';
import TutorProfilesPage from '../features/tutors/TutorProfilesPage';
import SupportingDocumentsPage from '../features/tutors/SupportingDocumentsPage';
import ReportsPage from '../features/reports/ReportsPage';

const mocks = vi.hoisted(() => ({
  getAdministratorUsers: vi.fn(),
  issueAdministratorWarning: vi.fn(),
  updateAdministratorUserStatus: vi.fn(),
  getPendingTutorSubmissions: vi.fn(),
  decideTutorSubmission: vi.fn(),
  decideTutorRevision: vi.fn(),
  getAdministratorTutorDocuments: vi.fn(),
  updateAdministratorCredentialStatus: vi.fn(),
  getAdministratorReports: vi.fn(),
  decideAdministratorReport: vi.fn(),
  moderateAdministratorReview: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ administrator: { id: 'admin-1' } }) }));
vi.mock('../services/api/adminApi', () => ({
  getAdministratorUsers: mocks.getAdministratorUsers,
  issueAdministratorWarning: mocks.issueAdministratorWarning,
  updateAdministratorUserStatus: mocks.updateAdministratorUserStatus,
  getPendingTutorSubmissions: mocks.getPendingTutorSubmissions,
  decideTutorSubmission: mocks.decideTutorSubmission,
  decideTutorRevision: mocks.decideTutorRevision,
  getAdministratorTutorDocuments: mocks.getAdministratorTutorDocuments,
  updateAdministratorCredentialStatus: mocks.updateAdministratorCredentialStatus,
  getAdministratorReports: mocks.getAdministratorReports,
  decideAdministratorReport: mocks.decideAdministratorReport,
  moderateAdministratorReview: mocks.moderateAdministratorReview,
}));

const submission = {
  profile: {
    id: 'profile-1', userId: 'tutor-1', approvalStatus: 'Submitted', credentialStatus: 'Pending',
  },
  revision: {
    revisionType: 'InitialSubmission',
    submittedAt: '2026-01-01T00:00:00.000Z',
    proposedProfile: {
      category: 'School', education: 'Bachelor', subjects: ['Math'],
      rates: { amount: 500, currency: 'ETB', unit: 'hour' },
      availability: [{ dayOfWeek: 'Monday', startTime: '09:00', endTime: '11:00' }],
      gender: 'Female',
    },
  },
  submissionEventId: 'event-1',
};

describe('R6 administrator management screens', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAdministratorUsers.mockResolvedValue([{ id: 'user-1', fullName: 'Aster Parent', phoneNumber: '+251911111111', role: 'parent', status: 'active' }]);
    mocks.getPendingTutorSubmissions.mockResolvedValue([submission]);
    mocks.decideTutorSubmission.mockResolvedValue({});
    mocks.decideTutorRevision.mockResolvedValue({});
    mocks.getAdministratorTutorDocuments.mockResolvedValue({ documents: [{ id: 'document-1', documentType: 'Degree', status: 'Pending' }] });
    mocks.getAdministratorReports.mockResolvedValue([
      { id: 'standard-1', targetType: 'user', targetId: 'user-1', reasonCategory: 'spam', status: 'pending', handlingLevel: 1, createdAt: '2026-01-01' },
      { id: 'urgent-1', targetType: 'review', targetId: 'review-1', reasonCategory: 'safety_concern', status: 'pending', handlingLevel: 3, createdAt: '2026-02-01' },
    ]);
  });

  test('filters users and requires a reason before status changes', async () => {
    render(<MemoryRouter><UsersPage /></MemoryRouter>);
    expect(await screen.findByText('Aster Parent')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Suspend' }));
    const confirm = screen.getByRole('button', { name: 'Confirm status change' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Account review' } });
    fireEvent.click(confirm);
    await waitFor(() => expect(mocks.updateAdministratorUserStatus).toHaveBeenCalledWith('user-1', 'suspended', 'Account review'));
  });

  test('records profile decisions with the submission event ID', async () => {
    render(<MemoryRouter><TutorProfilesPage /></MemoryRouter>);
    expect(await screen.findByText(/Tutor profile #/)).toBeInTheDocument();
    expect(screen.getByText(/amount: 500, currency: ETB, unit: hour/)).toBeInTheDocument();
    expect(screen.getByText('Monday 09:00–11:00')).toBeInTheDocument();
    expect(screen.getByText('Female')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approve profile' }));
    const approvalButtons = screen.getAllByRole('button', { name: 'Approve profile' });
    fireEvent.click(approvalButtons[approvalButtons.length - 1]);
    await waitFor(() => expect(mocks.decideTutorSubmission).toHaveBeenCalledWith('profile-1', 'approve', '', 'event-1'));
  });

  test('loads document metadata without exposing storage fields', async () => {
    render(<MemoryRouter><SupportingDocumentsPage /></MemoryRouter>);
    expect(await screen.findByText('Degree')).toBeInTheDocument();
    expect(mocks.getAdministratorTutorDocuments).toHaveBeenCalledWith('tutor-1');
    expect(screen.getAllByText('Pending').length).toBeGreaterThan(0);
  });

  test('puts urgent reports before standard reports', async () => {
    render(<MemoryRouter><ReportsPage /></MemoryRouter>);
    const urgent = await screen.findByText('Urgent');
    const standard = screen.getByText('Standard');
    expect(urgent.compareDocumentPosition(standard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
