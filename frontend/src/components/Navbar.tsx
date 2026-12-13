import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const Navbar = () => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();

  return (
    <header className="bg-white border-b border-slate-200">
      <nav
        aria-label="Main navigation"
        className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between"
      >
        <Link
          to="/"
          className="text-lg font-bold text-indigo-600 tracking-tight"
        >
          EventTicket
        </Link>

        <div className="flex items-center gap-4 text-sm font-medium text-slate-700">
          {isAuthenticated ? (
            <>
              <Link to="/events" className="hover:text-indigo-600">
                Events
              </Link>
              <Link to="/bookings" className="hover:text-indigo-600">
                My Bookings
              </Link>
              {isAdmin && (
                <Link to="/admin" className="hover:text-indigo-600">
                  Admin
                </Link>
              )}
              <Link to="/profile" className="text-slate-500 hover:text-indigo-600">
                {user?.name}
              </Link>
              <button
                type="button"
                onClick={logout}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-slate-700 hover:bg-slate-200"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="hover:text-indigo-600">
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-white hover:bg-indigo-700"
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
