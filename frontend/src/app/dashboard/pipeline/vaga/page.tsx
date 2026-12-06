'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import {
  ChevronDown,
  GitBranch,
  Mail,
  Phone,
  Calendar,
  X,
  Clock,
  ArrowRight,
  User,
  Linkedin,
  Tag,
  MessageSquare,
  GripVertical,
  Search,
} from 'lucide-react';
import api from '@/lib/api';
import type { Job, PipelineStage, CandidateJobWithDetails, StageHistory, PaginatedResponse } from '@/types';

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
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(new Date(date));
}

function formatDateTime(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).format(new Date(date));
}

function hexToRgba(hex: string, alpha: number) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'agora';
  if (mins < 60) return `${mins}m atras`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h atras`;
  const days = Math.floor(hours / 24);
  return `${days}d atras`;
}

export default function KanbanPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingPipeline, setLoadingPipeline] = useState(false);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Drag state
  const [draggingCard, setDraggingCard] = useState<CandidateJobWithDetails | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const [sourceStageId, setSourceStageId] = useState<string | null>(null);

  // Move modal
  const [moveModal, setMoveModal] = useState<{
    candidate: CandidateJobWithDetails;
    fromStage: PipelineStage;
    toStage: PipelineStage;
  } | null>(null);
  const [moveNotes, setMoveNotes] = useState('');
  const [moving, setMoving] = useState(false);

  // Detail drawer
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateJobWithDetails | null>(null);
  const [candidateHistory, setCandidateHistory] = useState<StageHistory[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    api
      .get<PaginatedResponse<Job>>('/jobs', { params: { status: 'OPEN' } })
      .then((res) => {
        const data = Array.isArray(res.data) ? res.data : res.data.data || [];
        setJobs(data);
      })
      .catch(() => setError('Erro ao carregar vagas'))
      .finally(() => setLoadingJobs(false));
  }, []);

  const loadPipeline = useCallback((jobId: string) => {
    if (!jobId) { setStages([]); return; }
    setLoadingPipeline(true);
    setError('');
    api
      .get<PipelineStage[]>(`/pipeline/jobs/${jobId}`)
      .then((res) => setStages(res.data))
      .catch(() => setError('Erro ao carregar pipeline'))
      .finally(() => setLoadingPipeline(false));
  }, []);

  useEffect(() => { loadPipeline(selectedJobId); }, [selectedJobId, loadPipeline]);

  const selectedJob = jobs.find((j) => j.id === selectedJobId);
  const totalCandidates = stages.reduce((sum, s) => sum + (s.candidates?.length || 0), 0);

  // Drag handlers
  function handleDragStart(e: React.DragEvent, card: CandidateJobWithDetails, stageId: string) {
    setDraggingCard(card);
    setSourceStageId(stageId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', card.id);
    const el = e.currentTarget as HTMLElement;
    el.style.opacity = '0.5';
  }

  function handleDragEnd(e: React.DragEvent) {
    setDraggingCard(null);
    setDragOverStageId(null);
    setSourceStageId(null);
    const el = e.currentTarget as HTMLElement;
    el.style.opacity = '1';
  }

  function handleDragOver(e: React.DragEvent, stageId: string) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverStageId(stageId);
  }

  function handleDragLeave(e: React.DragEvent, stageId: string) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const { clientX, clientY } = e;
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      if (dragOverStageId === stageId) setDragOverStageId(null);
    }
  }

  function handleDrop(e: React.DragEvent, toStage: PipelineStage) {
    e.preventDefault();
    setDragOverStageId(null);
    if (!draggingCard || !sourceStageId || sourceStageId === toStage.id) {
      setDraggingCard(null);
      setSourceStageId(null);
      return;
    }
    const fromStage = stages.find((s) => s.id === sourceStageId);
    if (!fromStage) return;

    setMoveModal({ candidate: draggingCard, fromStage, toStage });
    setMoveNotes('');
    setDraggingCard(null);
    setSourceStageId(null);
  }

  async function confirmMove() {
    if (!moveModal) return;
    setMoving(true);
    try {
      await api.patch(`/pipeline/applications/${moveModal.candidate.id}/move`, {
        toStageId: moveModal.toStage.id,
        notes: moveNotes || undefined,
      });
      loadPipeline(selectedJobId);
      setMoveModal(null);
    } catch {
      setError('Erro ao mover candidato');
    } finally {
      setMoving(false);
    }
  }

  // Detail drawer
  async function openCandidateDetail(card: CandidateJobWithDetails) {
    setSelectedCandidate(card);
    setLoadingHistory(true);
    try {
      const res = await api.get<StageHistory[]>(`/pipeline/applications/${card.id}/history`);
      setCandidateHistory(res.data);
    } catch {
      setCandidateHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }

  function closeCandidateDetail() {
    setSelectedCandidate(null);
    setCandidateHistory([]);
  }

  // Filter candidates by search
  function filterCandidates(candidates: CandidateJobWithDetails[] | undefined) {
    if (!candidates) return [];
    if (!searchTerm.trim()) return candidates;
    const term = searchTerm.toLowerCase();
    return candidates.filter((cj) =>
      cj.candidate.name.toLowerCase().includes(term) ||
      cj.candidate.email.toLowerCase().includes(term) ||
      (cj.candidate.skills || []).some((s) => s.toLowerCase().includes(term))
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Kanban do Pipeline</h1>
          <p className="text-sm text-gray-400 mt-0.5">Arraste candidatos entre as etapas do processo seletivo</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-4 flex-wrap">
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
          <>
            <div className="flex items-center gap-2 text-sm text-gray-500 animate-fade-in">
              <GitBranch className="w-4 h-4 text-brand-400" />
              <span className="font-medium text-gray-700">{selectedJob.title}</span>
              <span className="text-gray-300">|</span>
              <span>{totalCandidates} candidato{totalCandidates !== 1 ? 's' : ''}</span>
              <span className="text-gray-300">|</span>
              <span>{stages.length} etapa{stages.length !== 1 ? 's' : ''}</span>
            </div>
            <div className="relative ml-auto">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar candidato..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input-field pl-9 w-56"
              />
            </div>
          </>
        )}
      </div>

      {error && (
        <div className="rounded-2xl bg-danger-50 border border-danger-100 p-4">
          <p className="text-danger-600 text-sm font-medium">{error}</p>
        </div>
      )}

      {/* Empty state */}
      {!selectedJobId && !loadingJobs && (
        <div className="rounded-2xl border-2 border-dashed border-surface-300 p-16 text-center">
          <div className="w-16 h-16 rounded-2xl bg-surface-100 flex items-center justify-center mx-auto mb-4">
            <GitBranch className="w-6 h-6 text-surface-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-600">Selecione uma vaga</h3>
          <p className="text-sm text-gray-400 mt-1 max-w-sm mx-auto">
            Escolha uma vaga aberta para visualizar e gerenciar os candidatos no quadro kanban
          </p>
        </div>
      )}

      {/* Loading skeleton */}
      {loadingPipeline && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="shrink-0 w-[300px] rounded-2xl bg-surface-50 p-3 animate-pulse">
              <div className="rounded-xl bg-surface-200 h-12 mb-3" />
              <div className="space-y-2">
                <div className="rounded-xl bg-white h-24 shadow-warm" />
                <div className="rounded-xl bg-white h-24 shadow-warm opacity-50" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Kanban Board */}
      {selectedJobId && !loadingPipeline && stages.length > 0 && (
        <div className="flex gap-4 overflow-x-auto pb-4" style={{ minHeight: 'calc(100vh - 300px)' }}>
          {stages.map((stage, stageIdx) => {
            const filtered = filterCandidates(stage.candidates);
            const stageColor = stage.color || '#6B7280';
            const isDragOver = dragOverStageId === stage.id && sourceStageId !== stage.id;

            return (
              <div
                key={stage.id}
                className={`shrink-0 w-[300px] flex flex-col rounded-2xl transition-all duration-200 animate-slide-up ${
                  isDragOver
                    ? 'bg-brand-50/50 ring-2 ring-brand-300 ring-offset-2'
                    : 'bg-surface-50'
                }`}
                style={{ animationDelay: `${stageIdx * 60}ms`, animationFillMode: 'both' }}
                onDragOver={(e) => handleDragOver(e, stage.id)}
                onDragLeave={(e) => handleDragLeave(e, stage.id)}
                onDrop={(e) => handleDrop(e, stage)}
              >
                {/* Stage header */}
                <div
                  className="flex items-center justify-between rounded-xl p-3 mx-3 mt-3 mb-2"
                  style={{
                    borderLeft: `4px solid ${stageColor}`,
                    backgroundColor: hexToRgba(stageColor, 0.06),
                  }}
                >
                  <span className="font-semibold text-sm text-gray-800">{stage.name}</span>
                  <span
                    className="text-xs font-bold min-w-[24px] h-6 rounded-full flex items-center justify-center text-white px-1.5"
                    style={{ backgroundColor: stageColor }}
                  >
                    {filtered.length}
                  </span>
                </div>

                {/* Drop zone indicator */}
                {isDragOver && (
                  <div className="mx-3 mb-2 border-2 border-dashed border-brand-300 rounded-xl py-3 text-center animate-fade-in">
                    <p className="text-xs text-brand-500 font-medium">Soltar aqui</p>
                  </div>
                )}

                {/* Cards */}
                <div className="flex-1 px-3 pb-3 space-y-2 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 380px)' }}>
                  {filtered.length === 0 && (
                    <div className="border-2 border-dashed border-surface-200 rounded-xl py-8 text-center">
                      <p className="text-xs text-gray-400">
                        {searchTerm ? 'Nenhum resultado' : 'Nenhum candidato'}
                      </p>
                    </div>
                  )}

                  {filtered.map((cj) => {
                    const gradient = getGradient(cj.candidate.name);
                    const skills = cj.candidate.skills || [];
                    return (
                      <div
                        key={cj.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, cj, stage.id)}
                        onDragEnd={handleDragEnd}
                        onClick={() => openCandidateDetail(cj)}
                        className="rounded-2xl border border-surface-200 bg-white shadow-warm p-4 cursor-grab transition-all duration-200 hover:shadow-warm-lg hover:-translate-y-0.5 active:cursor-grabbing select-none group"
                        style={{ borderLeftColor: stageColor, borderLeftWidth: '3px' }}
                      >
                        {/* Drag handle + Name */}
                        <div className="flex items-center gap-2.5 mb-2.5">
                          <GripVertical className="w-3.5 h-3.5 text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                          <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-white text-[10px] font-semibold shrink-0`}>
                            {getInitials(cj.candidate.name)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-sm text-gray-900 truncate">
                              {cj.candidate.name}
                            </p>
                          </div>
                        </div>

                        {/* Email */}
                        <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-1.5 ml-9">
                          <Mail className="w-3 h-3 shrink-0" />
                          <span className="truncate">{cj.candidate.email}</span>
                        </div>

                        {/* Phone */}
                        {cj.candidate.phone && (
                          <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-1.5 ml-9">
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{cj.candidate.phone}</span>
                          </div>
                        )}

                        {/* Skills */}
                        {skills.length > 0 && (
                          <div className="flex flex-wrap gap-1 ml-9 mb-2">
                            {skills.slice(0, 3).map((skill) => (
                              <span
                                key={skill}
                                className="inline-block px-2 py-0.5 rounded-full bg-surface-100 text-[10px] text-gray-500 font-medium"
                              >
                                {skill}
                              </span>
                            ))}
                            {skills.length > 3 && (
                              <span className="inline-block px-2 py-0.5 rounded-full bg-surface-100 text-[10px] text-gray-400">
                                +{skills.length - 3}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Footer: rating + date */}
                        <div className="flex items-center justify-between ml-9">
                          {cj.rating ? (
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
                          ) : <div />}
                          <div className="flex items-center gap-1 text-[10px] text-gray-300">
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

      {/* Move Confirmation Modal */}
      {moveModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 animate-slide-up">
            <div className="p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-1">Mover Candidato</h3>
              <p className="text-sm text-gray-500 mb-4">
                Confirme a movimentacao de <strong>{moveModal.candidate.candidate.name}</strong>
              </p>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-surface-50 mb-4">
                <div className="flex-1 text-center">
                  <span
                    className="inline-block px-3 py-1 rounded-full text-xs font-medium text-white"
                    style={{ backgroundColor: moveModal.fromStage.color || '#6B7280' }}
                  >
                    {moveModal.fromStage.name}
                  </span>
                </div>
                <ArrowRight className="w-5 h-5 text-gray-400 shrink-0" />
                <div className="flex-1 text-center">
                  <span
                    className="inline-block px-3 py-1 rounded-full text-xs font-medium text-white"
                    style={{ backgroundColor: moveModal.toStage.color || '#6B7280' }}
                  >
                    {moveModal.toStage.name}
                  </span>
                </div>
              </div>

              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Observacoes (opcional)
              </label>
              <textarea
                value={moveNotes}
                onChange={(e) => setMoveNotes(e.target.value)}
                placeholder="Motivo da movimentacao, notas sobre o candidato..."
                rows={3}
                className="input-field resize-none"
              />
            </div>

            <div className="flex gap-3 px-6 pb-6">
              <button
                onClick={() => setMoveModal(null)}
                className="btn-secondary flex-1"
                disabled={moving}
              >
                Cancelar
              </button>
              <button
                onClick={confirmMove}
                className="btn-primary flex-1"
                disabled={moving}
              >
                {moving ? 'Movendo...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Candidate Detail Drawer */}
      {selectedCandidate && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={closeCandidateDetail} />
          <div className="relative w-full max-w-md bg-white shadow-2xl animate-slide-left overflow-y-auto">
            {/* Drawer header */}
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between z-10">
              <h3 className="font-bold text-gray-900">Detalhes do Candidato</h3>
              <button
                onClick={closeCandidateDetail}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Candidate info */}
              <div className="flex items-center gap-4">
                <div className={`w-14 h-14 rounded-full bg-gradient-to-br ${getGradient(selectedCandidate.candidate.name)} flex items-center justify-center text-white text-lg font-semibold shrink-0`}>
                  {getInitials(selectedCandidate.candidate.name)}
                </div>
                <div>
                  <h4 className="font-bold text-lg text-gray-900">{selectedCandidate.candidate.name}</h4>
                  <p className="text-sm text-gray-500">
                    Aplicou em {formatDate(selectedCandidate.appliedAt)}
                  </p>
                </div>
              </div>

              {/* Contact */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 text-sm text-gray-600">
                  <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>{selectedCandidate.candidate.email}</span>
                </div>
                {selectedCandidate.candidate.phone && (
                  <div className="flex items-center gap-2.5 text-sm text-gray-600">
                    <Phone className="w-4 h-4 text-gray-400 shrink-0" />
                    <span>{selectedCandidate.candidate.phone}</span>
                  </div>
                )}
                {selectedCandidate.candidate.linkedinUrl && (
                  <div className="flex items-center gap-2.5 text-sm text-gray-600">
                    <Linkedin className="w-4 h-4 text-gray-400 shrink-0" />
                    <span className="truncate">{selectedCandidate.candidate.linkedinUrl}</span>
                  </div>
                )}
              </div>

              {/* Skills */}
              {(selectedCandidate.candidate.skills || []).length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                    <Tag className="w-4 h-4 text-gray-400" />
                    Habilidades
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedCandidate.candidate.skills!.map((skill) => (
                      <span
                        key={skill}
                        className="inline-block px-2.5 py-1 rounded-full bg-brand-50 text-brand-600 text-xs font-medium"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Rating */}
              {selectedCandidate.rating && (
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                    Avaliacao
                  </div>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <span
                        key={star}
                        className={`text-lg ${star <= selectedCandidate.rating! ? 'text-amber-400' : 'text-surface-200'}`}
                      >
                        &#9733;
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Notes */}
              {selectedCandidate.notes && (
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                    <MessageSquare className="w-4 h-4 text-gray-400" />
                    Observacoes
                  </div>
                  <p className="text-sm text-gray-600 bg-surface-50 rounded-xl p-3">
                    {selectedCandidate.notes}
                  </p>
                </div>
              )}

              {/* Stage History */}
              <div>
                <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-3">
                  <Clock className="w-4 h-4 text-gray-400" />
                  Historico de Movimentacoes
                </div>

                {loadingHistory ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="animate-pulse flex gap-3">
                        <div className="w-3 h-3 rounded-full bg-surface-200 mt-1 shrink-0" />
                        <div className="flex-1 space-y-1">
                          <div className="h-4 bg-surface-200 rounded w-32" />
                          <div className="h-3 bg-surface-100 rounded w-24" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : candidateHistory.length === 0 ? (
                  <p className="text-sm text-gray-400 italic">Nenhuma movimentacao registrada</p>
                ) : (
                  <div className="relative">
                    <div className="absolute left-[5px] top-2 bottom-2 w-0.5 bg-surface-200" />
                    <div className="space-y-4">
                      {candidateHistory.map((entry, idx) => (
                        <div key={entry.id} className="flex gap-3 relative">
                          <div
                            className="w-3 h-3 rounded-full mt-1 shrink-0 ring-2 ring-white z-10"
                            style={{ backgroundColor: entry.toStage.color || '#6B7280' }}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className="inline-block px-2 py-0.5 rounded-full text-[11px] font-medium text-white"
                                style={{ backgroundColor: entry.toStage.color || '#6B7280' }}
                              >
                                {entry.toStage.name}
                              </span>
                              <span className="text-[11px] text-gray-400">
                                {timeAgo(entry.movedAt)}
                              </span>
                            </div>
                            {entry.movedBy && (
                              <div className="flex items-center gap-1 text-xs text-gray-400 mt-0.5">
                                <User className="w-3 h-3" />
                                {entry.movedBy.name}
                              </div>
                            )}
                            {entry.notes && (
                              <p className="text-xs text-gray-500 mt-1 bg-surface-50 rounded-lg p-2">
                                {entry.notes}
                              </p>
                            )}
                            <p className="text-[10px] text-gray-300 mt-0.5">
                              {formatDateTime(entry.movedAt)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-left animation */}
      <style jsx>{`
        @keyframes slide-left {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .animate-slide-left {
          animation: slide-left 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}
