import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  listEventsRequest,
  SearchEventsFilters,
  searchEventsRequest,
} from '../api/eventApi';
import { Alert } from '../components/Alert';
import { useAuth } from '../context/AuthContext';
import { EventItem } from '../types/api';
import {
  getCategoryTheme,
  getDateBadgeParts,
  HERO_BANNER_IMAGE,
} from '../utils/eventTheme';
import {
  formatCurrency,
  formatDateTime,
  getErrorMessage,
} from '../utils/formatters';

const INITIAL_FILTERS: SearchEventsFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

const CATEGORY_OPTIONS = ['concert', 'conference', 'sports', 'theatre'];

export const EventsPage = () => {
  const { isAdmin } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<SearchEventsFilters>(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUpcoming = async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await listEventsRequest();
      setEvents(items);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load upcoming events.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUpcoming();
  }, []);

  const runSearch = async (nextFilters: SearchEventsFilters) => {
    setLoading(true);
    setError(null);
    try {
      const items = await searchEventsRequest(nextFilters);
      setEvents(items);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to search events.'));
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (
    field: keyof SearchEventsFilters,
    value: string
  ) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleSearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await runSearch(filters);
  };

  const handleQuickCategory = async (category: string) => {
    const nextFilters = { ...filters, category };
    setFilters(nextFilters);
    await runSearch(nextFilters);
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    loadUpcoming();
  };

  return (
    <div>
      <section className="relative overflow-hidden bg-slate-950 text-white pt-12 pb-24 px-4 sm:px-6">
        <img
          src={HERO_BANNER_IMAGE}
          alt="Concert stage and crowd lights"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950/85 via-purple-950/75 to-orange-950/70" />
        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-block rounded-full border border-orange-400/30 bg-orange-500/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-orange-200 backdrop-blur-sm">
                Live Discovery
              </span>
              <h1 className="mt-3 text-3xl sm:text-4xl font-black tracking-tight drop-shadow">
                Upcoming Events
              </h1>
              <p className="mt-1 text-sm sm:text-base text-slate-200">
                Search by event name, venue, category, date range, or ticket price.
              </p>
            </div>
            {isAdmin && (
              <Link
                to="/admin?tab=events"
                className="rounded-xl bg-white/15 backdrop-blur border border-white/25 px-4 py-2 text-sm font-semibold text-white hover:bg-white/25 transition"
              >
                + Manage Events in Admin
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 -mt-12 pb-12 space-y-6">
        <form
          onSubmit={handleSearch}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label
                htmlFor="search-name"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Event Name
              </label>
              <input
                id="search-name"
                type="text"
                value={filters.name ?? ''}
                onChange={(e) => handleFilterChange('name', e.target.value)}
                placeholder="Rock Night..."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="search-venue"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Venue
              </label>
              <input
                id="search-venue"
                type="text"
                value={filters.venue ?? ''}
                onChange={(e) => handleFilterChange('venue', e.target.value)}
                placeholder="City Arena..."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="search-category"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Category
              </label>
              <select
                id="search-category"
                value={filters.category ?? ''}
                onChange={(e) => handleFilterChange('category', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
              >
                <option value="">All Categories</option>
                {CATEGORY_OPTIONS.map((category) => (
                  <option key={category} value={category}>
                    {category.charAt(0).toUpperCase() + category.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="search-min-price"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  Min Price
                </label>
                <input
                  id="search-min-price"
                  type="number"
                  min="0"
                  value={filters.minPrice ?? ''}
                  onChange={(e) => handleFilterChange('minPrice', e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="search-max-price"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  Max Price
                </label>
                <input
                  id="search-max-price"
                  type="number"
                  min="0"
                  value={filters.maxPrice ?? ''}
                  onChange={(e) => handleFilterChange('maxPrice', e.target.value)}
                  placeholder="5000"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="search-start-date"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                From Date
              </label>
              <input
                id="search-start-date"
                type="date"
                value={filters.startDate ?? ''}
                onChange={(e) => handleFilterChange('startDate', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="search-end-date"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                To Date
              </label>
              <input
                id="search-end-date"
                type="date"
                value={filters.endDate ?? ''}
                onChange={(e) => handleFilterChange('endDate', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 flex items-end gap-3">
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-6 py-2.5 text-sm font-bold text-white shadow hover:opacity-95 transition"
              >
                Search Events
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Reset
              </button>
            </div>
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleQuickCategory('')}
            className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wide transition ${
              !filters.category
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            All Events
          </button>
          {CATEGORY_OPTIONS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleQuickCategory(cat)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wide transition ${
                filters.category === cat
                  ? 'bg-purple-700 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {error && <Alert variant="error" message={error} />}

        {loading ? (
          <p className="text-sm text-slate-500 py-12 text-center">
            Loading events...
          </p>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm space-y-3">
            <p className="text-base font-semibold text-slate-800">
              No upcoming events match your search.
            </p>
            <p className="text-sm text-slate-500">
              Try clearing your filters, or ask an admin to create or seed events.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => {
              const theme = getCategoryTheme(event.category, event.eventCode);
              const dateBadge = getDateBadgeParts(event.dateTime);

              return (
                <article
                  key={event.id}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-xl transition flex flex-col justify-between"
                >
                  <div>
                    <div
                      className={`relative h-44 overflow-hidden bg-gradient-to-br ${theme.bannerGradient} p-4 flex flex-col justify-between text-white`}
                    >
                      <img
                        src={theme.imageUrl}
                        alt={event.name}
                        className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition duration-500"
                      />
                      <div
                        className={`absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-black/30`}
                      />

                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide backdrop-blur-sm ${theme.badgeClasses}`}
                        >
                          {event.category}
                        </span>
                        <span className="rounded bg-black/50 backdrop-blur-sm px-2 py-0.5 text-xs font-mono text-white">
                          {event.eventCode}
                        </span>
                      </div>

                      <div className="relative z-10 flex items-end justify-between">
                        <span className="rounded-full bg-black/45 backdrop-blur-sm px-2.5 py-1 text-xs font-semibold text-white">
                          {event.seatsAvailable > 0
                            ? `${event.seatsAvailable} seats left`
                            : 'Sold Out'}
                        </span>
                        <div className="rounded-xl bg-white text-slate-900 px-3 py-1.5 text-center shadow-lg">
                          <span className="block text-[10px] font-bold uppercase leading-none text-orange-600">
                            {dateBadge.month}
                          </span>
                          <span className="block text-lg font-black leading-tight">
                            {dateBadge.day}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-5">
                      <h2 className="text-lg font-extrabold text-slate-900 group-hover:text-purple-700 transition">
                        {event.name}
                      </h2>

                      <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
                        <div>
                          <dt className="inline font-semibold text-slate-700">
                            Venue:{' '}
                          </dt>
                          <dd className="inline">{event.venue}</dd>
                        </div>
                        <div>
                          <dt className="inline font-semibold text-slate-700">
                            When:{' '}
                          </dt>
                          <dd className="inline">
                            {formatDateTime(event.dateTime)}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>

                  <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between">
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Ticket Price
                      </span>
                      <span className="text-xl font-black text-slate-900">
                        {formatCurrency(event.ticketPrice)}
                      </span>
                    </div>
                    <Link
                      to={`/events/${event.id}`}
                      className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-700 transition"
                    >
                      Book Tickets
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
