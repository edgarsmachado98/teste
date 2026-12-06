'use client';

import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import {
  Share2,
  Globe,
  ExternalLink,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Trash2,
  RefreshCw,
  Search,
  Briefcase,
  Send,
  ChevronDown,
  Link2,
  Copy,
  Check,
} from 'lucide-react';

interface Job {
  id: string;
  title: string;
  status: string;
  location?: string;
  department?: string;
}

interface Platform {
  id: string;
  name: string;
  description: string;
  icon: string;
  requiresConfig: boolean;
  features: string[];
  configured: boolean;
  hasCredentials: boolean;
}

interface Posting {
  id: string;
  jobId: string;
  platform: string;
  status: string;
  externalUrl?: string;
  externalId?: string;
  publishedAt?: string;
  errorMessage?: string;
  createdAt: string;
}

const platformColors: Record<string, { bg: string; text: string; border: string }> = {
  LINKEDIN: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  INFOJOBS: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  INDEED: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
  GLASSDOOR: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
  CATHO: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  CAREERS_PAGE: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
};

const platformLogos: Record<string, string> = {
  LINKEDIN: 'in',
  INFOJOBS: 'IJ',
  INDEED: 'iD',
  GLASSDOOR: 'GD',
  CATHO: 'Ca',
  CAREERS_PAGE: '',
};

const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
  PUBLISHED: { label: 'Publicada', color: 'text-green-600', icon: CheckCircle2 },
  DRAFT: { label: 'Rascunho', color: 'text-gray-500', icon: AlertCircle },
  ERROR: { label: 'Erro', color: 'text-red-500', icon: XCircle },
  REMOVED: { label: 'Removida', color: 'text-gray-400', icon: XCircle },
  EXPIRED: { label: 'Expirada', color: 'text-yellow-600', icon: AlertCircle },
};

export default function PublicarVagaPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [postings, setPostings] = useState<Posting[]>([]);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState<string | null>(null);
  const [showJobSelector, setShowJobSelector] = useState(false);
  const [jobSearch, setJobSearch] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [showMessageInput, setShowMessageInput] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  useEffect(() => {
    loadJobs();
    loadPlatforms();
  }, []);

  const loadPostings = useCallback(async (jobId: string) => {
    try {
      const res = await api.get(`/job-boards/jobs/${jobId}/postings`);
      setPostings(res.data);
    } catch {
      setPostings([]);
    }
  }, []);

  useEffect(() => {
    if (selectedJob) {
      loadPostings(selectedJob.id);
    }
  }, [selectedJob, loadPostings]);

  async function loadJobs() {
    try {
      const res = await api.get('/jobs');
      const data = Array.isArray(res.data) ? res.data : res.data.data || [];
      setJobs(data);
      const openJobs = data.filter((j: Job) => j.status === 'OPEN');
      if (openJobs.length > 0) setSelectedJob(openJobs[0]);
      else if (data.length > 0) setSelectedJob(data[0]);
    } catch {
      /* */
    } finally {
      setLoading(false);
    }
  }

  async function loadPlatforms() {
    try {
      const res = await api.get('/job-boards/platforms');
      setPlatforms(res.data);
    } catch {
      /* */
    }
  }

  async function handlePublish(platformId: string) {
    if (!selectedJob) return;
    setPublishing(platformId);
    try {
      const payload: any = { platform: platformId };
      if (customMessage && showMessageInput === platformId) {
        payload.customMessage = customMessage;
      }
      await api.post(`/job-boards/jobs/${selectedJob.id}/publish`, payload);
      await loadPostings(selectedJob.id);
      setShowMessageInput(null);
      setCustomMessage('');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Erro ao publicar';
      alert(msg);
    } finally {
      setPublishing(null);
    }
  }

  async function handleRemove(postingId: string) {
    try {
      await api.delete(`/job-boards/postings/${postingId}`);
      if (selectedJob) await loadPostings(selectedJob.id);
    } catch {
      /* */
    }
  }

  function getPostingForPlatform(platformId: string) {
    return postings.find((p) => p.platform === platformId);
  }

  function handleCopyUrl(url: string, id: string) {
    navigator.clipboard.writeText(url).then(() => {
      setCopiedUrl(id);
      setTimeout(() => setCopiedUrl(null), 2000);
    });
  }

  function handleOpenExternal(url: string) {
    window.open(url, '_blank');
  }

  const filteredJobs = jobs.filter(
    (j) =>
      j.title.toLowerCase().includes(jobSearch.toLowerCase()) ||
      j.department?.toLowerCase().includes(jobSearch.toLowerCase()),
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Publicar Vaga</h1>
        <p className="text-gray-500 mt-1">
          Publique suas vagas em multiplas plataformas com um clique
        </p>
      </div>

      {/* Job Selector */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Selecione a vaga para publicar
        </label>
        <div className="relative">
          <button
            onClick={() => setShowJobSelector(!showJobSelector)}
            className="w-full flex items-center justify-between px-4 py-3 border border-gray-200 rounded-lg hover:border-gray-300 transition-colors bg-white"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-brand-50 flex items-center justify-center">
                <Briefcase className="h-5 w-5 text-brand-600" />
              </div>
              <div className="text-left">
                <p className="font-medium text-gray-900">
                  {selectedJob?.title || 'Selecione uma vaga'}
                </p>
                <p className="text-xs text-gray-500">
                  {selectedJob
                    ? `${selectedJob.location || 'Sem local'} · ${selectedJob.status}`
                    : 'Nenhuma vaga selecionada'}
                </p>
              </div>
            </div>
            <ChevronDown
              className={`h-5 w-5 text-gray-400 transition-transform ${showJobSelector ? 'rotate-180' : ''}`}
            />
          </button>

          {showJobSelector && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-20 max-h-72 overflow-hidden">
              <div className="p-2 border-b border-gray-100">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Buscar vaga..."
                    value={jobSearch}
                    onChange={(e) => setJobSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>
              <div className="overflow-y-auto max-h-52">
                {filteredJobs.map((job) => (
                  <button
                    key={job.id}
                    onClick={() => {
                      setSelectedJob(job);
                      setShowJobSelector(false);
                      setJobSearch('');
                    }}
                    className={`w-full text-left px-4 py-3 hover:bg-gray-50 flex items-center justify-between ${
                      selectedJob?.id === job.id ? 'bg-brand-50' : ''
                    }`}
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-900">{job.title}</p>
                      <p className="text-xs text-gray-500">
                        {job.location || 'Sem local'} · {job.department || 'Sem depto'}
                      </p>
                    </div>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        job.status === 'OPEN'
                          ? 'bg-green-50 text-green-700'
                          : job.status === 'DRAFT'
                            ? 'bg-gray-100 text-gray-600'
                            : 'bg-yellow-50 text-yellow-700'
                      }`}
                    >
                      {job.status}
                    </span>
                  </button>
                ))}
                {filteredJobs.length === 0 && (
                  <p className="text-sm text-gray-500 text-center py-4">
                    Nenhuma vaga encontrada
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {selectedJob && selectedJob.status !== 'OPEN' && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5" />
          <div>
            <p className="font-medium text-yellow-800">Vaga nao esta aberta</p>
            <p className="text-sm text-yellow-700">
              Apenas vagas com status &quot;OPEN&quot; podem ser publicadas. Altere o
              status da vaga antes de publicar.
            </p>
          </div>
        </div>
      )}

      {/* External Apply URL */}
      {selectedJob && selectedJob.status === 'OPEN' && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Link2 className="h-5 w-5 text-brand-600" />
            <h2 className="font-semibold text-gray-900">Link de Candidatura Externa</h2>
          </div>
          <p className="text-sm text-gray-500 mb-3">
            Use este link nos anuncios do LinkedIn, Infojobs, Indeed e outros portais.
            Os candidatos serao direcionados para o formulario de candidatura com rastreamento de origem.
          </p>
          <div className="space-y-2">
            {['linkedin', 'infojobs', 'indeed', 'catho'].map((src) => {
              const url = `${window.location.origin}/aplicar/${selectedJob.id}?source=${src}`;
              const srcLabel = src.charAt(0).toUpperCase() + src.slice(1);
              return (
                <div key={src} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
                  <span className="text-xs font-medium text-gray-600 w-20">{srcLabel}</span>
                  <input
                    type="text"
                    readOnly
                    value={url}
                    className="flex-1 text-xs text-gray-500 bg-transparent border-none focus:outline-none truncate"
                  />
                  <button
                    onClick={() => handleCopyUrl(url, `apply-${src}`)}
                    className="p-1.5 hover:bg-gray-200 rounded-lg transition-colors shrink-0"
                    title="Copiar"
                  >
                    {copiedUrl === `apply-${src}` ? (
                      <Check className="h-3.5 w-3.5 text-green-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-gray-500" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Platforms Grid */}
      {selectedJob && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {platforms.map((platform) => {
            const posting = getPostingForPlatform(platform.id);
            const colors = platformColors[platform.id] || platformColors.CAREERS_PAGE;
            const isPublishing = publishing === platform.id;
            const isPublished = posting?.status === 'PUBLISHED';
            const hasError = posting?.status === 'ERROR';
            const isRemoved = posting?.status === 'REMOVED';

            return (
              <div
                key={platform.id}
                className={`bg-white rounded-xl border ${
                  isPublished ? 'border-green-200' : 'border-gray-200'
                } overflow-hidden transition-all hover:shadow-md`}
              >
                {/* Platform Header */}
                <div className="p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-12 h-12 rounded-xl ${colors.bg} ${colors.border} border flex items-center justify-center`}
                      >
                        {platform.id === 'CAREERS_PAGE' ? (
                          <Globe className={`h-6 w-6 ${colors.text}`} />
                        ) : (
                          <span className={`text-lg font-bold ${colors.text}`}>
                            {platformLogos[platform.id]}
                          </span>
                        )}
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">{platform.name}</h3>
                        <p className="text-xs text-gray-500 mt-0.5">{platform.description}</p>
                      </div>
                    </div>
                    {isPublished && (
                      <span className="flex items-center gap-1 text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded-full">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Publicada
                      </span>
                    )}
                    {hasError && (
                      <span className="flex items-center gap-1 text-xs font-medium text-red-600 bg-red-50 px-2 py-1 rounded-full">
                        <XCircle className="h-3.5 w-3.5" />
                        Erro
                      </span>
                    )}
                  </div>

                  {/* Features */}
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {platform.features.map((f) => (
                      <span
                        key={f}
                        className="text-[11px] px-2 py-0.5 bg-gray-50 text-gray-600 rounded-full"
                      >
                        {f}
                      </span>
                    ))}
                  </div>

                  {/* Error message */}
                  {posting?.errorMessage && (
                    <div className="mt-3 p-3 bg-red-50 rounded-lg">
                      <p className="text-xs text-red-700">{posting.errorMessage}</p>
                    </div>
                  )}

                  {/* Published info */}
                  {isPublished && posting?.externalUrl && (
                    <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <Link2 className="h-4 w-4 text-gray-400 shrink-0" />
                          <p className="text-xs text-gray-600 truncate">
                            {posting.externalUrl}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 ml-2">
                          <button
                            onClick={() => handleCopyUrl(posting.externalUrl!, posting.id)}
                            className="p-1.5 hover:bg-gray-200 rounded-lg transition-colors"
                            title="Copiar link"
                          >
                            {copiedUrl === posting.id ? (
                              <Check className="h-3.5 w-3.5 text-green-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-gray-500" />
                            )}
                          </button>
                          <button
                            onClick={() => handleOpenExternal(posting.externalUrl!)}
                            className="p-1.5 hover:bg-gray-200 rounded-lg transition-colors"
                            title="Abrir link"
                          >
                            <ExternalLink className="h-3.5 w-3.5 text-gray-500" />
                          </button>
                        </div>
                      </div>
                      {posting.publishedAt && (
                        <p className="text-[11px] text-gray-400 mt-1">
                          Publicada em{' '}
                          {new Date(posting.publishedAt).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Custom message input for LinkedIn */}
                  {showMessageInput === platform.id && (
                    <div className="mt-3">
                      <textarea
                        value={customMessage}
                        onChange={(e) => setCustomMessage(e.target.value)}
                        placeholder="Mensagem personalizada para o compartilhamento (opcional)..."
                        rows={2}
                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                      />
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex items-center gap-2">
                  {!isPublished || isRemoved ? (
                    <>
                      {platform.id === 'LINKEDIN' && !showMessageInput && (
                        <button
                          onClick={() => setShowMessageInput(platform.id)}
                          className="text-xs text-gray-500 hover:text-gray-700 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                          Personalizar mensagem
                        </button>
                      )}
                      <button
                        onClick={() => handlePublish(platform.id)}
                        disabled={isPublishing || selectedJob.status !== 'OPEN'}
                        className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                          selectedJob.status !== 'OPEN'
                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            : isPublishing
                              ? 'bg-brand-100 text-brand-600 cursor-wait'
                              : 'bg-brand-500 text-white hover:bg-brand-600 shadow-sm'
                        }`}
                      >
                        {isPublishing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                        {isPublishing
                          ? 'Publicando...'
                          : platform.id === 'LINKEDIN'
                            ? 'Compartilhar no LinkedIn'
                            : `Publicar no ${platform.name}`}
                      </button>
                    </>
                  ) : (
                    <>
                      {posting?.externalUrl && platform.id === 'LINKEDIN' && (
                        <button
                          onClick={() => handleOpenExternal(posting.externalUrl!)}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition-all"
                        >
                          <ExternalLink className="h-4 w-4" />
                          Abrir no LinkedIn
                        </button>
                      )}
                      <button
                        onClick={() => handlePublish(platform.id)}
                        className="flex items-center gap-1.5 px-3 py-2.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        title="Republicar"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleRemove(posting!.id)}
                        className="flex items-center gap-1.5 px-3 py-2.5 text-sm text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="Remover publicacao"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>

                {/* Config needed badge */}
                {platform.requiresConfig && !platform.configured && (
                  <div className="px-5 py-2 bg-yellow-50 border-t border-yellow-100">
                    <p className="text-xs text-yellow-700 flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Configure as credenciais em Configuracoes &gt; Job Boards
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Publishing History */}
      {selectedJob && postings.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Historico de Publicacoes
          </h2>
          <div className="space-y-3">
            {postings.map((posting) => {
              const st = statusConfig[posting.status] || statusConfig.DRAFT;
              const StatusIcon = st.icon;
              const colors = platformColors[posting.platform] || platformColors.CAREERS_PAGE;

              return (
                <div
                  key={posting.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:bg-gray-50"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-lg ${colors.bg} flex items-center justify-center`}
                    >
                      {posting.platform === 'CAREERS_PAGE' ? (
                        <Globe className={`h-4 w-4 ${colors.text}`} />
                      ) : (
                        <span className={`text-sm font-bold ${colors.text}`}>
                          {platformLogos[posting.platform]}
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {platforms.find((p) => p.id === posting.platform)?.name ||
                          posting.platform}
                      </p>
                      <p className="text-xs text-gray-500">
                        {new Date(posting.createdAt).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`flex items-center gap-1 text-xs font-medium ${st.color}`}>
                      <StatusIcon className="h-3.5 w-3.5" />
                      {st.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
