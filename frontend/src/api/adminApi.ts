import { apiRequest } from './client';
import {
  BookingItem,
  BookingReport,
  BookingStatus,
  EventItem,
  SalesReport,
  User,
  UserRole,
} from '../types/api';

export const listAdminUsersRequest = async (): Promise<User[]> => {
  const data = await apiRequest<{ users: User[] }>('/admin/users');
  return data.users;
};

export const updateUserRoleRequest = async (
  userId: string,
  role: UserRole
): Promise<User> => {
  const data = await apiRequest<{ user: User }>(`/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: { role },
  });
  return data.user;
};

export const listAdminEventsRequest = async (): Promise<EventItem[]> => {
  const data = await apiRequest<{ events: EventItem[] }>('/admin/events');
  return data.events;
};

export const listAdminBookingsRequest = async (
  status?: BookingStatus
): Promise<BookingItem[]> => {
  const path = status ? `/admin/bookings?status=${status}` : '/admin/bookings';
  const data = await apiRequest<{ bookings: BookingItem[] }>(path);
  return data.bookings;
};

export const getSalesReportRequest = async (): Promise<SalesReport> => {
  const data = await apiRequest<{ report: SalesReport }>('/admin/reports/sales');
  return data.report;
};

export const getBookingReportRequest = async (): Promise<BookingReport> => {
  const data = await apiRequest<{ report: BookingReport }>(
    '/admin/reports/bookings'
  );
  return data.report;
};
