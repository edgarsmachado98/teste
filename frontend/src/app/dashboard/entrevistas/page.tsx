'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Calendar,
  Plus,
  Video,
  Phone,
  MapPin,
  Users,
  Clock,
  X,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  CheckCircle,
  XCircle,
  Star,
  MessageSquare,
  Pencil,
  Trash2,
  Monitor,
} from 'lucide-react';
import api from '@/lib/api';

interface Interview {
  id: string;
  type: string;
  status: string;
  scheduledAt: string;
  duration: number;
  location: string | null;
  meetingLink: string | null;
  interviewerName: string | null;
  notes: string | null;
  feedback: string | null;
  rating: number | null;
  candidateJob: {
    candidate: { id: string; name: string; email: string; phone: string | null; whatsapp: string | null };
    job: { id: string; title: string; department: string; location: string };
    stage: { id: string; name: string; color: string };
  };
  interviewer: { id: string; name: string; email: string } | null;
}

interface CandidateJobOption {
  id: string;
  candidate: { name: string; email: string };
  job: { title: string; department: string };
}

const typeLabels: Record<string, string> = {
  PHONE: 'Telefone',
  VIDEO: 'Video',
  IN_PERSON: 'Presencial',
  TECHNICAL: 'Tecnica',
  GROUP: 'Grupo',
};

const typeIcons: Record<string, any> = {
  PHONE: Phone,
  VIDEO: Video,
  IN_PERSON: MapPin,
  TECHNICAL: Monitor,
  GROUP: Users,
};

const statusLabels: Record<string, string> = {
  SCHEDULED: 'Agendada',
  CONFIRMED: 'Confirmada',
  IN_PROGRESS: 'Em andamento',
  COMPLETED: 'Realizada',
  CANCELLED: 'Cancelada',
  NO_SHOW: 'Ausente',
};

const statusColors: Record<string, string> = {
  SCHEDULED: 'bg-blue-100 text-blue-700',
  CONFIRMED: 'bg-green-100 text-green-700',
  IN_PROGRESS: 'bg-yellow-100 text-yellow-700',
  COMPLETED: 'bg-gray-100 text-gray-700',
  CANCELLED: 'bg-red-100 text-red-700',
  NO_SHOW: 'bg-orange-100 text-orange-700',
};

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
}

function formatTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function formatFullDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
}

function InterviewCard({
  interview,
  onEdit,
  onUpdateStatus,
  onDelete,
}: {
  interview: Interview;
  onEdit: (i: Interview) => void;
  onUpdateStatus: (id: string, status: string) => void;
  onDelete: (id: string) => void;
}) {
  const [showFeedback, setShowFeedback] = useState(false);
  const TypeIcon = typeIcons[interview.type] || Video;
  const isPast = new Date(interview.scheduledAt) < new Date();

  return (
    <div className={`bg-white rounded-xl border border-gray-200 hover:shadow-md transition-all duration-200 overflow-hidden ${
      interview.status === 'CANCELLED' ? 'opacity-60' : ''
    }`}>
      <div className="p-4">
        <div className="flex items-start gap-3">
          {/* Time block */}
          <div className="bg-brand-50 rounded-lg p-3 text-center shrink-0 min-w-[70px]">
            <p className="text-xs text-brand-600 font-medium">{formatDate(interview.scheduledAt)}</p>
            <p className="text-lg font-bold text-brand-700">{formatTime(interview.scheduledAt)}</p>
            <p className="text-[10px] text-brand-400">{interview.duration} min</p>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-gray-900 truncate">
                {interview.candidateJob.candidate.name}
              </h3>
              <span className={`px-2 py-0.5 text-[10px] font-semibold uppercase rounded-full ${statusColors[interview.status]}`}>
                {statusLabels[interview.status]}
              </span>
            </div>

            <p className="text-sm text-gray-500 mb-2">
              {interview.candidateJob.job.title} - {interview.candidateJob.job.department}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <TypeIcon className="h-3.5 w-3.5" />
                {typeLabels[interview.type]}
              </span>
              {interview.interviewerName && (
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {interview.interviewerName}
                </span>
              )}
              {interview.interviewer && (
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {interview.interviewer.name}
                </span>
              )}
              {interview.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {interview.location}
                </span>
              )}
              {interview.meetingLink && (
                <a
                  href={interview.meetingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-blue-600 hover:underline"
                >
                  <Video className="h-3.5 w-3.5" />
                  Link da reuniao
                </a>
              )}
            </div>

            {interview.notes && (
              <p className="text-xs text-gray-400 mt-2 italic">
                {interview.notes}
              </p>
            )}

            {/* Rating and feedback */}
            {interview.rating && (
              <div className="flex items-center gap-1 mt-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`h-3.5 w-3.5 ${s <= interview.rating! ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`}
                  />
                ))}
              </div>
            )}

            {showFeedback && interview.feedback && (
              <div className="mt-2 p-2 bg-gray-50 rounded-lg text-xs text-gray-600">
                <strong>Feedback:</strong> {interview.feedback}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col items-end gap-1 shrink-0">
            {interview.status === 'SCHEDULED' && (
              <button
                onClick={() => onUpdateStatus(interview.id, 'CONFIRMED')}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-green-700 bg-green-50 hover:bg-green-100 rounded-lg transition-colors"
              >
                <CheckCircle className="h-3.5 w-3.5" />
                Confirmar
              </button>
            )}
            {(interview.status === 'SCHEDULED' || interview.status === 'CONFIRMED') && isPast && (
              <button
                onClick={() => onUpdateStatus(interview.id, 'COMPLETED')}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
              >
                <CheckCircle className="h-3.5 w-3.5" />
                Realizada
              </button>
            )}
            {(interview.status === 'SCHEDULED' || interview.status === 'CONFIRMED') && (
              <button
                onClick={() => onUpdateStatus(interview.id, 'CANCELLED')}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancelar
              </button>
            )}
            <div className="flex items-center gap-1 mt-1">
              {interview.feedback && (
                <button
                  onClick={() => setShowFeedback(!showFeedback)}
                  className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                  title="Ver feedback"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                onClick={() => onEdit(interview)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                title="Editar"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => onDelete(interview.id)}
                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                title="Excluir"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Stage indicator */}
      <div
        className="h-1"
        style={{ backgroundColor: interview.candidateJob.stage.color }}
      />
    </div>
  );
}

export default function EntrevistasPage() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingInterview, setEditingInterview] = useState<Interview | null>(null);
  const [candidateJobs, setCandidateJobs] = useState<CandidateJobOption[]>([]);
  const [loadingCJ, setLoadingCJ] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterJob, setFilterJob] = useState('');
  const [jobs, setJobs] = useState<{ id: string; title: string }[]>([]);

  // Week navigation
  const [weekOffset, setWeekOffset] = useState(0);

  // Form state
  const [form, setForm] = useState({
    candidateJobId: '',
    type: 'VIDEO',
    scheduledAt: '',
    scheduledTime: '',
    duration: 60,
    location: '',
    meetingLink: '',
    interviewerName: '',
    notes: '',
    feedback: '',
    rating: 0,
  });

  const loadInterviews = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filterStatus) params.status = filterStatus;
      if (filterJob) params.jobId = filterJob;
      const res = await api.get('/interviews', { params });
      setInterviews(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [filterStatus, filterJob]);

  useEffect(() => {
    loadInterviews();
    loadJobs();
  }, [loadInterviews]);

  const loadJobs = async () => {
    try {
      const res = await api.get('/jobs');
      const jobsArr = Array.isArray(res.data) ? res.data : res.data.data || [];
      setJobs(jobsArr.map((j: any) => ({ id: j.id, title: j.title })));
    } catch {
      // ignore
    }
  };

  const loadCandidateJobs = async () => {
    setLoadingCJ(true);
    try {
      const res = await api.get('/jobs');
      const jobsArr = Array.isArray(res.data) ? res.data : res.data.data || [];
      const openJobs = jobsArr.filter((j: any) => j.status === 'OPEN' || j.status === 'PAUSED');

      const allCJ: CandidateJobOption[] = [];
      for (const job of openJobs) {
        try {
          const cjRes = await api.get(`/pipeline/jobs/${job.id}`);
          const stages = Array.isArray(cjRes.data) ? cjRes.data : [];
          for (const stage of stages) {
            const candidates = stage.candidates || [];
            for (const cj of candidates) {
              allCJ.push({
                id: cj.id,
                candidate: { name: cj.candidate?.name || '?', email: cj.candidate?.email || '' },
                job: { title: job.title, department: job.department || '' },
              });
            }
          }
        } catch {
          // ignore individual job failures
        }
      }
      setCandidateJobs(allCJ);
    } catch {
      // ignore
    } finally {
      setLoadingCJ(false);
    }
  };

  const openCreateModal = () => {
    setEditingInterview(null);
    setForm({
      candidateJobId: '',
      type: 'VIDEO',
      scheduledAt: '',
      scheduledTime: '',
      duration: 60,
      location: '',
      meetingLink: '',
      interviewerName: '',
      notes: '',
      feedback: '',
      rating: 0,
    });
    setShowModal(true);
    loadCandidateJobs();
  };

  const openEditModal = (interview: Interview) => {
    setEditingInterview(interview);
    const dt = new Date(interview.scheduledAt);
    setForm({
      candidateJobId: interview.candidateJob ? '' : '',
      type: interview.type,
      scheduledAt: dt.toISOString().split('T')[0],
      scheduledTime: dt.toTimeString().slice(0, 5),
      duration: interview.duration,
      location: interview.location || '',
      meetingLink: interview.meetingLink || '',
      interviewerName: interview.interviewerName || interview.interviewer?.name || '',
      notes: interview.notes || '',
      feedback: interview.feedback || '',
      rating: interview.rating || 0,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const scheduledAt = new Date(`${form.scheduledAt}T${form.scheduledTime}:00`).toISOString();

      if (editingInterview) {
        await api.patch(`/interviews/${editingInterview.id}`, {
          type: form.type,
          scheduledAt,
          duration: form.duration,
          location: form.location || undefined,
          meetingLink: form.meetingLink || undefined,
          interviewerName: form.interviewerName || undefined,
          notes: form.notes || undefined,
          feedback: form.feedback || undefined,
          rating: form.rating || undefined,
        });
      } else {
        await api.post('/interviews', {
          candidateJobId: form.candidateJobId,
          type: form.type,
          scheduledAt,
          duration: form.duration,
          location: form.location || undefined,
          meetingLink: form.meetingLink || undefined,
          interviewerName: form.interviewerName || undefined,
          notes: form.notes || undefined,
        });
      }
      setShowModal(false);
      loadInterviews();
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/interviews/${id}`, { status });
      loadInterviews();
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/interviews/${id}`);
      loadInterviews();
    } catch {
      // ignore
    }
  };

  // Group interviews by date
  const getWeekDays = () => {
    const today = new Date();
    today.setDate(today.getDate() + weekOffset * 7);
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay() + 1); // Monday

    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      days.push(d);
    }
    return days;
  };

  const weekDays = getWeekDays();
  const weekStart = weekDays[0];
  const weekEnd = weekDays[6];

  const filteredInterviews = interviews.filter((i) => {
    const d = new Date(i.scheduledAt);
    return d >= weekStart && d <= new Date(weekEnd.getTime() + 86400000);
  });

  const groupedByDate: Record<string, Interview[]> = {};
  filteredInterviews.forEach((i) => {
    const key = new Date(i.scheduledAt).toISOString().split('T')[0];
    if (!groupedByDate[key]) groupedByDate[key] = [];
    groupedByDate[key].push(i);
  });

  const stats = {
    total: interviews.length,
    upcoming: interviews.filter((i) => ['SCHEDULED', 'CONFIRMED'].includes(i.status) && new Date(i.scheduledAt) >= new Date()).length,
    completed: interviews.filter((i) => i.status === 'COMPLETED').length,
    today: interviews.filter((i) => {
      const d = new Date(i.scheduledAt);
      const now = new Date();
      return d.toDateString() === now.toDateString() && ['SCHEDULED', 'CONFIRMED'].includes(i.status);
    }).length,
  };

  const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 bg-brand-50 rounded-lg">
              <Calendar className="h-5 w-5 text-brand-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Entrevistas</h1>
          </div>
          <p className="text-sm text-gray-500 ml-12">
            Agendamento e acompanhamento de entrevistas
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 px-4 py-2.5 bg-brand-500 hover:bg-brand-600 text-white rounded-lg font-medium text-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          Nova Entrevista
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <p className="text-2xl font-bold text-gray-900">{stats.today}</p>
          <p className="text-xs text-gray-500">Hoje</p>
        </div>
        <div className="bg-white rounded-xl border border-blue-200 p-4 text-center">
          <p className="text-2xl font-bold text-blue-600">{stats.upcoming}</p>
          <p className="text-xs text-gray-500">Proximas</p>
        </div>
        <div className="bg-white rounded-xl border border-green-200 p-4 text-center">
          <p className="text-2xl font-bold text-green-600">{stats.completed}</p>
          <p className="text-xs text-gray-500">Realizadas</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <p className="text-2xl font-bold text-gray-600">{stats.total}</p>
          <p className="text-xs text-gray-500">Total</p>
        </div>
      </div>

      {/* Week navigation + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setWeekOffset(weekOffset - 1)}
            className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => setWeekOffset(0)}
            className="px-3 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-sm font-medium transition-colors"
          >
            Hoje
          </button>
          <button
            onClick={() => setWeekOffset(weekOffset + 1)}
            className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <span className="text-sm font-medium text-gray-700 ml-2">
            {weekStart.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })} - {weekEnd.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="">Todos os status</option>
            <option value="SCHEDULED">Agendada</option>
            <option value="CONFIRMED">Confirmada</option>
            <option value="COMPLETED">Realizada</option>
            <option value="CANCELLED">Cancelada</option>
            <option value="NO_SHOW">Ausente</option>
          </select>
          <select
            value={filterJob}
            onChange={(e) => setFilterJob(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="">Todas as vagas</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>{j.title}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Week view */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-6">
        <div className="grid grid-cols-7 border-b border-gray-100">
          {weekDays.map((day, i) => {
            const isToday = day.toDateString() === new Date().toDateString();
            const dateKey = day.toISOString().split('T')[0];
            const count = groupedByDate[dateKey]?.length || 0;

            return (
              <div
                key={i}
                className={`p-3 text-center border-r last:border-r-0 border-gray-100 ${
                  isToday ? 'bg-brand-50' : ''
                }`}
              >
                <p className={`text-xs font-medium ${isToday ? 'text-brand-600' : 'text-gray-500'}`}>
                  {dayNames[day.getDay()]}
                </p>
                <p className={`text-lg font-bold ${isToday ? 'text-brand-700' : 'text-gray-900'}`}>
                  {day.getDate()}
                </p>
                {count > 0 && (
                  <span className="inline-block mt-1 w-5 h-5 rounded-full bg-brand-500 text-white text-[10px] font-bold leading-5">
                    {count}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Interviews list */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
        </div>
      ) : filteredInterviews.length === 0 ? (
        <div className="text-center py-16">
          <Calendar className="h-12 w-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">Nenhuma entrevista nesta semana</p>
          <button
            onClick={openCreateModal}
            className="mt-3 text-sm text-brand-600 hover:text-brand-700 font-medium"
          >
            Agendar uma entrevista
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {weekDays.map((day) => {
            const dateKey = day.toISOString().split('T')[0];
            const dayInterviews = groupedByDate[dateKey];
            if (!dayInterviews || dayInterviews.length === 0) return null;

            const isToday = day.toDateString() === new Date().toDateString();

            return (
              <div key={dateKey}>
                <h3 className={`text-sm font-semibold mb-2 ${isToday ? 'text-brand-600' : 'text-gray-700'}`}>
                  {isToday ? 'Hoje — ' : ''}{formatFullDate(day.toISOString())}
                </h3>
                <div className="space-y-2">
                  {dayInterviews
                    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
                    .map((interview) => (
                      <InterviewCard
                        key={interview.id}
                        interview={interview}
                        onEdit={openEditModal}
                        onUpdateStatus={handleUpdateStatus}
                        onDelete={handleDelete}
                      />
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                {editingInterview ? 'Editar Entrevista' : 'Nova Entrevista'}
              </h2>
              <button onClick={() => setShowModal(false)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Candidate selector (only for new) */}
              {!editingInterview && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Candidato / Vaga *</label>
                  {loadingCJ ? (
                    <div className="flex items-center gap-2 text-gray-400 text-sm py-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Carregando candidatos no pipeline...
                    </div>
                  ) : candidateJobs.length === 0 ? (
                    <div className="flex items-center gap-2 text-gray-400 text-sm py-2">
                      <AlertCircle className="h-4 w-4" />
                      Nenhum candidato no pipeline. Aprove candidatos na Triagem primeiro.
                    </div>
                  ) : (
                    <select
                      value={form.candidateJobId}
                      onChange={(e) => setForm({ ...form, candidateJobId: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
                    >
                      <option value="">Selecione...</option>
                      {candidateJobs.map((cj) => (
                        <option key={cj.id} value={cj.id}>
                          {cj.candidate.name} — {cj.job.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {editingInterview && (
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm font-medium text-gray-900">
                    {editingInterview.candidateJob.candidate.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {editingInterview.candidateJob.job.title} - {editingInterview.candidateJob.job.department}
                  </p>
                </div>
              )}

              {/* Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Entrevista</label>
                <div className="grid grid-cols-5 gap-2">
                  {Object.entries(typeLabels).map(([key, label]) => {
                    const Icon = typeIcons[key] || Video;
                    return (
                      <button
                        key={key}
                        onClick={() => setForm({ ...form, type: key })}
                        className={`p-2 rounded-lg border text-center transition-colors text-xs ${
                          form.type === key
                            ? 'border-brand-400 bg-brand-50 text-brand-700'
                            : 'border-gray-200 hover:border-gray-300 text-gray-600'
                        }`}
                      >
                        <Icon className="h-4 w-4 mx-auto mb-1" />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Date and time */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Data *</label>
                  <input
                    type="date"
                    value={form.scheduledAt}
                    onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Horario *</label>
                  <input
                    type="time"
                    value={form.scheduledTime}
                    onChange={(e) => setForm({ ...form, scheduledTime: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
                  />
                </div>
              </div>

              {/* Duration */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Duracao (minutos)</label>
                <select
                  value={form.duration}
                  onChange={(e) => setForm({ ...form, duration: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
                >
                  <option value={15}>15 minutos</option>
                  <option value={30}>30 minutos</option>
                  <option value={45}>45 minutos</option>
                  <option value={60}>1 hora</option>
                  <option value={90}>1h30</option>
                  <option value={120}>2 horas</option>
                </select>
              </div>

              {/* Location / Meeting link */}
              {(form.type === 'IN_PERSON' || form.type === 'GROUP') && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Local</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Endereco ou sala"
                    className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
                  />
                </div>
              )}

              {(form.type === 'VIDEO' || form.type === 'TECHNICAL') && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Link da Reuniao</label>
                  <input
                    type="url"
                    value={form.meetingLink}
                    onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                    placeholder="https://meet.google.com/..."
                    className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
                  />
                </div>
              )}

              {/* Interviewer */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Entrevistador</label>
                <input
                  type="text"
                  value={form.interviewerName}
                  onChange={(e) => setForm({ ...form, interviewerName: e.target.value })}
                  placeholder="Nome do entrevistador"
                  className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Observacoes</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  rows={2}
                  placeholder="Notas sobre a entrevista..."
                  className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400 resize-none"
                />
              </div>

              {/* Feedback + Rating (only on edit) */}
              {editingInterview && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Feedback</label>
                    <textarea
                      value={form.feedback}
                      onChange={(e) => setForm({ ...form, feedback: e.target.value })}
                      rows={3}
                      placeholder="Feedback da entrevista..."
                      className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400 resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Avaliacao</label>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          onClick={() => setForm({ ...form, rating: s })}
                          className="p-1"
                        >
                          <Star
                            className={`h-6 w-6 transition-colors ${
                              s <= form.rating
                                ? 'text-yellow-400 fill-yellow-400'
                                : 'text-gray-300 hover:text-yellow-200'
                            }`}
                          />
                        </button>
                      ))}
                      {form.rating > 0 && (
                        <button
                          onClick={() => setForm({ ...form, rating: 0 })}
                          className="ml-2 text-xs text-gray-400 hover:text-gray-600"
                        >
                          Limpar
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 p-5 border-t border-gray-100">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={saving || (!editingInterview && (!form.candidateJobId || !form.scheduledAt || !form.scheduledTime))}
                className="flex items-center gap-2 px-4 py-2.5 bg-brand-500 hover:bg-brand-600 text-white rounded-lg font-medium text-sm transition-colors disabled:opacity-50"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingInterview ? 'Salvar' : 'Agendar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
