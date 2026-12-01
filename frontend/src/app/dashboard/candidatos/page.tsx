'use client';

import { useEffect, useState } from 'react';
import { UserPlus, Search, Mail, Phone, Briefcase } from 'lucide-react';
import api from '@/lib/api';
import type { Candidate, PaginatedResponse } from '@/types';

const sourceConfig: Record<string, { label: string; bg: string; text: string }> = {
  EMAIL: { label: 'Email', bg: 'bg-blue-50', text: 'text-blue-700' },
  LINKEDIN: { label: 'LinkedIn', bg: 'bg-sky-50', text: 'text-sky-700' },
  INFOJOBS: { label: 'InfoJobs', bg: 'bg-orange-50', text: 'text-orange-700' },
  INDEED: { label: 'Indeed', bg: 'bg-violet-50', text: 'text-violet-700' },
  WEBSITE: { label: 'Site', bg: 'bg-emerald-50', text: 'text-emerald-700' },
  REFERRAL: { label: 'Indicacao', bg: 'bg-pink-50', text: 'text-pink-700' },
  MANUAL: { label: 'Manual', bg: 'bg-surface-100', text: 'text-gray-600' },
};

const sourceFilters = [
  { key: '', label: 'Todos' },
  { key: 'EMAIL', label: 'Email' },
  { key: 'LINKEDIN', label: 'LinkedIn' },
  { key: 'INFOJOBS', label: 'InfoJobs' },
  { key: 'INDEED', label: 'Indeed' },
  { key: 'WEBSITE', label: 'Site' },
  { key: 'REFERRAL', label: 'Indicacao' },
  { key: 'MANUAL', label: 'Manual' },
];

const gradients = [
  'from-brand-400 to-brand-600',
  'from-emerald-400 to-teal-600',
  'from-purple-400 to-purple-600',
  'from-amber-400 to-orange-500',
  'from-cyan-400 to-blue-500',
  'from-rose-400 to-pink-600',
];

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function getGradient(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return gradients[Math.abs(hash) % gradients.length];
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date));
}

export default function CandidatosPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');

  useEffect(() => {
    fetchCandidates();
  }, []);

  function fetchCandidates(query?: string, source?: string) {
    setLoading(true);
    const params: Record<string, string> = {};
    if (query) params.search = query;
    if (source) params.source = source;
    api
      .get<PaginatedResponse<Candidate>>('/candidates', { params })
      .then((res) => setCandidates(res.data.data))
      .catch(() => setError('Erro ao carregar candidatos'))
      .finally(() => setLoading(false));
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    fetchCandidates(search, sourceFilter);
  }

  function handleSourceFilter(source: string) {
    setSourceFilter(source);
    fetchCandidates(search, source);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900">Candidatos</h1>
          {!loading && candidates.length > 0 && (
            <span className="inline-flex items-center rounded-lg bg-surface-100 px-2.5 py-1 text-xs font-semibold text-gray-600">
              {candidates.length}
            </span>
          )}
        </div>
        <button className="btn-primary">
          <UserPlus className="w-4 h-4" />
          Novo Candidato
        </button>
      </div>

      <form onSubmit={handleSearch}>
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, email ou habilidades..."
            className="input-field pl-12 py-3 text-base"
          />
        </div>
      </form>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {sourceFilters.map((sf) => (
          <button
            key={sf.key}
            onClick={() => handleSourceFilter(sf.key)}
            className={`shrink-0 rounded-xl border px-4 py-2 text-sm font-medium transition-all duration-200 ${
              sourceFilter === sf.key
                ? 'bg-brand-50 text-brand-700 border-brand-200'
                : 'bg-white text-gray-500 border-surface-200 hover:border-surface-300 hover:text-gray-700'
            }`}
          >
            {sf.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="rounded-2xl border border-surface-200 bg-white p-5 animate-pulse">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-surface-100" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-32 bg-surface-100 rounded-lg" />
                  <div className="h-3 w-20 bg-surface-100 rounded-lg" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="h-3 w-48 bg-surface-100 rounded-lg" />
                <div className="h-3 w-36 bg-surface-100 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-danger-50 border border-danger-100 p-6">
          <p className="text-danger-600 font-medium">{error}</p>
        </div>
      )}

      {!loading && !error && candidates.length === 0 && (
        <div className="rounded-2xl border border-surface-200 bg-white shadow-warm p-16 text-center">
          <div className="w-16 h-16 rounded-2xl bg-surface-100 flex items-center justify-center mx-auto mb-4">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-surface-400">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <line x1="19" y1="8" x2="19" y2="14" />
              <line x1="22" y1="11" x2="16" y2="11" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-700">Nenhum candidato encontrado</h3>
          <p className="text-sm text-gray-400 mt-1 max-w-sm mx-auto">
            Candidatos aparecerao aqui quando se inscreverem ou forem cadastrados
          </p>
          <button className="btn-primary mt-6">
            <UserPlus className="w-4 h-4" />
            Cadastrar candidato
          </button>
        </div>
      )}

      {!loading && candidates.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {candidates.map((candidate, i) => {
            const source = sourceConfig[candidate.source] || sourceConfig.MANUAL;
            const gradient = getGradient(candidate.name);
            return (
              <div
                key={candidate.id}
                className="rounded-2xl border border-surface-200 bg-white shadow-warm p-5 transition-all duration-200 hover:shadow-warm-md hover:-translate-y-0.5 cursor-pointer animate-slide-up"
                style={{ animationDelay: `${i * 40}ms`, animationFillMode: 'both' }}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-white text-xs font-semibold`}>
                      {getInitials(candidate.name)}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">{candidate.name}</p>
                      {candidate.city && (
                        <p className="text-xs text-gray-400">{candidate.city}{candidate.state ? `, ${candidate.state}` : ''}</p>
                      )}
                    </div>
                  </div>
                  <span className={`rounded-lg px-2 py-0.5 text-xs font-semibold ${source.bg} ${source.text}`}>
                    {source.label}
                  </span>
                </div>

                <div className="space-y-1.5 mb-3">
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <Mail className="w-3.5 h-3.5 text-gray-300" />
                    <span className="truncate">{candidate.email}</span>
                  </div>
                  {candidate.phone && (
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                      <Phone className="w-3.5 h-3.5 text-gray-300" />
                      <span>{candidate.phone}</span>
                    </div>
                  )}
                </div>

                {candidate.skills && candidate.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {candidate.skills.slice(0, 4).map((skill) => (
                      <span
                        key={skill}
                        className="bg-surface-100 text-gray-600 rounded-lg px-2 py-0.5 text-xs font-medium"
                      >
                        {skill}
                      </span>
                    ))}
                    {candidate.skills.length > 4 && (
                      <span className="text-xs text-gray-400 self-center">
                        +{candidate.skills.length - 4}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-surface-100">
                  <div className="flex items-center gap-1.5 text-xs text-gray-400">
                    <Briefcase className="w-3 h-3" />
                    {candidate._count?.jobs ?? 0} vaga{(candidate._count?.jobs ?? 0) !== 1 ? 's' : ''}
                  </div>
                  <span className="text-xs text-gray-300">{formatDate(candidate.createdAt)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
