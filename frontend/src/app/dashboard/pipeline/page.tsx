'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import type { Job, PipelineStage, PaginatedResponse } from '@/types';

export default function PipelinePage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingPipeline, setLoadingPipeline] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<PaginatedResponse<Job>>('/jobs', { params: { status: 'OPEN' } })
      .then((res) => setJobs(res.data.data))
      .catch(() => setError('Erro ao carregar vagas'))
      .finally(() => setLoadingJobs(false));
  }, []);

  useEffect(() => {
    if (!selectedJobId) {
      setStages([]);
      return;
    }

    setLoadingPipeline(true);
    setError('');
    api
      .get<PipelineStage[]>(`/pipeline/jobs/${selectedJobId}`)
      .then((res) => setStages(res.data))
      .catch(() => setError('Erro ao carregar pipeline'))
      .finally(() => setLoadingPipeline(false));
  }, [selectedJobId]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Pipeline</h1>
      </div>

      <div className="mb-6">
        <label
          htmlFor="job-select"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Selecione uma vaga
        </label>
        {loadingJobs ? (
          <p className="text-gray-500 text-sm">Carregando vagas...</p>
        ) : (
          <select
            id="job-select"
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="w-full max-w-md px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          >
            <option value="">-- Selecione --</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
                {job.department ? ` - ${job.department}` : ''}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && <p className="text-red-600 mb-4">{error}</p>}

      {!selectedJobId && !loadingJobs && (
        <div className="bg-white rounded-lg border shadow-sm p-12 text-center">
          <p className="text-gray-500 text-lg">
            Selecione uma vaga para visualizar o pipeline
          </p>
          <p className="text-gray-400 text-sm mt-1">
            O quadro kanban mostrara os candidatos em cada etapa
          </p>
        </div>
      )}

      {loadingPipeline && (
        <p className="text-gray-500">Carregando pipeline...</p>
      )}

      {selectedJobId && !loadingPipeline && stages.length > 0 && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stages.map((stage) => (
            <div
              key={stage.id}
              className="flex-shrink-0 w-72 bg-gray-100 rounded-lg"
            >
              <div
                className="px-4 py-3 rounded-t-lg flex items-center justify-between"
                style={{ backgroundColor: stage.color }}
              >
                <h3 className="font-medium text-white text-sm">
                  {stage.name}
                </h3>
                <span className="bg-white/30 text-white text-xs font-medium px-2 py-0.5 rounded-full">
                  {stage.candidates?.length || 0}
                </span>
              </div>

              <div className="p-2 space-y-2 min-h-[200px]">
                {(!stage.candidates || stage.candidates.length === 0) && (
                  <p className="text-gray-400 text-xs text-center py-8">
                    Nenhum candidato
                  </p>
                )}

                {stage.candidates?.map((cj) => (
                  <div
                    key={cj.id}
                    className="bg-white rounded-md shadow-sm p-3 cursor-pointer hover:shadow-md transition-shadow"
                  >
                    <p className="font-medium text-sm text-gray-900">
                      {cj.candidate.name}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {cj.candidate.email}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Aplicou em{' '}
                      {new Date(cj.appliedAt).toLocaleDateString('pt-BR')}
                    </p>
                    {cj.rating && (
                      <div className="flex gap-0.5 mt-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span
                            key={star}
                            className={
                              star <= cj.rating!
                                ? 'text-yellow-400 text-xs'
                                : 'text-gray-300 text-xs'
                            }
                          >
                            *
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
