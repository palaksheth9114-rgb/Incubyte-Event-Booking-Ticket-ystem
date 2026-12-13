import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_STORAGE_KEY } from '../src/api/client';
import { AuthProvider } from '../src/context/AuthContext';
import { BookingsPage } from '../src/pages/BookingsPage';

describe('Bookings & Checkout Modal Page', () => {
  beforeEach(() => {
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        token: 'user_jwt',
        user: {
          id: 'u1',
          name: 'Palak',
          email: 'palak@example.com',
          role: 'user',
        },
      })
    );
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('requires UPI/GPay or Card details before confirming ticket, then unlocks e-ticket pass and supports cancel', async () => {
    const confirmedBooking = {
      id: 'b1',
      user: 'u1',
      event: {
        id: 'e1',
        eventCode: 'ROCK-2026',
        name: 'Rock Night Live',
        venue: 'City Arena',
        category: 'concert',
        dateTime: '2027-06-15T19:30:00.000Z',
        ticketPrice: 50,
        seatsAvailable: 20,
      },
      tickets: 2,
      totalPrice: 100,
      bookedAt: '2026-12-13T10:00:00.000Z',
      status: 'confirmed',
    };

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: { bookings: [confirmedBooking] },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: true, data: { payments: [] } }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              payment: {
                id: 'p1',
                booking: 'b1',
                user: 'u1',
                amount: 100,
                currency: 'INR',
                provider: 'sandbox',
                transactionId: 'TXN_SANDBOX_1',
                status: 'pending',
              },
            },
          }),
          { status: 201 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              payment: {
                id: 'p1',
                booking: 'b1',
                user: 'u1',
                amount: 100,
                currency: 'INR',
                provider: 'sandbox',
                transactionId: 'TXN_SANDBOX_1',
                status: 'succeeded',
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
              booking: { ...confirmedBooking, status: 'cancelled' },
              seatsAvailable: 22,
            },
          }),
          { status: 200 }
        )
      );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <BookingsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Rock Night Live')).toBeInTheDocument();
    expect(screen.getByText(/payment pending/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /pay now \(gpay \/ upi \/ card\)/i })
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /pay ₹100\.00 & confirm ticket/i })
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/enter your full name/i);

    await user.type(screen.getByLabelText(/full name/i), 'Palak Sheth');
    await user.type(screen.getByLabelText(/upi id/i), 'palak@okaxis');
    await user.click(
      screen.getByRole('button', { name: /pay ₹100\.00 & confirm ticket/i })
    );

    await waitFor(() => {
      expect(screen.getByText(/ticket confirmed & paid/i)).toBeInTheDocument();
    });
    expect(
      screen.getByText(/digital e-ticket pass verified/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await waitFor(() => {
      expect(screen.getByText(/^cancelled$/i)).toBeInTheDocument();
    });
  });

  it('validates Credit / Debit Card fields inside CheckoutModal', async () => {
    const confirmedBooking = {
      id: 'b2',
      user: 'u1',
      event: {
        id: 'e2',
        eventCode: 'TECH-2027',
        name: 'Engineering Summit',
        venue: 'Bengaluru Hall',
        category: 'conference',
        dateTime: '2027-07-10T10:00:00.000Z',
        ticketPrice: 499,
        seatsAvailable: 10,
      },
      tickets: 1,
      totalPrice: 499,
      bookedAt: '2026-12-13T10:00:00.000Z',
      status: 'confirmed',
    };

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: { bookings: [confirmedBooking] },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: true, data: { payments: [] } }),
          { status: 200 }
        )
      );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <BookingsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Engineering Summit')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: /pay now \(gpay \/ upi \/ card\)/i })
    );
    await user.click(
      screen.getByRole('button', { name: /credit \/ debit card/i })
    );

    await user.type(screen.getByLabelText(/cardholder name/i), 'Palak Sheth');
    await user.type(screen.getByLabelText(/card number/i), '4242');
    await user.click(
      screen.getByRole('button', { name: /pay ₹499\.00 & confirm ticket/i })
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      /valid 16-digit card number/i
    );
  });
});
