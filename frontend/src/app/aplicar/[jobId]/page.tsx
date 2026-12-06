'use client';

import { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import {
  MapPin,
  Briefcase,
  Clock,
  Building2,
  Users,
  DollarSign,
  Calendar,
  Send,
  CheckCircle2,
  AlertCircle,
  Linkedin,
  Globe,
  Phone,
  Mail,
  User,
  FileText,
} from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface Job {
  id: string;
  title: string;
  description: string;
  requirements: string;
  responsibilities?: string;
  location?: string;
  workMode?: string;
  workSchedule?: string;
  workShift?: string;
  salaryMin?: number;
  salaryMax?: number;
  contractType: string;
  department?: string;
  numberOfPositions: number;
  createdAt: string;
}

interface Organization {
  id: string;
  name: string;
  slug: string;
  logo?: string;
}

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

const sourceLabels: Record<string, { name: string; color: string }> = {
  linkedin: { name: 'LinkedIn', color: '#0A66C2' },
  infojobs: { name: 'Infojobs', color: '#FF6600' },
  indeed: { name: 'Indeed', color: '#2164F3' },
  catho: { name: 'Catho', color: '#7C3AED' },
  glassdoor: { name: 'Glassdoor', color: '#0CAA41' },
  website: { name: 'Website', color: '#E8613C' },
};

function formatSalary(min?: number, max?: number) {
  if (!min && !max) return null;
  const fmt = (v: number) => `R$ ${v.toLocaleString('pt-BR')}`;
  if (min && max) return `${fmt(min)} - ${fmt(max)}`;
  if (min) return `A partir de ${fmt(min)}`;
  return `Ate ${fmt(max!)}`;
}

export default function ExternalApplyPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const jobId = params.jobId as string;
  const source = searchParams.get('source') || 'website';
  const sourceInfo = sourceLabels[source] || sourceLabels.website;

  const [org, setOrg] = useState<Organization | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [step, setStep] = useState(1);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    whatsapp: '',
    linkedinUrl: '',
    city: '',
    state: '',
    skills: '',
    experienceYears: '',
    salaryExpectation: '',
    coverLetter: '',
  });

  useEffect(() => {
    axios
      .get(`${API}/careers/jobs/${jobId}`)
      .then((res) => {
        setOrg(res.data.organization);
        setJob(res.data.job);
      })
      .catch((err) => {
        setError(
          err.response?.status === 404
            ? 'Vaga nao encontrada ou encerrada'
            : 'Erro ao carregar vaga',
        );
      })
      .finally(() => setLoading(false));
  }, [jobId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError('');

    try {
      const payload: Record<string, any> = {
        name: form.name,
        email: form.email,
        source,
      };
      if (form.phone) payload.phone = form.phone;
      if (form.whatsapp) payload.whatsapp = form.whatsapp;
      if (form.linkedinUrl) payload.linkedinUrl = form.linkedinUrl;
      if (form.city) payload.city = form.city;
      if (form.state) payload.state = form.state;
      if (form.skills)
        payload.skills = form.skills
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean);
      if (form.experienceYears)
        payload.experienceYears = parseInt(form.experienceYears);
      if (form.salaryExpectation)
        payload.salaryExpectation = parseFloat(form.salaryExpectation);
      if (form.coverLetter) payload.coverLetter = form.coverLetter;

      await axios.post(`${API}/careers/jobs/${jobId}/apply`, payload);
      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(
        err.response?.data?.message || 'Erro ao enviar candidatura',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#E8613C]" />
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 rounded-2xl bg-gray-100 flex items-center justify-center mx-auto mb-6">
            <Briefcase className="w-10 h-10 text-gray-300" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            {error || 'Vaga nao encontrada'}
          </h1>
          <p className="text-gray-500 text-sm">
            Esta vaga pode ter sido encerrada ou o link esta incorreto.
          </p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-6">
        <div className="text-center max-w-lg mx-auto">
          <div className="w-24 h-24 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-12 h-12 text-green-500" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-3">
            Candidatura enviada!
          </h1>
          <p className="text-gray-500 mb-2">
            Sua candidatura para <strong className="text-gray-900">{job.title}</strong> em{' '}
            <strong className="text-gray-900">{org?.name}</strong> foi recebida com sucesso.
          </p>
          <p className="text-sm text-gray-400 mb-8">
            Nossa equipe analisara seu perfil e entraremos em contato em breve.
          </p>
          {org && (
            <Link
              href={`/carreiras/${org.slug}`}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#E8613C] text-white rounded-xl font-medium hover:bg-[#D44E2C] transition-colors text-sm"
            >
              <Briefcase className="w-4 h-4" />
              Ver outras vagas em {org.name}
            </Link>
          )}
        </div>
      </div>
    );
  }

  const salary = formatSalary(job.salaryMin, job.salaryMax);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E8613C] to-[#D44E2C] flex items-center justify-center">
              <span className="text-white font-bold text-lg">R</span>
            </div>
            <div>
              <p className="font-semibold text-gray-900 text-sm">{org?.name}</p>
              <p className="text-xs text-gray-400">Powered by Recruta</p>
            </div>
          </div>
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium"
            style={{
              backgroundColor: `${sourceInfo.color}15`,
              color: sourceInfo.color,
            }}
          >
            {source === 'linkedin' ? (
              <Linkedin className="w-3.5 h-3.5" />
            ) : (
              <Globe className="w-3.5 h-3.5" />
            )}
            via {sourceInfo.name}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex gap-8 flex-col lg:flex-row">
          {/* Job Details */}
          <div className="flex-1 min-w-0">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              {/* Job header */}
              <div className="p-8 border-b border-gray-50">
                <h1 className="text-2xl font-bold text-gray-900 mb-3">{job.title}</h1>
                <div className="flex flex-wrap gap-2">
                  {job.department && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-50 text-sm text-gray-600">
                      <Building2 className="w-3.5 h-3.5" />
                      {job.department}
                    </span>
                  )}
                  {job.location && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-50 text-sm text-gray-600">
                      <MapPin className="w-3.5 h-3.5" />
                      {job.location}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-50 text-sm text-gray-600">
                    <Briefcase className="w-3.5 h-3.5" />
                    {contractLabels[job.contractType] || job.contractType}
                  </span>
                  {job.workMode && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-sm text-blue-600 font-medium">
                      {workModeLabels[job.workMode] || job.workMode}
                    </span>
                  )}
                </div>
              </div>

              {/* Quick info */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-gray-100">
                {salary && (
                  <div className="bg-white p-4 text-center">
                    <DollarSign className="w-5 h-5 text-green-500 mx-auto mb-1" />
                    <p className="text-xs text-gray-500">Salario</p>
                    <p className="text-sm font-semibold text-gray-900">{salary}</p>
                  </div>
                )}
                {job.numberOfPositions > 1 && (
                  <div className="bg-white p-4 text-center">
                    <Users className="w-5 h-5 text-purple-500 mx-auto mb-1" />
                    <p className="text-xs text-gray-500">Posicoes</p>
                    <p className="text-sm font-semibold text-gray-900">
                      {job.numberOfPositions}
                    </p>
                  </div>
                )}
                {job.workSchedule && (
                  <div className="bg-white p-4 text-center">
                    <Calendar className="w-5 h-5 text-amber-500 mx-auto mb-1" />
                    <p className="text-xs text-gray-500">Escala</p>
                    <p className="text-sm font-semibold text-gray-900">
                      {job.workSchedule}
                    </p>
                  </div>
                )}
                {job.workShift && (
                  <div className="bg-white p-4 text-center">
                    <Clock className="w-5 h-5 text-cyan-500 mx-auto mb-1" />
                    <p className="text-xs text-gray-500">Turno</p>
                    <p className="text-sm font-semibold text-gray-900">
                      {job.workShift}
                    </p>
                  </div>
                )}
              </div>

              {/* Content */}
              <div className="p-8 space-y-6">
                <section>
                  <h2 className="text-lg font-semibold text-gray-900 mb-3">
                    Descricao da Vaga
                  </h2>
                  <div className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                    {job.description}
                  </div>
                </section>

                <section>
                  <h2 className="text-lg font-semibold text-gray-900 mb-3">
                    Requisitos
                  </h2>
                  <div className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                    {job.requirements}
                  </div>
                </section>

                {job.responsibilities && (
                  <section>
                    <h2 className="text-lg font-semibold text-gray-900 mb-3">
                      Responsabilidades
                    </h2>
                    <div className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                      {job.responsibilities}
                    </div>
                  </section>
                )}
              </div>
            </div>
          </div>

          {/* Application Form */}
          <div className="w-full lg:w-[420px] shrink-0">
            <div className="sticky top-6">
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                {/* Form header */}
                <div className="bg-gradient-to-r from-[#E8613C] to-[#D44E2C] p-6 text-white">
                  <h2 className="text-lg font-bold">Candidate-se agora</h2>
                  <p className="text-white/80 text-sm mt-1">
                    Preencha seus dados para se candidatar a esta vaga
                  </p>
                </div>

                {/* Step indicator */}
                <div className="px-6 py-3 bg-gray-50 border-b border-gray-100 flex items-center gap-3">
                  <button
                    onClick={() => setStep(1)}
                    className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full transition-colors ${
                      step === 1
                        ? 'bg-[#E8613C] text-white'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    <User className="w-3 h-3" />
                    Dados Pessoais
                  </button>
                  <div className="w-6 h-px bg-gray-300" />
                  <button
                    onClick={() => step >= 2 && setStep(2)}
                    className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full transition-colors ${
                      step === 2
                        ? 'bg-[#E8613C] text-white'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    <FileText className="w-3 h-3" />
                    Profissional
                  </button>
                </div>

                {submitError && (
                  <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 border border-red-100 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                    <p className="text-sm text-red-600">{submitError}</p>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="p-6">
                  {step === 1 && (
                    <div className="space-y-4">
                      <div>
                        <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 mb-1.5">
                          <User className="w-3 h-3" />
                          Nome completo *
                        </label>
                        <input
                          type="text"
                          required
                          value={form.name}
                          onChange={(e) => updateField('name', e.target.value)}
                          placeholder="Seu nome completo"
                          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] transition-all"
                        />
                      </div>
                      <div>
                        <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 mb-1.5">
                          <Mail className="w-3 h-3" />
                          Email *
                        </label>
                        <input
                          type="email"
                          required
                          value={form.email}
                          onChange={(e) => updateField('email', e.target.value)}
                          placeholder="seu@email.com"
                          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] transition-all"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 mb-1.5">
                            <Phone className="w-3 h-3" />
                            Telefone
                          </label>
                          <input
                            type="tel"
                            value={form.phone}
                            onChange={(e) => updateField('phone', e.target.value)}
                            placeholder="(11) 99999-0000"
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] transition-all"
                          />
                        </div>
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 mb-1.5">
                            <Phone className="w-3 h-3" />
                            WhatsApp
                          </label>
                          <input
                            type="tel"
                            value={form.whatsapp}
                            onChange={(e) => updateField('whatsapp', e.target.value)}
                            placeholder="(11) 99999-0000"
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] transition-all"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 mb-1.5">
                          <Linkedin className="w-3 h-3" />
                          LinkedIn
                        </label>
                        <input
                          type="url"
                          value={form.linkedinUrl}
                          onChange={(e) => updateField('linkedinUrl', e.target.value)}
                          placeholder="https://linkedin.com/in/seu-perfil"
                          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] transition-all"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-gray-600 mb-1.5 block">
                            Cidade
                          </label>
                          <input
                            type="text"
                            value={form.city}
                            onChange={(e) => updateField('city', e.target.value)}
                            placeholder="Sao Paulo"
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] transition-all"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-medium text-gray-600 mb-1.5 block">
                            Estado
                          </label>
                          <input
                            type="text"
                            value={form.state}
                            onChange={(e) => updateField('state', e.target.value)}
                            placeholder="SP"
                            maxLength={2}
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] transition-all"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!form.name || !form.email) return;
                          setStep(2);
                        }}
                        className="w-full py-3.5 bg-[#E8613C] text-white rounded-xl font-medium hover:bg-[#D44E2C] transition-colors text-sm"
                      >
                        Continuar
                      </button>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-4">
                      <div>
                        <label className="text-xs font-medium text-gray-600 mb-1.5 block">
                          Habilidades (separadas por virgula)
                        </label>
                        <input
                          type="text"
                          value={form.skills}
                          onChange={(e) => updateField('skills', e.target.value)}
                          placeholder="React, Node.js, Python, SQL"
                          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] transition-all"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-gray-600 mb-1.5 block">
                            Anos de experiencia
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={form.experienceYears}
                            onChange={(e) =>
                              updateField('experienceYears', e.target.value)
                            }
                            placeholder="5"
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] transition-all"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-medium text-gray-600 mb-1.5 block">
                            Pretensao salarial (R$)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={form.salaryExpectation}
                            onChange={(e) =>
                              updateField('salaryExpectation', e.target.value)
                            }
                            placeholder="8000"
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] transition-all"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-medium text-gray-600 mb-1.5 block">
                          Por que voce se interessa por esta vaga?
                        </label>
                        <textarea
                          rows={4}
                          value={form.coverLetter}
                          onChange={(e) =>
                            updateField('coverLetter', e.target.value)
                          }
                          placeholder="Conte um pouco sobre voce, sua experiencia e por que esta vaga te interessa..."
                          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] transition-all resize-none"
                        />
                      </div>
                      <div className="flex gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="flex-1 py-3.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
                        >
                          Voltar
                        </button>
                        <button
                          type="submit"
                          disabled={submitting}
                          className="flex-[2] flex items-center justify-center gap-2 py-3.5 bg-[#E8613C] text-white rounded-xl font-medium hover:bg-[#D44E2C] transition-colors text-sm disabled:opacity-50"
                        >
                          {submitting ? (
                            <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-white" />
                          ) : (
                            <>
                              <Send className="w-4 h-4" />
                              Enviar Candidatura
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </form>

                {/* Trust badges */}
                <div className="px-6 pb-6">
                  <div className="rounded-xl bg-gray-50 p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                      <p className="text-xs font-medium text-gray-700">
                        Seus dados estao seguros
                      </p>
                    </div>
                    <p className="text-[11px] text-gray-500 leading-relaxed">
                      Suas informacoes serao utilizadas exclusivamente para o processo
                      seletivo desta vaga e armazenadas de forma segura pela{' '}
                      {org?.name}.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-8 mt-12">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between">
          <p className="text-xs text-gray-400">
            Plataforma de recrutamento powered by{' '}
            <span className="font-medium text-[#E8613C]">Recruta</span>
          </p>
          {org && (
            <Link
              href={`/carreiras/${org.slug}`}
              className="text-xs text-gray-400 hover:text-[#E8613C] transition-colors"
            >
              Ver todas as vagas de {org.name}
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
}
