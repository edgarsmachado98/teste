'use client';

import { useState, useEffect, useRef } from 'react';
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

function timeAgo(dateStr: string) {
  const now = new Date();
  const date = new Date(dateStr);
  const mins = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (mins < 1) return 'Agora';
  if (mins < 60) return `${mins}min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

function getToken() {
  return typeof window !== 'undefined' ? localStorage.getItem('token') : null;
}

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const fetchUnread = async () => {
    try {
      const res = await axios.get(`${API}/notifications/unread-count`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      setUnread(res.data.unread);
    } catch {}
  };

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API}/notifications?limit=8`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      setNotifications(res.data.data);
      setUnread(res.data.unreadCount);
    } catch {}
    setLoading(false);
  };

  const markAsRead = async (id: string) => {
    try {
      await axios.patch(`${API}/notifications/${id}/read`, {}, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      setNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, read: true } : n),
      );
      setUnread(prev => Math.max(0, prev - 1));
    } catch {}
  };

  const markAllRead = async () => {
    try {
      await axios.patch(`${API}/notifications/read-all`, {}, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnread(0);
    } catch {}
  };

  useEffect(() => {
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (open) fetchNotifications();
  }, [open]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleClick = (n: Notification) => {
    if (!n.read) markAsRead(n.id);
    if (n.link) {
      router.push(n.link);
      setOpen(false);
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-brand-500 text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-96 bg-white rounded-2xl border border-gray-100 shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-900">Notificacoes</h3>
            <div className="flex items-center gap-2">
              {unread > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs text-brand-500 hover:text-brand-600 font-medium"
                >
                  Marcar todas como lidas
                </button>
              )}
            </div>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="p-8 text-center">
                <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-brand-500 mx-auto" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center">
                <Bell className="w-8 h-8 text-gray-200 mx-auto mb-2" />
                <p className="text-sm text-gray-400">Nenhuma notificacao</p>
              </div>
            ) : (
              notifications.map(n => {
                const Icon = typeIcons[n.type] || Info;
                const colorClass = typeColors[n.type] || 'text-gray-500 bg-gray-50';
                return (
                  <button
                    key={n.id}
                    onClick={() => handleClick(n)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-gray-50 transition-colors border-b border-gray-50 ${
                      !n.read ? 'bg-brand-50/30' : ''
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${colorClass}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm ${!n.read ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                        {n.title}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.message}</p>
                      <p className="text-[10px] text-gray-400 mt-1">{timeAgo(n.createdAt)}</p>
                    </div>
                    {!n.read && (
                      <span className="w-2 h-2 rounded-full bg-brand-500 shrink-0 mt-2" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-gray-100 text-center">
            <button
              onClick={() => { router.push('/dashboard/notificacoes'); setOpen(false); }}
              className="text-xs text-brand-500 hover:text-brand-600 font-medium"
            >
              Ver todas as notificacoes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
