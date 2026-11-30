import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { ApiError } from '../lib/api'

const DEMO_EMAIL = 'admin@salonsuite.app'
const DEMO_PASSWORD = 'Admin@123'

export function LoginPage() {
  const { login } = useAuth()
  const { push } = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [demoLoading, setDemoLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const from = (location.state as { from?: string } | null)?.from ?? '/appointments'

  const signIn = async (emailValue: string, passwordValue: string, demo = false) => {
    setError(null)
    if (!emailValue.trim() || !passwordValue) {
      setError('Enter your work email and password to continue.')
      return
    }
    if (demo) setDemoLoading(true)
    else setLoading(true)

    try {
      await login(emailValue.trim(), passwordValue)
      push('Welcome back — your day is ready.', 'success')
      navigate(from, { replace: true })
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Unable to sign in right now. Please try again.'
      setError(message)
    } finally {
      setLoading(false)
      setDemoLoading(false)
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void signIn(email, password)
  }

  const useDemo = () => {
    setEmail(DEMO_EMAIL)
    setPassword(DEMO_PASSWORD)
    void signIn(DEMO_EMAIL, DEMO_PASSWORD, true)
  }

  return (
    <div className="auth">
      <section className="auth-art">
        <div className="auth-art__grain" aria-hidden="true" />
        <div className="auth-brand">
          <div className="brand-mark" aria-hidden="true">
            S
          </div>
          <div>
            <div className="auth-brand__name">SalonSuite</div>
            <div className="auth-brand__sub">Salon &amp; Spa Cloud</div>
          </div>
        </div>

        <div className="auth-hero">
          <div className="auth-hero__eyebrow">Built for multi-branch salons</div>
          <h1>
            Every chair,
            <br />
            every client,
            <br />
            <em>perfectly in sync.</em>
          </h1>
          <p>
            One calm workspace for the front desk — appointments, stylist schedules and
            branch transfers, without a single spreadsheet.
          </p>
          <ul className="auth-features">
            <li>
              <Check size={14} /> Live day calendar across every stylist and branch
            </li>
            <li>
              <Check size={14} /> Weekly offs, holidays and staff transfers built in
            </li>
            <li>
              <Check size={14} /> Role-based access for owners, managers and reception
            </li>
          </ul>
        </div>

        <div className="auth-foot">
          <div className="auth-quote">
            <p>
              “The front desk finally feels calm. Bookings, staff offs and transfers —
              all on one screen.”
            </p>
            <span>Priya Nair · Salon Manager</span>
          </div>
          <div className="auth-stats">
            <div>
              <div className="auth-stat__value">3</div>
              <div className="auth-stat__label">Branches</div>
            </div>
            <div>
              <div className="auth-stat__value">18</div>
              <div className="auth-stat__label">Stylists</div>
            </div>
            <div>
              <div className="auth-stat__value">20</div>
              <div className="auth-stat__label">Services</div>
            </div>
          </div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 26 }}>
            <div className="row" style={{ gap: 10 }}>
              <div className="brand-mark" style={{ width: 34, height: 34, borderRadius: 10, fontSize: 17 }}>
                S
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, lineHeight: 1.1 }}>
                  SalonSuite
                </div>
                <div style={{ fontSize: 9, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#a99c8d' }}>
                  Front desk
                </div>
              </div>
            </div>
          </div>

          <div className="auth-card__eyebrow">Welcome back</div>
          <h2>Sign in to your studio</h2>
          <p className="auth-card__sub">
            Use your work email to pick up the day where you left off.
          </p>

          {error ? (
            <div className="alert alert--error" style={{ marginTop: 18 }} role="alert">
              <LockKeyhole size={15} />
              <span>{error}</span>
            </div>
          ) : null}

          <form className="auth-form" onSubmit={onSubmit} noValidate>
            <div className="field">
              <label className="field__label" htmlFor="email">
                Work email
              </label>
              <div className="input-icon">
                <Mail size={16} />
                <input
                  id="email"
                  className="input input--lg"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@salon.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoFocus
                />
              </div>
            </div>

            <div className="field">
              <label className="field__label" htmlFor="password">
                Password
              </label>
              <div className="input-icon">
                <LockKeyhole size={16} />
                <input
                  id="password"
                  className="input input--lg"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  style={{ paddingRight: 44 }}
                />
                <button
                  type="button"
                  className="icon-btn input-icon__action"
                  style={{ width: 32, height: 32 }}
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="auth-form__row">
              <div className="row" style={{ gap: 6, fontSize: 11.5, color: '#a99c8d' }}>
                <ShieldCheck size={13} color="#8a6b3d" />
                Encrypted session
              </div>
              <button
                type="button"
                className="link"
                onClick={() =>
                  push('Password recovery is part of Phase 2 — for now your admin can reset it.', 'info')
                }
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              className="btn btn--primary btn--lg btn--block"
              disabled={loading || demoLoading}
            >
              {loading ? (
                <>
                  <span className="spinner" /> Signing you in…
                </>
              ) : (
                <>
                  Sign in <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="auth-divider" style={{ marginTop: 22 }}>
            Demo workspace
          </div>

          <div className="demo-card">
            <div className="demo-card__head">
              <span>Client preview</span>
              <Sparkles size={13} />
            </div>
            <div className="demo-card__creds">
              <b>Email</b> · {DEMO_EMAIL}
              <br />
              <b>Password</b> · {DEMO_PASSWORD}
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={useDemo}
              disabled={loading || demoLoading}
            >
              {demoLoading ? <span className="spinner spinner--dark" /> : <ArrowRight size={14} />}
              Sign in with demo account
            </button>
          </div>

          <div className="auth-card__foot">
            <span>© 2026 SalonSuite</span>
            <span>Phase 1 · Appointments</span>
          </div>
        </div>
      </section>
    </div>
  )
}
