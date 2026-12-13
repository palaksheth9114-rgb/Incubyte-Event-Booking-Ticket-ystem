import { Booking, BookingDocument, BookingStatus } from '../models/Booking';
import { Event, EventDocument } from '../models/Event';
import { Payment, PaymentDocument, PaymentStatus } from '../models/Payment';
import { User, UserDocument, UserRole } from '../models/User';
import { AppError } from '../utils/AppError';
import { assertValidObjectId } from '../utils/mongoHelpers';

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: Date;
}

export interface AdminEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface AdminBookingSummary {
  id: string;
  user: string;
  event: string;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
}

export interface EventSalesBreakdown {
  eventId: string;
  ticketsSold: number;
  revenue: number;
  confirmedBookings: number;
}

export interface SalesReport {
  totalRevenue: number;
  totalTicketsSold: number;
  totalConfirmedBookings: number;
  totalCancelledBookings: number;
  succeededPaymentsCount: number;
  totalPaymentsVolume: number;
  byEvent: EventSalesBreakdown[];
}

export interface BookingReport {
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  totalTicketsBooked: number;
  totalTicketsCancelled: number;
  totalEventsCount: number;
}

const roundCurrency = (amount: number): number => Number(amount.toFixed(2));

const toAdminUserSummary = (user: UserDocument): AdminUserSummary => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  role: user.role,
  ...(user.createdAt ? { createdAt: user.createdAt } : {}),
});

const toAdminEventSummary = (event: EventDocument): AdminEventSummary => ({
  id: String(event._id),
  eventCode: event.eventCode,
  name: event.name,
  venue: event.venue,
  category: event.category,
  dateTime: event.dateTime,
  ticketPrice: event.ticketPrice,
  seatsAvailable: event.seatsAvailable,
});

const toAdminBookingSummary = (
  booking: BookingDocument
): AdminBookingSummary => ({
  id: String(booking._id),
  user: String(booking.user),
  event: String(booking.event),
  tickets: booking.tickets,
  totalPrice: booking.totalPrice,
  bookedAt: booking.bookedAt,
  status: booking.status,
});

const summarizeBookings = (bookings: BookingDocument[]) => {
  let confirmedBookings = 0;
  let cancelledBookings = 0;
  let totalTicketsBooked = 0;
  let totalTicketsCancelled = 0;
  let totalRevenue = 0;
  const eventMap = new Map<string, EventSalesBreakdown>();

  for (const booking of bookings) {
    if (booking.status === BookingStatus.CONFIRMED) {
      confirmedBookings += 1;
      totalTicketsBooked += booking.tickets;
      totalRevenue += booking.totalPrice;

      const eventId = String(booking.event);
      const current = eventMap.get(eventId) ?? {
        eventId,
        ticketsSold: 0,
        revenue: 0,
        confirmedBookings: 0,
      };
      current.ticketsSold += booking.tickets;
      current.revenue = roundCurrency(current.revenue + booking.totalPrice);
      current.confirmedBookings += 1;
      eventMap.set(eventId, current);
    } else if (booking.status === BookingStatus.CANCELLED) {
      cancelledBookings += 1;
      totalTicketsCancelled += booking.tickets;
    }
  }

  return {
    confirmedBookings,
    cancelledBookings,
    totalTicketsBooked,
    totalTicketsCancelled,
    totalRevenue: roundCurrency(totalRevenue),
    byEvent: Array.from(eventMap.values()),
  };
};

const summarizePayments = (payments: PaymentDocument[]) => {
  let succeededPaymentsCount = 0;
  let totalPaymentsVolume = 0;

  for (const payment of payments) {
    if (payment.status === PaymentStatus.SUCCEEDED) {
      succeededPaymentsCount += 1;
      totalPaymentsVolume += payment.amount;
    }
  }

  return {
    succeededPaymentsCount,
    totalPaymentsVolume: roundCurrency(totalPaymentsVolume),
  };
};

/**
 * Lists all registered users with passwords stripped.
 */
export const listAllUsers = async (): Promise<AdminUserSummary[]> => {
  const users = await User.find().sort({ createdAt: -1 });
  return users.map(toAdminUserSummary);
};

/**
 * Updates a user's role while preventing self-demotion from admin.
 */
export const updateUserRole = async (
  adminUserId: string,
  targetUserId: string,
  newRole: UserRole
): Promise<AdminUserSummary> => {
  assertValidObjectId(targetUserId, 'User not found');

  if (adminUserId === targetUserId && newRole !== UserRole.ADMIN) {
    throw new AppError('Admins cannot revoke their own admin role', 400);
  }

  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  user.role = newRole;
  await user.save();

  return toAdminUserSummary(user);
};

/**
 * Lists all events (both upcoming and past) for administrative oversight.
 */
export const listAllEventsForAdmin = async (): Promise<AdminEventSummary[]> => {
  const events = await Event.find().sort({ dateTime: 1 });
  return events.map(toAdminEventSummary);
};

/**
 * Lists all bookings across all users with optional status filtering.
 */
export const listAllBookingsForAdmin = async (
  status?: BookingStatus
): Promise<AdminBookingSummary[]> => {
  const filter = status ? { status } : {};
  const bookings = await Booking.find(filter).sort({ bookedAt: -1 });
  return bookings.map(toAdminBookingSummary);
};

/**
 * Generates a sales and revenue report across confirmed bookings and succeeded payments.
 */
export const getSalesReport = async (): Promise<SalesReport> => {
  const [bookings, payments] = await Promise.all([
    Booking.find(),
    Payment.find(),
  ]);

  const bookingStats = summarizeBookings(bookings);
  const paymentStats = summarizePayments(payments);

  return {
    totalRevenue: bookingStats.totalRevenue,
    totalTicketsSold: bookingStats.totalTicketsBooked,
    totalConfirmedBookings: bookingStats.confirmedBookings,
    totalCancelledBookings: bookingStats.cancelledBookings,
    succeededPaymentsCount: paymentStats.succeededPaymentsCount,
    totalPaymentsVolume: paymentStats.totalPaymentsVolume,
    byEvent: bookingStats.byEvent,
  };
};

/**
 * Generates a booking volume and status breakdown report.
 */
export const getBookingReport = async (): Promise<BookingReport> => {
  const [bookings, events] = await Promise.all([Booking.find(), Event.find()]);
  const stats = summarizeBookings(bookings);

  return {
    totalBookings: bookings.length,
    confirmedBookings: stats.confirmedBookings,
    cancelledBookings: stats.cancelledBookings,
    totalTicketsBooked: stats.totalTicketsBooked,
    totalTicketsCancelled: stats.totalTicketsCancelled,
    totalEventsCount: events.length,
  };
};
