import { apiRequest } from './client';
import { BookingItem, EventItem, SeatItem } from '../types/api';

export interface SearchEventsFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface EventMutationPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface BookTicketsResult {
  booking: BookingItem;
  seatsAvailable?: number;
}

const buildSearchQuery = (filters: SearchEventsFilters): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    if (trimmed) {
      params.set(key, trimmed);
    }
  }
  return params.toString();
};

export const listEventsRequest = async (): Promise<EventItem[]> => {
  const data = await apiRequest<{ events: EventItem[] }>('/events');
  return data.events;
};

export const searchEventsRequest = async (
  filters: SearchEventsFilters
): Promise<EventItem[]> => {
  const query = buildSearchQuery(filters);
  if (!query) {
    return listEventsRequest();
  }
  const data = await apiRequest<{ events: EventItem[] }>(
    `/events/search?${query}`
  );
  return data.events;
};

export const getEventByIdRequest = async (eventId: string): Promise<EventItem> => {
  const data = await apiRequest<{ event: EventItem }>(`/events/${eventId}`);
  return data.event;
};

export const bookTicketsRequest = (
  eventId: string,
  tickets: number
): Promise<BookTicketsResult> =>
  apiRequest<BookTicketsResult>(`/events/${eventId}/book`, {
    method: 'POST',
    body: { tickets },
  });

export const listEventSeatsRequest = async (
  eventId: string
): Promise<SeatItem[]> => {
  const data = await apiRequest<{ seats: SeatItem[] }>(`/events/${eventId}/seats`);
  return data.seats;
};

export const reserveSeatsRequest = async (
  eventId: string,
  seatNumbers: string[]
): Promise<SeatItem[]> => {
  const data = await apiRequest<{ seats: SeatItem[] }>(
    `/events/${eventId}/seats/reserve`,
    {
      method: 'POST',
      body: { seatNumbers },
    }
  );
  return data.seats;
};

export const confirmSeatsRequest = async (
  eventId: string,
  seatNumbers: string[]
): Promise<SeatItem[]> => {
  const data = await apiRequest<{ seats: SeatItem[] }>(
    `/events/${eventId}/seats/confirm`,
    {
      method: 'POST',
      body: { seatNumbers },
    }
  );
  return data.seats;
};

export const releaseSeatsRequest = (
  eventId: string,
  seatNumbers: string[]
): Promise<{ success?: boolean; message?: string }> =>
  apiRequest(`/events/${eventId}/seats/release`, {
    method: 'POST',
    body: { seatNumbers },
  });

export const createEventRequest = async (
  payload: EventMutationPayload
): Promise<EventItem> => {
  const data = await apiRequest<{ event: EventItem }>('/events', {
    method: 'POST',
    body: payload,
  });
  return data.event;
};

export const updateEventRequest = async (
  eventId: string,
  payload: Partial<EventMutationPayload>
): Promise<EventItem> => {
  const data = await apiRequest<{ event: EventItem }>(`/events/${eventId}`, {
    method: 'PUT',
    body: payload,
  });
  return data.event;
};

export const deleteEventRequest = (
  eventId: string
): Promise<{ success?: boolean; message?: string }> =>
  apiRequest(`/events/${eventId}`, {
    method: 'DELETE',
  });

export const addSeatsRequest = async (
  eventId: string,
  seats: number
): Promise<EventItem> => {
  const data = await apiRequest<{ event: EventItem }>(
    `/events/${eventId}/add-seats`,
    {
      method: 'POST',
      body: { seats },
    }
  );
  return data.event;
};

export const createEventSeatsRequest = async (
  eventId: string,
  seatNumbers: string[],
  section: string
): Promise<SeatItem[]> => {
  const data = await apiRequest<{ seats: SeatItem[] }>(
    `/events/${eventId}/seats`,
    {
      method: 'POST',
      body: { seatNumbers, section },
    }
  );
  return data.seats;
};
