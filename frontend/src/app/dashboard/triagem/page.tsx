'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  SlidersHorizontal,
  Search,
  ChevronDown,
  Star,
  MapPin,
  DollarSign,
  Clock,
  GraduationCap,
  Briefcase,
  CheckCircle,
  UserPlus,
  Loader2,
  AlertCircle,
  Phone,
  Mail,
  Linkedin,
  Award,
  TrendingUp,
} from 'lucide-react';
import api from '@/lib/api';

interface ScoreBreakdown {
  skills: number;
  location: number;
  salary: number;
  experience: number;
  education: number;
  availability: number;
  total: number;
}

interface RankedCandidate {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  whatsapp: string | null;
  city: string | null;
  state: string | null;
  skills: string[];
  experienceYears: number | null;
  education: any[];
  experience: any[];
  salaryExpectation: number | null;
  availabilityDate: string | null;
  linkedinUrl: string | null;
  source: string;
  isPCD: boolean;
  languages: any;
  createdAt: string;
  score: ScoreBreakdown;
  matchReasons: string[];
  alreadyApplied: boolean;
}

interface Job {
  id: string;
  title: string;
  department: string;
  location: string;
  requirements: string;
  workMode: string;
  contractType: string;
  salaryMin: number | null;
  salaryMax: number | null;
  status: string;
}

interface ScreeningResult {
  job: Job;
  candidates: RankedCandidate[];
}

function ScoreBar({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-20 text-gray-500 shrink-0">{label}</span>
      <div className="flex-1 bg-gray-100 rounded-full h-1.5 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="w-8 text-right font-medium text-gray-600">{value}%</span>
    </div>
  );
}

function ScoreCircle({ score }: { score: number }) {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  let color = 'text-red-500';
  let bgRing = 'text-red-100';
  if (score >= 70) { color = 'text-green-500'; bgRing = 'text-green-100'; }
  else if (score >= 50) { color = 'text-yellow-500'; bgRing = 'text-yellow-100'; }
  else if (score >= 30) { color = 'text-orange-500'; bgRing = 'text-orange-100'; }

  return (
    <div className="relative w-20 h-20 shrink-0">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 64 64">
        <circle
          cx="32" cy="32" r={radius}
          fill="none" strokeWidth="5"
          className={`stroke-current ${bgRing}`}
        />
        <circle
          cx="32" cy="32" r={radius}
          fill="none" strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={`stroke-current ${color} transition-all duration-700`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-lg font-bold ${color}`}>{score}%</span>
      </div>
    </div>
  );
}

function CandidateCard({
  candidate,
  rank,
  onShortlist,
  shortlisting,
}: {
  candidate: RankedCandidate;
  rank: number;
  onShortlist: (id: string) => void;
  shortlisting: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  const availabilityLabels: Record<string, string> = {
    imediata: 'Imediata',
    '15dias': '15 dias',
    '30dias': '30 dias',
    '60dias': '60 dias',
    '90dias': '90 dias',
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 hover:border-brand-200 hover:shadow-md transition-all duration-200 overflow-hidden">
      <div className="p-5">
        <div className="flex items-start gap-4">
          {/* Rank badge */}
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-sm ${
            rank <= 3
              ? 'bg-brand-50 text-brand-600'
              : 'bg-gray-100 text-gray-500'
          }`}>
            #{rank}
          </div>

          {/* Score circle */}
          <ScoreCircle score={candidate.score.total} />

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-base font-semibold text-gray-900 truncate">
                {candidate.name}
              </h3>
              {candidate.isPCD && (
                <span className="px-2 py-0.5 text-[10px] font-semibold uppercase bg-blue-100 text-blue-700 rounded-full">
                  PCD
                </span>
              )}
              {candidate.alreadyApplied && (
                <span className="px-2 py-0.5 text-[10px] font-semibold uppercase bg-green-100 text-green-700 rounded-full">
                  Ja aplicou
                </span>
              )}
              {candidate.source === 'REFERRAL' && (
                <span className="px-2 py-0.5 text-[10px] font-semibold uppercase bg-purple-100 text-purple-700 rounded-full">
                  Indicacao
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500 mb-2">
              {candidate.city && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {candidate.city}{candidate.state ? `, ${candidate.state}` : ''}
                </span>
              )}
              {candidate.experienceYears != null && (
                <span className="flex items-center gap-1">
                  <Briefcase className="h-3.5 w-3.5" />
                  {candidate.experienceYears} anos exp.
                </span>
              )}
              {candidate.salaryExpectation && (
                <span className="flex items-center gap-1">
                  <DollarSign className="h-3.5 w-3.5" />
                  R$ {candidate.salaryExpectation.toLocaleString('pt-BR')}
                </span>
              )}
              {candidate.availabilityDate && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {availabilityLabels[candidate.availabilityDate] || candidate.availabilityDate}
                </span>
              )}
            </div>

            {/* Match reasons */}
            {candidate.matchReasons.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {candidate.matchReasons.map((reason, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 text-[11px] bg-green-50 text-green-700 rounded-full border border-green-200"
                  >
                    {reason}
                  </span>
                ))}
              </div>
            )}

            {/* Skills */}
            {candidate.skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {candidate.skills.slice(0, 8).map((skill, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 text-[11px] bg-gray-100 text-gray-600 rounded-full"
                  >
                    {skill}
                  </span>
                ))}
                {candidate.skills.length > 8 && (
                  <span className="px-2 py-0.5 text-[11px] bg-gray-100 text-gray-400 rounded-full">
                    +{candidate.skills.length - 8}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Action button */}
          <div className="flex flex-col items-end gap-2 shrink-0">
            {candidate.alreadyApplied ? (
              <span className="flex items-center gap-1.5 px-3 py-2 text-sm text-green-600 bg-green-50 rounded-lg">
                <CheckCircle className="h-4 w-4" />
                No pipeline
              </span>
            ) : (
              <button
                onClick={() => onShortlist(candidate.id)}
                disabled={shortlisting}
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-brand-500 hover:bg-brand-600 rounded-lg transition-colors disabled:opacity-50"
              >
                {shortlisting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                Aprovar
              </button>
            )}
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1"
            >
              {expanded ? 'Menos' : 'Detalhes'}
              <ChevronDown className={`h-3 w-3 transition-transform ${expanded ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="border-t border-gray-100 px-5 py-4 bg-gray-50/50">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Score breakdown */}
            <div>
              <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5" />
                Detalhamento do Score
              </h4>
              <div className="space-y-2">
                <ScoreBar value={candidate.score.skills} label="Skills" color="bg-blue-500" />
                <ScoreBar value={candidate.score.experience} label="Experiencia" color="bg-purple-500" />
                <ScoreBar value={candidate.score.salary} label="Salario" color="bg-green-500" />
                <ScoreBar value={candidate.score.location} label="Localizacao" color="bg-orange-500" />
                <ScoreBar value={candidate.score.education} label="Formacao" color="bg-indigo-500" />
                <ScoreBar value={candidate.score.availability} label="Disponib." color="bg-teal-500" />
              </div>
            </div>

            {/* Contact + Education */}
            <div className="space-y-4">
              {/* Contact */}
              <div>
                <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" />
                  Contato
                </h4>
                <div className="text-sm space-y-1 text-gray-600">
                  <p className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-gray-400" /> {candidate.email}
                  </p>
                  {candidate.phone && (
                    <p className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-gray-400" /> {candidate.phone}
                    </p>
                  )}
                  {candidate.whatsapp && (
                    <p className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-green-500" /> WhatsApp: {candidate.whatsapp}
                    </p>
                  )}
                  {candidate.linkedinUrl && (
                    <p className="flex items-center gap-2">
                      <Linkedin className="h-3.5 w-3.5 text-blue-600" />
                      <a href={candidate.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline truncate">
                        LinkedIn
                      </a>
                    </p>
                  )}
                </div>
              </div>

              {/* Education */}
              {Array.isArray(candidate.education) && candidate.education.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5" />
                    Formacao
                  </h4>
                  <div className="text-sm space-y-1 text-gray-600">
                    {candidate.education.map((ed: any, i: number) => (
                      <p key={i}>
                        {ed.degree} - {ed.institution} {ed.year ? `(${ed.year})` : ''}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Experience */}
              {Array.isArray(candidate.experience) && candidate.experience.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Award className="h-3.5 w-3.5" />
                    Experiencia
                  </h4>
                  <div className="text-sm space-y-1 text-gray-600">
                    {candidate.experience.slice(0, 3).map((exp: any, i: number) => (
                      <p key={i}>
                        <span className="font-medium">{exp.title}</span> em {exp.company}
                        {exp.startDate ? ` (${exp.startDate}${exp.endDate ? ` - ${exp.endDate}` : ' - atual'})` : ''}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TriagemPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [result, setResult] = useState<ScreeningResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [shortlistingId, setShortlistingId] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState('');
  const [minScore, setMinScore] = useState(0);

  useEffect(() => {
    loadJobs();
  }, []);

  const loadJobs = async () => {
    try {
      const res = await api.get('/jobs');
      const jobsArray = Array.isArray(res.data) ? res.data : res.data.data || [];
      const openJobs = jobsArray.filter((j: any) => j.status === 'OPEN');
      setJobs(openJobs);
    } catch {
      // ignore
    } finally {
      setLoadingJobs(false);
    }
  };

  const loadRanking = useCallback(async (jobId: string) => {
    if (!jobId) return;
    setLoading(true);
    try {
      const res = await api.get(`/screening/jobs/${jobId}`);
      setResult(res.data);
    } catch {
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleJobChange = (jobId: string) => {
    setSelectedJobId(jobId);
    if (jobId) {
      loadRanking(jobId);
    } else {
      setResult(null);
    }
  };

  const handleShortlist = async (candidateId: string) => {
    if (!selectedJobId) return;
    setShortlistingId(candidateId);
    try {
      await api.post(`/screening/jobs/${selectedJobId}/shortlist/${candidateId}`);
      loadRanking(selectedJobId);
    } catch {
      // ignore
    } finally {
      setShortlistingId(null);
    }
  };

  const filteredCandidates = result?.candidates.filter((c) => {
    if (minScore > 0 && c.score.total < minScore) return false;
    if (searchFilter) {
      const q = searchFilter.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.skills.some((s) => s.toLowerCase().includes(q)) ||
        (c.city && c.city.toLowerCase().includes(q))
      );
    }
    return true;
  }) || [];

  const stats = result ? {
    total: result.candidates.length,
    high: result.candidates.filter((c) => c.score.total >= 70).length,
    medium: result.candidates.filter((c) => c.score.total >= 40 && c.score.total < 70).length,
    low: result.candidates.filter((c) => c.score.total < 40).length,
    applied: result.candidates.filter((c) => c.alreadyApplied).length,
  } : null;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="p-2 bg-brand-50 rounded-lg">
            <SlidersHorizontal className="h-5 w-5 text-brand-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Triagem de Candidatos</h1>
        </div>
        <p className="text-sm text-gray-500 ml-12">
          Ranking automatico de candidatos por aderencia a vaga
        </p>
      </div>

      {/* Job selector */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Selecione a vaga para triagem
        </label>
        {loadingJobs ? (
          <div className="flex items-center gap-2 text-gray-400 py-3">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando vagas...
          </div>
        ) : jobs.length === 0 ? (
          <div className="flex items-center gap-2 text-gray-400 py-3">
            <AlertCircle className="h-4 w-4" />
            Nenhuma vaga aberta encontrada
          </div>
        ) : (
          <select
            value={selectedJobId}
            onChange={(e) => handleJobChange(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border border-gray-200 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400 transition-colors text-sm"
          >
            <option value="">-- Escolha uma vaga --</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title} - {job.department} ({job.location})
              </option>
            ))}
          </select>
        )}
      </div>

      {loading && (
        <div className="flex items-center justify-center py-20">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin text-brand-500 mx-auto mb-3" />
            <p className="text-gray-500">Analisando candidatos...</p>
          </div>
        </div>
      )}

      {result && !loading && (
        <>
          {/* Stats cards */}
          {stats && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
              <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
                <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
                <p className="text-xs text-gray-500">Total</p>
              </div>
              <div className="bg-white rounded-xl border border-green-200 p-4 text-center">
                <p className="text-2xl font-bold text-green-600">{stats.high}</p>
                <p className="text-xs text-gray-500">Alta aderencia</p>
              </div>
              <div className="bg-white rounded-xl border border-yellow-200 p-4 text-center">
                <p className="text-2xl font-bold text-yellow-600">{stats.medium}</p>
                <p className="text-xs text-gray-500">Media aderencia</p>
              </div>
              <div className="bg-white rounded-xl border border-red-200 p-4 text-center">
                <p className="text-2xl font-bold text-red-500">{stats.low}</p>
                <p className="text-xs text-gray-500">Baixa aderencia</p>
              </div>
              <div className="bg-white rounded-xl border border-blue-200 p-4 text-center">
                <p className="text-2xl font-bold text-blue-600">{stats.applied}</p>
                <p className="text-xs text-gray-500">No pipeline</p>
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-wrap gap-3 mb-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar por nome, email, skill ou cidade..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
              />
            </div>
            <select
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              className="px-4 py-2.5 rounded-lg border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
            >
              <option value={0}>Todos os scores</option>
              <option value={30}>Score minimo 30%</option>
              <option value={50}>Score minimo 50%</option>
              <option value={70}>Score minimo 70%</option>
            </select>
          </div>

          {/* Job info bar */}
          <div className="bg-brand-50/50 rounded-lg px-4 py-3 mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="font-semibold text-brand-700">{result.job.title}</span>
            <span className="text-gray-500">{result.job.department}</span>
            <span className="text-gray-500">{result.job.location}</span>
            <span className="text-gray-500">{result.job.workMode}</span>
            <span className="text-gray-500">{result.job.contractType}</span>
            {(result.job.salaryMin || result.job.salaryMax) && (
              <span className="text-gray-500">
                R$ {result.job.salaryMin?.toLocaleString('pt-BR')} - R$ {result.job.salaryMax?.toLocaleString('pt-BR')}
              </span>
            )}
          </div>

          {/* Results count */}
          <p className="text-sm text-gray-500 mb-3">
            {filteredCandidates.length} candidato{filteredCandidates.length !== 1 ? 's' : ''} encontrado{filteredCandidates.length !== 1 ? 's' : ''}
          </p>

          {/* Candidate cards */}
          <div className="space-y-3">
            {filteredCandidates.map((candidate, index) => (
              <CandidateCard
                key={candidate.id}
                candidate={candidate}
                rank={index + 1}
                onShortlist={handleShortlist}
                shortlisting={shortlistingId === candidate.id}
              />
            ))}
          </div>

          {filteredCandidates.length === 0 && (
            <div className="text-center py-16">
              <SlidersHorizontal className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">Nenhum candidato encontrado com os filtros atuais</p>
            </div>
          )}
        </>
      )}

      {!result && !loading && selectedJobId === '' && (
        <div className="text-center py-20">
          <Star className="h-16 w-16 text-gray-200 mx-auto mb-4" />
          <h2 className="text-lg font-medium text-gray-500 mb-2">
            Selecione uma vaga para iniciar a triagem
          </h2>
          <p className="text-sm text-gray-400 max-w-md mx-auto">
            O sistema ira analisar todos os candidatos cadastrados e criar um ranking
            de aderencia baseado em skills, experiencia, localizacao, pretensao salarial
            e formacao academica.
          </p>
        </div>
      )}
    </div>
  );
}
