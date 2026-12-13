import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';

const HomePage = () => {
  const { isAuthenticated } = useAuth();

  return (
    <section className="max-w-3xl mx-auto py-16 px-4 text-center">
      <h1 className="text-3xl sm:text-4xl font-bold text-slate-900">
        Event Ticket Booking System
      </h1>
      <p className="mt-3 text-slate-600">
        Discover upcoming concerts, conferences, sports, and theatre shows and book seats in real time.
      </p>
      <div className="mt-8 flex items-center justify-center gap-4">
        {isAuthenticated ? (
          <Link
            to="/events"
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Browse Events
          </Link>
        ) : (
          <>
            <Link
              to="/login"
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Create Account
            </Link>
          </>
        )}
      </div>
    </section>
  );
};

const PlaceholderPage = ({ title }: { title: string }) => (
  <section className="max-w-3xl mx-auto py-12 px-4">
    <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
  </section>
);

export const AppRoutes = () => (
  <div className="min-h-screen bg-slate-50 flex flex-col">
    <Navbar />
    <main className="flex-1">
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<PlaceholderPage title="Login" />} />
        <Route path="/register" element={<PlaceholderPage title="Register" />} />
        <Route path="/events" element={<PlaceholderPage title="Upcoming Events" />} />
        <Route path="/bookings" element={<PlaceholderPage title="My Bookings" />} />
        <Route path="/profile" element={<PlaceholderPage title="My Profile" />} />
        <Route path="/admin" element={<PlaceholderPage title="Admin Dashboard" />} />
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
