'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import {
  BarChart3,
  Users,
  Briefcase,
  Calendar,
  ClipboardCheck,
  FileText,
  TrendingUp,
  TrendingDown,
  Star,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface Overview {
  totalJobs: number;
  openJobs: number;
  closedJobs: number;
  totalCandidates: number;
  newCandidatesThisMonth: number;
  candidateGrowth: number | null;
  totalInterviews: number;
  completedInterviews: number;
  scheduledInterviews: number;
  interviewCompletionRate: number | null;
  totalEvaluations: number;
  evaluationApprovalRate: number | null;
  avgRating: number | null;
  totalOffers: number;
  acceptedOffers: number;
  sentOffers: number;
  offerAcceptanceRate: number | null;
}

interface ChartItem {
  source?: string;
  stage?: string;
  status?: string;
  type?: string;
  department?: string;
  color?: string;
  count: number;
}

interface MonthItem {
  month: string;
  count: number;
}

interface OfferMonthItem {
  month: string;
  total: number;
  accepted: number;
}

interface ReportData {
  overview: Overview;
  charts: {
    candidatesBySource: ChartItem[];
    candidatesByStage: ChartItem[];
    jobsByStatus: ChartItem[];
    interviewsByType: ChartItem[];
    candidatesPerMonth: MonthItem[];
    offersPerMonth: OfferMonthItem[];
    jobsByDepartment: ChartItem[];
  };
}

const statusLabels: Record<string, string> = {
  OPEN: 'Aberta',
  CLOSED: 'Fechada',
  DRAFT: 'Rascunho',
  PAUSED: 'Pausada',
};

const typeLabels: Record<string, string> = {
  PHONE_SCREEN: 'Triagem Telefonica',
  TECHNICAL: 'Tecnica',
  BEHAVIORAL: 'Comportamental',
  PANEL: 'Painel',
  FINAL: 'Final',
  OTHER: 'Outra',
};

const sourceLabels: Record<string, string> = {
  WEBSITE: 'Site',
  LINKEDIN: 'LinkedIn',
  REFERRAL: 'Indicacao',
  AGENCY: 'Agencia',
  JOB_BOARD: 'Portal de Vagas',
  EMAIL: 'E-mail',
  OTHER: 'Outro',
};

const BRAND = '#E8613C';
const BRAND_LIGHT = '#F5A589';
const CHART_COLORS = ['#E8613C', '#F59E0B', '#10B981', '#6366F1', '#EC4899', '#8B5CF6', '#14B8A6', '#F97316'];

function BarSimple({ items, labelKey, max }: { items: ChartItem[]; labelKey: string; max: number }) {
  if (!items.length) return <p className="text-sm text-gray-400 py-4">Sem dados</p>;
  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const label = (item as any)[labelKey] || 'N/A';
        const displayLabel =
          labelKey === 'status'
            ? statusLabels[label] || label
            : labelKey === 'type'
            ? typeLabels[label] || label
            : labelKey === 'source'
            ? sourceLabels[label] || label
            : label;
        const pct = max > 0 ? (item.count / max) * 100 : 0;
        return (
          <div key={i}>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-700 font-medium truncate mr-2">{displayLabel}</span>
              <span className="text-gray-500 shrink-0">{item.count}</span>
            </div>
            <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${pct}%`,
                  backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function FunnelChart({ items }: { items: ChartItem[] }) {
  if (!items.length) return <p className="text-sm text-gray-400 py-4">Sem dados no pipeline</p>;
  const maxCount = Math.max(...items.map((s) => s.count), 1);
  return (
    <div className="space-y-2">
      {items.map((stage, i) => {
        const pct = (stage.count / maxCount) * 100;
        return (
          <div key={i} className="flex items-center gap-3">
            <div className="flex items-center gap-2 w-36 shrink-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: stage.color || CHART_COLORS[i % CHART_COLORS.length] }}
              />
              <span className="text-sm text-gray-700 truncate">{stage.stage}</span>
            </div>
            <div className="flex-1 h-7 bg-gray-50 rounded-lg overflow-hidden relative">
              <div
                className="h-full rounded-lg transition-all duration-500 flex items-center"
                style={{
                  width: `${Math.max(pct, 4)}%`,
                  backgroundColor: stage.color || CHART_COLORS[i % CHART_COLORS.length],
                  opacity: 0.8,
                }}
              >
                <span className="text-xs text-white font-semibold pl-2">{stage.count}</span>
              </div>
            </div>
            {i < items.length - 1 && (
              <ArrowRight className="w-3.5 h-3.5 text-gray-300 shrink-0" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function MonthlyChart({ items, label }: { items: MonthItem[]; label: string }) {
  if (!items.length) return <p className="text-sm text-gray-400 py-4">Sem dados</p>;
  const maxVal = Math.max(...items.map((m) => m.count), 1);
  return (
    <div>
      <div className="flex items-end gap-2 h-32">
        {items.map((m, i) => {
          const h = (m.count / maxVal) * 100;
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-1">
              <span className="text-xs text-gray-500 font-medium">{m.count}</span>
              <div
                className="w-full rounded-t-md transition-all duration-500"
                style={{
                  height: `${Math.max(h, 4)}%`,
                  backgroundColor: BRAND,
                  opacity: 0.7 + (i / items.length) * 0.3,
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex gap-2 mt-2">
        {items.map((m, i) => (
          <div key={i} className="flex-1 text-center text-xs text-gray-400">
            {m.month}
          </div>
        ))}
      </div>
    </div>
  );
}

function OffersMonthlyChart({ items }: { items: OfferMonthItem[] }) {
  if (!items.length) return <p className="text-sm text-gray-400 py-4">Sem dados</p>;
  const maxVal = Math.max(...items.map((m) => m.total), 1);
  return (
    <div>
      <div className="flex items-end gap-2 h-32">
        {items.map((m, i) => {
          const hTotal = (m.total / maxVal) * 100;
          const hAccepted = (m.accepted / maxVal) * 100;
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-1">
              <span className="text-xs text-gray-500 font-medium">{m.total}</span>
              <div className="w-full relative" style={{ height: `${Math.max(hTotal, 4)}%` }}>
                <div
                  className="absolute bottom-0 w-full rounded-t-md"
                  style={{
                    height: '100%',
                    backgroundColor: BRAND_LIGHT,
                    opacity: 0.5,
                  }}
                />
                {m.accepted > 0 && (
                  <div
                    className="absolute bottom-0 w-full rounded-t-md"
                    style={{
                      height: `${(m.accepted / m.total) * 100}%`,
                      backgroundColor: '#10B981',
                      opacity: 0.8,
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex gap-2 mt-2">
        {items.map((m, i) => (
          <div key={i} className="flex-1 text-center text-xs text-gray-400">
            {m.month}
          </div>
        ))}
      </div>
      <div className="flex gap-4 mt-3 justify-center">
        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <span className="w-3 h-3 rounded" style={{ backgroundColor: BRAND_LIGHT, opacity: 0.5 }} />
          Total
        </div>
        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <span className="w-3 h-3 rounded" style={{ backgroundColor: '#10B981', opacity: 0.8 }} />
          Aceitas
        </div>
      </div>
    </div>
  );
}

export default function RelatoriosPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReport = async () => {
    setLoading(true);
    setError('');
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      const res = await axios.get(`${API}/reports`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setData(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Erro ao carregar relatorio');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-brand-500" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <p className="text-red-500">{error || 'Erro desconhecido'}</p>
        <button onClick={fetchReport} className="btn-primary">
          Tentar novamente
        </button>
      </div>
    );
  }

  const { overview: o, charts: c } = data;
  const maxSource = Math.max(...c.candidatesBySource.map((s) => s.count), 1);
  const maxStatus = Math.max(...c.jobsByStatus.map((s) => s.count), 1);
  const maxType = Math.max(...c.interviewsByType.map((s) => s.count), 1);
  const maxDept = Math.max(...c.jobsByDepartment.map((s) => s.count), 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Relatorios e Analytics</h1>
          <p className="text-sm text-gray-500 mt-1">Visao geral de metricas do recrutamento</p>
        </div>
        <button
          onClick={fetchReport}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Atualizar
        </button>
      </div>

      {/* KPI Cards Row 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          icon={Briefcase}
          label="Total de Vagas"
          value={o.totalJobs}
          sub={`${o.openJobs} abertas`}
          color="#E8613C"
        />
        <KPICard
          icon={Users}
          label="Candidatos"
          value={o.totalCandidates}
          sub={`+${o.newCandidatesThisMonth} este mes`}
          trend={o.candidateGrowth}
          color="#6366F1"
        />
        <KPICard
          icon={Calendar}
          label="Entrevistas"
          value={o.totalInterviews}
          sub={`${o.scheduledInterviews} agendadas`}
          percent={o.interviewCompletionRate}
          percentLabel="concluidas"
          color="#F59E0B"
        />
        <KPICard
          icon={FileText}
          label="Ofertas"
          value={o.totalOffers}
          sub={`${o.acceptedOffers} aceitas`}
          percent={o.offerAcceptanceRate}
          percentLabel="taxa aceite"
          color="#10B981"
        />
      </div>

      {/* KPI Cards Row 2 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-100 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: '#6366F120' }}>
              <ClipboardCheck className="w-5 h-5" style={{ color: '#6366F1' }} />
            </div>
            <div>
              <p className="text-sm text-gray-500">Avaliacoes</p>
              <p className="text-xl font-bold text-gray-900">{o.totalEvaluations}</p>
            </div>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">Taxa aprovacao</span>
            <span className="font-semibold text-gray-700">
              {o.evaluationApprovalRate != null ? `${o.evaluationApprovalRate}%` : 'N/A'}
            </span>
          </div>
          {o.avgRating != null && (
            <div className="flex items-center justify-between text-sm mt-1">
              <span className="text-gray-500">Nota media</span>
              <span className="flex items-center gap-1 font-semibold text-gray-700">
                <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                {o.avgRating}
              </span>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: '#E8613C20' }}>
              <BarChart3 className="w-5 h-5" style={{ color: '#E8613C' }} />
            </div>
            <div>
              <p className="text-sm text-gray-500">Pipeline</p>
              <p className="text-xl font-bold text-gray-900">
                {c.candidatesByStage.reduce((s, i) => s + i.count, 0)} em processo
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">Etapas ativas</span>
            <span className="font-semibold text-gray-700">
              {c.candidatesByStage.filter((s) => s.count > 0).length} de {c.candidatesByStage.length}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: '#10B98120' }}>
              <TrendingUp className="w-5 h-5" style={{ color: '#10B981' }} />
            </div>
            <div>
              <p className="text-sm text-gray-500">Eficiencia</p>
              <p className="text-xl font-bold text-gray-900">
                {o.interviewCompletionRate != null ? `${o.interviewCompletionRate}%` : 'N/A'}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">Entrevistas concluidas</span>
            <span className="font-semibold text-gray-700">
              {o.completedInterviews} de {o.totalInterviews}
            </span>
          </div>
        </div>
      </div>

      {/* Funnel */}
      <div className="bg-white rounded-2xl border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Funil de Recrutamento</h2>
        <FunnelChart items={c.candidatesByStage} />
      </div>

      {/* Monthly Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Candidatos por Mes</h2>
          <MonthlyChart items={c.candidatesPerMonth} label="Candidatos" />
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Ofertas por Mes</h2>
          <OffersMonthlyChart items={c.offersPerMonth} />
        </div>
      </div>

      {/* Distribution Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Candidatos por Fonte</h2>
          <BarSimple items={c.candidatesBySource} labelKey="source" max={maxSource} />
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Vagas por Status</h2>
          <BarSimple items={c.jobsByStatus} labelKey="status" max={maxStatus} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Entrevistas por Tipo</h2>
          <BarSimple items={c.interviewsByType} labelKey="type" max={maxType} />
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Vagas por Departamento</h2>
          <BarSimple items={c.jobsByDepartment} labelKey="department" max={maxDept} />
        </div>
      </div>
    </div>
  );
}

function KPICard({
  icon: Icon,
  label,
  value,
  sub,
  trend,
  percent,
  percentLabel,
  color,
}: {
  icon: any;
  label: string;
  value: number;
  sub: string;
  trend?: number | null;
  percent?: number | null;
  percentLabel?: string;
  color: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5">
      <div className="flex items-start justify-between mb-3">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ backgroundColor: `${color}20` }}
        >
          <Icon className="w-5 h-5" style={{ color }} />
        </div>
        {trend != null && (
          <div
            className={`flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full ${
              trend >= 0 ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'
            }`}
          >
            {trend >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {Math.abs(trend)}%
          </div>
        )}
        {percent != null && percentLabel && (
          <div className="text-xs font-semibold px-2 py-1 rounded-full bg-blue-50 text-blue-600">
            {percent}% {percentLabel}
          </div>
        )}
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm text-gray-500 mt-0.5">{label}</p>
      <p className="text-xs text-gray-400 mt-1">{sub}</p>
    </div>
  );
}
