'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import type { Candidate, PaginatedResponse } from '@/types';

const sourceLabels: Record<string, { label: string; color: string }> = {
  EMAIL: { label: 'Email', color: 'bg-blue-100 text-blue-800' },
  LINKEDIN: { label: 'LinkedIn', color: 'bg-sky-100 text-sky-800' },
  INFOJOBS: { label: 'InfoJobs', color: 'bg-orange-100 text-orange-800' },
  INDEED: { label: 'Indeed', color: 'bg-purple-100 text-purple-800' },
  WEBSITE: { label: 'Site', color: 'bg-green-100 text-green-800' },
  REFERRAL: { label: 'Indicacao', color: 'bg-pink-100 text-pink-800' },
  MANUAL: { label: 'Manual', color: 'bg-gray-100 text-gray-800' },
};

export default function CandidatosPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchCandidates();
  }, []);

  function fetchCandidates(query?: string) {
    setLoading(true);
    const params = query ? { search: query } : {};
    api
      .get<PaginatedResponse<Candidate>>('/candidates', { params })
      .then((res) => setCandidates(res.data.data))
      .catch(() => setError('Erro ao carregar candidatos'))
      .finally(() => setLoading(false));
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    fetchCandidates(search);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Candidatos</h1>
        <button className="bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 transition-colors">
          Novo Candidato
        </button>
      </div>

      <form onSubmit={handleSearch} className="mb-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou email..."
          className="w-full max-w-md px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
        />
      </form>

      {loading && <p className="text-gray-500">Carregando...</p>}

      {error && <p className="text-red-600">{error}</p>}

      {!loading && !error && candidates.length === 0 && (
        <div className="bg-white rounded-lg border shadow-sm p-12 text-center">
          <p className="text-gray-500 text-lg">Nenhum candidato encontrado</p>
          <p className="text-gray-400 text-sm mt-1">
            Candidatos aparecerao aqui quando se inscreverem ou forem cadastrados
          </p>
        </div>
      )}

      {!loading && candidates.length > 0 && (
        <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                  Nome
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                  Email
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                  Telefone
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                  Origem
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                  Habilidades
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                  Vagas
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {candidates.map((candidate) => {
                const source = sourceLabels[candidate.source] || {
                  label: candidate.source,
                  color: 'bg-gray-100 text-gray-800',
                };
                return (
                  <tr key={candidate.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <span className="font-medium text-gray-900">
                        {candidate.name}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {candidate.email}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {candidate.phone || '-'}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${source.color}`}
                      >
                        {source.label}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {(candidate.skills || []).slice(0, 3).map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center px-2 py-0.5 rounded bg-primary-50 text-primary-700 text-xs"
                          >
                            {skill}
                          </span>
                        ))}
                        {(candidate.skills || []).length > 3 && (
                          <span className="text-xs text-gray-400">
                            +{candidate.skills.length - 3}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {candidate._count?.jobs ?? 0}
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
