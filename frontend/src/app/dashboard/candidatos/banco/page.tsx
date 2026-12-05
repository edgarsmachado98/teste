'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Search,
  Star,
  StarOff,
  Tag,
  MapPin,
  Briefcase,
  Mail,
  Phone,
  Filter,
  X,
  Plus,
  ChevronDown,
  ExternalLink,
  Clock,
  Users,
  UserPlus,
} from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface Candidate {
  id: string;
  name: string;
  email: string;
  phone?: string;
  city?: string;
  state?: string;
  skills: string[];
  tags: string[];
  experienceYears?: number;
  source: string;
  talentPool: boolean;
  notes?: string;
  linkedinUrl?: string;
  salaryExpectation?: number;
  availabilityDate?: string;
  createdAt: string;
  _count?: { jobs: number };
}

const sourceLabels: Record<string, string> = {
  EMAIL: 'Email',
  LINKEDIN: 'LinkedIn',
  INFOJOBS: 'InfoJobs',
  INDEED: 'Indeed',
  WEBSITE: 'Site',
  REFERRAL: 'Indicacao',
  MANUAL: 'Manual',
};

const sourceColors: Record<string, string> = {
  EMAIL: '#3B82F6',
  LINKEDIN: '#0A66C2',
  INFOJOBS: '#FF6B00',
  INDEED: '#773DBD',
  WEBSITE: '#10B981',
  REFERRAL: '#EC4899',
  MANUAL: '#6B7280',
};

const TAG_SUGGESTIONS = [
  'Destaque', 'Potencial', 'Senior', 'Junior', 'Remoto',
  'Lideranca', 'Full Stack', 'Backend', 'Frontend', 'DevOps',
  'Data', 'Design', 'Mobile', 'Gestao', 'Comercial',
];

const TAG_COLORS = [
  'bg-blue-100 text-blue-700',
  'bg-purple-100 text-purple-700',
  'bg-green-100 text-green-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-cyan-100 text-cyan-700',
  'bg-indigo-100 text-indigo-700',
  'bg-teal-100 text-teal-700',
];

function getTagColor(tag: string) {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) hash = tag.charCodeAt(i) + ((hash << 5) - hash);
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length];
}

function getInitials(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

function getToken() {
  return typeof window !== 'undefined' ? localStorage.getItem('token') : null;
}

function headers() {
  return { Authorization: `Bearer ${getToken()}` };
}

export default function BancoTalentosPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [onlyPool, setOnlyPool] = useState(false);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [tagInput, setTagInput] = useState('');
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchCandidates = async () => {
    setLoading(true);
    try {
      const params: any = { page, limit: 20 };
      if (search) params.search = search;
      if (skillFilter) params.skills = skillFilter;
      if (cityFilter) params.city = cityFilter;
      if (onlyPool) params.talentPool = true;
      if (onlyAvailable) params.available = true;

      const res = await axios.get(`${API}/candidates`, { headers: headers(), params });
      const data = res.data;
      setCandidates(data.data || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch {
      setCandidates([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCandidates();
  }, [page, onlyPool, onlyAvailable]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      fetchCandidates();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, skillFilter, cityFilter]);

  const toggleTalentPool = async (candidate: Candidate) => {
    try {
      await axios.patch(`${API}/candidates/${candidate.id}/talent-pool`, {}, { headers: headers() });
      setCandidates(prev =>
        prev.map(c => c.id === candidate.id ? { ...c, talentPool: !c.talentPool } : c),
      );
      if (selectedCandidate?.id === candidate.id) {
        setSelectedCandidate({ ...selectedCandidate, talentPool: !selectedCandidate.talentPool });
      }
    } catch {}
  };

  const updateTags = async (candidateId: string, tags: string[]) => {
    try {
      await axios.patch(`${API}/candidates/${candidateId}/tags`, { tags }, { headers: headers() });
      setCandidates(prev =>
        prev.map(c => c.id === candidateId ? { ...c, tags } : c),
      );
      if (selectedCandidate?.id === candidateId) {
        setSelectedCandidate({ ...selectedCandidate, tags });
      }
    } catch {}
  };

  const addTag = (candidate: Candidate, tag: string) => {
    if (!tag.trim() || candidate.tags.includes(tag.trim())) return;
    updateTags(candidate.id, [...candidate.tags, tag.trim()]);
    setTagInput('');
    setShowTagSuggestions(false);
  };

  const removeTag = (candidate: Candidate, tag: string) => {
    updateTags(candidate.id, candidate.tags.filter(t => t !== tag));
  };

  const poolCount = candidates.filter(c => c.talentPool).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Banco de Talentos</h1>
          <p className="text-sm text-gray-500 mt-1">
            {total} candidatos encontrados
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-gray-100 p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
            <Users className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-xl font-bold text-gray-900">{total}</p>
            <p className="text-xs text-gray-500">Total no banco</p>
          </div>
        </div>
        <button
          onClick={() => { setOnlyPool(!onlyPool); setPage(1); }}
          className={`bg-white rounded-2xl border p-4 flex items-center gap-3 text-left transition-all ${
            onlyPool ? 'border-amber-300 ring-1 ring-amber-200' : 'border-gray-100 hover:border-gray-200'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
            <Star className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <p className="text-xl font-bold text-gray-900">{poolCount}</p>
            <p className="text-xs text-gray-500">Favoritos</p>
          </div>
        </button>
        <button
          onClick={() => { setOnlyAvailable(!onlyAvailable); setPage(1); }}
          className={`bg-white rounded-2xl border p-4 flex items-center gap-3 text-left transition-all ${
            onlyAvailable ? 'border-green-300 ring-1 ring-green-200' : 'border-gray-100 hover:border-gray-200'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
            <UserPlus className="w-5 h-5 text-green-600" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Disponiveis</p>
            <p className="text-xs text-gray-400 mt-0.5">Sem vaga vinculada</p>
          </div>
        </button>
      </div>

      {/* Search + Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nome, email ou skill..."
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
          />
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 px-4 py-2.5 border rounded-xl text-sm font-medium transition-colors ${
            showFilters || skillFilter || cityFilter
              ? 'border-brand-300 bg-brand-50 text-brand-600'
              : 'border-gray-200 text-gray-600 hover:bg-gray-50'
          }`}
        >
          <Filter className="w-4 h-4" />
          Filtros
          {(skillFilter || cityFilter) && (
            <span className="w-5 h-5 rounded-full bg-brand-500 text-white text-xs flex items-center justify-center">
              {(skillFilter ? 1 : 0) + (cityFilter ? 1 : 0)}
            </span>
          )}
        </button>
      </div>

      {showFilters && (
        <div className="bg-white rounded-2xl border border-gray-100 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">Skills (separadas por virgula)</label>
            <input
              type="text"
              value={skillFilter}
              onChange={e => setSkillFilter(e.target.value)}
              placeholder="React, Node.js, Python..."
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">Cidade</label>
            <input
              type="text"
              value={cityFilter}
              onChange={e => setCityFilter(e.target.value)}
              placeholder="Sao Paulo, Campinas..."
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          {(skillFilter || cityFilter) && (
            <button
              onClick={() => { setSkillFilter(''); setCityFilter(''); }}
              className="text-xs text-brand-500 hover:text-brand-600 col-span-full"
            >
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {/* Candidates Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-brand-500" />
        </div>
      ) : candidates.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">Nenhum candidato encontrado</p>
          <p className="text-xs text-gray-400 mt-1">Ajuste os filtros ou cadastre novos candidatos</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {candidates.map(candidate => (
            <div
              key={candidate.id}
              onClick={() => setSelectedCandidate(candidate)}
              className={`bg-white rounded-2xl border p-5 cursor-pointer transition-all hover:shadow-md ${
                selectedCandidate?.id === candidate.id
                  ? 'border-brand-300 ring-1 ring-brand-200'
                  : 'border-gray-100 hover:border-gray-200'
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full gradient-brand flex items-center justify-center shrink-0">
                  <span className="text-white text-sm font-semibold">{getInitials(candidate.name)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900">{candidate.name}</h3>
                      <p className="text-xs text-gray-400">{candidate.email}</p>
                    </div>
                    <button
                      onClick={e => { e.stopPropagation(); toggleTalentPool(candidate); }}
                      className="p-1.5 rounded-lg hover:bg-amber-50 transition-colors"
                      title={candidate.talentPool ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                    >
                      {candidate.talentPool ? (
                        <Star className="w-4.5 h-4.5 text-amber-400 fill-amber-400" />
                      ) : (
                        <StarOff className="w-4.5 h-4.5 text-gray-300" />
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 mt-2">
                    {candidate.city && (
                      <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                        <MapPin className="w-3 h-3" />
                        {candidate.city}{candidate.state ? `, ${candidate.state}` : ''}
                      </span>
                    )}
                    {candidate.experienceYears != null && (
                      <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                        <Clock className="w-3 h-3" />
                        {candidate.experienceYears} anos
                      </span>
                    )}
                    {candidate._count && candidate._count.jobs > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs text-blue-500">
                        <Briefcase className="w-3 h-3" />
                        {candidate._count.jobs} vaga{candidate._count.jobs > 1 ? 's' : ''}
                      </span>
                    )}
                    <span
                      className="text-xs px-1.5 py-0.5 rounded-full"
                      style={{ backgroundColor: `${sourceColors[candidate.source]}15`, color: sourceColors[candidate.source] }}
                    >
                      {sourceLabels[candidate.source] || candidate.source}
                    </span>
                  </div>

                  {candidate.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {candidate.skills.slice(0, 5).map(skill => (
                        <span key={skill} className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                          {skill}
                        </span>
                      ))}
                      {candidate.skills.length > 5 && (
                        <span className="text-xs text-gray-400">+{candidate.skills.length - 5}</span>
                      )}
                    </div>
                  )}

                  {candidate.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {candidate.tags.map(tag => (
                        <span key={tag} className={`text-xs px-2 py-0.5 rounded-full ${getTagColor(tag)}`}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50"
          >
            Anterior
          </button>
          <span className="text-sm text-gray-500">
            {page} de {totalPages}
          </span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50"
          >
            Proximo
          </button>
        </div>
      )}

      {/* Detail Panel */}
      {selectedCandidate && (
        <DetailPanel
          candidate={selectedCandidate}
          onClose={() => setSelectedCandidate(null)}
          onTogglePool={() => toggleTalentPool(selectedCandidate)}
          onAddTag={tag => addTag(selectedCandidate, tag)}
          onRemoveTag={tag => removeTag(selectedCandidate, tag)}
          tagInput={tagInput}
          setTagInput={setTagInput}
          showTagSuggestions={showTagSuggestions}
          setShowTagSuggestions={setShowTagSuggestions}
        />
      )}
    </div>
  );
}

function DetailPanel({
  candidate,
  onClose,
  onTogglePool,
  onAddTag,
  onRemoveTag,
  tagInput,
  setTagInput,
  showTagSuggestions,
  setShowTagSuggestions,
}: {
  candidate: Candidate;
  onClose: () => void;
  onTogglePool: () => void;
  onAddTag: (tag: string) => void;
  onRemoveTag: (tag: string) => void;
  tagInput: string;
  setTagInput: (v: string) => void;
  showTagSuggestions: boolean;
  setShowTagSuggestions: (v: boolean) => void;
}) {
  const suggestions = TAG_SUGGESTIONS.filter(
    t => !candidate.tags.includes(t) && t.toLowerCase().includes(tagInput.toLowerCase()),
  );

  return (
    <div className="fixed inset-0 bg-black/40 flex justify-end z-50">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-100 p-5 flex items-center justify-between z-10">
          <h2 className="text-lg font-semibold text-gray-900">Detalhes do Candidato</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Profile */}
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full gradient-brand flex items-center justify-center">
              <span className="text-white text-xl font-semibold">{getInitials(candidate.name)}</span>
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-gray-900">{candidate.name}</h3>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-sm text-gray-500 flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" /> {candidate.email}
                </span>
              </div>
              {candidate.phone && (
                <span className="text-sm text-gray-500 flex items-center gap-1 mt-0.5">
                  <Phone className="w-3.5 h-3.5" /> {candidate.phone}
                </span>
              )}
            </div>
          </div>

          {/* Pool toggle */}
          <button
            onClick={onTogglePool}
            className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              candidate.talentPool
                ? 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                : 'bg-gray-50 text-gray-600 border border-gray-200 hover:bg-gray-100'
            }`}
          >
            {candidate.talentPool ? (
              <>
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                No Banco de Talentos
              </>
            ) : (
              <>
                <StarOff className="w-4 h-4" />
                Adicionar ao Banco de Talentos
              </>
            )}
          </button>

          {/* Info grid */}
          <div className="grid grid-cols-2 gap-3">
            {candidate.city && (
              <InfoItem icon={MapPin} label="Localizacao" value={`${candidate.city}${candidate.state ? `, ${candidate.state}` : ''}`} />
            )}
            {candidate.experienceYears != null && (
              <InfoItem icon={Clock} label="Experiencia" value={`${candidate.experienceYears} anos`} />
            )}
            {candidate.salaryExpectation != null && (
              <InfoItem icon={Briefcase} label="Pretensao" value={`R$ ${candidate.salaryExpectation.toLocaleString('pt-BR')}`} />
            )}
            {candidate.availabilityDate && (
              <InfoItem icon={Clock} label="Disponibilidade" value={candidate.availabilityDate} />
            )}
            <InfoItem icon={Tag} label="Fonte" value={sourceLabels[candidate.source] || candidate.source} />
            <InfoItem
              icon={Clock}
              label="Cadastrado em"
              value={new Date(candidate.createdAt).toLocaleDateString('pt-BR')}
            />
          </div>

          {candidate.linkedinUrl && (
            <a
              href={candidate.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700"
            >
              <ExternalLink className="w-4 h-4" /> Ver LinkedIn
            </a>
          )}

          {/* Skills */}
          {candidate.skills.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Skills</h4>
              <div className="flex flex-wrap gap-1.5">
                {candidate.skills.map(skill => (
                  <span key={skill} className="text-xs px-2.5 py-1 rounded-full bg-gray-100 text-gray-700">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Tags */}
          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2">Tags</h4>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {candidate.tags.map(tag => (
                <span key={tag} className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full ${getTagColor(tag)}`}>
                  {tag}
                  <button onClick={() => onRemoveTag(tag)} className="hover:opacity-70">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="relative">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={e => { setTagInput(e.target.value); setShowTagSuggestions(true); }}
                  onFocus={() => setShowTagSuggestions(true)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && tagInput.trim()) {
                      onAddTag(tagInput);
                    }
                  }}
                  placeholder="Adicionar tag..."
                  className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                <button
                  onClick={() => tagInput.trim() && onAddTag(tagInput)}
                  className="px-3 py-2 bg-brand-500 text-white rounded-lg text-sm hover:bg-brand-600 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {showTagSuggestions && suggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-20 max-h-32 overflow-y-auto">
                  {suggestions.slice(0, 6).map(tag => (
                    <button
                      key={tag}
                      onClick={() => onAddTag(tag)}
                      className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          {candidate.notes && (
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Observacoes</h4>
              <p className="text-sm text-gray-600 bg-gray-50 rounded-xl p-3">{candidate.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function InfoItem({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="bg-gray-50 rounded-xl p-3">
      <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-1">
        <Icon className="w-3 h-3" />
        {label}
      </div>
      <p className="text-sm font-medium text-gray-700">{value}</p>
    </div>
  );
}
