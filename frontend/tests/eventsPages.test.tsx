import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_STORAGE_KEY } from '../src/api/client';
import { AuthProvider } from '../src/context/AuthContext';
import { EventDetailPage } from '../src/pages/EventDetailPage';
import { EventsPage } from '../src/pages/EventsPage';

const SAMPLE_EVENT = {
  id: 'e1',
  eventCode: 'ROCK-2026',
  name: 'Rock Night Live',
  venue: 'City Arena',
  category: 'concert',
  dateTime: '2027-06-15T19:30:00.000Z',
  ticketPrice: 75,
  seatsAvailable: 40,
};

describe('Events Discovery & Seat Booking Pages', () => {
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

  it('lists upcoming events and searches using filter query params', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: true, data: { events: [SAMPLE_EVENT] } }),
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
                  ...SAMPLE_EVENT,
                  id: 'e2',
                  eventCode: 'CONF-2026',
                  name: 'JS Conf',
                  category: 'conference',
                },
              ],
            },
          }),
          { status: 200 }
        )
      );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <EventsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Rock Night Live')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name/i), 'JS Conf');
    await user.selectOptions(screen.getByLabelText(/category/i), 'conference');
    await user.click(screen.getByRole('button', { name: /search events/i }));

    expect(await screen.findByText('JS Conf')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining('/events/search?name=JS+Conf&category=conference'),
      expect.any(Object)
    );
  });

  it('books tickets and reserves + confirms numbered seats on EventDetailPage', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: true, data: { event: SAMPLE_EVENT } }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              seats: [
                {
                  id: 's1',
                  event: 'e1',
                  seatNumber: 'A1',
                  section: 'VIP',
                  status: 'available',
                },
                {
                  id: 's2',
                  event: 'e1',
                  seatNumber: 'A2',
                  section: 'VIP',
                  status: 'available',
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
              booking: {
                id: 'b1',
                user: 'u1',
                event: 'e1',
                tickets: 2,
                totalPrice: 150,
                bookedAt: '2026-12-13T10:00:00.000Z',
                status: 'confirmed',
              },
              seatsAvailable: 38,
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
              seats: [
                {
                  id: 's1',
                  event: 'e1',
                  seatNumber: 'A1',
                  section: 'VIP',
                  status: 'reserved',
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
              seats: [
                {
                  id: 's2',
                  event: 'e1',
                  seatNumber: 'A2',
                  section: 'VIP',
                  status: 'available',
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
              seats: [
                {
                  id: 's1',
                  event: 'e1',
                  seatNumber: 'A1',
                  section: 'VIP',
                  status: 'booked',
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
              seats: [
                {
                  id: 's2',
                  event: 'e1',
                  seatNumber: 'A2',
                  section: 'VIP',
                  status: 'available',
                },
              ],
            },
          }),
          { status: 200 }
        )
      );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/events/e1']}>
          <Routes>
            <Route path="/events/:id" element={<EventDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Rock Night Live')).toBeInTheDocument();

    const ticketInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(ticketInput);
    await user.type(ticketInput, '2');
    expect(screen.getByText('₹150.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        /booking held for 2 ticket\(s\)/i
      );
    });
    expect(
      screen.getByRole('link', { name: /proceed to payment/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/38 seats left/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /A1 \(VIP\)/i }));
    await user.click(
      screen.getByRole('button', { name: /reserve selected \(1\)/i })
    );
    expect(
      await screen.findByRole('button', { name: /confirm reserved/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm reserved/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        /confirmed seat\(s\): A1/i
      );
    });
  });
});
