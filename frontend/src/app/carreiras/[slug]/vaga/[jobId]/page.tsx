'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import {
  ArrowLeft,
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

function formatSalary(min?: number, max?: number) {
  if (!min && !max) return null;
  const fmt = (v: number) => `R$ ${v.toLocaleString('pt-BR')}`;
  if (min && max) return `${fmt(min)} - ${fmt(max)}`;
  if (min) return `A partir de ${fmt(min)}`;
  return `Ate ${fmt(max!)}`;
}

export default function JobDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;
  const jobId = params.jobId as string;

  const [org, setOrg] = useState<Organization | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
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
      .get(`${API}/careers/${slug}/jobs/${jobId}`)
      .then(res => {
        setOrg(res.data.organization);
        setJob(res.data.job);
      })
      .catch(err => {
        setError(err.response?.status === 404 ? 'Vaga nao encontrada' : 'Erro ao carregar vaga');
      })
      .finally(() => setLoading(false));
  }, [slug, jobId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError('');

    try {
      const payload: any = {
        name: form.name,
        email: form.email,
      };
      if (form.phone) payload.phone = form.phone;
      if (form.linkedinUrl) payload.linkedinUrl = form.linkedinUrl;
      if (form.city) payload.city = form.city;
      if (form.state) payload.state = form.state;
      if (form.skills) payload.skills = form.skills.split(',').map((s: string) => s.trim()).filter(Boolean);
      if (form.experienceYears) payload.experienceYears = parseInt(form.experienceYears);
      if (form.salaryExpectation) payload.salaryExpectation = parseFloat(form.salaryExpectation);
      if (form.coverLetter) payload.coverLetter = form.coverLetter;

      await axios.post(`${API}/careers/${slug}/jobs/${jobId}/apply`, payload);
      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(err.response?.data?.message || 'Erro ao enviar candidatura');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#E8613C]" />
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Briefcase className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">{error || 'Vaga nao encontrada'}</h1>
          <Link
            href={`/carreiras/${slug}`}
            className="text-[#E8613C] hover:underline text-sm mt-4 inline-block"
          >
            Voltar para vagas
          </Link>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto px-6">
          <div className="w-20 h-20 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-10 h-10 text-green-500" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Candidatura enviada!</h1>
          <p className="text-gray-500 mb-6">
            Sua candidatura para <strong>{job.title}</strong> em <strong>{org?.name}</strong> foi recebida com sucesso.
            Entraremos em contato em breve.
          </p>
          <Link
            href={`/carreiras/${slug}`}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#E8613C] text-white rounded-xl font-medium hover:bg-[#D44E2C] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Ver outras vagas
          </Link>
        </div>
      </div>
    );
  }

  const salary = formatSalary(job.salaryMin, job.salaryMax);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <header className="bg-white border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link
            href={`/carreiras/${slug}`}
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-[#E8613C] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {org?.name} - Todas as vagas
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">
        <div className="flex gap-8 flex-col lg:flex-row">
          {/* Job details */}
          <div className="flex-1 min-w-0">
            <div className="bg-white rounded-2xl border border-gray-100 p-8">
              <h1 className="text-2xl font-bold text-gray-900 mb-4">{job.title}</h1>

              <div className="flex flex-wrap gap-3 mb-6">
                {job.department && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-50 text-sm text-gray-600">
                    <Building2 className="w-3.5 h-3.5" />
                    {job.department}
                  </span>
                )}
                {job.location && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-50 text-sm text-gray-600">
                    <MapPin className="w-3.5 h-3.5" />
                    {job.location}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-50 text-sm text-gray-600">
                  <Briefcase className="w-3.5 h-3.5" />
                  {contractLabels[job.contractType] || job.contractType}
                </span>
                {job.workMode && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-sm text-blue-600 font-medium">
                    {workModeLabels[job.workMode] || job.workMode}
                  </span>
                )}
              </div>

              {/* Info cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
                {salary && (
                  <div className="rounded-xl bg-green-50 p-3">
                    <DollarSign className="w-4 h-4 text-green-500 mb-1" />
                    <p className="text-xs text-green-600 font-medium">{salary}</p>
                  </div>
                )}
                {job.numberOfPositions > 1 && (
                  <div className="rounded-xl bg-purple-50 p-3">
                    <Users className="w-4 h-4 text-purple-500 mb-1" />
                    <p className="text-xs text-purple-600 font-medium">{job.numberOfPositions} posicoes</p>
                  </div>
                )}
                {job.workSchedule && (
                  <div className="rounded-xl bg-amber-50 p-3">
                    <Calendar className="w-4 h-4 text-amber-500 mb-1" />
                    <p className="text-xs text-amber-600 font-medium">{job.workSchedule}</p>
                  </div>
                )}
                {job.workShift && (
                  <div className="rounded-xl bg-cyan-50 p-3">
                    <Clock className="w-4 h-4 text-cyan-500 mb-1" />
                    <p className="text-xs text-cyan-600 font-medium">Turno: {job.workShift}</p>
                  </div>
                )}
              </div>

              {/* Sections */}
              <div className="space-y-6">
                <section>
                  <h2 className="text-lg font-semibold text-gray-900 mb-3">Descricao da Vaga</h2>
                  <div className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                    {job.description}
                  </div>
                </section>

                <section>
                  <h2 className="text-lg font-semibold text-gray-900 mb-3">Requisitos</h2>
                  <div className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                    {job.requirements}
                  </div>
                </section>

                {job.responsibilities && (
                  <section>
                    <h2 className="text-lg font-semibold text-gray-900 mb-3">Responsabilidades</h2>
                    <div className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                      {job.responsibilities}
                    </div>
                  </section>
                )}
              </div>
            </div>
          </div>

          {/* Apply sidebar */}
          <div className="w-full lg:w-96 shrink-0">
            <div className="sticky top-6">
              {!showForm ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-6 text-center">
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Interessado nesta vaga?</h3>
                  <p className="text-sm text-gray-500 mb-6">
                    Envie sua candidatura e faca parte do nosso time.
                  </p>
                  <button
                    onClick={() => setShowForm(true)}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-[#E8613C] text-white rounded-xl font-medium hover:bg-[#D44E2C] transition-colors text-sm"
                  >
                    <Send className="w-4 h-4" />
                    Candidatar-se
                  </button>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-gray-100 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Sua Candidatura</h3>

                  {submitError && (
                    <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-100 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                      <p className="text-sm text-red-600">{submitError}</p>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="space-y-3">
                    <div>
                      <label className="text-xs font-medium text-gray-500 mb-1 block">Nome completo *</label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={e => setForm({ ...form, name: e.target.value })}
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-500 mb-1 block">Email *</label>
                      <input
                        type="email"
                        required
                        value={form.email}
                        onChange={e => setForm({ ...form, email: e.target.value })}
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-500 mb-1 block">Telefone</label>
                      <input
                        type="tel"
                        value={form.phone}
                        onChange={e => setForm({ ...form, phone: e.target.value })}
                        placeholder="(11) 99999-0000"
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-500 mb-1 block">LinkedIn</label>
                      <input
                        type="url"
                        value={form.linkedinUrl}
                        onChange={e => setForm({ ...form, linkedinUrl: e.target.value })}
                        placeholder="https://linkedin.com/in/seu-perfil"
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-gray-500 mb-1 block">Cidade</label>
                        <input
                          type="text"
                          value={form.city}
                          onChange={e => setForm({ ...form, city: e.target.value })}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-gray-500 mb-1 block">Estado</label>
                        <input
                          type="text"
                          value={form.state}
                          onChange={e => setForm({ ...form, state: e.target.value })}
                          placeholder="SP"
                          maxLength={2}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-500 mb-1 block">Skills (separadas por virgula)</label>
                      <input
                        type="text"
                        value={form.skills}
                        onChange={e => setForm({ ...form, skills: e.target.value })}
                        placeholder="React, Node.js, Python"
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-gray-500 mb-1 block">Anos de exp.</label>
                        <input
                          type="number"
                          min="0"
                          value={form.experienceYears}
                          onChange={e => setForm({ ...form, experienceYears: e.target.value })}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-gray-500 mb-1 block">Pretensao (R$)</label>
                        <input
                          type="number"
                          min="0"
                          value={form.salaryExpectation}
                          onChange={e => setForm({ ...form, salaryExpectation: e.target.value })}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-500 mb-1 block">Carta de apresentacao</label>
                      <textarea
                        rows={3}
                        value={form.coverLetter}
                        onChange={e => setForm({ ...form, coverLetter: e.target.value })}
                        placeholder="Conte um pouco sobre voce e por que quer esta vaga..."
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E8613C]/20 focus:border-[#E8613C] resize-none"
                      />
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowForm(false)}
                        className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50 transition-colors"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#E8613C] text-white rounded-xl text-sm font-medium hover:bg-[#D44E2C] transition-colors disabled:opacity-50"
                      >
                        {submitting ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-white" />
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            Enviar
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-gray-100 py-8 mt-12">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <p className="text-xs text-gray-400">
            Plataforma de recrutamento powered by <span className="font-medium text-[#E8613C]">Recruta</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
