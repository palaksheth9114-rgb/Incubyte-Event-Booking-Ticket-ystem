import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const Navbar = () => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { pathname } = useLocation();

  const navLinkClass = (path: string) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      pathname === path || (path !== '/' && pathname.startsWith(path))
        ? 'bg-white/15 text-white'
        : 'text-slate-300 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur border-b border-white/10">
      <nav
        aria-label="Main navigation"
        className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4"
      >
        <Link
          to="/"
          className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-white"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-fuchsia-500 via-purple-500 to-orange-500 text-xs font-black text-white shadow">
            ET
          </span>
          <span>EventTicket</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-sm font-medium">
          {isAuthenticated ? (
            <>
              <Link to="/events" className={navLinkClass('/events')}>
                Events
              </Link>
              <Link to="/bookings" className={navLinkClass('/bookings')}>
                My Bookings
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                    pathname.startsWith('/admin')
                      ? 'bg-orange-500 text-white'
                      : 'bg-orange-500/20 text-orange-300 border border-orange-400/30 hover:bg-orange-500/30'
                  }`}
                >
                  Admin
                </Link>
              )}
              <Link
                to="/profile"
                className="rounded-lg bg-white/5 px-3 py-1.5 text-slate-200 hover:bg-white/10 hover:text-white transition"
              >
                {user?.name}
              </Link>
              <button
                type="button"
                onClick={logout}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-slate-200 hover:bg-white/15 transition"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-slate-200 hover:bg-white/10 hover:text-white transition"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-gradient-to-r from-fuchsia-600 to-orange-500 px-4 py-1.5 font-semibold text-white shadow hover:opacity-95 transition"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
};
