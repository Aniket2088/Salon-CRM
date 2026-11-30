import { useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useWorkspace } from '../lib/workspace'
import { useToast } from '../lib/toast'
import { useClickAway } from '../lib/useClickAway'
import { Avatar, Logo } from '../components/ui'

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, soon: true },
      { to: '/appointments', label: 'Appointments', icon: CalendarDays, soon: false },
      { to: '/clients', label: 'Clients', icon: Users, soon: false },
      { to: '/services', label: 'Services & rates', icon: Sparkles, soon: false },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/billing', label: 'Billing & invoices', icon: ReceiptText, soon: true },
      { to: '/inventory', label: 'Inventory', icon: Package, soon: true },
      { to: '/payroll', label: 'Payroll', icon: Wallet, soon: false },
    ],
  },
  {
    label: 'Insights',
    items: [{ to: '/reports', label: 'Reports', icon: BarChart3, soon: true }],
  },
]

const TITLES: Record<string, string> = {
  '/appointments': 'Appointments',
  '/dashboard': 'Overview',
  '/clients': 'Clients',
  '/services': 'Services & rates',
  '/billing': 'Billing & invoices',
  '/inventory': 'Inventory',
  '/payroll': 'Payroll',
  '/reports': 'Reports',
}

export function AppShell() {
  const { user, logout } = useAuth()
  const { branches, branch, branchId, setBranchId } = useWorkspace()
  const { push } = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const [navOpen, setNavOpen] = useState(false)
  const [branchMenu, setBranchMenu] = useState(false)
  const [userMenu, setUserMenu] = useState(false)
  const [notifyMenu, setNotifyMenu] = useState(false)

  const branchRef = useRef<HTMLDivElement>(null)
  const userRef = useRef<HTMLDivElement>(null)
  const notifyRef = useRef<HTMLDivElement>(null)

  useClickAway(branchRef, () => setBranchMenu(false), branchMenu)
  useClickAway(userRef, () => setUserMenu(false), userMenu)
  useClickAway(notifyRef, () => setNotifyMenu(false), notifyMenu)

  const handleLogout = async () => {
    setUserMenu(false)
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className={`shell${navOpen ? ' shell--nav-open' : ''}`}>
      <aside className="sidebar">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Logo compact />
          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            onClick={() => setNavOpen(false)}
            aria-label="Close navigation"
            style={{ color: '#b3a48f' }}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="nav" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-group__label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon
                if (item.soon) {
                  return (
                    <Link
                      key={item.to}
                      to={`/coming-soon?module=${encodeURIComponent(item.label)}`}
                      className="nav-item"
                      onClick={() => setNavOpen(false)}
                    >
                      <Icon size={16} />
                      {item.label}
                      <span className="nav-item__badge">Soon</span>
                    </Link>
                  )
                }
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => `nav-item${isActive ? ' nav-item--active' : ''}`}
                    onClick={() => setNavOpen(false)}
                  >
                    <Icon size={16} />
                    {item.label}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar__footer">
          <div className="phase-card">
            <div className="phase-card__title">
              Phase 1 · Live <span style={{ color: '#8f9c85' }}>●</span>
            </div>
            <p>Appointments, team schedules and branch setup are ready for the front desk.</p>
            <div className="phase-bar">
              <span />
            </div>
          </div>

          <Link to="/coming-soon?module=Settings" className="nav-item" onClick={() => setNavOpen(false)}>
            <Building2 size={16} />
            Branch &amp; access settings
            <span className="nav-item__badge">Soon</span>
          </Link>

          <button type="button" className="sidebar-user" onClick={() => setUserMenu((open) => !open)}>
            <Avatar name={user?.name ?? 'User'} color={user?.avatarColor} size={32} />
            <span style={{ minWidth: 0 }}>
              <span className="sidebar-user__name" style={{ display: 'block' }}>
                {user?.name}
              </span>
              <span className="sidebar-user__role" style={{ display: 'block' }}>
                {user?.role} · {user?.branchName}
              </span>
            </span>
          </button>
        </div>
      </aside>

      {navOpen ? (
        <button
          type="button"
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setNavOpen(false)}
        />
      ) : null}

      <div className="main">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            onClick={() => setNavOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={19} />
          </button>

          <div className="topbar__crumb">
            <span>Workspace</span>
            <span style={{ color: '#cfc3b2' }}>/</span>
            <b>{TITLES[location.pathname] ?? 'Appointments'}</b>
          </div>

          <div className="topbar__spacer" />

          <div className="branch-switch" ref={branchRef}>
            {branches.length > 1 ? (
              <button
                type="button"
                className="branch-switch__btn"
                onClick={() => setBranchMenu((open) => !open)}
                aria-haspopup="listbox"
                aria-expanded={branchMenu}
              >
                <span className="branch-switch__dot" />
                <span className="branch-switch__label">{branch?.name ?? 'Select branch'}</span>
                <ChevronDown size={14} style={{ color: '#a99c8d' }} />
              </button>
            ) : (
              <span className="branch-switch__btn" style={{ cursor: 'default' }}>
                <span className="branch-switch__dot" />
                <span className="branch-switch__label">{branch?.name ?? 'Your branch'}</span>
              </span>
            )}
            {branchMenu && branches.length > 1 ? (
              <div className="menu-pop" role="listbox">
                <div className="menu-pop__label">Switch branch</div>
                {branches.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    role="option"
                    aria-selected={entry.id === branchId}
                    className="menu-item"
                    onClick={() => {
                      setBranchId(entry.id)
                      setBranchMenu(false)
                    }}
                  >
                    <span
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 8,
                        display: 'grid',
                        placeItems: 'center',
                        background: '#faf3e7',
                        color: '#a8823f',
                        fontSize: 10,
                        fontWeight: 700,
                        flex: 'none',
                      }}
                    >
                      {entry.code}
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: 'block', fontWeight: 550, fontSize: 12.5 }}>
                        {entry.name.replace('Gazelle Salon — ', '')}
                      </span>
                      <span style={{ display: 'block', fontSize: 10.5, color: '#a99c8d' }}>
                        {entry.city} · {entry.staffCount} team members
                      </span>
                    </span>
                    {entry.id === branchId ? (
                      <Check size={15} style={{ marginLeft: 'auto', color: '#3f7a5e' }} />
                    ) : null}
                  </button>
                ))}
                <div className="menu-divider" />
                <div style={{ padding: '4px 10px 8px', fontSize: 10.5, color: '#a99c8d', lineHeight: 1.5 }}>
                  All three branches share one client base and staff pool.
                </div>
              </div>
            ) : null}
          </div>

          <div style={{ position: 'relative' }} ref={notifyRef}>
            <button
              type="button"
              className="icon-btn icon-btn--bordered"
              aria-label="Notifications"
              onClick={() => setNotifyMenu((open) => !open)}
            >
              <Bell size={17} />
            </button>
            {notifyMenu ? (
              <div className="menu-pop">
                <div className="menu-pop__label">Notifications</div>
                <div style={{ padding: '10px 10px 14px', fontSize: 12, color: '#8a7c6d', lineHeight: 1.55 }}>
                  You&apos;re all caught up. Booking alerts and WhatsApp reminders arrive with Phase 2.
                </div>
              </div>
            ) : null}
          </div>

          <div style={{ position: 'relative' }} ref={userRef}>
            <button
              type="button"
              className="topbar__user"
              onClick={() => setUserMenu((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={userMenu}
            >
              <Avatar name={user?.name ?? 'User'} color={user?.avatarColor} size={34} />
              <span style={{ textAlign: 'left' }}>
                <span className="topbar__user-name" style={{ display: 'block' }}>
                  {user?.name}
                </span>
                <span className="topbar__user-role" style={{ display: 'block' }}>
                  {user?.role}
                </span>
              </span>
              <ChevronDown size={14} style={{ color: '#a99c8d' }} />
            </button>
            {userMenu ? (
              <div className="menu-pop" role="menu" style={{ minWidth: 250 }}>
                <div style={{ padding: '10px 10px 8px' }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{user?.name}</div>
                  <div style={{ fontSize: 11, color: '#a99c8d', marginTop: 2 }}>{user?.email}</div>
                  <div className="row" style={{ gap: 6, marginTop: 8 }}>
                    <span className="badge badge--gold badge--plain">{user?.role}</span>
                    <span className="badge badge--muted badge--plain">{user?.branchName}</span>
                  </div>
                </div>
                <div className="menu-divider" />
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    setUserMenu(false)
                    push('Profile preferences arrive with the settings module.', 'info')
                  }}
                >
                  <Users size={15} />
                  Profile &amp; preferences
                </button>
                <button type="button" className="menu-item menu-item--danger" onClick={handleLogout}>
                  <LogOut size={15} />
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
        </header>

        <div className="content">
          <div className="content__inner">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  )
}
