'use client';

import { useEffect, useState } from 'react';
import { Plus, Search, Users, MapPin, Calendar } from 'lucide-react';
import api from '@/lib/api';
import type { Job, PaginatedResponse } from '@/types';

const statusConfig: Record<string, { label: string; bg: string; text: string; dot: string }> = {
  OPEN: { label: 'Aberta', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  DRAFT: { label: 'Rascunho', bg: 'bg-surface-100', text: 'text-gray-600', dot: 'bg-gray-400' },
  PAUSED: { label: 'Pausada', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  CLOSED: { label: 'Encerrada', bg: 'bg-danger-50', text: 'text-danger-600', dot: 'bg-danger-500' },
  CANCELLED: { label: 'Cancelada', bg: 'bg-danger-50', text: 'text-danger-600', dot: 'bg-danger-500' },
};

const contractLabels: Record<string, string> = {
  CLT: 'CLT',
  PJ: 'PJ',
  TEMPORARY: 'Temporario',
  INTERNSHIP: 'Estagio',
  FREELANCER: 'Freelancer',
};

function formatDate(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date));
}

export default function VagasPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    fetchJobs();
  }, []);

  function fetchJobs() {
    setLoading(true);
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (statusFilter) params.status = statusFilter;
    api
      .get<PaginatedResponse<Job>>('/jobs', { params })
      .then((res) => setJobs(res.data.data))
      .catch(() => setError('Erro ao carregar vagas'))
      .finally(() => setLoading(false));
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    fetchJobs();
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900">Vagas</h1>
          {!loading && jobs.length > 0 && (
            <span className="inline-flex items-center rounded-lg bg-surface-100 px-2.5 py-1 text-xs font-semibold text-gray-600">
              {jobs.length}
            </span>
          )}
        </div>
        <button className="btn-primary">
          <Plus className="w-4 h-4" />
          Nova Vaga
        </button>
      </div>

      <form onSubmit={handleSearch} className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar vagas..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); }}
          className="input-field w-44"
        >
          <option value="">Todos os status</option>
          <option value="OPEN">Abertas</option>
          <option value="DRAFT">Rascunho</option>
          <option value="PAUSED">Pausadas</option>
          <option value="CLOSED">Encerradas</option>
        </select>
      </form>

      {loading && (
        <div className="rounded-2xl border border-surface-200 bg-white shadow-warm overflow-hidden">
          <div className="px-6 py-3 border-b border-surface-100">
            <div className="h-4 w-full bg-surface-100 rounded-lg animate-pulse" />
          </div>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="px-6 py-5 border-b border-surface-100 flex items-center gap-6">
              <div className="flex-1 space-y-2">
                <div className="h-4 w-48 bg-surface-100 rounded-lg animate-pulse" />
                <div className="h-3 w-24 bg-surface-100 rounded-lg animate-pulse" />
              </div>
              <div className="h-4 w-20 bg-surface-100 rounded-lg animate-pulse" />
              <div className="h-6 w-16 bg-surface-100 rounded-lg animate-pulse" />
              <div className="h-4 w-12 bg-surface-100 rounded-lg animate-pulse" />
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-danger-50 border border-danger-100 p-6">
          <p className="text-danger-600 font-medium">{error}</p>
        </div>
      )}

      {!loading && !error && jobs.length === 0 && (
        <div className="rounded-2xl border border-surface-200 bg-white shadow-warm p-16 text-center">
          <div className="w-16 h-16 rounded-2xl bg-surface-100 flex items-center justify-center mx-auto mb-4">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-surface-400">
              <rect x="2" y="7" width="20" height="14" rx="2" />
              <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
              <line x1="12" y1="12" x2="12" y2="12.01" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-700">Nenhuma vaga cadastrada</h3>
          <p className="text-sm text-gray-400 mt-1 max-w-sm mx-auto">
            Crie sua primeira vaga para comecar a receber candidatos
          </p>
          <button className="btn-primary mt-6">
            <Plus className="w-4 h-4" />
            Criar primeira vaga
          </button>
        </div>
      )}

      {!loading && jobs.length > 0 && (
        <div className="rounded-2xl border border-surface-200 bg-white shadow-warm overflow-hidden">
          <div className="grid grid-cols-[1fr_140px_100px_90px_80px_110px] gap-4 px-6 py-3 border-b border-surface-100">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Vaga</span>
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Localidade</span>
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Tipo</span>
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Status</span>
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider text-center">Cand.</span>
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Data</span>
          </div>

          {jobs.map((job, i) => {
            const status = statusConfig[job.status] || statusConfig.DRAFT;
            return (
              <div
                key={job.id}
                className="grid grid-cols-[1fr_140px_100px_90px_80px_110px] gap-4 px-6 py-4 table-row cursor-pointer animate-slide-up"
                style={{ animationDelay: `${i * 30}ms`, animationFillMode: 'both' }}
              >
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 truncate">{job.title}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{job.department || 'Sem departamento'}</p>
                </div>
                <div className="flex items-center gap-1.5 text-sm text-gray-500">
                  <MapPin className="w-3.5 h-3.5 text-gray-300 shrink-0" />
                  <span className="truncate">{job.location || '-'}</span>
                </div>
                <div className="flex items-center">
                  <span className="text-sm text-gray-500">{contractLabels[job.contractType] || job.contractType}</span>
                </div>
                <div className="flex items-center">
                  <span className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-xs font-semibold ${status.bg} ${status.text}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                    {status.label}
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1 text-sm text-gray-500">
                  <Users className="w-3.5 h-3.5 text-gray-300" />
                  {job._count?.candidates ?? 0}
                </div>
                <div className="flex items-center gap-1.5 text-sm text-gray-400">
                  <Calendar className="w-3.5 h-3.5 text-gray-300 shrink-0" />
                  {formatDate(job.createdAt)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
