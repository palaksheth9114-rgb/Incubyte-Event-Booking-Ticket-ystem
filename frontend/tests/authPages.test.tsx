import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_STORAGE_KEY } from '../src/api/client';
import { AuthProvider } from '../src/context/AuthContext';
import { LoginPage } from '../src/pages/LoginPage';
import { ProfilePage } from '../src/pages/ProfilePage';
import { RegisterPage } from '../src/pages/RegisterPage';

describe('Authentication Pages (Register, Login, Profile)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates registration input and registers a new user cleanly', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            user: {
              id: 'u1',
              name: 'Palak Sheth',
              email: 'palak@example.com',
              role: 'user',
            },
            token: 'jwt_reg_token',
          },
        }),
        { status: 201 }
      )
    );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/register']}>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/events" element={<h1>Events Destination</h1>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Palak Sheth');
    await user.type(screen.getByLabelText(/email/i), 'palak@example.com');
    await user.type(screen.getByLabelText(/password/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(/password must be at least 8 characters/i);
    expect(fetchMock).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /events destination/i })
      ).toBeInTheDocument();
    });

    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toContain('jwt_reg_token');
  });

  it('displays server error on invalid login and signs in on valid credentials', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: false, message: 'Invalid credentials' }),
          { status: 401 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              user: {
                id: 'u1',
                name: 'Palak Sheth',
                email: 'palak@example.com',
                role: 'user',
              },
              token: 'jwt_login_token',
            },
          }),
          { status: 200 }
        )
      );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/events" element={<h1>Events Destination</h1>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await user.type(screen.getByLabelText(/email/i), 'palak@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /invalid credentials/i
    );

    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'RightPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /events destination/i })
      ).toBeInTheDocument();
    });
  });

  it('loads and updates authenticated user profile', async () => {
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        token: 'jwt_token',
        user: {
          id: 'u1',
          name: 'Old Name',
          email: 'old@example.com',
          role: 'user',
        },
      })
    );

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              user: {
                id: 'u1',
                name: 'Old Name',
                email: 'old@example.com',
                role: 'user',
              },
            },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              user: {
                id: 'u1',
                name: 'Updated Palak',
                email: 'updated@example.com',
                role: 'user',
              },
            },
          }),
          { status: 200 }
        )
      );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <ProfilePage />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/^name$/i)).toHaveValue('Old Name');
    });

    await user.clear(screen.getByLabelText(/^name$/i));
    await user.type(screen.getByLabelText(/^name$/i), 'Updated Palak');
    await user.clear(screen.getByLabelText(/^email$/i));
    await user.type(screen.getByLabelText(/^email$/i), 'updated@example.com');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      /profile updated successfully/i
    );
  });
});
