import { FormEvent, useEffect, useState } from 'react';
import { getProfileRequest, updateProfileRequest } from '../api/authApi';
import { Alert } from '../components/Alert';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../utils/formatters';

export const ProfilePage = () => {
  const { user, updateUser } = useAuth();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getProfileRequest()
      .then((freshUser) => {
        if (!active) return;
        setName(freshUser.name);
        setEmail(freshUser.email);
        updateUser(freshUser);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Could not refresh profile.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [updateUser]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters long.');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateProfileRequest({
        name: name.trim(),
        email: email.trim().toLowerCase(),
      });
      updateUser(updated);
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="max-w-2xl mx-auto py-10 px-4 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-slate-950 via-purple-950 to-slate-900 p-6 sm:p-8 text-white shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-purple-300 font-semibold">
            Account Settings
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold">
            My Profile
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Update your name and contact email for booking confirmations.
          </p>
        </div>
        {user && (
          <span className="rounded-full border border-orange-400/30 bg-orange-500/20 px-4 py-1 text-xs font-bold uppercase tracking-wider text-orange-200">
            {user.role}
          </span>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        {loading && (
          <p className="mb-4 text-sm text-slate-500">Loading profile...</p>
        )}

        {error && (
          <div className="mb-4">
            <Alert variant="error" message={error} />
          </div>
        )}

        {success && (
          <div className="mb-4">
            <Alert variant="success" message={success} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="profile-name"
              className="block text-sm font-medium text-slate-700"
            >
              Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
            />
          </div>

          <div>
            <label
              htmlFor="profile-email"
              className="block text-sm font-medium text-slate-700"
            >
              Email
            </label>
            <input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-6 py-2.5 text-sm font-semibold text-white shadow hover:opacity-95 disabled:opacity-60 transition"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </section>
  );
};
