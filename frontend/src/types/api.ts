export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingItem {
  id: string;
  user: string;
  event: EventItem | string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
}

export type SeatStatus = 'available' | 'reserved' | 'booked';

export interface SeatItem {
  id: string;
  event: string;
  seatNumber: string;
  row?: string;
  section: string;
  status: SeatStatus;
  reservedBy?: string | null;
  reservedUntil?: string | null;
}

export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'refunded';
export type PaymentProvider = 'sandbox' | 'stripe' | 'razorpay';

export interface PaymentItem {
  id: string;
  booking: string;
  user: string;
  amount: number;
  currency: string;
  provider: PaymentProvider;
  transactionId: string;
  status: PaymentStatus;
  failureReason?: string;
  paidAt?: string | null;
  refundedAt?: string | null;
}

export interface SalesReport {
  totalRevenue: number;
  totalTicketsSold: number;
  totalConfirmedBookings: number;
  totalCancelledBookings: number;
  succeededPaymentsCount: number;
  totalPaymentsVolume: number;
  byEvent: Array<{
    eventId: string;
    ticketsSold: number;
    revenue: number;
    confirmedBookings: number;
  }>;
}

export interface BookingReport {
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  totalTicketsBooked: number;
  totalTicketsCancelled: number;
  totalEventsCount: number;
}
