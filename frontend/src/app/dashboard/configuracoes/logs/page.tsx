'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  FileText,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  User,
  Calendar,
  Activity,
  TrendingUp,
  Clock,
  LogIn,
  Plus,
  Edit3,
  Trash2,
  ArrowRight,
  Send,
  CheckCircle,
  XCircle,
  Download,
  Upload,
  X,
} from 'lucide-react';
import api from '@/lib/api';

interface AuditLogEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  description: string;
  metadata: Record<string, any> | null;
  ipAddress: string | null;
  userId: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
}

interface AuditStats {
  totalLogs: number;
  todayLogs: number;
  weekLogs: number;
  actionCounts: { action: string; count: number }[];
  entityCounts: { entity: string; count: number }[];
  recentUsers: { id: string; name: string }[];
}

const actionIcons: Record<string, typeof Plus> = {
  CREATE: Plus,
  UPDATE: Edit3,
  DELETE: Trash2,
  LOGIN: LogIn,
  LOGOUT: LogIn,
  MOVE: ArrowRight,
  EXPORT: Download,
  IMPORT: Upload,
  SEND: Send,
  APPROVE: CheckCircle,
  REJECT: XCircle,
};

const actionColors: Record<string, string> = {
  CREATE: 'bg-emerald-100 text-emerald-700',
  UPDATE: 'bg-blue-100 text-blue-700',
  DELETE: 'bg-red-100 text-red-700',
  LOGIN: 'bg-indigo-100 text-indigo-700',
  LOGOUT: 'bg-gray-100 text-gray-600',
  MOVE: 'bg-purple-100 text-purple-700',
  EXPORT: 'bg-amber-100 text-amber-700',
  IMPORT: 'bg-cyan-100 text-cyan-700',
  SEND: 'bg-pink-100 text-pink-700',
  APPROVE: 'bg-green-100 text-green-700',
  REJECT: 'bg-rose-100 text-rose-700',
};

const actionLabels: Record<string, string> = {
  CREATE: 'Criacao',
  UPDATE: 'Atualizacao',
  DELETE: 'Exclusao',
  LOGIN: 'Login',
  LOGOUT: 'Logout',
  MOVE: 'Movimentacao',
  EXPORT: 'Exportacao',
  IMPORT: 'Importacao',
  SEND: 'Envio',
  APPROVE: 'Aprovacao',
  REJECT: 'Rejeicao',
};

const entityLabels: Record<string, string> = {
  User: 'Usuario',
  Candidate: 'Candidato',
  CandidateJob: 'Candidatura',
  Job: 'Vaga',
  Interview: 'Entrevista',
  Evaluation: 'Avaliacao',
  Offer: 'Proposta',
  Webhook: 'Webhook',
  PipelineStage: 'Etapa',
  Organization: 'Organizacao',
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [stats, setStats] = useState<AuditStats | null>(null);
  const [entities, setEntities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Filters
  const [search, setSearch] = useState('');
  const [filterAction, setFilterAction] = useState('');
  const [filterEntity, setFilterEntity] = useState('');
  const [filterDate, setFilterDate] = useState('');

  const loadLogs = useCallback(async (p: number) => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(p), limit: '20' };
      if (search) params.search = search;
      if (filterAction) params.action = filterAction;
      if (filterEntity) params.entity = filterEntity;
      if (filterDate) {
        params.startDate = filterDate + 'T00:00:00';
        params.endDate = filterDate + 'T23:59:59';
      }

      const res = await api.get<{ data: AuditLogEntry[]; total: number; page: number; totalPages: number }>('/audit-logs', { params });
      setLogs(res.data.data);
      setTotal(res.data.total);
      setTotalPages(res.data.totalPages);
      setPage(res.data.page);
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [search, filterAction, filterEntity, filterDate]);

  useEffect(() => {
    loadLogs(1);
  }, [loadLogs]);

  useEffect(() => {
    Promise.all([
      api.get<AuditStats>('/audit-logs/stats'),
      api.get<string[]>('/audit-logs/entities'),
    ]).then(([statsRes, entitiesRes]) => {
      setStats(statsRes.data);
      setEntities(entitiesRes.data);
    }).catch(() => {});
  }, []);

  function formatDateTime(date: string) {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).format(new Date(date));
  }

  function timeAgo(date: string) {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'agora';
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    return `${days}d`;
  }

  function clearFilters() {
    setSearch('');
    setFilterAction('');
    setFilterEntity('');
    setFilterDate('');
  }

  const hasFilters = search || filterAction || filterEntity || filterDate;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Logs de Auditoria</h1>
        <p className="text-sm text-gray-400 mt-0.5">
          Historico de todas as acoes realizadas no sistema
        </p>
      </div>

      {/* Stats cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-surface-200 bg-white shadow-warm p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center">
                <Activity className="w-5 h-5 text-brand-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.totalLogs}</p>
                <p className="text-xs text-gray-400">Total de registros</p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-surface-200 bg-white shadow-warm p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                <Clock className="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.todayLogs}</p>
                <p className="text-xs text-gray-400">Acoes hoje</p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-surface-200 bg-white shadow-warm p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-purple-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.weekLogs}</p>
                <p className="text-xs text-gray-400">Ultimos 7 dias</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="rounded-2xl border border-surface-200 bg-white shadow-warm p-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por descricao..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field pl-9"
            />
          </div>
          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            className="input-field w-44"
          >
            <option value="">Todas as acoes</option>
            {Object.entries(actionLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select
            value={filterEntity}
            onChange={(e) => setFilterEntity(e.target.value)}
            className="input-field w-44"
          >
            <option value="">Todas as entidades</option>
            {entities.map((e) => (
              <option key={e} value={e}>{entityLabels[e] || e}</option>
            ))}
          </select>
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="input-field w-44"
          />
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1 px-3 py-2 text-xs text-gray-500 hover:text-gray-700 hover:bg-surface-50 rounded-lg transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* Logs table */}
      <div className="rounded-2xl border border-surface-200 bg-white shadow-warm overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-4 animate-pulse">
                <div className="w-8 h-8 rounded-lg bg-surface-200" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-4 bg-surface-200 rounded w-64" />
                  <div className="h-3 bg-surface-100 rounded w-40" />
                </div>
                <div className="h-3 bg-surface-100 rounded w-24" />
              </div>
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="p-16 text-center">
            <FileText className="w-10 h-10 text-surface-300 mx-auto mb-3" />
            <p className="text-sm text-gray-500 font-medium">Nenhum registro encontrado</p>
            <p className="text-xs text-gray-400 mt-1">
              {hasFilters ? 'Tente ajustar os filtros' : 'As acoes dos usuarios aparecerão aqui'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-100 bg-surface-50/50">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Acao</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Descricao</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Entidade</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Usuario</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-100">
                  {logs.map((log) => {
                    const Icon = actionIcons[log.action] || Activity;
                    const colorClass = actionColors[log.action] || 'bg-gray-100 text-gray-600';
                    return (
                      <tr key={log.id} className="hover:bg-surface-50/50 transition-colors">
                        <td className="px-5 py-3.5">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${colorClass}`}>
                            <Icon className="w-3 h-3" />
                            {actionLabels[log.action] || log.action}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-gray-800 font-medium text-sm">{log.description}</p>
                          {log.metadata && Object.keys(log.metadata).length > 0 && (
                            <p className="text-[11px] text-gray-400 mt-0.5 font-mono truncate max-w-[300px]">
                              {Object.entries(log.metadata).map(([k, v]) => `${k}: ${v}`).join(', ')}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-block px-2 py-0.5 rounded-lg bg-surface-100 text-xs text-gray-600 font-medium">
                            {entityLabels[log.entity] || log.entity}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          {log.user ? (
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full gradient-brand flex items-center justify-center text-white text-[9px] font-semibold shrink-0">
                                {getInitials(log.user.name)}
                              </div>
                              <div>
                                <p className="text-xs text-gray-700 font-medium">{log.user.name}</p>
                                <p className="text-[10px] text-gray-400">{log.user.role}</p>
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">Sistema</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <div>
                            <p className="text-xs text-gray-600">{timeAgo(log.createdAt)}</p>
                            <p className="text-[10px] text-gray-300">{formatDateTime(log.createdAt)}</p>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between px-5 py-3 border-t border-surface-100 bg-surface-50/30">
              <p className="text-xs text-gray-400">
                Mostrando {((page - 1) * 20) + 1}–{Math.min(page * 20, total)} de {total} registros
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => loadLogs(page - 1)}
                  disabled={page <= 1}
                  className="p-1.5 rounded-lg hover:bg-surface-100 text-gray-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                  let pageNum: number;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (page <= 3) {
                    pageNum = i + 1;
                  } else if (page >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = page - 2 + i;
                  }
                  return (
                    <button
                      key={pageNum}
                      onClick={() => loadLogs(pageNum)}
                      className={`w-8 h-8 rounded-lg text-xs font-medium transition-colors ${
                        page === pageNum
                          ? 'bg-brand-500 text-white'
                          : 'text-gray-500 hover:bg-surface-100'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                <button
                  onClick={() => loadLogs(page + 1)}
                  disabled={page >= totalPages}
                  className="p-1.5 rounded-lg hover:bg-surface-100 text-gray-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
