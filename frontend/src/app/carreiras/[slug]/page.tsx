'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import {
  Search,
  MapPin,
  Briefcase,
  Clock,
  Building2,
  ChevronRight,
  Users,
  Filter,
} from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface Job {
  id: string;
  title: string;
  description: string;
  location?: string;
  workMode?: string;
  contractType: string;
  department?: string;
  salaryMin?: number;
  salaryMax?: number;
  numberOfPositions: number;
  createdAt: string;
}

interface Organization {
  id: string;
  name: string;
  slug: string;
  logo?: string;
}

const contractLabels: Record<string, string> = {
  CLT: 'CLT',
  PJ: 'PJ',
  TEMPORARY: 'Temporario',
  INTERNSHIP: 'Estagio',
  FREELANCER: 'Freelancer',
};

const workModeLabels: Record<string, string> = {
  presencial: 'Presencial',
  remoto: 'Remoto',
  hibrido: 'Hibrido',
};

function timeAgo(dateStr: string) {
  const now = new Date();
  const date = new Date(dateStr);
  const days = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Ontem';
  if (days < 7) return `${days} dias atras`;
  if (days < 30) return `${Math.floor(days / 7)} semana${Math.floor(days / 7) > 1 ? 's' : ''} atras`;
  return `${Math.floor(days / 30)} mes${Math.floor(days / 30) > 1 ? 'es' : ''} atras`;
}

function formatSalary(min?: number, max?: number) {
  if (!min && !max) return null;
  const fmt = (v: number) => `R$ ${v.toLocaleString('pt-BR')}`;
  if (min && max) return `${fmt(min)} - ${fmt(max)}`;
  if (min) return `A partir de ${fmt(min)}`;
  return `Ate ${fmt(max!)}`;
}

export default function CareersPage() {
  const params = useParams();
  const slug = params.slug as string;

  const [org, setOrg] = useState<Organization | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [departments, setDepartments] = useState<{ name: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search) params.q = search;
      if (deptFilter) params.department = deptFilter;
      const res = await axios.get(`${API}/careers/${slug}`, { params });
      setOrg(res.data.organization);
      setJobs(res.data.jobs);
      if (!deptFilter && !search) setDepartments(res.data.departments);
    } catch (err: any) {
      if (err.response?.status === 404) {
        setError('Empresa nao encontrada');
      } else {
        setError('Erro ao carregar vagas');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [slug, deptFilter]);

  useEffect(() => {
    const timer = setTimeout(fetchJobs, 300);
    return () => clearTimeout(timer);
  }, [search]);

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Building2 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">{error}</h1>
          <p className="text-gray-500">Verifique o endereco e tente novamente.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <header className="bg-gradient-to-br from-[#E8613C] to-[#D44E2C] text-white">
        <div className="max-w-5xl mx-auto px-6 py-16">
          <div className="flex items-center gap-4 mb-6">
            {org?.logo ? (
              <img src={org.logo} alt={org.name} className="w-14 h-14 rounded-2xl bg-white/20 object-cover" />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center">
                <span className="text-2xl font-bold">{org?.name?.[0] || 'R'}</span>
              </div>
            )}
            <div>
              <h1 className="text-3xl font-bold">{org?.name || 'Carregando...'}</h1>
              <p className="text-white/70 text-sm mt-1">Pagina de Carreiras</p>
            </div>
          </div>
          <p className="text-white/80 text-lg max-w-2xl">
            Encontre sua proxima oportunidade. Confira nossas vagas abertas e faca parte do nosso time.
          </p>

          {/* Search */}
          <div className="mt-8 relative max-w-xl">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar vagas por titulo, area ou local..."
              className="w-full pl-12 pr-4 py-3.5 rounded-2xl text-gray-900 text-sm bg-white shadow-lg focus:outline-none focus:ring-2 focus:ring-white/50"
            />
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-5xl mx-auto px-6 py-10">
        <div className="flex gap-8">
          {/* Sidebar filters */}
          {departments.length > 0 && (
            <aside className="hidden lg:block w-56 shrink-0">
              <div className="sticky top-6">
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5" />
                  Departamentos
                </h3>
                <div className="space-y-1">
                  <button
                    onClick={() => setDeptFilter('')}
                    className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-colors ${
                      !deptFilter
                        ? 'bg-[#E8613C]/10 text-[#E8613C] font-medium'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    Todas as areas
                  </button>
                  {departments.map(d => (
                    <button
                      key={d.name}
                      onClick={() => setDeptFilter(d.name)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-colors flex items-center justify-between ${
                        deptFilter === d.name
                          ? 'bg-[#E8613C]/10 text-[#E8613C] font-medium'
                          : 'text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      <span>{d.name}</span>
                      <span className="text-xs text-gray-400">{d.count}</span>
                    </button>
                  ))}
                </div>
              </div>
            </aside>
          )}

          {/* Job listing */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-6">
              <p className="text-sm text-gray-500">
                {loading ? 'Carregando...' : `${jobs.length} vaga${jobs.length !== 1 ? 's' : ''} encontrada${jobs.length !== 1 ? 's' : ''}`}
              </p>
              {deptFilter && (
                <button
                  onClick={() => setDeptFilter('')}
                  className="text-xs text-[#E8613C] hover:underline"
                >
                  Limpar filtro
                </button>
              )}
            </div>

            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="bg-white rounded-2xl border border-gray-100 p-6 animate-pulse">
                    <div className="h-5 w-48 bg-gray-100 rounded mb-3" />
                    <div className="h-4 w-72 bg-gray-50 rounded mb-4" />
                    <div className="h-3 w-96 bg-gray-50 rounded" />
                  </div>
                ))}
              </div>
            ) : jobs.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
                <Briefcase className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-gray-900 mb-1">
                  Nenhuma vaga encontrada
                </h3>
                <p className="text-sm text-gray-500">
                  {search || deptFilter
                    ? 'Tente ajustar seus filtros de busca.'
                    : 'No momento nao temos vagas abertas. Volte em breve!'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {jobs.map(job => (
                  <Link
                    key={job.id}
                    href={`/carreiras/${slug}/vaga/${job.id}`}
                    className="block bg-white rounded-2xl border border-gray-100 p-6 hover:shadow-md hover:border-gray-200 transition-all group"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h2 className="text-lg font-semibold text-gray-900 group-hover:text-[#E8613C] transition-colors">
                          {job.title}
                        </h2>
                        <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-gray-500">
                          {job.department && (
                            <span className="flex items-center gap-1">
                              <Building2 className="w-3.5 h-3.5" />
                              {job.department}
                            </span>
                          )}
                          {job.location && (
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" />
                              {job.location}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Briefcase className="w-3.5 h-3.5" />
                            {contractLabels[job.contractType] || job.contractType}
                          </span>
                          {job.workMode && (
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 text-xs font-medium">
                              {workModeLabels[job.workMode] || job.workMode}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 mt-3">
                          {formatSalary(job.salaryMin, job.salaryMax) && (
                            <span className="text-sm font-medium text-green-600">
                              {formatSalary(job.salaryMin, job.salaryMax)}
                            </span>
                          )}
                          {job.numberOfPositions > 1 && (
                            <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                              <Users className="w-3 h-3" />
                              {job.numberOfPositions} vagas
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                            <Clock className="w-3 h-3" />
                            {timeAgo(job.createdAt)}
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-[#E8613C] transition-colors shrink-0 mt-1" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-8 mt-12">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <p className="text-xs text-gray-400">
            Plataforma de recrutamento powered by <span className="font-medium text-[#E8613C]">Recruta</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
