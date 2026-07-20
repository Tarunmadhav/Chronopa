import { NavLink, Outlet } from 'react-router-dom';
import { UserCircle, Menu, LogOut, Loader  } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export const MainLayout = ({ children }: { children: React.ReactNode }) => {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>;
  }

  if (!user) {
    // Redirect to login if not authenticated
    return <div className="flex h-screen items-center justify-center">
      <Redirect to="/login" />
    </div>;
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r">
        <div className="flex h-full flex-col">
          <div className="flex-shrink-0 flex items-center px-4 py-6 border-b">
            <div className="flex-shrink-0">
              <img
                className="h-8 w-8"
                src="/logo.png"
                alt="ChronoPA"
              />
            </div>
            <div className="flex-1 ml-4 whitespace-nowrap">
              <span className="text-xl font-semibold text-gray-800">ChronoPA</span>
            </div>
          </div>

          <nav className="mt-2 flex-1 overflow-y-auto">
            <ul className="px-2 space-y-1">
              <li>
                <NavLink
                  to="/today"
                  end
                  className={({ isActive }) => `
                    flex w-full items-center px-3 py-2 text-sm font-medium
                    ${isActive ? 'bg-primary-50 text-primary-600' : 'text-gray-600 hover:bg-gray-50'}
                    rounded-md
                  `}
                >
                  <Dashboard className="h-4 w-4 mr-3" />
                  Today
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/calendar"
                  end
                  className={({ isActive }) => `
                    flex w-full items-center px-3 py-2 text-sm font-medium
                    ${isActive ? 'bg-primary-50 text-primary-600' : 'text-gray-600 hover:bg-gray-50'}
                    rounded-md
                  `}
                >
                  <Calendar className="h-4 w-4 mr-3" />
                  Calendar
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/tasks"
                  end
                  className={({ isActive }) => `
                    flex w-full items-center px-3 py-2 text-sm font-medium
                    ${isActive ? 'bg-primary-50 text-primary-600' : 'text-gray-600 hover:bg-gray-50'}
                    rounded-md
                  `}
                >
                  <CheckSquare className="h-4 w-4 mr-3" />
                  Tasks
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/reminders"
                  end
                  className={({ isActive }) => `
                    flex w-full items-center px-3 py-2 text-sm font-medium
                    ${isActive ? 'bg-primary-50 text-primary-600' : 'text-gray-600 hover:bg-gray-50'}
                    rounded-md
                  `}
                >
                  <Bell className="h-4 w-4 mr-3" />
                  Reminders
                </NavLink>
              </li>
            </ul>
          </nav>

          <div className="flex-shrink-0 border-t">
            <div className="px-4 py-6">
              <button
                onClick={logout}
                className="w-full flex items-center px-3 py-2 text-sm font-medium
                          text-gray-600 hover:bg-gray-50 rounded-md"
              >
                <LogOut className="h-4 w-4 mr-3" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b">
          <div className="flex items-center justify-between px-6 py-4">
            <h1 className="text-xl font-semibold text-gray-800">
              Dashboard
            </h1>
            <div className="flex items-center space-x-3">
              <button className="p-2 rounded-md hover:bg-gray-200">
                <Bell className="h-5 w-5" />
              </button>
              <div className="relative">
                <button className="flex items-center space-x-2 p-2 rounded-md hover:bg-gray-200">
                  <img
                    className="h-8 w-8 rounded-full"
                    src="/placeholder-avatar.png"
                    alt="User"
                  />
                  <span className="hidden md:block">{user?.name || 'User'}</span>
                  <ChevronDown className="h-4 w-4" />
                </button>
                <div className="absolute right-0 mt-2 w-48 origin-top-right rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 focus:outline-none z-20">
                  <div className="py-1" role="menu">
                    <a
                      href="/profile"
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                      role="menuitem"
                    >
                      Profile
                    </a>
                    <a
                      href="/settings"
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                      role="menuitem"
                    >
                      Settings
                    </a>
                    <button
                      onClick={logout}
                      className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

// Helper components (would normally be from lucide-react)
const Dashboard = () => <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/><path d="M12 6v6m0 0v6"/>;
const Calendar = () => <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>;
const CheckSquare = () => <path d="M9 11l3 3m-4-4-3-3m6 4L9 13"/>;
const Bell = () => <path d="M15 17h5l-1.405-5.501A2 2 0 0018.09 9h-8.18a2 2 0 00-1.995 1.499L5 22h5l1.094-4.5a.375.375 0 01.375-.327h7.42a.375.375 0 01.375.327z"/><path d="M9 10v-2a2 2 0 114 0v2"/>;
const LogOut = () => <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>;
const ChevronDown = () => <path d="M6 9l6 6 6-6"/>;
const UserCircle = () => <path d="M12 2a10 10 0 100 20 10 10 0 000-20z"/><path d="M12 8a4 4 0 110 8 4 4 0 010-8z"/>;
const Menu = () => <line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>;
const Loader = () => <path d="M12 2a9 9 0 000 18 9 9 0 000-18Z"/>;