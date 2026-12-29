import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Compass, Home, MessageSquare, PlusCircle, Sparkles } from 'lucide-react';

export function MobileTabBar() {
  const location = useLocation();
  const isActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const tabs = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/browse', label: 'Browse', icon: Compass },
    { to: '/report', label: 'Report', icon: PlusCircle, primary: true },
    { to: '/matches', label: 'Matches', icon: Sparkles },
    { to: '/chat', label: 'Chat', icon: MessageSquare },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5 items-center h-16">
        {tabs.map(({ to, label, icon: Icon, primary }) => {
          const active = isActive(to);
          if (primary) {
            return (
              <Link key={to} to={to} className="flex flex-col items-center justify-center -mt-4">
                <div className="w-12 h-12 rounded-2xl bg-teal text-white shadow-lg shadow-teal/30 flex items-center justify-center border-4 border-white">
                  <Icon className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-bold text-teal mt-0.5">{label}</span>
              </Link>
            );
          }
          return (
            <Link
              key={to}
              to={to}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 transition ${
                active ? 'text-navy font-bold' : 'text-slate-400 font-medium'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-teal' : ''}`} />
              <span className="text-[10px]">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
