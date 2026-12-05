'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Plus,
  Loader2,
  AlertCircle,
  X,
  Pencil,
  Trash2,
  CheckCircle,
  XCircle,
  Clock,
  Send,
  Eye,
  DollarSign,
  Calendar,
  Building2,
  ChevronDown,
  Search,
  TrendingUp,
  ArrowRight,
} from 'lucide-react';
import api from '@/lib/api';

interface Offer {
  id: string;
  candidateJobId: string;
  status: string;
  salary: number;
  currency: string;
  contractType: string;
  benefits: string | null;
  startDate: string | null;
  expiresAt: string | null;
  workSchedule: string | null;
  workShift: string | null;
  workMode: string | null;
  department: string | null;
  position: string | null;
  notes: string | null;
  rejectionReason: string | null;
  sentAt: string | null;
  respondedAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  candidateJob: {
    candidate: { id: string; name: string; email: string; phone: string | null; whatsapp: string | null };
    job: { id: string; title: string; department: string; location: string };
    stage: { id: string; name: string; color: string };
  };
  createdBy: { id: string; name: string; email: string };
  approvedBy: { id: string; name: string; email: string } | null;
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
}

interface Stats {
  total: number;
  draft: number;
  sent: number;
  accepted: number;
  rejected: number;
  acceptanceRate: number | null;
}

const statusLabels: Record<string, string> = {
  DRAFT: 'Rascunho',
  PENDING_APPROVAL: 'Aguardando Aprovacao',
  APPROVED: 'Aprovada',
  SENT: 'Enviada',
  ACCEPTED: 'Aceita',
  REJECTED: 'Recusada',
  EXPIRED: 'Expirada',
  WITHDRAWN: 'Retirada',
};

const statusColors: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  PENDING_APPROVAL: 'bg-blue-100 text-blue-700',
  APPROVED: 'bg-indigo-100 text-indigo-700',
  SENT: 'bg-amber-100 text-amber-700',
  ACCEPTED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-700',
  EXPIRED: 'bg-orange-100 text-orange-700',
  WITHDRAWN: 'bg-gray-200 text-gray-600',
};

const statusIcons: Record<string, typeof FileText> = {
  DRAFT: FileText,
  PENDING_APPROVAL: Clock,
  APPROVED: CheckCircle,
  SENT: Send,
  ACCEPTED: CheckCircle,
  REJECTED: XCircle,
  EXPIRED: Clock,
  WITHDRAWN: XCircle,
};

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

const nextActions: Record<string, { label: string; nextStatus: string; icon: typeof Send }[]> = {
  DRAFT: [
    { label: 'Enviar Proposta', nextStatus: 'SENT', icon: Send },
    { label: 'Retirar', nextStatus: 'WITHDRAWN', icon: XCircle },
  ],
  PENDING_APPROVAL: [
    { label: 'Aprovar', nextStatus: 'APPROVED', icon: CheckCircle },
    { label: 'Voltar para Rascunho', nextStatus: 'DRAFT', icon: FileText },
  ],
  APPROVED: [
    { label: 'Enviar ao Candidato', nextStatus: 'SENT', icon: Send },
    { label: 'Retirar', nextStatus: 'WITHDRAWN', icon: XCircle },
  ],
  SENT: [
    { label: 'Candidato Aceitou', nextStatus: 'ACCEPTED', icon: CheckCircle },
    { label: 'Candidato Recusou', nextStatus: 'REJECTED', icon: XCircle },
    { label: 'Retirar', nextStatus: 'WITHDRAWN', icon: XCircle },
  ],
  REJECTED: [
    { label: 'Reabrir como Rascunho', nextStatus: 'DRAFT', icon: FileText },
  ],
  EXPIRED: [
    { label: 'Reabrir como Rascunho', nextStatus: 'DRAFT', icon: FileText },
  ],
  WITHDRAWN: [
    { label: 'Reabrir como Rascunho', nextStatus: 'DRAFT', icon: FileText },
  ],
};

export default function OfertasPage() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [candidateJobs, setCandidateJobs] = useState<CandidateJobOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showDetail, setShowDetail] = useState<Offer | null>(null);
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [filterStatus, setFilterStatus] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [selectedJobId, setSelectedJobId] = useState('');
  const [form, setForm] = useState({
    candidateJobId: '',
    salary: '',
    contractType: 'CLT',
    benefits: '',
    startDate: '',
    expiresAt: '',
    workMode: '',
    workSchedule: '',
    workShift: '',
    department: '',
    position: '',
    notes: '',
  });

  const loadOffers = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filterStatus) params.status = filterStatus;
      const [offersRes, statsRes] = await Promise.all([
        api.get('/offers', { params }),
        api.get('/offers/stats'),
      ]);
      setOffers(Array.isArray(offersRes.data) ? offersRes.data : []);
      setStats(statsRes.data);
    } catch {
      setError('Erro ao carregar ofertas');
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  const loadJobs = useCallback(async () => {
    try {
      const res = await api.get('/jobs');
      const data = Array.isArray(res.data) ? res.data : res.data.data || [];
      setJobs(data.filter((j: Job) => j.status === 'OPEN' || j.status === 'CLOSED'));
    } catch {}
  }, []);

  const loadCandidateJobs = useCallback(async (jobId: string) => {
    if (!jobId) { setCandidateJobs([]); return; }
    try {
      const res = await api.get(`/pipeline/jobs/${jobId}`);
      const stages = Array.isArray(res.data) ? res.data : [];
      const allCJ: CandidateJobOption[] = [];
      for (const stage of stages) {
        for (const cj of (stage.candidates || [])) {
          allCJ.push({
            id: cj.id,
            candidate: { name: cj.candidate?.name || '?', email: cj.candidate?.email || '' },
            job: { title: '', department: '' },
          });
        }
      }
      setCandidateJobs(allCJ);
    } catch {}
  }, []);

  useEffect(() => { loadOffers(); loadJobs(); }, [loadOffers, loadJobs]);
  useEffect(() => { if (selectedJobId) loadCandidateJobs(selectedJobId); }, [selectedJobId, loadCandidateJobs]);

  const openNewOffer = () => {
    setEditingOffer(null);
    setSelectedJobId('');
    setCandidateJobs([]);
    setForm({
      candidateJobId: '',
      salary: '',
      contractType: 'CLT',
      benefits: '',
      startDate: '',
      expiresAt: '',
      workMode: '',
      workSchedule: '',
      workShift: '',
      department: '',
      position: '',
      notes: '',
    });
    setShowModal(true);
  };

  const openEditOffer = (offer: Offer) => {
    setEditingOffer(offer);
    setForm({
      candidateJobId: offer.candidateJobId,
      salary: String(offer.salary),
      contractType: offer.contractType,
      benefits: offer.benefits || '',
      startDate: offer.startDate ? offer.startDate.slice(0, 10) : '',
      expiresAt: offer.expiresAt ? offer.expiresAt.slice(0, 10) : '',
      workMode: offer.workMode || '',
      workSchedule: offer.workSchedule || '',
      workShift: offer.workShift || '',
      department: offer.department || '',
      position: offer.position || '',
      notes: offer.notes || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    try {
      const payload: any = {
        salary: parseFloat(form.salary),
        contractType: form.contractType,
      };
      if (!editingOffer) payload.candidateJobId = form.candidateJobId;
      if (form.benefits) payload.benefits = form.benefits;
      if (form.startDate) payload.startDate = form.startDate;
      if (form.expiresAt) payload.expiresAt = form.expiresAt;
      if (form.workMode) payload.workMode = form.workMode;
      if (form.workSchedule) payload.workSchedule = form.workSchedule;
      if (form.workShift) payload.workShift = form.workShift;
      if (form.department) payload.department = form.department;
      if (form.position) payload.position = form.position;
      if (form.notes) payload.notes = form.notes;

      if (editingOffer) {
        await api.patch(`/offers/${editingOffer.id}`, payload);
      } else {
        await api.post('/offers', payload);
      }
      setShowModal(false);
      loadOffers();
    } catch (err: any) {
      setError(err?.response?.data?.message?.[0] || 'Erro ao salvar oferta');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (offerId: string, newStatus: string) => {
    try {
      await api.patch(`/offers/${offerId}`, { status: newStatus });
      loadOffers();
      if (showDetail?.id === offerId) {
        const res = await api.get(`/offers/${offerId}`);
        setShowDetail(res.data);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message?.[0] || 'Erro ao atualizar status');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remover esta oferta?')) return;
    try {
      await api.delete(`/offers/${id}`);
      loadOffers();
      if (showDetail?.id === id) setShowDetail(null);
    } catch (err: any) {
      setError(err?.response?.data?.message?.[0] || 'Erro ao remover oferta');
    }
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const filteredOffers = searchTerm
    ? offers.filter(o =>
        o.candidateJob?.candidate?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        o.candidateJob?.job?.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        o.position?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : offers;

  const StatusIcon = ({ status }: { status: string }) => {
    const Icon = statusIcons[status] || FileText;
    return <Icon size={14} />;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <FileText className="text-[#E8613C]" size={28} />
            Ofertas
          </h1>
          <p className="text-gray-500 mt-1">Gerencie propostas de contratacao</p>
        </div>
        <button
          onClick={openNewOffer}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#E8613C] text-white rounded-lg hover:bg-[#d4552f] transition-colors text-sm font-medium"
        >
          <Plus size={18} />
          Nova Oferta
        </button>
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

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: 'Total', value: stats.total, color: 'text-gray-900', bg: 'bg-gray-50' },
            { label: 'Rascunho', value: stats.draft, color: 'text-gray-600', bg: 'bg-gray-50' },
            { label: 'Enviadas', value: stats.sent, color: 'text-amber-700', bg: 'bg-amber-50' },
            { label: 'Aceitas', value: stats.accepted, color: 'text-green-700', bg: 'bg-green-50' },
            { label: 'Taxa Aceite', value: stats.acceptanceRate != null ? `${stats.acceptanceRate}%` : '-', color: 'text-blue-700', bg: 'bg-blue-50' },
          ].map(s => (
            <div key={s.label} className={`${s.bg} rounded-xl p-4 border border-gray-100`}>
              <p className="text-xs font-medium text-gray-500 uppercase">{s.label}</p>
              <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por candidato, vaga ou cargo..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
          />
        </div>
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
        >
          <option value="">Todos os status</option>
          {Object.entries(statusLabels).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>

      {/* Offers List */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-[#E8613C]" size={32} />
          </div>
        ) : filteredOffers.length === 0 ? (
          <div className="p-8 text-center">
            <FileText size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">Nenhuma oferta encontrada</p>
            <button
              onClick={openNewOffer}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#E8613C] text-white rounded-lg hover:bg-[#d4552f] text-sm"
            >
              <Plus size={16} />
              Criar Primeira Oferta
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {filteredOffers.map(offer => (
              <div
                key={offer.id}
                className="p-4 hover:bg-gray-50/50 transition-colors cursor-pointer"
                onClick={() => setShowDetail(offer)}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-gray-900">
                        {offer.candidateJob?.candidate?.name || '-'}
                      </span>
                      <ArrowRight size={14} className="text-gray-400" />
                      <span className="text-sm text-gray-600">
                        {offer.position || offer.candidateJob?.job?.title || '-'}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${
                          statusColors[offer.status]
                        }`}
                      >
                        <StatusIcon status={offer.status} />
                        {statusLabels[offer.status]}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
                      <span className="flex items-center gap-1">
                        <DollarSign size={14} />
                        {formatCurrency(offer.salary)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Building2 size={14} />
                        {contractLabels[offer.contractType] || offer.contractType}
                      </span>
                      {offer.workMode && (
                        <span>{workModeLabels[offer.workMode] || offer.workMode}</span>
                      )}
                      {offer.startDate && (
                        <span className="flex items-center gap-1">
                          <Calendar size={14} />
                          Inicio: {new Date(offer.startDate).toLocaleDateString('pt-BR')}
                        </span>
                      )}
                      <span className="text-xs text-gray-400">
                        Criada em {new Date(offer.createdAt).toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                    {nextActions[offer.status]?.slice(0, 1).map(action => (
                      <button
                        key={action.nextStatus}
                        onClick={() => handleStatusChange(offer.id, action.nextStatus)}
                        className="px-3 py-1.5 text-xs font-medium bg-[#E8613C] text-white rounded-lg hover:bg-[#d4552f] flex items-center gap-1"
                        title={action.label}
                      >
                        <action.icon size={12} />
                        {action.label}
                      </button>
                    ))}
                    {offer.status === 'DRAFT' && (
                      <button
                        onClick={() => openEditOffer(offer)}
                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-md"
                        title="Editar"
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                    {['DRAFT', 'WITHDRAWN'].includes(offer.status) && (
                      <button
                        onClick={() => handleDelete(offer.id)}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                        title="Remover"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Detail Side Panel */}
      {showDetail && (
        <div className="fixed inset-0 bg-black/50 flex justify-end z-50" onClick={() => setShowDetail(null)}>
          <div
            className="bg-white w-full max-w-lg h-full overflow-y-auto shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white border-b border-gray-100 p-5 flex items-center justify-between z-10">
              <h3 className="text-lg font-bold text-gray-900">Detalhes da Oferta</h3>
              <button onClick={() => setShowDetail(null)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Status */}
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium ${
                    statusColors[showDetail.status]
                  }`}
                >
                  <StatusIcon status={showDetail.status} />
                  {statusLabels[showDetail.status]}
                </span>
                {showDetail.expiresAt && (
                  <span className="text-xs text-gray-500">
                    Expira em {new Date(showDetail.expiresAt).toLocaleDateString('pt-BR')}
                  </span>
                )}
              </div>

              {/* Candidate Info */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="text-sm font-medium text-gray-500 mb-2">Candidato</h4>
                <p className="font-semibold text-gray-900">{showDetail.candidateJob?.candidate?.name}</p>
                <p className="text-sm text-gray-600">{showDetail.candidateJob?.candidate?.email}</p>
                {showDetail.candidateJob?.candidate?.phone && (
                  <p className="text-sm text-gray-600">{showDetail.candidateJob.candidate.phone}</p>
                )}
              </div>

              {/* Offer Details */}
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-gray-500">Proposta</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-green-50 rounded-lg p-3">
                    <p className="text-xs text-green-600 font-medium">Salario</p>
                    <p className="text-lg font-bold text-green-800">{formatCurrency(showDetail.salary)}</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500 font-medium">Contrato</p>
                    <p className="text-lg font-bold text-gray-800">{contractLabels[showDetail.contractType]}</p>
                  </div>
                </div>

                {showDetail.position && (
                  <div>
                    <p className="text-xs text-gray-500">Cargo</p>
                    <p className="text-sm font-medium text-gray-900">{showDetail.position}</p>
                  </div>
                )}
                {showDetail.department && (
                  <div>
                    <p className="text-xs text-gray-500">Departamento</p>
                    <p className="text-sm font-medium text-gray-900">{showDetail.department}</p>
                  </div>
                )}
                {showDetail.workMode && (
                  <div>
                    <p className="text-xs text-gray-500">Modalidade</p>
                    <p className="text-sm font-medium text-gray-900">
                      {workModeLabels[showDetail.workMode] || showDetail.workMode}
                    </p>
                  </div>
                )}
                {showDetail.benefits && (
                  <div>
                    <p className="text-xs text-gray-500">Beneficios</p>
                    <p className="text-sm text-gray-700">{showDetail.benefits}</p>
                  </div>
                )}
                {showDetail.startDate && (
                  <div>
                    <p className="text-xs text-gray-500">Data de Inicio</p>
                    <p className="text-sm font-medium text-gray-900">
                      {new Date(showDetail.startDate).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                )}
                {showDetail.notes && (
                  <div>
                    <p className="text-xs text-gray-500">Observacoes</p>
                    <p className="text-sm text-gray-700">{showDetail.notes}</p>
                  </div>
                )}
                {showDetail.rejectionReason && (
                  <div className="bg-red-50 rounded-lg p-3">
                    <p className="text-xs text-red-600 font-medium">Motivo da Recusa</p>
                    <p className="text-sm text-red-800">{showDetail.rejectionReason}</p>
                  </div>
                )}
              </div>

              {/* Timeline */}
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-gray-500">Historico</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-gray-600">
                    <div className="w-2 h-2 rounded-full bg-gray-400" />
                    Criada em {new Date(showDetail.createdAt).toLocaleDateString('pt-BR')} por {showDetail.createdBy?.name}
                  </div>
                  {showDetail.approvedAt && (
                    <div className="flex items-center gap-2 text-indigo-600">
                      <div className="w-2 h-2 rounded-full bg-indigo-400" />
                      Aprovada em {new Date(showDetail.approvedAt).toLocaleDateString('pt-BR')}
                      {showDetail.approvedBy && ` por ${showDetail.approvedBy.name}`}
                    </div>
                  )}
                  {showDetail.sentAt && (
                    <div className="flex items-center gap-2 text-amber-600">
                      <div className="w-2 h-2 rounded-full bg-amber-400" />
                      Enviada em {new Date(showDetail.sentAt).toLocaleDateString('pt-BR')}
                    </div>
                  )}
                  {showDetail.respondedAt && (
                    <div className="flex items-center gap-2 text-green-600">
                      <div className="w-2 h-2 rounded-full bg-green-400" />
                      Resposta em {new Date(showDetail.respondedAt).toLocaleDateString('pt-BR')}
                    </div>
                  )}
                </div>
              </div>

              {/* Actions */}
              {nextActions[showDetail.status] && nextActions[showDetail.status].length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium text-gray-500">Acoes</h4>
                  <div className="flex flex-wrap gap-2">
                    {nextActions[showDetail.status].map(action => (
                      <button
                        key={action.nextStatus}
                        onClick={() => handleStatusChange(showDetail.id, action.nextStatus)}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                          action.nextStatus === 'ACCEPTED' || action.nextStatus === 'APPROVED' || action.nextStatus === 'SENT'
                            ? 'bg-[#E8613C] text-white hover:bg-[#d4552f]'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        <action.icon size={14} />
                        {action.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h3 className="text-lg font-bold text-gray-900">
                {editingOffer ? 'Editar Oferta' : 'Nova Oferta'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Candidate selector (only for new) */}
              {!editingOffer && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Vaga *</label>
                    <select
                      value={selectedJobId}
                      onChange={e => { setSelectedJobId(e.target.value); setForm(f => ({ ...f, candidateJobId: '' })); }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                    >
                      <option value="">Selecione</option>
                      {jobs.map(j => (
                        <option key={j.id} value={j.id}>{j.title} - {j.department}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Candidato *</label>
                    <select
                      value={form.candidateJobId}
                      onChange={e => setForm(f => ({ ...f, candidateJobId: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                      disabled={!selectedJobId}
                    >
                      <option value="">{selectedJobId ? 'Selecione' : 'Selecione uma vaga'}</option>
                      {candidateJobs.map(cj => (
                        <option key={cj.id} value={cj.id}>{cj.candidate.name} ({cj.candidate.email})</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Salario (R$) *</label>
                  <input
                    type="number"
                    value={form.salary}
                    onChange={e => setForm(f => ({ ...f, salary: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                    placeholder="10000"
                    min="0"
                    step="100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Contrato</label>
                  <select
                    value={form.contractType}
                    onChange={e => setForm(f => ({ ...f, contractType: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                  >
                    {Object.entries(contractLabels).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cargo</label>
                  <input
                    type="text"
                    value={form.position}
                    onChange={e => setForm(f => ({ ...f, position: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                    placeholder="Desenvolvedor Senior"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Departamento</label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={e => setForm(f => ({ ...f, department: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                    placeholder="TI"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Modalidade</label>
                  <select
                    value={form.workMode}
                    onChange={e => setForm(f => ({ ...f, workMode: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                  >
                    <option value="">-</option>
                    <option value="presencial">Presencial</option>
                    <option value="remoto">Remoto</option>
                    <option value="hibrido">Hibrido</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Data de Inicio</label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Validade da Oferta</label>
                  <input
                    type="date"
                    value={form.expiresAt}
                    onChange={e => setForm(f => ({ ...f, expiresAt: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Beneficios</label>
                <textarea
                  value={form.benefits}
                  onChange={e => setForm(f => ({ ...f, benefits: e.target.value }))}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] resize-none"
                  placeholder="VR, VT, Plano de Saude, Dental, Gympass..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Observacoes</label>
                <textarea
                  value={form.notes}
                  onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] resize-none"
                  placeholder="Observacoes internas sobre a proposta..."
                />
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
                disabled={submitting || (!editingOffer && (!form.candidateJobId || !form.salary))}
                className="px-4 py-2 bg-[#E8613C] text-white rounded-lg hover:bg-[#d4552f] disabled:opacity-50 text-sm font-medium flex items-center gap-2"
              >
                {submitting && <Loader2 size={16} className="animate-spin" />}
                {editingOffer ? 'Salvar Alteracoes' : 'Criar Oferta'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
