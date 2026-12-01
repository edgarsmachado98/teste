'use client';

import { useEffect, useState } from 'react';
import { Briefcase, Users, TrendingUp, FolderOpen, Clock } from 'lucide-react';
import api from '@/lib/api';
import type { DashboardData } from '@/types';

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userName, setUserName] = useState('');
  const [barsAnimated, setBarsAnimated] = useState(false);

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      try {
        setUserName(JSON.parse(savedUser).name?.split(' ')[0] || '');
      } catch {}
    }

    api
      .get('/organizations/dashboard')
      .then((res) => {
        setData(res.data);
        setTimeout(() => setBarsAnimated(true), 100);
      })
      .catch(() => setError('Erro ao carregar dados do dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="h-8 w-48 bg-surface-200 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="rounded-2xl border border-surface-200 bg-white p-6 h-32 animate-pulse">
              <div className="h-11 w-11 bg-surface-100 rounded-xl mb-3" />
              <div className="h-7 w-16 bg-surface-100 rounded-lg" />
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-surface-200 bg-white p-6 h-64 animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-danger-50 border border-danger-100 p-6 animate-fade-in">
        <p className="text-danger-600 font-medium">{error}</p>
      </div>
    );
  }

  if (!data) return null;

  const stats = [
    {
      title: 'VAGAS ABERTAS',
      value: data.openJobs,
      icon: Briefcase,
      iconBg: 'bg-brand-50',
      iconColor: 'text-brand-500',
    },
    {
      title: 'TOTAL CANDIDATOS',
      value: data.totalCandidates,
      icon: Users,
      iconBg: 'bg-purple-50',
      iconColor: 'text-purple-500',
    },
    {
      title: 'NOVOS ESTE MES',
      value: data.newCandidatesThisMonth,
      icon: TrendingUp,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-500',
    },
    {
      title: 'TOTAL VAGAS',
      value: data.totalJobs,
      icon: FolderOpen,
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-500',
    },
  ];

  const maxCount = Math.max(...data.candidatesByStage.map((s) => s.count), 1);

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        {userName && (
          <p className="text-sm text-gray-500 mt-1">
            Ola, {userName}. Aqui esta o resumo do seu recrutamento.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.title}
              className="rounded-2xl border border-surface-200 bg-white shadow-warm p-6 transition-all duration-200 hover:shadow-warm-md animate-slide-up"
              style={{ animationDelay: `${i * 60}ms`, animationFillMode: 'both' }}
            >
              <div className="flex items-start justify-between mb-4">
                <div className={`w-11 h-11 rounded-xl ${stat.iconBg} flex items-center justify-center`}>
                  <Icon className={`w-5 h-5 ${stat.iconColor}`} />
                </div>
              </div>
              <p className="text-3xl font-bold text-gray-900">{stat.value}</p>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-1">
                {stat.title}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-2xl border border-surface-200 bg-white shadow-warm p-6">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-gray-900">Funil de Recrutamento</h2>
            <p className="text-sm text-gray-400 mt-0.5">
              Distribuicao de candidatos por etapa
            </p>
          </div>

          {data.candidatesByStage.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-400 text-sm">Nenhum dado disponivel ainda</p>
            </div>
          ) : (
            <div className="space-y-4">
              {data.candidatesByStage.map((stage, i) => (
                <div key={stage.stage} className="flex items-center gap-4">
                  <div className="flex items-center gap-2.5 w-36 shrink-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: stage.color }}
                    />
                    <span className="text-sm font-medium text-gray-700 truncate">
                      {stage.stage}
                    </span>
                  </div>
                  <div className="flex-1 bg-surface-100 rounded-lg h-8 overflow-hidden">
                    <div
                      className="h-full rounded-lg transition-all duration-700 ease-out"
                      style={{
                        width: barsAnimated
                          ? `${Math.max((stage.count / maxCount) * 100, stage.count > 0 ? 8 : 0)}%`
                          : '0%',
                        backgroundColor: stage.color,
                        transitionDelay: `${i * 80}ms`,
                      }}
                    />
                  </div>
                  <span className="text-sm font-bold text-gray-900 w-8 text-right tabular-nums">
                    {stage.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-surface-200 bg-white shadow-warm p-6">
          <div className="flex items-center gap-2 mb-6">
            <Clock className="w-4 h-4 text-gray-400" />
            <h2 className="text-lg font-bold text-gray-900">Atividade Recente</h2>
          </div>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-surface-100 flex items-center justify-center mb-3">
              <Clock className="w-5 h-5 text-surface-400" />
            </div>
            <p className="text-sm text-gray-400">Nenhuma atividade recente</p>
            <p className="text-xs text-gray-300 mt-1">
              As acoes aparecerao aqui
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
