import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  refreshAccessToken: vi.fn(),
  setAccessToken: vi.fn(),
  setSessionExpiredHandler: vi.fn(),
}));

vi.mock('./lib/api', () => mocks);

import App from './App';
import { AuthProvider } from './auth/AuthProvider';

function renderApp(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
}

const student = { id: 'student-1', email: 'student@example.edu', role: 'STUDENT', status: 'ACTIVE' };

describe('frontend authentication guard and redirects', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.refreshAccessToken.mockRejectedValue(new Error('No active session'));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('redirects a logged-out visitor from a protected dashboard to the login screen', async () => {
    renderApp('/student');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.queryByText('Your progress, all in one place.')).not.toBeInTheDocument();
  });

  it('redirects an authenticated user to their own role dashboard', async () => {
    mocks.refreshAccessToken.mockResolvedValue({ accessToken: 'valid-token' });
    mocks.apiRequest.mockResolvedValue({ user: student, permissions: ['attendance.read.own'] });
    renderApp('/teacher');
    expect(await screen.findByText('Your progress, all in one place.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Student home' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Teacher home' })).not.toBeInTheDocument();
  });

  it('logs in, redirects to the user dashboard, and keeps the access token out of local storage', async () => {
    const user = userEvent.setup();
    const storage = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() };
    vi.stubGlobal('localStorage', storage);
    mocks.apiRequest
      .mockResolvedValueOnce({ user: student, accessToken: 'memory-only-token' })
      .mockResolvedValueOnce({ user: student, permissions: ['attendance.read.own'] });
    renderApp('/login');
    await user.type(await screen.findByLabelText('Email address'), student.email);
    await user.type(screen.getByLabelText('Password'), 'StrongPassword123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Your progress, all in one place.')).toBeInTheDocument();
    await waitFor(() => expect(mocks.setAccessToken).toHaveBeenCalledWith('memory-only-token'));
    expect(storage.setItem).not.toHaveBeenCalled();
  });
});
