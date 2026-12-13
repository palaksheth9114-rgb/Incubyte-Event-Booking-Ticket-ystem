import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  getBookingReportRequest,
  getSalesReportRequest,
  listAdminBookingsRequest,
  listAdminEventsRequest,
  listAdminUsersRequest,
  updateUserRoleRequest,
} from '../api/adminApi';
import {
  addSeatsRequest,
  createEventRequest,
  createEventSeatsRequest,
  deleteEventRequest,
  EventMutationPayload,
  updateEventRequest,
} from '../api/eventApi';
import { Alert } from '../components/Alert';
import {
  BookingItem,
  BookingReport,
  BookingStatus,
  EventItem,
  SalesReport,
  User,
  UserRole,
} from '../types/api';
import { getCategoryTheme } from '../utils/eventTheme';
import {
  formatCurrency,
  formatDateTime,
  getErrorMessage,
  toDateTimeLocalInput,
} from '../utils/formatters';

interface EventFormState {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: string;
  seatsAvailable: string;
}

const defaultFutureDateTime = (): string => {
  const next = new Date();
  next.setDate(next.getDate() + 14);
  next.setHours(19, 30, 0, 0);
  return toDateTimeLocalInput(next.toISOString());
};

const createEmptyEventForm = (): EventFormState => ({
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: defaultFutureDateTime(),
  ticketPrice: '499',
  seatsAvailable: '100',
});

type AdminTab = 'reports' | 'events' | 'users' | 'bookings';

const VALID_ADMIN_TABS: readonly AdminTab[] = [
  'reports',
  'events',
  'users',
  'bookings',
];

export const AdminPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as AdminTab | null;
  const initialTab: AdminTab =
    rawTab && VALID_ADMIN_TABS.includes(rawTab) ? rawTab : 'reports';

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [salesReport, setSalesReport] = useState<SalesReport | null>(null);
  const [bookingReport, setBookingReport] = useState<BookingReport | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [bookingFilter, setBookingFilter] = useState<BookingStatus | ''>('');

  const [eventForm, setEventForm] = useState<EventFormState>(
    createEmptyEventForm
  );
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [seatNumbersInput, setSeatNumbersInput] = useState('A1, A2, A3, A4');
  const [seatSectionInput, setSeatSectionInput] = useState('General');
  const [seatTargetEventId, setSeatTargetEventId] = useState('');
  const [addSeatsAmount, setAddSeatsAmount] = useState('25');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadDashboard = useCallback(async (statusFilter?: BookingStatus) => {
    setLoading(true);
    setError(null);
    try {
      const [sales, bookingRep, adminEvents, adminUsers, adminBookings] =
        await Promise.all([
          getSalesReportRequest(),
          getBookingReportRequest(),
          listAdminEventsRequest(),
          listAdminUsersRequest(),
          listAdminBookingsRequest(statusFilter),
        ]);
      setSalesReport(sales);
      setBookingReport(bookingRep);
      setEvents(adminEvents);
      setUsers(adminUsers);
      setBookings(adminBookings);
      if (adminEvents.length > 0) {
        setSeatTargetEventId((prev) => prev || adminEvents[0].id);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load admin dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleBookingFilterChange = async (next: string) => {
    const typed = next as BookingStatus | '';
    setBookingFilter(typed);
    try {
      const list = await listAdminBookingsRequest(typed || undefined);
      setBookings(list);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to filter bookings.'));
    }
  };

  const handleEventSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsedDate = new Date(eventForm.dateTime);
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Please provide a valid date and time for the event.');
      return;
    }

    const payload: EventMutationPayload = {
      eventCode: eventForm.eventCode.trim().toUpperCase(),
      name: eventForm.name.trim(),
      venue: eventForm.venue.trim(),
      category: eventForm.category.trim().toLowerCase(),
      dateTime: parsedDate.toISOString(),
      ticketPrice: Number(eventForm.ticketPrice),
      seatsAvailable: Number(eventForm.seatsAvailable),
    };

    setSaving(true);
    try {
      if (editingEventId) {
        await updateEventRequest(editingEventId, payload);
        setSuccess('Event updated successfully.');
      } else {
        await createEventRequest(payload);
        setSuccess('Event created successfully.');
      }
      setEventForm(createEmptyEventForm());
      setEditingEventId(null);
      await loadDashboard(bookingFilter || undefined);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save event.'));
    } finally {
      setSaving(false);
    }
  };

  const startEditEvent = (event: EventItem) => {
    setEditingEventId(event.id);
    setEventForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toDateTimeLocalInput(event.dateTime),
      ticketPrice: String(event.ticketPrice),
      seatsAvailable: String(event.seatsAvailable),
    });
    setActiveTab('events');
  };

  const handleDeleteEvent = async (eventId: string) => {
    setError(null);
    setSuccess(null);
    try {
      await deleteEventRequest(eventId);
      setSuccess('Event deleted successfully.');
      await loadDashboard(bookingFilter || undefined);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete event.'));
    }
  };

  const handleAddGeneralSeats = async () => {
    if (!seatTargetEventId) return;
    setError(null);
    setSuccess(null);
    try {
      await addSeatsRequest(seatTargetEventId, Number(addSeatsAmount));
      setSuccess('Added seats to event.');
      await loadDashboard(bookingFilter || undefined);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to add seats.'));
    }
  };

  const handleCreateSeatMap = async () => {
    if (!seatTargetEventId) return;
    setError(null);
    setSuccess(null);
    const seatNumbers = seatNumbersInput
      .split(',')
      .map((item) => item.trim().toUpperCase())
      .filter(Boolean);

    try {
      const created = await createEventSeatsRequest(
        seatTargetEventId,
        seatNumbers,
        seatSectionInput.trim() || 'General'
      );
      setSuccess(`Created ${created.length} numbered seat(s).`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create numbered seats.'));
    }
  };

  const handleRoleToggle = async (targetUser: User) => {
    setError(null);
    setSuccess(null);
    const nextRole: UserRole = targetUser.role === 'admin' ? 'user' : 'admin';
    try {
      const updated = await updateUserRoleRequest(targetUser.id, nextRole);
      setUsers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSuccess(`Updated ${updated.name}'s role to ${updated.role}.`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update user role.'));
    }
  };

  const handleTabSelect = (nextTab: AdminTab) => {
    setActiveTab(nextTab);
    setSearchParams({ tab: nextTab });
  };

  return (
    <div>
      <section className="bg-gradient-to-br from-slate-950 via-purple-950 to-orange-950 text-white py-10 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <span className="inline-block rounded-full border border-orange-400/30 bg-orange-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-orange-200">
            Admin Studio
          </span>
          <h1 className="mt-2 text-3xl sm:text-4xl font-black">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Monitor sales reports, manage events and seats, inspect bookings,
            and update user roles.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto py-8 px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['reports', 'Reports'],
              ['events', 'Events & Seats'],
              ['users', 'Users'],
              ['bookings', 'All Bookings'],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => handleTabSelect(tabKey)}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                activeTab === tabKey
                  ? 'bg-gradient-to-r from-fuchsia-600 to-orange-500 text-white shadow'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && <Alert variant="error" message={error} />}
        {success && <Alert variant="success" message={success} />}

        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Loading admin dashboard...
          </p>
        ) : (
          <>
            {activeTab === 'reports' && salesReport && bookingReport && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm border-t-4 border-t-fuchsia-600">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Total Revenue
                    </p>
                    <p className="mt-2 text-3xl font-black text-slate-900">
                      {formatCurrency(salesReport.totalRevenue)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm border-t-4 border-t-orange-500">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Tickets Sold
                    </p>
                    <p className="mt-2 text-3xl font-black text-slate-900">
                      {salesReport.totalTicketsSold}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm border-t-4 border-t-emerald-500">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Confirmed / Cancelled
                    </p>
                    <p className="mt-2 text-3xl font-black text-slate-900">
                      {bookingReport.confirmedBookings} /{' '}
                      {bookingReport.cancelledBookings}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm border-t-4 border-t-indigo-600">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Total Events
                    </p>
                    <p className="mt-2 text-3xl font-black text-slate-900">
                      {bookingReport.totalEventsCount}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-lg font-extrabold text-slate-900 mb-4">
                    Sales Breakdown by Event
                  </h2>
                  {salesReport.byEvent.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No confirmed booking revenue recorded yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 text-slate-500">
                          <tr>
                            <th className="py-2 pr-4">Event ID</th>
                            <th className="py-2 pr-4">Tickets Sold</th>
                            <th className="py-2 pr-4">Confirmed Bookings</th>
                            <th className="py-2">Revenue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {salesReport.byEvent.map((row) => (
                            <tr key={row.eventId}>
                              <td className="py-2.5 pr-4 font-mono text-xs">
                                {row.eventId}
                              </td>
                              <td className="py-2.5 pr-4">{row.ticketsSold}</td>
                              <td className="py-2.5 pr-4">
                                {row.confirmedBookings}
                              </td>
                              <td className="py-2.5 font-bold">
                                {formatCurrency(row.revenue)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'events' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleEventSubmit}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
                >
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {editingEventId ? 'Edit Event' : 'Create New Event'}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="admin-event-code"
                        className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                      >
                        Event Code
                      </label>
                      <input
                        id="admin-event-code"
                        type="text"
                        required
                        value={eventForm.eventCode}
                        onChange={(e) =>
                          setEventForm((p) => ({
                            ...p,
                            eventCode: e.target.value,
                          }))
                        }
                        placeholder="ROCK-2027"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="admin-event-name"
                        className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                      >
                        Event Name
                      </label>
                      <input
                        id="admin-event-name"
                        type="text"
                        required
                        value={eventForm.name}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, name: e.target.value }))
                        }
                        placeholder="Summer Rock Festival"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="admin-event-venue"
                        className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                      >
                        Venue
                      </label>
                      <input
                        id="admin-event-venue"
                        type="text"
                        required
                        value={eventForm.venue}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, venue: e.target.value }))
                        }
                        placeholder="City Arena"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="admin-event-category"
                        className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                      >
                        Category
                      </label>
                      <select
                        id="admin-event-category"
                        value={eventForm.category}
                        onChange={(e) =>
                          setEventForm((p) => ({
                            ...p,
                            category: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="concert">Concert</option>
                        <option value="conference">Conference</option>
                        <option value="sports">Sports</option>
                        <option value="theatre">Theatre</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="admin-event-datetime"
                        className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                      >
                        Date &amp; Time
                      </label>
                      <input
                        id="admin-event-datetime"
                        type="datetime-local"
                        required
                        value={eventForm.dateTime}
                        onChange={(e) =>
                          setEventForm((p) => ({
                            ...p,
                            dateTime: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor="admin-event-price"
                          className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                        >
                          Price
                        </label>
                        <input
                          id="admin-event-price"
                          type="number"
                          min="0"
                          required
                          value={eventForm.ticketPrice}
                          onChange={(e) =>
                            setEventForm((p) => ({
                              ...p,
                              ticketPrice: e.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="admin-event-seats"
                          className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                        >
                          Seats
                        </label>
                        <input
                          id="admin-event-seats"
                          type="number"
                          min="0"
                          required
                          value={eventForm.seatsAvailable}
                          onChange={(e) =>
                            setEventForm((p) => ({
                              ...p,
                              seatsAvailable: e.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-5 py-2 text-sm font-bold text-white shadow hover:opacity-95 disabled:opacity-60"
                    >
                      {saving
                        ? 'Saving...'
                        : editingEventId
                        ? 'Update Event'
                        : 'Create Event'}
                    </button>
                    {editingEventId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEventId(null);
                          setEventForm(createEmptyEventForm());
                        }}
                        className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>
                </form>

                {events.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                    <h2 className="text-lg font-extrabold text-slate-900">
                      Seat Inventory &amp; Seat Map Tools
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                      <div>
                        <label
                          htmlFor="seat-target-event"
                          className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                        >
                          Target Event
                        </label>
                        <select
                          id="seat-target-event"
                          value={seatTargetEventId}
                          onChange={(e) => setSeatTargetEventId(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          {events.map((ev) => (
                            <option key={ev.id} value={ev.id}>
                              {ev.eventCode} — {ev.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex gap-2 items-end">
                        <div className="flex-1">
                          <label
                            htmlFor="add-seats-count"
                            className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                          >
                            Add Seats
                          </label>
                          <input
                            id="add-seats-count"
                            type="number"
                            min="1"
                            value={addSeatsAmount}
                            onChange={(e) => setAddSeatsAmount(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleAddGeneralSeats}
                          className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white"
                        >
                          Add Inventory
                        </button>
                      </div>
                      <div className="flex gap-2 items-end">
                        <div className="flex-1">
                          <label
                            htmlFor="create-seat-numbers"
                            className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                          >
                            Numbered Seats
                          </label>
                          <input
                            id="create-seat-numbers"
                            type="text"
                            value={seatNumbersInput}
                            onChange={(e) => setSeatNumbersInput(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div className="w-24">
                          <label
                            htmlFor="create-seat-section"
                            className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                          >
                            Section
                          </label>
                          <input
                            id="create-seat-section"
                            type="text"
                            value={seatSectionInput}
                            onChange={(e) => setSeatSectionInput(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleCreateSeatMap}
                          className="rounded-xl bg-purple-700 px-3.5 py-2 text-xs font-bold text-white"
                        >
                          Create Seats
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-lg font-extrabold text-slate-900 mb-3">
                    All Events ({events.length})
                  </h2>
                  <div className="space-y-3">
                    {events.map((ev) => {
                      const theme = getCategoryTheme(ev.category, ev.eventCode);
                      return (
                        <div
                          key={ev.id}
                          className="flex flex-wrap items-center justify-between gap-3 border border-slate-100 rounded-xl p-3.5 hover:bg-slate-50 transition"
                        >
                          <div className="flex items-center gap-3">
                            <img
                              src={theme.imageUrl}
                              alt={ev.name}
                              className="h-12 w-16 rounded-lg object-cover border border-slate-200"
                            />
                            <div>
                              <p className="font-bold text-slate-900">
                                {ev.name}{' '}
                                <span className="text-xs font-mono text-slate-500">
                                  ({ev.eventCode})
                                </span>
                              </p>
                              <p className="text-xs text-slate-600">
                                {ev.venue} &bull; {formatDateTime(ev.dateTime)}{' '}
                                &bull; {formatCurrency(ev.ticketPrice)} &bull;{' '}
                                {ev.seatsAvailable} seats left
                              </p>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => startEditEvent(ev)}
                              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-white"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEvent(ev.id)}
                              className="rounded-xl border border-red-300 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'users' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-extrabold text-slate-900 mb-3">
                  Users ({users.length})
                </h2>
                <div className="space-y-3">
                  {users.map((u) => (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-3 border border-slate-100 rounded-xl p-3.5"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{u.name}</p>
                        <p className="text-xs text-slate-600">
                          {u.email} &bull; Role:{' '}
                          <strong className="uppercase">{u.role}</strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRoleToggle(u)}
                        className="rounded-xl border border-slate-300 px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        Make {u.role === 'admin' ? 'User' : 'Admin'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'bookings' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-extrabold text-slate-900">
                    All Bookings ({bookings.length})
                  </h2>
                  <select
                    aria-label="Filter bookings by status"
                    value={bookingFilter}
                    onChange={(e) => handleBookingFilterChange(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  >
                    <option value="">All Statuses</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div className="space-y-2 text-sm">
                  {bookings.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 border border-slate-100 rounded-xl p-3.5"
                    >
                      <div>
                        <p className="font-mono text-xs text-slate-600">
                          Booking {b.id} &bull; User {b.user}
                        </p>
                        <p className="text-slate-900 font-medium">
                          {b.tickets} ticket(s) &bull;{' '}
                          {formatCurrency(b.totalPrice)} &bull;{' '}
                          {formatDateTime(b.bookedAt)}
                        </p>
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold capitalize text-slate-700">
                        {b.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
