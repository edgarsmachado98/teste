'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Briefcase,
  Users,
  GitBranch,
  Settings,
  LogOut,
} from 'lucide-react';

interface SidebarProps {
  user: { name: string; role: string };
  onLogout: () => void;
}

const mainNav = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/dashboard/vagas', label: 'Vagas', icon: Briefcase },
  { href: '/dashboard/candidatos', label: 'Candidatos', icon: Users },
  { href: '/dashboard/pipeline', label: 'Pipeline', icon: GitBranch },
];

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export function Sidebar({ user, onLogout }: SidebarProps) {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(href);
  }

  return (
    <aside className="w-72 bg-white h-screen flex flex-col fixed left-0 top-0 z-30 border-r border-gray-200">
      {/* Header terracota */}
      <div className="gradient-brand px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-white/20">
            <span className="text-white font-bold text-lg">R</span>
          </div>
          <div>
            <h1 className="text-white font-bold text-xl tracking-tight">
              Recruta
            </h1>
            <p className="text-white/60 text-[11px] font-medium tracking-wider uppercase">
              Recrutamento
            </p>
          </div>
        </div>
      </div>

      {/* Main navigation */}
      <nav className="flex-1 px-4 pt-4 space-y-1">
        {mainNav.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`
                nav-item relative group
                ${active
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
                }
              `}
            >
              {active && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-brand-500 rounded-r-full" />
              )}
              <item.icon className="h-[18px] w-[18px] shrink-0" />
              <span>{item.label}</span>
              {active && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-brand-500" />
              )}
            </Link>
          );
        })}

        {/* Separator */}
        <div className="!my-4 border-t border-gray-100" />

        {/* Settings */}
        <Link
          href="/dashboard/configuracoes"
          className={`
            nav-item relative group
            ${isActive('/dashboard/configuracoes')
              ? 'bg-brand-50 text-brand-700'
              : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
            }
          `}
        >
          {isActive('/dashboard/configuracoes') && (
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-brand-500 rounded-r-full" />
          )}
          <Settings className="h-[18px] w-[18px] shrink-0" />
          <span>Configuracoes</span>
        </Link>
      </nav>

      {/* User section */}
      <div className="p-4 mx-3 mb-4 rounded-xl bg-gray-50 border border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 gradient-brand rounded-full flex items-center justify-center shrink-0">
            <span className="text-white text-xs font-semibold">
              {getInitials(user.name)}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-gray-900 truncate">
              {user.name}
            </p>
            <p className="text-[11px] text-gray-400 capitalize">{user.role}</p>
          </div>
          <button
            onClick={onLogout}
            className="p-1.5 rounded-lg text-gray-300 hover:text-gray-600 hover:bg-gray-100 transition-all duration-200"
            title="Sair"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
