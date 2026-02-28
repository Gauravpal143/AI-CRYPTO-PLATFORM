import { Outlet, Navigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store';
import { Activity, LogOut, LayoutDashboard } from 'lucide-react';

export default function Layout() {
  const { token, logout } = useAuthStore();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 font-sans">
      <nav className="border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <Activity className="w-6 h-6 text-emerald-500" />
              <span className="font-bold text-xl tracking-tight">AI Crypto Intel</span>
            </div>
            <div className="flex items-center gap-6">
              <Link to="/" className="text-zinc-400 hover:text-zinc-100 transition-colors flex items-center gap-2">
                <LayoutDashboard className="w-4 h-4" />
                Dashboard
              </Link>
              <button
                onClick={logout}
                className="text-zinc-400 hover:text-red-400 transition-colors flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
