import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { authApi } from '../services/api';
import Button from './Button';

const TRACKER_AUTH_KEY = 'trackerAuthAt';
const TRACKER_AUTH_TTL = 30 * 60 * 1000; // 30 min

export function hasFreshTrackerAuth(): boolean {
  const raw = sessionStorage.getItem(TRACKER_AUTH_KEY);
  if (!raw) return false;
  return Date.now() - Number(raw) < TRACKER_AUTH_TTL;
}

export function markTrackerAuth(): void {
  sessionStorage.setItem(TRACKER_AUTH_KEY, String(Date.now()));
}

export function canUseServiceTracker(user: ReturnType<typeof useAuth>['user']): boolean {
  return !!user && !!user.tenant?.is_admin && user.permissions?.services === true;
}

/**
 * Generic module permission: allowed unless explicitly false
 * (all users have the permissions JSON with defaults, so a missing key means allowed).
 */
export function canUseModule(user: ReturnType<typeof useAuth>['user'], module: 'invoices' | 'contracts' | 'services'): boolean {
  if (!user) return false;
  return (user.permissions?.[module] ?? true) !== false;
}

/**
 * First page the user is allowed to open after login.
 * 'invoices' is returned as a marker — the caller resolves it to
 * /invoices or /businesses (when no business exists yet).
 * Returns null when the user has no module access at all.
 */
export function firstAllowedPath(user: ReturnType<typeof useAuth>['user']): string | null {
  if (!user) return null;
  if (canUseModule(user, 'invoices')) return 'invoices';
  if (canUseModule(user, 'contracts')) return '/contracts';
  if (canUseServiceTracker(user)) return '/services';
  return null;
}

/**
 * Route guard for /services: requires main tenant + services permission.
 * When entering (no fresh tracker auth), asks for the user's own password first
 * (POST /api/auth/verify-password). 3 failed attempts → logout → /login.
 */
const RequireServiceAccess = ({ children }: { children: React.ReactNode }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [gateOpen, setGateOpen] = useState(!hasFreshTrackerAuth());
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [fails, setFails] = useState(0);
  const [busy, setBusy] = useState(false);

  if (!user || !canUseServiceTracker(user)) {
    return <Navigate to="/" replace />;
  }

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await authApi.verifyPassword(password);
      markTrackerAuth();
      setGateOpen(false);
    } catch {
      const n = fails + 1;
      setFails(n);
      setError('Fjalëkalimi është i gabuar.');
      if (n >= 3) {
        logout();
        navigate('/login', { replace: true });
        return;
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {children}
      {gateOpen && (
        <div className="gate-overlay">
          <div className="gate-card">
            <h2>Hyrje në Shërbimet</h2>
            <p>Ky modul shfaq fjalëkalimet e klientëve. Shkruaj <b>fjalëkalimin tënd</b> për të hyrë.</p>
            <input
              type="password"
              value={password}
              placeholder="Fjalëkalimi yt"
              autoFocus
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
            />
            {error && <div className="gate-error">{error}</div>}
            <Button variant="primary" size="medium" disabled={busy || !password} onClick={submit} style={{ width: '100%' }}>
              Hyr në Shërbime
            </Button>
          </div>
        </div>
      )}
    </>
  );
};

export default RequireServiceAccess;
