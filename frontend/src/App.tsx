import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminPage } from './pages/AdminPage';
import { BookingsPage } from './pages/BookingsPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { EventsPage } from './pages/EventsPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { HERO_BANNER_IMAGE } from './utils/eventTheme';

const FEATURED_CATEGORIES = [
  {
    name: 'Concerts',
    tag: 'Live Music & Festivals',
    imageUrl: '/images/concert.jpg',
    accent: 'from-fuchsia-600 to-purple-700',
  },
  {
    name: 'Conferences',
    tag: 'Tech Summits & Talks',
    imageUrl: '/images/conference.jpg',
    accent: 'from-indigo-600 to-blue-700',
  },
  {
    name: 'Sports',
    tag: 'Championship Matches',
    imageUrl: '/images/sports.jpg',
    accent: 'from-orange-500 to-rose-600',
  },
  {
    name: 'Theatre',
    tag: 'Opera, Drama & Stage',
    imageUrl: '/images/theatre.jpg',
    accent: 'from-amber-500 to-red-700',
  },
];

const HomePage = () => {
  const { isAuthenticated, isAdmin } = useAuth();

  return (
    <div>
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <img
          src={HERO_BANNER_IMAGE}
          alt="Live concert stage lighting"
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950/85 via-purple-950/75 to-orange-950/75" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-20 sm:py-28 text-center">
          <span className="inline-block rounded-full border border-fuchsia-400/30 bg-fuchsia-500/15 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-fuchsia-200">
            Live Shows &bull; Real-Time Seats &bull; Instant Checkout
          </span>

          <h1 className="mt-5 text-4xl sm:text-5xl font-black tracking-tight">
            Event Ticket Booking System
          </h1>
          <p className="mt-4 max-w-2xl mx-auto text-base sm:text-lg text-slate-300">
            Discover upcoming concerts, conferences, sports, and theatre shows
            and book seats in real time with secure sandbox payments.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            {isAuthenticated ? (
              <>
                <Link
                  to="/events"
                  className="rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-6 py-3 text-sm font-bold text-white shadow-lg hover:opacity-95 transition"
                >
                  Browse Events
                </Link>
                <Link
                  to="/bookings"
                  className="rounded-xl border border-white/20 bg-white/10 px-6 py-3 text-sm font-semibold text-white hover:bg-white/20 transition"
                >
                  View My Tickets
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="rounded-xl border border-orange-400/40 bg-orange-500/20 px-6 py-3 text-sm font-semibold text-orange-200 hover:bg-orange-500/30 transition"
                  >
                    Open Admin Studio
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-6 py-3 text-sm font-bold text-white shadow-lg hover:opacity-95 transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl border border-white/20 bg-white/10 px-6 py-3 text-sm font-semibold text-white hover:bg-white/20 transition"
                >
                  Create Account
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 -mt-8 pb-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURED_CATEGORIES.map((item) => (
            <Link
              key={item.name}
              to={isAuthenticated ? '/events' : '/login'}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md hover:-translate-y-0.5 hover:shadow-xl transition"
            >
              <div className="relative h-28 overflow-hidden">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 to-transparent" />
              </div>
              <div className="p-4">
                <div
                  className={`h-1.5 w-10 rounded-full bg-gradient-to-r ${item.accent}`}
                />
                <h2 className="mt-3 text-lg font-bold text-slate-900">
                  {item.name}
                </h2>
                <p className="mt-1 text-sm text-slate-600">{item.tag}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};

export const AppRoutes = () => (
  <div className="min-h-screen bg-slate-100 flex flex-col">
    <Navbar />
    <main className="flex-1">
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/events"
          element={
            <ProtectedRoute>
              <EventsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/:id"
          element={
            <ProtectedRoute>
              <EventDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bookings"
          element={
            <ProtectedRoute>
              <BookingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute requireAdmin>
              <AdminPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </main>
  </div>
);

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
