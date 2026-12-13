import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AUTH_STORAGE_KEY } from '../src/api/client';
import { AppRoutes } from '../src/App';
import { AuthProvider } from '../src/context/AuthContext';

const renderWithRouter = (initialEntry = '/') =>
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );

describe('Frontend App Shell & Navigation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders guest navigation links (Login and Register) when logged out', () => {
    renderWithRouter('/');

    expect(
      screen.getByRole('heading', { name: /event ticket booking system/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^login$/i })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /^register$/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /my bookings/i })
    ).not.toBeInTheDocument();
  });

  it('shows member navigation and hides Admin link for standard user, and logs out cleanly', async () => {
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        token: 'user_jwt',
        user: {
          id: 'u1',
          name: 'Palak Sheth',
          email: 'palak@example.com',
          role: 'user',
        },
      })
    );

    const user = userEvent.setup();
    renderWithRouter('/');

    expect(screen.getByRole('link', { name: /^events$/i })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /my bookings/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /palak sheth/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /^admin$/i })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /logout/i }));

    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(screen.getByRole('link', { name: /^login$/i })).toBeInTheDocument();
  });

  it('shows Admin link when authenticated user is an admin', () => {
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        token: 'admin_jwt',
        user: {
          id: 'a1',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'admin',
        },
      })
    );

    renderWithRouter('/');

    expect(screen.getByRole('link', { name: /^admin$/i })).toBeInTheDocument();
  });
});
