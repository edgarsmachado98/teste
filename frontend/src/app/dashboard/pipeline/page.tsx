'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, GitBranch, Mail, Calendar } from 'lucide-react';
import api from '@/lib/api';
import type { Job, PipelineStage, PaginatedResponse } from '@/types';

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
  }).format(new Date(date));
}

function hexToRgba(hex: string, alpha: number) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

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

  const selectedJob = jobs.find((j) => j.id === selectedJobId);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pipeline</h1>
          <p className="text-sm text-gray-400 mt-0.5">Arraste candidatos entre as etapas</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative w-80">
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            disabled={loadingJobs}
            className="input-field pr-10 appearance-none cursor-pointer"
          >
            <option value="">Selecione uma vaga</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}{job.department ? ` — ${job.department}` : ''}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        </div>
        {selectedJob && (
          <div className="flex items-center gap-2 text-sm text-gray-500 animate-fade-in">
            <GitBranch className="w-4 h-4 text-brand-400" />
            <span className="font-medium text-gray-700">{selectedJob.title}</span>
            <span className="text-gray-300">|</span>
            <span>{selectedJob._count?.candidates ?? 0} candidatos</span>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-2xl bg-danger-50 border border-danger-100 p-6">
          <p className="text-danger-600 font-medium">{error}</p>
        </div>
      )}

      {!selectedJobId && !loadingJobs && (
        <div className="rounded-2xl border-2 border-dashed border-surface-300 p-16 text-center">
          <div className="w-16 h-16 rounded-2xl bg-surface-100 flex items-center justify-center mx-auto mb-4">
            <GitBranch className="w-6 h-6 text-surface-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-600">Selecione uma vaga</h3>
          <p className="text-sm text-gray-400 mt-1 max-w-sm mx-auto">
            Escolha uma vaga aberta para visualizar o quadro kanban com os candidatos em cada etapa
          </p>
        </div>
      )}

      {loadingPipeline && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="shrink-0 w-[280px] rounded-2xl bg-surface-50 p-3 animate-pulse">
              <div className="rounded-xl bg-surface-200 h-12 mb-3" />
              <div className="space-y-2">
                <div className="rounded-xl bg-white h-20 shadow-warm" />
                <div className="rounded-xl bg-white h-20 shadow-warm opacity-50" />
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedJobId && !loadingPipeline && stages.length > 0 && (
        <div className="flex gap-4 overflow-x-auto pb-4" style={{ minHeight: 'calc(100vh - 280px)' }}>
          {stages.map((stage, stageIdx) => {
            const candidateCount = stage.candidates?.length || 0;
            const stageColor = stage.color || '#6B7280';

            return (
              <div
                key={stage.id}
                className="shrink-0 w-[280px] flex flex-col rounded-2xl bg-surface-50 animate-slide-up"
                style={{ animationDelay: `${stageIdx * 60}ms`, animationFillMode: 'both' }}
              >
                <div
                  className="flex items-center justify-between rounded-xl p-3 mx-3 mt-3 mb-2"
                  style={{
                    borderLeft: `4px solid ${stageColor}`,
                    backgroundColor: hexToRgba(stageColor, 0.06),
                  }}
                >
                  <span className="font-semibold text-sm text-gray-800">{stage.name}</span>
                  <span
                    className="text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center text-white"
                    style={{ backgroundColor: stageColor }}
                  >
                    {candidateCount}
                  </span>
                </div>

                <div className="flex-1 px-3 pb-3 space-y-2 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 350px)' }}>
                  {candidateCount === 0 && (
                    <div className="border-2 border-dashed border-surface-200 rounded-xl py-8 text-center">
                      <p className="text-xs text-gray-400">Nenhum candidato</p>
                    </div>
                  )}

                  {stage.candidates?.map((cj, cardIdx) => {
                    const gradient = getGradient(cj.candidate.name);
                    return (
                      <div
                        key={cj.id}
                        className="rounded-2xl border border-surface-200 bg-white shadow-warm p-4 cursor-grab transition-all duration-200 hover:shadow-warm-lg hover:-translate-y-0.5 active:cursor-grabbing"
                        style={{ borderLeftColor: stageColor, borderLeftWidth: '2px' }}
                      >
                        <div className="flex items-center gap-2.5 mb-2">
                          <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-white text-[10px] font-semibold shrink-0`}>
                            {getInitials(cj.candidate.name)}
                          </div>
                          <p className="font-medium text-sm text-gray-900 truncate">
                            {cj.candidate.name}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-1.5">
                          <Mail className="w-3 h-3" />
                          <span className="truncate">{cj.candidate.email}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          {cj.rating && (
                            <div className="flex gap-0.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <span
                                  key={star}
                                  className={`text-xs ${star <= cj.rating! ? 'text-amber-400' : 'text-surface-200'}`}
                                >
                                  &#9733;
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="flex items-center gap-1 text-[10px] text-gray-300 ml-auto">
                            <Calendar className="w-2.5 h-2.5" />
                            {formatDate(cj.appliedAt)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
