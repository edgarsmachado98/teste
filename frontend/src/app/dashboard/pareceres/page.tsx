'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ClipboardCheck,
  Plus,
  Star,
  ChevronDown,
  ChevronRight,
  Loader2,
  AlertCircle,
  X,
  Pencil,
  Trash2,
  CheckCircle,
  XCircle,
  Clock,
  MinusCircle,
  Users,
  Search,
} from 'lucide-react';
import api from '@/lib/api';

interface Evaluation {
  id: string;
  candidateJobId: string;
  stageId: string;
  evaluatorId: string;
  interviewId: string | null;
  result: string;
  rating: number | null;
  feedback: string | null;
  criteria: Record<string, number> | null;
  createdAt: string;
  updatedAt: string;
  candidateJob: {
    candidate: { id: string; name: string; email: string; phone: string | null };
    job: { id: string; title: string; department: string };
  };
  stage: { id: string; name: string; color: string; order: number };
  evaluator: { id: string; name: string; email: string; role: string };
  interview: { id: string; type: string; scheduledAt: string; status: string } | null;
}

interface StageSummary {
  stage: { id: string; name: string; color: string; order: number };
  evaluations: Evaluation[];
  avgRating: number | null;
  consensus: string | null;
}

interface Job {
  id: string;
  title: string;
  department: string;
  status: string;
}

interface CandidateJobOption {
  id: string;
  candidate: { name: string; email: string };
  job: { title: string; department: string };
  stageId: string;
}

interface PipelineStage {
  id: string;
  name: string;
  color: string;
  order: number;
}

const resultLabels: Record<string, string> = {
  APPROVED: 'Aprovado',
  REJECTED: 'Reprovado',
  ON_HOLD: 'Em Espera',
  PENDING: 'Pendente',
  DIVERGENT: 'Divergente',
};

const resultColors: Record<string, string> = {
  APPROVED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
  ON_HOLD: 'bg-yellow-100 text-yellow-800',
  PENDING: 'bg-gray-100 text-gray-600',
  DIVERGENT: 'bg-orange-100 text-orange-800',
};

const resultIcons: Record<string, typeof CheckCircle> = {
  APPROVED: CheckCircle,
  REJECTED: XCircle,
  ON_HOLD: Clock,
  PENDING: MinusCircle,
  DIVERGENT: AlertCircle,
};

export default function ParecersPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [candidateJobs, setCandidateJobs] = useState<CandidateJobOption[]>([]);
  const [selectedCJId, setSelectedCJId] = useState('');
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [summary, setSummary] = useState<StageSummary[]>([]);
  const [allEvaluations, setAllEvaluations] = useState<Evaluation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({});
  const [showModal, setShowModal] = useState(false);
  const [editingEval, setEditingEval] = useState<Evaluation | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [form, setForm] = useState({
    candidateJobId: '',
    stageId: '',
    result: 'PENDING',
    rating: 0,
    feedback: '',
    criteria: {} as Record<string, number>,
  });
  const [criteriaKey, setCriteriaKey] = useState('');
  const [criteriaValue, setCriteriaValue] = useState(3);
  const [submitting, setSubmitting] = useState(false);

  const loadJobs = useCallback(async () => {
    try {
      const res = await api.get('/jobs');
      const data = Array.isArray(res.data) ? res.data : res.data.data || [];
      setJobs(data.filter((j: Job) => j.status === 'OPEN' || j.status === 'CLOSED'));
    } catch {
      setError('Erro ao carregar vagas');
    }
  }, []);

  const loadCandidateJobs = useCallback(async (jobId: string) => {
    if (!jobId) { setCandidateJobs([]); return; }
    try {
      const res = await api.get(`/pipeline/jobs/${jobId}`);
      const stagesData = Array.isArray(res.data) ? res.data : [];
      const allCJ: CandidateJobOption[] = [];
      const stagesList: PipelineStage[] = [];
      for (const stage of stagesData) {
        stagesList.push({ id: stage.id, name: stage.name, color: stage.color, order: stage.order });
        const candidates = stage.candidates || [];
        for (const cj of candidates) {
          allCJ.push({
            id: cj.id,
            candidate: { name: cj.candidate?.name || '?', email: cj.candidate?.email || '' },
            job: { title: '', department: '' },
            stageId: stage.id,
          });
        }
      }
      setCandidateJobs(allCJ);
      setStages(stagesList);
    } catch {
      setCandidateJobs([]);
    }
  }, []);

  const loadSummary = useCallback(async (cjId: string) => {
    if (!cjId) { setSummary([]); setAllEvaluations([]); return; }
    setLoading(true);
    try {
      const [sumRes, evRes] = await Promise.all([
        api.get(`/evaluations/candidate-job/${cjId}/summary`),
        api.get(`/evaluations/candidate-job/${cjId}`),
      ]);
      setSummary(Array.isArray(sumRes.data) ? sumRes.data : []);
      setAllEvaluations(Array.isArray(evRes.data) ? evRes.data : []);
      const expanded: Record<string, boolean> = {};
      (Array.isArray(sumRes.data) ? sumRes.data : []).forEach((s: StageSummary) => {
        expanded[s.stage.id] = true;
      });
      setExpandedStages(expanded);
    } catch {
      setError('Erro ao carregar pareceres');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAllEvaluations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/evaluations');
      setAllEvaluations(Array.isArray(res.data) ? res.data : []);
      setSummary([]);
    } catch {
      setError('Erro ao carregar pareceres');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
    loadAllEvaluations();
  }, [loadJobs, loadAllEvaluations]);

  useEffect(() => {
    if (selectedJobId) {
      loadCandidateJobs(selectedJobId);
      setSelectedCJId('');
      setSummary([]);
    }
  }, [selectedJobId, loadCandidateJobs]);

  useEffect(() => {
    if (selectedCJId) {
      loadSummary(selectedCJId);
    }
  }, [selectedCJId, loadSummary]);

  const toggleStage = (stageId: string) => {
    setExpandedStages(prev => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  const openNewEval = () => {
    setEditingEval(null);
    setForm({
      candidateJobId: selectedCJId,
      stageId: stages.length > 0 ? stages[0].id : '',
      result: 'PENDING',
      rating: 0,
      feedback: '',
      criteria: {},
    });
    setCriteriaKey('');
    setCriteriaValue(3);
    setShowModal(true);
  };

  const openEditEval = (ev: Evaluation) => {
    setEditingEval(ev);
    setForm({
      candidateJobId: ev.candidateJobId,
      stageId: ev.stageId,
      result: ev.result,
      rating: ev.rating || 0,
      feedback: ev.feedback || '',
      criteria: ev.criteria || {},
    });
    setShowModal(true);
  };

  const addCriteria = () => {
    if (!criteriaKey.trim()) return;
    setForm(prev => ({
      ...prev,
      criteria: { ...prev.criteria, [criteriaKey.trim()]: criteriaValue },
    }));
    setCriteriaKey('');
    setCriteriaValue(3);
  };

  const removeCriteria = (key: string) => {
    setForm(prev => {
      const c = { ...prev.criteria };
      delete c[key];
      return { ...prev, criteria: c };
    });
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    try {
      if (editingEval) {
        await api.patch(`/evaluations/${editingEval.id}`, {
          result: form.result,
          rating: form.rating || undefined,
          feedback: form.feedback || undefined,
          criteria: Object.keys(form.criteria).length > 0 ? form.criteria : undefined,
        });
      } else {
        await api.post('/evaluations', {
          candidateJobId: form.candidateJobId,
          stageId: form.stageId,
          result: form.result,
          rating: form.rating || undefined,
          feedback: form.feedback || undefined,
          criteria: Object.keys(form.criteria).length > 0 ? form.criteria : undefined,
        });
      }
      setShowModal(false);
      if (selectedCJId) loadSummary(selectedCJId);
      else loadAllEvaluations();
    } catch (err: any) {
      setError(err?.response?.data?.message?.[0] || 'Erro ao salvar parecer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remover este parecer?')) return;
    try {
      await api.delete(`/evaluations/${id}`);
      if (selectedCJId) loadSummary(selectedCJId);
      else loadAllEvaluations();
    } catch (err: any) {
      setError(err?.response?.data?.message?.[0] || 'Erro ao remover parecer');
    }
  };

  const renderStars = (rating: number | null, size = 16) => {
    if (rating == null) return <span className="text-gray-400 text-sm">-</span>;
    return (
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map(i => (
          <Star
            key={i}
            size={size}
            className={i <= rating ? 'text-amber-400 fill-amber-400' : 'text-gray-300'}
          />
        ))}
      </div>
    );
  };

  const renderRatingInput = () => (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map(i => (
        <button
          key={i}
          type="button"
          onClick={() => setForm(prev => ({ ...prev, rating: i }))}
          className="focus:outline-none"
        >
          <Star
            size={24}
            className={`transition-colors ${
              i <= form.rating ? 'text-amber-400 fill-amber-400' : 'text-gray-300 hover:text-amber-200'
            }`}
          />
        </button>
      ))}
    </div>
  );

  const ResultIcon = ({ result }: { result: string }) => {
    const Icon = resultIcons[result] || MinusCircle;
    return <Icon size={16} />;
  };

  const filteredEvaluations = searchTerm
    ? allEvaluations.filter(ev =>
        ev.candidateJob?.candidate?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ev.candidateJob?.job?.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ev.evaluator?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ev.stage?.name?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : allEvaluations;

  const selectedCandidate = candidateJobs.find(cj => cj.id === selectedCJId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <ClipboardCheck className="text-[#E8613C]" size={28} />
            Pareceres
          </h1>
          <p className="text-gray-500 mt-1">Avaliacoes por etapa do processo seletivo</p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-2">
          <AlertCircle size={18} className="text-red-500 shrink-0" />
          <span className="text-red-700 text-sm">{error}</span>
          <button onClick={() => setError('')} className="ml-auto">
            <X size={16} className="text-red-400" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Vaga</label>
            <select
              value={selectedJobId}
              onChange={e => setSelectedJobId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
            >
              <option value="">Todas as vagas</option>
              {jobs.map(j => (
                <option key={j.id} value={j.id}>
                  {j.title} - {j.department}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Candidato</label>
            <select
              value={selectedCJId}
              onChange={e => setSelectedCJId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
              disabled={!selectedJobId}
            >
              <option value="">
                {selectedJobId ? 'Selecione um candidato' : 'Selecione uma vaga primeiro'}
              </option>
              {candidateJobs.map(cj => (
                <option key={cj.id} value={cj.id}>
                  {cj.candidate.name} ({cj.candidate.email})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            {selectedCJId && (
              <button
                onClick={openNewEval}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[#E8613C] text-white rounded-lg hover:bg-[#d4552f] transition-colors text-sm font-medium"
              >
                <Plus size={18} />
                Novo Parecer
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Summary by Stage (when candidate selected) */}
      {selectedCJId && (
        <div className="space-y-4">
          {selectedCandidate && (
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#E8613C]/10 flex items-center justify-center">
                  <Users size={20} className="text-[#E8613C]" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">{selectedCandidate.candidate.name}</h3>
                  <p className="text-sm text-gray-500">{selectedCandidate.candidate.email}</p>
                </div>
                <div className="ml-auto text-right">
                  <span className="text-sm text-gray-500">Total de pareceres</span>
                  <p className="font-bold text-lg text-gray-900">
                    {summary.reduce((acc, s) => acc + s.evaluations.length, 0)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="animate-spin text-[#E8613C]" size={32} />
            </div>
          ) : summary.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <ClipboardCheck size={48} className="mx-auto text-gray-300 mb-3" />
              <p className="text-gray-500">Nenhum parecer registrado para este candidato</p>
              <button
                onClick={openNewEval}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#E8613C] text-white rounded-lg hover:bg-[#d4552f] text-sm"
              >
                <Plus size={16} />
                Adicionar Primeiro Parecer
              </button>
            </div>
          ) : (
            /* Stages with evaluations */
            <div className="space-y-3">
              {stages.map(stage => {
                const stageSummary = summary.find(s => s.stage.id === stage.id);
                const expanded = expandedStages[stage.id];
                const evCount = stageSummary?.evaluations.length || 0;

                return (
                  <div key={stage.id} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                    {/* Stage Header */}
                    <button
                      onClick={() => toggleStage(stage.id)}
                      className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 transition-colors"
                    >
                      <div
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: stage.color }}
                      />
                      <span className="font-semibold text-gray-900">{stage.name}</span>

                      {evCount > 0 && (
                        <>
                          <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                            {evCount} {evCount === 1 ? 'parecer' : 'pareceres'}
                          </span>
                          {stageSummary?.avgRating != null && (
                            <div className="flex items-center gap-1">
                              <Star size={14} className="text-amber-400 fill-amber-400" />
                              <span className="text-sm font-medium text-gray-700">
                                {stageSummary.avgRating}
                              </span>
                            </div>
                          )}
                          {stageSummary?.consensus && (
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                resultColors[stageSummary.consensus] || 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              {resultLabels[stageSummary.consensus] || stageSummary.consensus}
                            </span>
                          )}
                        </>
                      )}

                      {evCount === 0 && (
                        <span className="text-xs text-gray-400">Sem pareceres</span>
                      )}

                      <div className="ml-auto">
                        {expanded ? <ChevronDown size={18} className="text-gray-400" /> : <ChevronRight size={18} className="text-gray-400" />}
                      </div>
                    </button>

                    {/* Stage Evaluations */}
                    {expanded && stageSummary && stageSummary.evaluations.length > 0 && (
                      <div className="border-t border-gray-100 divide-y divide-gray-50">
                        {stageSummary.evaluations.map(ev => (
                          <div key={ev.id} className="p-4 hover:bg-gray-50/50">
                            <div className="flex items-start justify-between">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="font-medium text-gray-900 text-sm">
                                    {ev.evaluator?.name || 'Avaliador'}
                                  </span>
                                  <span className="text-xs text-gray-400">
                                    {ev.evaluator?.role === 'ADMIN' ? 'Admin' : ev.evaluator?.role === 'MANAGER' ? 'Gestor' : 'Recrutador'}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${
                                      resultColors[ev.result] || 'bg-gray-100 text-gray-600'
                                    }`}
                                  >
                                    <ResultIcon result={ev.result} />
                                    {resultLabels[ev.result] || ev.result}
                                  </span>
                                </div>

                                <div className="flex items-center gap-3 mb-2">
                                  {renderStars(ev.rating, 14)}
                                  <span className="text-xs text-gray-400">
                                    {new Date(ev.createdAt).toLocaleDateString('pt-BR')}
                                  </span>
                                </div>

                                {ev.feedback && (
                                  <p className="text-sm text-gray-600 mb-2">{ev.feedback}</p>
                                )}

                                {ev.criteria && Object.keys(ev.criteria).length > 0 && (
                                  <div className="flex flex-wrap gap-2 mt-2">
                                    {Object.entries(ev.criteria).map(([key, val]) => (
                                      <span
                                        key={key}
                                        className="inline-flex items-center gap-1 text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded-md"
                                      >
                                        <span className="capitalize">{key}</span>
                                        <span className="font-semibold text-[#E8613C]">{val}/5</span>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-1 ml-3">
                                <button
                                  onClick={() => openEditEval(ev)}
                                  className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                  title="Editar parecer"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  onClick={() => handleDelete(ev.id)}
                                  className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                  title="Remover parecer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Add evaluation for empty stage */}
                    {expanded && (!stageSummary || stageSummary.evaluations.length === 0) && (
                      <div className="border-t border-gray-100 p-4 text-center">
                        <button
                          onClick={() => {
                            setEditingEval(null);
                            setForm({
                              candidateJobId: selectedCJId,
                              stageId: stage.id,
                              result: 'PENDING',
                              rating: 0,
                              feedback: '',
                              criteria: {},
                            });
                            setShowModal(true);
                          }}
                          className="inline-flex items-center gap-1 text-sm text-[#E8613C] hover:text-[#d4552f]"
                        >
                          <Plus size={14} />
                          Adicionar parecer nesta etapa
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* All Evaluations Table (no candidate selected) */}
      {!selectedCJId && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
          <div className="p-4 border-b border-gray-100 flex items-center gap-3">
            <h2 className="font-semibold text-gray-900">Ultimos Pareceres</h2>
            <div className="ml-auto relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-9 pr-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="animate-spin text-[#E8613C]" size={32} />
            </div>
          ) : filteredEvaluations.length === 0 ? (
            <div className="p-8 text-center">
              <ClipboardCheck size={48} className="mx-auto text-gray-300 mb-3" />
              <p className="text-gray-500">Nenhum parecer registrado</p>
              <p className="text-sm text-gray-400 mt-1">
                Selecione uma vaga e candidato para adicionar pareceres
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 text-left">Candidato</th>
                    <th className="px-4 py-3 text-left">Vaga</th>
                    <th className="px-4 py-3 text-left">Etapa</th>
                    <th className="px-4 py-3 text-left">Avaliador</th>
                    <th className="px-4 py-3 text-center">Nota</th>
                    <th className="px-4 py-3 text-center">Resultado</th>
                    <th className="px-4 py-3 text-left">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredEvaluations.map(ev => (
                    <tr key={ev.id} className="hover:bg-gray-50/50">
                      <td className="px-4 py-3">
                        <div className="text-sm font-medium text-gray-900">
                          {ev.candidateJob?.candidate?.name || '-'}
                        </div>
                        <div className="text-xs text-gray-500">
                          {ev.candidateJob?.candidate?.email || ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">
                        {ev.candidateJob?.job?.title || '-'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: `${ev.stage?.color}20`,
                            color: ev.stage?.color,
                          }}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: ev.stage?.color }}
                          />
                          {ev.stage?.name || '-'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">
                        {ev.evaluator?.name || '-'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {renderStars(ev.rating, 12)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${
                            resultColors[ev.result] || 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          <ResultIcon result={ev.result} />
                          {resultLabels[ev.result] || ev.result}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">
                        {new Date(ev.createdAt).toLocaleDateString('pt-BR')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal New/Edit Evaluation */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h3 className="text-lg font-bold text-gray-900">
                {editingEval ? 'Editar Parecer' : 'Novo Parecer'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Stage selector (only for new) */}
              {!editingEval && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Etapa *
                  </label>
                  <select
                    value={form.stageId}
                    onChange={e => setForm(prev => ({ ...prev, stageId: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                  >
                    {stages.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Result */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Resultado</label>
                <div className="grid grid-cols-4 gap-2">
                  {['PENDING', 'APPROVED', 'REJECTED', 'ON_HOLD'].map(r => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setForm(prev => ({ ...prev, result: r }))}
                      className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-xs transition-colors ${
                        form.result === r
                          ? 'border-[#E8613C] bg-[#E8613C]/5 text-[#E8613C]'
                          : 'border-gray-200 text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      <ResultIcon result={r} />
                      {resultLabels[r]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rating */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nota Geral
                </label>
                {renderRatingInput()}
              </div>

              {/* Feedback */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Parecer / Observacoes
                </label>
                <textarea
                  value={form.feedback}
                  onChange={e => setForm(prev => ({ ...prev, feedback: e.target.value }))}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] resize-none"
                  placeholder="Descreva sua avaliacao sobre o candidato nesta etapa..."
                />
              </div>

              {/* Criteria */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Criterios Especificos
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    placeholder="Ex: Comunicacao"
                    value={criteriaKey}
                    onChange={e => setCriteriaKey(e.target.value)}
                    className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addCriteria())}
                  />
                  <select
                    value={criteriaValue}
                    onChange={e => setCriteriaValue(Number(e.target.value))}
                    className="w-16 px-2 py-1.5 border border-gray-300 rounded-lg text-sm"
                  >
                    {[1, 2, 3, 4, 5].map(v => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addCriteria}
                    className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm"
                  >
                    +
                  </button>
                </div>
                {Object.keys(form.criteria).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(form.criteria).map(([key, val]) => (
                      <span
                        key={key}
                        className="inline-flex items-center gap-1 text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded-md"
                      >
                        <span className="capitalize">{key}</span>
                        <span className="font-semibold text-[#E8613C]">{val}/5</span>
                        <button
                          type="button"
                          onClick={() => removeCriteria(key)}
                          className="ml-1 text-gray-400 hover:text-red-500"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 p-5 border-t border-gray-100">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm"
              >
                Cancelar
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting || (!editingEval && (!form.candidateJobId || !form.stageId))}
                className="px-4 py-2 bg-[#E8613C] text-white rounded-lg hover:bg-[#d4552f] disabled:opacity-50 text-sm font-medium flex items-center gap-2"
              >
                {submitting && <Loader2 size={16} className="animate-spin" />}
                {editingEval ? 'Salvar Alteracoes' : 'Registrar Parecer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
