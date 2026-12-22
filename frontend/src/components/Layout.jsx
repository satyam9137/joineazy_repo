import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ClipboardList, LayoutDashboard, LogOut, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Avatar } from './Progress.jsx';

const NAV = {
  admin: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/assignments', label: 'Assignments', icon: ClipboardList },
    { to: '/admin/groups', label: 'Groups', icon: Users },
  ],
  student: [
    { to: '/app', label: 'Assignments', icon: ClipboardList, end: true },
    { to: '/app/group', label: 'My group', icon: Users },
  ],
};

export function Brand({ light }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill={light ? '#fff' : '#2441C0'} />
        <circle cx="12.5" cy="16" r="6" fill="none" stroke={light ? '#2441C0' : '#fff'} strokeWidth="2.4" />
        <circle cx="19.5" cy="16" r="6" fill={light ? '#2441C0' : '#fff'} fillOpacity=".92" />
      </svg>
      <span className="font-display text-xl font-bold tracking-tight">Joineazy</span>
    </span>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const items = NAV[user.role];
  const signOut = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-white px-4 py-6 lg:flex">
        <div className="px-2">
          <Brand />
        </div>
        <nav className="mt-8 flex flex-col gap-1" aria-label="Main">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-semibold transition-colors ${
                  isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-soft hover:bg-black/5'
                }`
              }
            >
              <Icon size={19} aria-hidden /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto rounded-xl border border-line p-3">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-ink-mute">{user.role === 'admin' ? 'Professor' : user.studentId}</p>
            </div>
          </div>
          <button onClick={signOut} className="btn btn-secondary btn-sm mt-3 w-full">
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <button onClick={signOut} className="btn btn-ghost btn-sm" aria-label="Sign out">
          <LogOut size={17} />
        </button>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
        <Outlet />
      </main>

      {/* Mobile bottom nav */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-1 py-2.5 text-[12px] font-semibold ${
                isActive ? 'text-brand-600' : 'text-ink-mute'
              }`
            }
          >
            <Icon size={21} aria-hidden /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
