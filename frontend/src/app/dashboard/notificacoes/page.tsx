'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import {
  Bell,
  UserPlus,
  Briefcase,
  Calendar,
  ClipboardCheck,
  GitBranch,
  FileText,
  CheckCheck,
  Info,
  CheckCircle2,
  Filter,
} from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

const typeIcons: Record<string, any> = {
  NEW_CANDIDATE: UserPlus,
  NEW_APPLICATION: UserPlus,
  INTERVIEW_SCHEDULED: Calendar,
  INTERVIEW_COMPLETED: Calendar,
  EVALUATION_ADDED: ClipboardCheck,
  STAGE_CHANGED: GitBranch,
  OFFER_SENT: FileText,
  OFFER_ACCEPTED: CheckCheck,
  OFFER_REJECTED: FileText,
  SYSTEM: Info,
};

const typeColors: Record<string, string> = {
  NEW_CANDIDATE: 'text-blue-500 bg-blue-50',
  NEW_APPLICATION: 'text-green-500 bg-green-50',
  INTERVIEW_SCHEDULED: 'text-purple-500 bg-purple-50',
  INTERVIEW_COMPLETED: 'text-purple-500 bg-purple-50',
  EVALUATION_ADDED: 'text-amber-500 bg-amber-50',
  STAGE_CHANGED: 'text-cyan-500 bg-cyan-50',
  OFFER_SENT: 'text-brand-500 bg-brand-50',
  OFFER_ACCEPTED: 'text-green-500 bg-green-50',
  OFFER_REJECTED: 'text-red-500 bg-red-50',
  SYSTEM: 'text-gray-500 bg-gray-50',
};

const typeLabels: Record<string, string> = {
  NEW_CANDIDATE: 'Novo Candidato',
  NEW_APPLICATION: 'Nova Candidatura',
  INTERVIEW_SCHEDULED: 'Entrevista Agendada',
  INTERVIEW_COMPLETED: 'Entrevista Concluida',
  EVALUATION_ADDED: 'Avaliacao Adicionada',
  STAGE_CHANGED: 'Mudanca de Etapa',
  OFFER_SENT: 'Oferta Enviada',
  OFFER_ACCEPTED: 'Oferta Aceita',
  OFFER_REJECTED: 'Oferta Rejeitada',
  SYSTEM: 'Sistema',
};

function getToken() {
  return typeof window !== 'undefined' ? localStorage.getItem('token') : null;
}

function headers() {
  return { Authorization: `Bearer ${getToken()}` };
}

function formatDate(dateStr: string) {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Agora mesmo';
  if (mins < 60) return `${mins} minuto${mins > 1 ? 's' : ''} atras`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hora${hours > 1 ? 's' : ''} atras`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} dia${days > 1 ? 's' : ''} atras`;
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function NotificacoesPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filterRead, setFilterRead] = useState<'all' | 'unread' | 'read'>('all');

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const params: any = { page, limit: 15 };
      if (filterRead === 'unread') params.read = false;
      if (filterRead === 'read') params.read = true;

      const res = await axios.get(`${API}/notifications`, { headers: headers(), params });
      setNotifications(res.data.data);
      setTotal(res.data.total);
      setUnread(res.data.unreadCount);
      setTotalPages(res.data.totalPages);
    } catch {
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchNotifications(); }, [page, filterRead]);

  const markAsRead = async (id: string) => {
    try {
      await axios.patch(`${API}/notifications/${id}/read`, {}, { headers: headers() });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
      setUnread(prev => Math.max(0, prev - 1));
    } catch {}
  };

  const markAllRead = async () => {
    try {
      await axios.patch(`${API}/notifications/read-all`, {}, { headers: headers() });
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnread(0);
    } catch {}
  };

  const handleClick = (n: Notification) => {
    if (!n.read) markAsRead(n.id);
    if (n.link) router.push(n.link);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notificacoes</h1>
          <p className="text-sm text-gray-500 mt-1">
            {unread > 0 ? `${unread} nao lida${unread > 1 ? 's' : ''}` : 'Todas lidas'}
            {' · '}{total} total
          </p>
        </div>
        {unread > 0 && (
          <button
            onClick={markAllRead}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-brand-600 bg-brand-50 rounded-xl hover:bg-brand-100 transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            Marcar todas como lidas
          </button>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1 w-fit">
        {(['all', 'unread', 'read'] as const).map(f => (
          <button
            key={f}
            onClick={() => { setFilterRead(f); setPage(1); }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              filterRead === f
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {f === 'all' ? 'Todas' : f === 'unread' ? 'Nao lidas' : 'Lidas'}
          </button>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-brand-500" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <Bell className="w-12 h-12 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-500">Nenhuma notificacao</p>
          <p className="text-xs text-gray-400 mt-1">
            {filterRead === 'unread'
              ? 'Todas as notificacoes foram lidas'
              : 'As notificacoes aparecerao aqui'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden divide-y divide-gray-50">
          {notifications.map(n => {
            const Icon = typeIcons[n.type] || Info;
            const colorClass = typeColors[n.type] || 'text-gray-500 bg-gray-50';
            return (
              <button
                key={n.id}
                onClick={() => handleClick(n)}
                className={`w-full text-left px-6 py-4 flex items-start gap-4 hover:bg-gray-50 transition-colors ${
                  !n.read ? 'bg-brand-50/20' : ''
                }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${colorClass}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={`text-sm ${!n.read ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                      {n.title}
                    </p>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
                      {typeLabels[n.type] || n.type}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500 mt-0.5">{n.message}</p>
                  <p className="text-xs text-gray-400 mt-1">{formatDate(n.createdAt)}</p>
                </div>
                {!n.read && (
                  <span className="w-2.5 h-2.5 rounded-full bg-brand-500 shrink-0 mt-2" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50"
          >
            Anterior
          </button>
          <span className="text-sm text-gray-500">{page} de {totalPages}</span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50"
          >
            Proximo
          </button>
        </div>
      )}
    </div>
  );
}
