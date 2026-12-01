'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import type { Job, PaginatedResponse } from '@/types';

const statusLabels: Record<string, { label: string; color: string }> = {
  OPEN: { label: 'Aberta', color: 'bg-green-100 text-green-800' },
  DRAFT: { label: 'Rascunho', color: 'bg-gray-100 text-gray-800' },
  PAUSED: { label: 'Pausada', color: 'bg-yellow-100 text-yellow-800' },
  CLOSED: { label: 'Encerrada', color: 'bg-red-100 text-red-800' },
  CANCELLED: { label: 'Cancelada', color: 'bg-red-100 text-red-800' },
};

const contractLabels: Record<string, string> = {
  CLT: 'CLT',
  PJ: 'PJ',
  TEMPORARY: 'Temporario',
  INTERNSHIP: 'Estagio',
  FREELANCER: 'Freelancer',
};

export default function VagasPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<PaginatedResponse<Job>>('/jobs')
      .then((res) => setJobs(res.data.data))
      .catch(() => setError('Erro ao carregar vagas'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Vagas</h1>
        <button className="bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 transition-colors">
          Nova Vaga
        </button>
      </div>

      {loading && <p className="text-gray-500">Carregando...</p>}

      {error && <p className="text-red-600">{error}</p>}

      {!loading && !error && jobs.length === 0 && (
        <div className="bg-white rounded-lg border shadow-sm p-12 text-center">
          <p className="text-gray-500 text-lg">Nenhuma vaga cadastrada</p>
          <p className="text-gray-400 text-sm mt-1">
            Clique em &quot;Nova Vaga&quot; para criar sua primeira vaga
          </p>
        </div>
      )}

      {!loading && jobs.length > 0 && (
        <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                  Titulo
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                  Departamento
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                  Status
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                  Contrato
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                  Candidatos
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                  Criada em
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {jobs.map((job) => {
                const status = statusLabels[job.status] || {
                  label: job.status,
                  color: 'bg-gray-100 text-gray-800',
                };
                return (
                  <tr key={job.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <span className="font-medium text-gray-900">
                        {job.title}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {job.department || '-'}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}
                      >
                        {status.label}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {contractLabels[job.contractType] || job.contractType}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {job._count?.candidates ?? 0}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {new Date(job.createdAt).toLocaleDateString('pt-BR')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
