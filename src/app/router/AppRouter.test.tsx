import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '@/app/App';
import { resetMockStore } from '@/services/mock/mockAdapter';

describe('Routing, login flow, and role-based access control', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMockStore();
  });

  it('redirects unauthenticated users to the login page and signs in as Department Officer', async () => {
    window.history.pushState({}, '', '/dashboard');
    render(<App />);

    expect(await screen.findByText(/Officer & Analyst Sign In/i)).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText(/Water Supply & Narmada Pipeline/i)).toBeInTheDocument();
    });
  });

  it('blocks Department Officer from accessing /admin/users via direct route', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Department Officer/i }));

    await waitFor(() => {
      expect(screen.getByText(/Water Supply & Narmada Pipeline/i)).toBeInTheDocument();
    });

    // Navigate directly to restricted admin route
    window.history.pushState({}, '', '/admin/users');
    window.dispatchEvent(new PopStateEvent('popstate'));

    expect(
      await screen.findByText(/Access Restricted/i),
    ).toBeInTheDocument();
  });

  it('allows System Administrator to access /admin/users and renders user accounts', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /System Administrator/i }));

    await waitFor(() => {
      expect(screen.getByText(/System Administration/i)).toBeInTheDocument();
    });

    window.history.pushState({}, '', '/admin/users');
    window.dispatchEvent(new PopStateEvent('popstate'));

    expect(await screen.findByText(/User Management/i)).toBeInTheDocument();
  });

  it('renders NotFoundPage for unknown routes when authenticated', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Analyst \/ Senior Officer/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Cross-Department Analytics Dashboard/i }),
      ).toBeInTheDocument();
    });

    window.history.pushState({}, '', '/nonexistent-module');
    window.dispatchEvent(new PopStateEvent('popstate'));

    expect(await screen.findByText(/Page Not Found/i)).toBeInTheDocument();
  });
});
