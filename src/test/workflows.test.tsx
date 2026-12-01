import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '@/app/providers/AuthContext';
import { ToastProvider } from '@/app/providers/ToastContext';
import { AppRoutes } from '@/app/router/AppRouter';
import { resetMockStore } from '@/services/mock/mockAdapter';
import { INITIAL_USERS } from '@/services/mock/mockData';
import { persistSession } from '@/services/auth/authService';

function renderAuthenticatedAt(route: string, roleIndex = 1) {
  const user = INITIAL_USERS[roleIndex];
  persistSession({
    user,
    token: 'test-token',
    isMockSession: true,
  });

  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Core Grievance Intelligence Workflows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMockStore();
  });

  it('filters Hindi, English, and Hinglish complaints on All Complaints page', async () => {
    const user = userEvent.setup();
    renderAuthenticatedAt('/complaints', 0); // System Admin sees all departments

    // Wait for page 1 records to load
    expect(await screen.findByText(/IND-2026-0889/)).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/Search Text \/ ID \/ Locality/i);
    await user.type(searchInput, 'पानी नहीं आ रहा');

    await waitFor(() => {
      expect(screen.getByText(/IND-2026-0841/)).toBeInTheDocument();
    });

    await user.clear(searchInput);
    await user.type(searchInput, 'paani');

    await waitFor(() => {
      expect(screen.getByText(/IND-2026-0854/)).toBeInTheDocument();
    });
  });

  it('supports root-cause hypothesis evidence drill-down and officer acceptance', async () => {
    const user = userEvent.setup();
    renderAuthenticatedAt('/root-causes/HYP-IND-001', 1); // Water Supply Officer

    expect(
      await screen.findByRole('heading', { name: /RC-2026-01/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Supporting Complaint Evidence/i)).toBeInTheDocument();

    const noteField = screen.getByLabelText(/Officer Review Notes/i);
    await user.type(noteField, 'Confirmed PRV pressure drop during morning cycle.');

    await user.click(screen.getByRole('button', { name: /^Accept$/i }));
    await user.click(await screen.findByRole('button', { name: /Confirm Decision/i }));

    expect(await screen.findByText(/Accepted by Officer/i)).toBeInTheDocument();
  });

  it('shows before-and-after metrics for completed interventions and insufficient data for pending ones', async () => {
    const first = renderAuthenticatedAt('/interventions/INT-IND-003', 0);
    expect(await screen.findByText(/Before-and-After Complaint Measurement/i)).toBeInTheDocument();
    expect(screen.getByText(/-81.8%/)).toBeInTheDocument();
    expect(screen.getByText(/does not by itself prove causation/i)).toBeInTheDocument();
    first.unmount();

    renderAuthenticatedAt('/interventions/INT-IND-001', 0);
    expect(
      await screen.findByText(/Insufficient Post-Intervention Observation Data/i),
    ).toBeInTheDocument();
  });
});
