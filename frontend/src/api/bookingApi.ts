import { apiRequest } from './client';
import { BookingItem } from '../types/api';

export interface CancelBookingResult {
  booking: BookingItem;
  seatsAvailable?: number;
}

export const getMyBookingsRequest = async (): Promise<BookingItem[]> => {
  const data = await apiRequest<{ bookings: BookingItem[] }>('/bookings/me');
  return data.bookings;
};

export const cancelBookingRequest = (
  bookingId: string
): Promise<CancelBookingResult> =>
  apiRequest<CancelBookingResult>(`/bookings/${bookingId}/cancel`, {
    method: 'POST',
  });
