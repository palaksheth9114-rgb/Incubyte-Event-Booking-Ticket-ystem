import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTH_STORAGE_KEY } from '../src/api/client';
import { AppRoutes } from '../src/App';
import { AuthProvider } from '../src/context/AuthContext';
import { AdminPage } from '../src/pages/AdminPage';

describe('Admin Dashboard & Route Guard', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('blocks non-admin users from accessing /admin', () => {
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        token: 'user_jwt',
        user: {
          id: 'u1',
          name: 'Regular User',
          email: 'user@example.com',
          role: 'user',
        },
      })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(
      screen.getByRole('heading', { name: /admin access required/i })
    ).toBeInTheDocument();
  });

  it('renders admin sales reports and manages users and events', async () => {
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

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              report: {
                totalRevenue: 450,
                totalTicketsSold: 6,
                totalConfirmedBookings: 3,
                totalCancelledBookings: 1,
                succeededPaymentsCount: 2,
                totalPaymentsVolume: 300,
                byEvent: [],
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
              report: {
                totalBookings: 4,
                confirmedBookings: 3,
                cancelledBookings: 1,
                totalTicketsBooked: 6,
                totalTicketsCancelled: 2,
                totalEventsCount: 2,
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
              events: [
                {
                  id: 'e1',
                  eventCode: 'ROCK-2026',
                  name: 'Rock Night',
                  venue: 'Arena',
                  category: 'concert',
                  dateTime: '2027-06-15T19:30:00.000Z',
                  ticketPrice: 75,
                  seatsAvailable: 50,
                },
              ],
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
              users: [
                {
                  id: 'u2',
                  name: 'Guest Member',
                  email: 'member@example.com',
                  role: 'user',
                },
              ],
            },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: true, data: { bookings: [] } }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              user: {
                id: 'u2',
                name: 'Guest Member',
                email: 'member@example.com',
                role: 'admin',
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
          <AdminPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('₹450.00')).toBeInTheDocument();
    expect(screen.getByText('3 / 1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^users$/i }));
    expect(await screen.findByText('Guest Member')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /make admin/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        /updated guest member's role to admin/i
      );
    });
  });
});
