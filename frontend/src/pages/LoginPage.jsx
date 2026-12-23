import { useState } from 'react';
import { ArrowRight, LockKeyhole, Mail, ShieldCheck, ShoppingCart, UserRoundCog, WalletCards } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { errorMessage } from '../api';

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState('MANAGER');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <div className="loading-screen">Loading your workspace…</div>;
  if (user) return <Navigate to={user.role === 'MANAGER' ? '/manager/dashboard' : '/cashier/pos'} replace />;

  async function signIn(credentials) {
    setError('');
    setSubmitting(true);
    try {
      const signedInUser = await login(credentials);
      navigate(signedInUser.role === 'MANAGER' ? '/manager/dashboard' : '/cashier/pos', { replace: true });
    } catch (requestError) {
      setError(errorMessage(requestError, 'Unable to sign in. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    return signIn({ identifier, password, role });
  }

  return (
    <main className="login-page">
      <section className="login-shell">
        <aside className="login-brand-panel">
          <div className="brand login-brand"><span className="brand-icon"><ShoppingCart size={20} /></span><span className="brand-copy"><strong>MICS</strong><small>Computer &amp; Electronics</small></span></div>
          <div className="login-promo">
            <span className="eyebrow">Mohammad Isaque Computer Solution</span>
            <h1>Computer hardware, made simple.</h1>
            <p>Manage computer parts, electronics, inventory, and checkout in one place.</p>
            <div className="receipt-preview">
              <div><strong>Sale completed</strong><span className="paid-tag">Paid</span></div>
              <p><span>Wireless mouse</span><span>₹942.82</span></p>
              <p><span>USB keyboard</span><span>₹1,155.24</span></p>
              <footer><strong>Total</strong><strong>₹2,098.06</strong></footer>
            </div>
          </div>
          <div className="login-security"><ShieldCheck size={15} /> Secure access for your team</div>
        </aside>

        <section className="login-form-panel">
          <div className="login-form-content">
            <header className="login-heading"><h2>Welcome back</h2><p>Sign in to continue to your workspace.</p></header>
            <form onSubmit={handleSubmit}>
              <span className="field-label">Choose your account</span>
              <div className="role-picker">
                <button type="button" className={role === 'MANAGER' ? 'role-card selected' : 'role-card'} onClick={() => setRole('MANAGER')} aria-pressed={role === 'MANAGER'}>
                  <span className="role-icon"><UserRoundCog size={18} /></span><span><strong>Manager</strong><small>Full access</small></span>
                </button>
                <button type="button" className={role === 'CASHIER' ? 'role-card selected' : 'role-card'} onClick={() => setRole('CASHIER')} aria-pressed={role === 'CASHIER'}>
                  <span className="role-icon"><WalletCards size={18} /></span><span><strong>Cashier</strong><small>Checkout access</small></span>
                </button>
              </div>
              <label className="field">
                <span>Email or username</span>
                <span className="input-wrap"><Mail size={16} /><input value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username" required placeholder="you@company.com" /></span>
              </label>
              <label className="field">
                <span>Password</span>
                <span className="input-wrap"><LockKeyhole size={16} /><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required placeholder="Enter your password" /></span>
              </label>
              {error && <p className="form-message error" role="alert">{error}</p>}
              <button className="primary-button login-submit" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'} <ArrowRight size={16} /></button>
            </form>
            <div className="demo-credentials">
              <strong>Demo accounts <span>local testing only</span></strong>
              <p><b>Manager</b> manager@example.com / Manager123! <button type="button" className="demo-login-button" disabled={submitting} onClick={() => signIn({ identifier: 'manager@example.com', password: 'Manager123!', role: 'MANAGER' })}>Sign in</button></p>
              <p><b>Cashier</b> cashier@example.com / Cashier123! <button type="button" className="demo-login-button" disabled={submitting} onClick={() => signIn({ identifier: 'cashier@example.com', password: 'Cashier123!', role: 'CASHIER' })}>Sign in</button></p>
            </div>
            <p className="login-footnote">Demo accounts are for local testing. Configure a secure backend before using real accounts.</p>
          </div>
        </section>
      </section>
    </main>
  );
}
