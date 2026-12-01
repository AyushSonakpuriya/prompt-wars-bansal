import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '@/app/providers/AuthContext';
import { ToastProvider } from '@/app/providers/ToastContext';
import { AppRoutes } from '@/app/router/AppRouter';
import { resetMockStore } from '@/services/mock/mockAdapter';
import { persistSession } from '@/services/auth/authService';

function renderAtRoute(initialRoute: string) {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Routing and Role-Based Access Control', () => {
  beforeEach(() => {
    window.localStorage.clear();
    persistSession(null);
    resetMockStore();
  });

  it('redirects unauthenticated users to login page', async () => {
    renderAtRoute('/dashboard');
    expect(await screen.findByText(/Officer & Analyst Sign In/i)).toBeInTheDocument();
  });

  it('allows quick demo login as Department Officer and blocks admin routes', async () => {
    const user = userEvent.setup();
    renderAtRoute('/login');

    const officerBtn = await screen.findByRole('button', {
      name: /Department Officer \(Water Supply\)/i,
    });
    await user.click(officerBtn);

    expect(await screen.findByText(/Department Operational Dashboard/i)).toBeInTheDocument();
    // Admin group must not be shown in sidebar for Department Officer
    expect(screen.queryByText(/User Management/i)).not.toBeInTheDocument();
  });

  it('redirects unauthorized direct route access to /unauthorized', async () => {
    const user = userEvent.setup();
    renderAtRoute('/login');

    await user.click(
      await screen.findByRole('button', { name: /Analyst \/ Senior Officer/i }),
    );
    await screen.findByText(/Cross-Department Analytics Dashboard/i);

    // Render directly at an admin route while logged in as analyst
    renderAtRoute('/admin/users');
    await waitFor(() => {
      expect(screen.getByText(/Access Restricted/i)).toBeInTheDocument();
    });
  });

  it('renders 404 page for unknown authenticated routes', async () => {
    const user = userEvent.setup();
    renderAtRoute('/login');
    await user.click(await screen.findByRole('button', { name: /System Administrator/i }));
    await screen.findByText(/System Administration Overview/i);

    renderAtRoute('/non-existent-module');
    expect(await screen.findByText(/Page Not Found/i)).toBeInTheDocument();
  });
});
