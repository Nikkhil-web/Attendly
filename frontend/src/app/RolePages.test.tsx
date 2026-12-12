import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { AdminPage, DashboardPage, roleRoutes } from './RolePages';

describe('role workspace shell', () => {
  it('defines navigation for all four roles', () => {
    expect(roleRoutes.map(({ label }) => label)).toEqual(['Admin', 'Teacher', 'Student', 'Parent']);
  });

  it('shows a useful empty state for a student', () => {
    render(<MemoryRouter><DashboardPage role="Student" /></MemoryRouter>);
    expect(screen.getByText('Nothing to show just yet')).toBeTruthy();
    expect(screen.getByText(/personal attendance summary/i)).toBeTruthy();
  });

  it('shows an API error state when the health check fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network unavailable')));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><AdminPage /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    expect(screen.getByText('Network unavailable')).toBeTruthy();
    vi.unstubAllGlobals();
    client.clear();
  });
});
