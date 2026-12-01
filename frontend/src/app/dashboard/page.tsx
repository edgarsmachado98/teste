'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import type { DashboardData } from '@/types';

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/organizations/dashboard')
      .then((res) => setData(res.data))
      .catch(() => setError('Erro ao carregar dados do dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="text-gray-500">Carregando...</p>;
  }

  if (error) {
    return <p className="text-red-600">{error}</p>;
  }

  if (!data) return null;

  const stats = [
    { title: 'Total de Vagas', value: data.totalJobs },
    { title: 'Vagas Abertas', value: data.openJobs },
    { title: 'Total de Candidatos', value: data.totalCandidates },
    { title: 'Novos este Mes', value: data.newCandidatesThisMonth },
  ];

  const maxCount = Math.max(
    ...data.candidatesByStage.map((s) => s.count),
    1,
  );

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <div
            key={stat.title}
            className="bg-white rounded-lg border shadow-sm p-6"
          >
            <p className="text-sm text-gray-500">{stat.title}</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-lg border shadow-sm p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Candidatos por Etapa
        </h2>
        {data.candidatesByStage.length === 0 ? (
          <p className="text-gray-500 text-sm">Nenhum dado disponivel</p>
        ) : (
          <div className="space-y-3">
            {data.candidatesByStage.map((stage) => (
              <div key={stage.stage} className="flex items-center gap-3">
                <span className="text-sm text-gray-700 w-36 shrink-0">
                  {stage.stage}
                </span>
                <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${(stage.count / maxCount) * 100}%`,
                      backgroundColor: stage.color,
                      minWidth: stage.count > 0 ? '24px' : '0',
                    }}
                  />
                </div>
                <span className="text-sm font-medium text-gray-900 w-8 text-right">
                  {stage.count}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
