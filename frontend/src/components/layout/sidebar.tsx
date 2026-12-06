'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Briefcase,
  Users,
  GitBranch,
  Settings,
  LogOut,
  ChevronRight,
  SlidersHorizontal,
  Calendar,
  ClipboardCheck,
  FileText,
  Bell,
  type LucideIcon,
} from 'lucide-react';

interface SidebarProps {
  user: { name: string; role: string };
  onLogout: () => void;
}

interface SubItem {
  href: string;
  label: string;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  children?: SubItem[];
}

const mainNav: NavItem[] = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    children: [
      { href: '/dashboard', label: 'Visao Geral' },
      { href: '/dashboard/relatorios', label: 'Relatorios' },
    ],
  },
  {
    href: '/dashboard/vagas',
    label: 'Vagas',
    icon: Briefcase,
    children: [
      { href: '/dashboard/vagas', label: 'Todas as Vagas' },
      { href: '/dashboard/vagas/nova', label: 'Nova Vaga' },
      { href: '/dashboard/vagas/publicar', label: 'Publicar Vaga' },
    ],
  },
  {
    href: '/dashboard/candidatos',
    label: 'Candidatos',
    icon: Users,
    children: [
      { href: '/dashboard/candidatos', label: 'Todos' },
      { href: '/dashboard/candidatos/banco', label: 'Banco de Talentos' },
      { href: '/dashboard/candidatos/novo', label: 'Novo Candidato' },
    ],
  },
  {
    href: '/dashboard/triagem',
    label: 'Triagem',
    icon: SlidersHorizontal,
    children: [
      { href: '/dashboard/triagem', label: 'Ranking de Candidatos' },
    ],
  },
  {
    href: '/dashboard/entrevistas',
    label: 'Entrevistas',
    icon: Calendar,
    children: [
      { href: '/dashboard/entrevistas', label: 'Agenda' },
    ],
  },
  {
    href: '/dashboard/pareceres',
    label: 'Pareceres',
    icon: ClipboardCheck,
    children: [
      { href: '/dashboard/pareceres', label: 'Avaliacoes por Etapa' },
    ],
  },
  {
    href: '/dashboard/ofertas',
    label: 'Ofertas',
    icon: FileText,
    children: [
      { href: '/dashboard/ofertas', label: 'Propostas' },
    ],
  },
  {
    href: '/dashboard/pipeline',
    label: 'Pipeline',
    icon: GitBranch,
    children: [
      { href: '/dashboard/pipeline', label: 'Visao Geral' },
      { href: '/dashboard/pipeline/vaga', label: 'Kanban' },
    ],
  },
  {
    href: '/dashboard/notificacoes',
    label: 'Notificacoes',
    icon: Bell,
  },
];

const settingsNav: NavItem = {
  href: '/dashboard/configuracoes',
  label: 'Configuracoes',
  icon: Settings,
  children: [
    { href: '/dashboard/configuracoes', label: 'Empresa' },
    { href: '/dashboard/configuracoes/equipe', label: 'Equipe' },
    { href: '/dashboard/configuracoes/templates', label: 'Templates de Email' },
    { href: '/dashboard/configuracoes/integracoes', label: 'Integracoes' },
    { href: '/dashboard/configuracoes/job-boards', label: 'Job Boards' },
    { href: '/dashboard/configuracoes/logs', label: 'Logs de Auditoria' },
  ],
};

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

function NavItemWithSub({
  item,
  pathname,
}: {
  item: NavItem;
  pathname: string;
}) {
  const [open, setOpen] = useState(false);

  function isActive(href: string) {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(href);
  }

  function isSectionActive() {
    if (item.href === '/dashboard') {
      return pathname === '/dashboard' || item.children?.some((c) => c.href !== '/dashboard' && pathname.startsWith(c.href));
    }
    return pathname.startsWith(item.href);
  }

  const sectionActive = isSectionActive();
  const hasChildren = item.children && item.children.length > 0;

  return (
    <div
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <Link
        href={item.href}
        className={`
          nav-item relative group
          ${sectionActive
            ? 'bg-brand-50 text-brand-700'
            : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
          }
        `}
      >
        {sectionActive && (
          <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-brand-500 rounded-r-full" />
        )}
        <item.icon className="h-[18px] w-[18px] shrink-0" />
        <span>{item.label}</span>
        {hasChildren && (
          <ChevronRight
            className={`ml-auto h-3.5 w-3.5 transition-transform duration-200 ${
              open ? 'rotate-90' : ''
            } ${sectionActive ? 'text-brand-400' : 'text-gray-300'}`}
          />
        )}
      </Link>

      {hasChildren && (
        <div
          className={`overflow-hidden transition-all duration-200 ease-in-out ${
            open ? 'max-h-48 opacity-100' : 'max-h-0 opacity-0'
          }`}
        >
          <div className="ml-9 mr-2 mt-0.5 mb-1 space-y-0.5 border-l-2 border-gray-100 pl-3">
            {item.children!.map((sub) => {
              const subActive = isActive(sub.href);
              return (
                <Link
                  key={sub.href}
                  href={sub.href}
                  className={`block rounded-lg px-3 py-1.5 text-[13px] transition-all duration-150 ${
                    subActive
                      ? 'text-brand-600 font-semibold bg-brand-50/60'
                      : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {sub.label}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function Sidebar({ user, onLogout }: SidebarProps) {
  const pathname = usePathname();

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
      <nav className="flex-1 px-4 pt-4 space-y-1 overflow-y-auto">
        {mainNav.map((item) => (
          <NavItemWithSub key={item.href} item={item} pathname={pathname} />
        ))}

        {/* Separator */}
        <div className="!my-4 border-t border-gray-100" />

        {/* Settings */}
        <NavItemWithSub item={settingsNav} pathname={pathname} />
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
