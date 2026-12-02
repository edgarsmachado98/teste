'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface OpenJob {
  id: string;
  title: string;
  department: string | null;
  location: string | null;
  workMode: string | null;
  workSchedule: string | null;
  workShift: string | null;
  contractType: string;
}

interface FormData {
  name: string;
  email: string;
  phone: string;
  whatsapp: string;
  birthDate: string;
  cpf: string;
  gender: string;
  city: string;
  state: string;
  zipCode: string;
  address: string;
  linkedinUrl: string;
  portfolioUrl: string;
  coverLetter: string;
  skills: string;
  experienceYears: string;
  salaryExpectation: string;
  availabilityDate: string;
  isPCD: boolean;
  pcdDescription: string;
  hasOwnVehicle: boolean;
  driverLicense: string;
  availableForTravel: boolean;
  referralName: string;
  referralContact: string;
  jobId: string;
  // Education entries
  educationDegree: string;
  educationInstitution: string;
  educationYear: string;
  educationStatus: string;
  // Experience entries
  expTitle: string;
  expCompany: string;
  expStartDate: string;
  expEndDate: string;
  expDescription: string;
  // Languages
  langLanguage: string;
  langLevel: string;
}

const STATES = [
  'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG',
  'PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO',
];

export default function PreRegistrationPage() {
  const params = useParams();
  const token = params.token as string;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [orgLogo, setOrgLogo] = useState('');
  const [openJobs, setOpenJobs] = useState<OpenJob[]>([]);
  const [step, setStep] = useState(1);
  const [education, setEducation] = useState<{ degree: string; institution: string; year: string; status: string }[]>([]);
  const [experience, setExperience] = useState<{ title: string; company: string; startDate: string; endDate: string; description: string }[]>([]);
  const [languages, setLanguages] = useState<{ language: string; level: string }[]>([]);
  const [jobFilter, setJobFilter] = useState('');

  const [form, setForm] = useState<FormData>({
    name: '', email: '', phone: '', whatsapp: '', birthDate: '', cpf: '',
    gender: '', city: '', state: '', zipCode: '', address: '',
    linkedinUrl: '', portfolioUrl: '', coverLetter: '', skills: '',
    experienceYears: '', salaryExpectation: '', availabilityDate: '',
    isPCD: false, pcdDescription: '', hasOwnVehicle: false,
    driverLicense: '', availableForTravel: false,
    referralName: '', referralContact: '', jobId: '',
    educationDegree: '', educationInstitution: '', educationYear: '', educationStatus: '',
    expTitle: '', expCompany: '', expStartDate: '', expEndDate: '', expDescription: '',
    langLanguage: '', langLevel: '',
  });

  useEffect(() => {
    loadFormData();
  }, [token]);

  async function loadFormData() {
    try {
      const res = await axios.get(`${API_URL}/pre-registration/${token}`);
      const data = res.data;
      setOrgName(data.preRegistration.organizationName);
      setOrgLogo(data.preRegistration.organizationLogo || '');
      setOpenJobs(data.openJobs);
      setForm(prev => ({
        ...prev,
        name: data.preRegistration.senderName || '',
        email: data.preRegistration.senderEmail || '',
      }));
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Link invalido ou expirado';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const target = e.target;
    const name = target.name;
    if (target instanceof HTMLInputElement && target.type === 'checkbox') {
      setForm(prev => ({ ...prev, [name]: target.checked }));
    } else {
      setForm(prev => ({ ...prev, [name]: target.value }));
    }
  }

  function addEducation() {
    if (!form.educationDegree || !form.educationInstitution) return;
    setEducation(prev => [...prev, {
      degree: form.educationDegree, institution: form.educationInstitution,
      year: form.educationYear, status: form.educationStatus,
    }]);
    setForm(prev => ({ ...prev, educationDegree: '', educationInstitution: '', educationYear: '', educationStatus: '' }));
  }

  function removeEducation(i: number) {
    setEducation(prev => prev.filter((_, idx) => idx !== i));
  }

  function addExperience() {
    if (!form.expTitle || !form.expCompany) return;
    setExperience(prev => [...prev, {
      title: form.expTitle, company: form.expCompany,
      startDate: form.expStartDate, endDate: form.expEndDate,
      description: form.expDescription,
    }]);
    setForm(prev => ({ ...prev, expTitle: '', expCompany: '', expStartDate: '', expEndDate: '', expDescription: '' }));
  }

  function removeExperience(i: number) {
    setExperience(prev => prev.filter((_, idx) => idx !== i));
  }

  function addLanguage() {
    if (!form.langLanguage || !form.langLevel) return;
    setLanguages(prev => [...prev, { language: form.langLanguage, level: form.langLevel }]);
    setForm(prev => ({ ...prev, langLanguage: '', langLevel: '' }));
  }

  function removeLanguage(i: number) {
    setLanguages(prev => prev.filter((_, idx) => idx !== i));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.email) {
      setError('Nome e email sao obrigatorios');
      return;
    }
    setSubmitting(true);
    setError('');

    try {
      const payload: any = {
        name: form.name,
        email: form.email,
      };
      if (form.phone) payload.phone = form.phone;
      if (form.whatsapp) payload.whatsapp = form.whatsapp;
      if (form.birthDate) payload.birthDate = form.birthDate;
      if (form.cpf) payload.cpf = form.cpf;
      if (form.gender) payload.gender = form.gender;
      if (form.city) payload.city = form.city;
      if (form.state) payload.state = form.state;
      if (form.zipCode) payload.zipCode = form.zipCode;
      if (form.address) payload.address = form.address;
      if (form.linkedinUrl) payload.linkedinUrl = form.linkedinUrl;
      if (form.portfolioUrl) payload.portfolioUrl = form.portfolioUrl;
      if (form.coverLetter) payload.coverLetter = form.coverLetter;
      if (form.skills) payload.skills = form.skills.split(',').map(s => s.trim()).filter(Boolean);
      if (form.experienceYears) payload.experienceYears = Number(form.experienceYears);
      if (form.salaryExpectation) payload.salaryExpectation = Number(form.salaryExpectation);
      if (form.availabilityDate) payload.availabilityDate = form.availabilityDate;
      payload.isPCD = form.isPCD;
      if (form.pcdDescription) payload.pcdDescription = form.pcdDescription;
      payload.hasOwnVehicle = form.hasOwnVehicle;
      if (form.driverLicense) payload.driverLicense = form.driverLicense;
      payload.availableForTravel = form.availableForTravel;
      if (form.referralName) payload.referralName = form.referralName;
      if (form.referralContact) payload.referralContact = form.referralContact;
      if (form.jobId) payload.jobId = form.jobId;
      if (education.length > 0) payload.education = education;
      if (experience.length > 0) payload.experience = experience;
      if (languages.length > 0) payload.languages = languages;

      await axios.post(`${API_URL}/pre-registration/${token}`, payload);
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erro ao enviar pre-cadastro');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredJobs = openJobs.filter(j => {
    if (!jobFilter) return true;
    const f = jobFilter.toLowerCase();
    return (
      j.title.toLowerCase().includes(f) ||
      (j.location && j.location.toLowerCase().includes(f)) ||
      (j.department && j.department.toLowerCase().includes(f))
    );
  });

  const totalSteps = 5;

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-50 flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-12 h-12 rounded-full bg-brand-100 mx-auto mb-4" />
          <p className="text-gray-500">Carregando formulario...</p>
        </div>
      </div>
    );
  }

  if (error && !form.name) {
    return (
      <div className="min-h-screen bg-surface-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-warm-lg p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-danger-50 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-danger-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Link Invalido</h2>
          <p className="text-gray-500">{error}</p>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-surface-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-warm-lg p-8 max-w-md w-full text-center animate-fade-in">
          <div className="w-16 h-16 rounded-full bg-success-50 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-success-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Cadastro Realizado!</h2>
          <p className="text-gray-500 mb-2">
            Obrigado, <strong>{form.name}</strong>! Seu pre-cadastro na <strong>{orgName}</strong> foi enviado com sucesso.
          </p>
          <p className="text-sm text-gray-400">
            Nossa equipe de RH entrara em contato em breve. Fique atento ao seu email e WhatsApp.
          </p>
        </div>
      </div>
    );
  }

  const inputClass = 'w-full px-3 py-2.5 rounded-lg border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-colors';
  const labelClass = 'block text-sm font-medium text-gray-700 mb-1';
  const sectionTitle = 'text-base font-semibold text-gray-900 mb-4 flex items-center gap-2';

  return (
    <div className="min-h-screen bg-surface-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-brand-500 to-brand-600 text-white">
        <div className="max-w-3xl mx-auto px-4 py-8 text-center">
          {orgLogo ? (
            <img src={orgLogo} alt={orgName} className="h-12 mx-auto mb-3 rounded-lg" />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center mx-auto mb-3">
              <span className="text-2xl font-bold">{orgName.charAt(0)}</span>
            </div>
          )}
          <h1 className="text-2xl font-bold mb-1">{orgName}</h1>
          <p className="text-white/80 text-sm">Formulario de Pre-Cadastro</p>
        </div>
      </div>

      {/* Progress */}
      <div className="max-w-3xl mx-auto px-4 -mt-4">
        <div className="bg-white rounded-xl shadow-warm p-4">
          <div className="flex items-center justify-between mb-2">
            {[
              { n: 1, label: 'Dados Pessoais' },
              { n: 2, label: 'Vaga Pretendida' },
              { n: 3, label: 'Formacao' },
              { n: 4, label: 'Experiencia' },
              { n: 5, label: 'Complementar' },
            ].map(s => (
              <button
                key={s.n}
                onClick={() => setStep(s.n)}
                className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${
                  step === s.n ? 'text-brand-500' : step > s.n ? 'text-success-500' : 'text-gray-400'
                }`}
              >
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  step === s.n ? 'bg-brand-500 text-white' : step > s.n ? 'bg-success-500 text-white' : 'bg-gray-100 text-gray-400'
                }`}>
                  {step > s.n ? '✓' : s.n}
                </span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            ))}
          </div>
          <div className="w-full bg-gray-100 rounded-full h-1.5">
            <div
              className="bg-brand-500 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${(step / totalSteps) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto px-4 py-6">
        {error && (
          <div className="mb-4 p-3 bg-danger-50 text-danger-600 rounded-lg text-sm">{error}</div>
        )}

        {/* Step 1: Dados Pessoais */}
        {step === 1 && (
          <div className="bg-white rounded-xl shadow-warm p-6 animate-fade-in">
            <h2 className={sectionTitle}>
              <svg className="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
              Dados Pessoais
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className={labelClass}>Nome completo *</label>
                <input name="name" value={form.name} onChange={handleChange} className={inputClass} placeholder="Seu nome completo" required />
              </div>
              <div>
                <label className={labelClass}>Email *</label>
                <input name="email" type="email" value={form.email} onChange={handleChange} className={inputClass} placeholder="seu@email.com" required />
              </div>
              <div>
                <label className={labelClass}>Telefone</label>
                <input name="phone" value={form.phone} onChange={handleChange} className={inputClass} placeholder="(11) 98765-4321" />
              </div>
              <div>
                <label className={labelClass}>WhatsApp</label>
                <input name="whatsapp" value={form.whatsapp} onChange={handleChange} className={inputClass} placeholder="(11) 98765-4321" />
              </div>
              <div>
                <label className={labelClass}>Data de Nascimento</label>
                <input name="birthDate" type="date" value={form.birthDate} onChange={handleChange} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>CPF</label>
                <input name="cpf" value={form.cpf} onChange={handleChange} className={inputClass} placeholder="000.000.000-00" />
              </div>
              <div>
                <label className={labelClass}>Genero</label>
                <select name="gender" value={form.gender} onChange={handleChange} className={inputClass}>
                  <option value="">Selecione</option>
                  <option value="masculino">Masculino</option>
                  <option value="feminino">Feminino</option>
                  <option value="outro">Outro</option>
                  <option value="prefiro_nao_informar">Prefiro nao informar</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Endereco</label>
                <input name="address" value={form.address} onChange={handleChange} className={inputClass} placeholder="Rua, numero, complemento" />
              </div>
              <div>
                <label className={labelClass}>Cidade</label>
                <input name="city" value={form.city} onChange={handleChange} className={inputClass} placeholder="Sua cidade" />
              </div>
              <div>
                <label className={labelClass}>Estado</label>
                <select name="state" value={form.state} onChange={handleChange} className={inputClass}>
                  <option value="">Selecione</option>
                  {STATES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className={labelClass}>CEP</label>
                <input name="zipCode" value={form.zipCode} onChange={handleChange} className={inputClass} placeholder="00000-000" />
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Vaga Pretendida */}
        {step === 2 && (
          <div className="bg-white rounded-xl shadow-warm p-6 animate-fade-in">
            <h2 className={sectionTitle}>
              <svg className="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
              Vaga Pretendida
            </h2>
            {openJobs.length > 0 ? (
              <>
                <div className="mb-4">
                  <input
                    value={jobFilter}
                    onChange={e => setJobFilter(e.target.value)}
                    className={inputClass}
                    placeholder="Filtrar por titulo, cidade ou departamento..."
                  />
                </div>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {filteredJobs.map(job => (
                    <label
                      key={job.id}
                      className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                        form.jobId === job.id
                          ? 'border-brand-500 bg-brand-50'
                          : 'border-gray-100 hover:border-gray-200 bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name="jobId"
                        value={job.id}
                        checked={form.jobId === job.id}
                        onChange={handleChange}
                        className="mt-1 accent-brand-500"
                      />
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{job.title}</p>
                        <div className="flex flex-wrap gap-2 mt-1.5">
                          {job.location && (
                            <span className="inline-flex items-center gap-1 text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                              {job.location}
                            </span>
                          )}
                          {job.department && (
                            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{job.department}</span>
                          )}
                          <span className="text-xs bg-brand-50 text-brand-600 px-2 py-0.5 rounded-full">{job.contractType}</span>
                          {job.workMode && (
                            <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">
                              {job.workMode === 'remoto' ? 'Remoto' : job.workMode === 'hibrido' ? 'Hibrido' : 'Presencial'}
                            </span>
                          )}
                          {job.workSchedule && (
                            <span className="text-xs bg-purple-50 text-purple-600 px-2 py-0.5 rounded-full">{job.workSchedule}</span>
                          )}
                          {job.workShift && (
                            <span className="text-xs bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full">
                              {job.workShift === 'manha' ? 'Manha' : job.workShift === 'tarde' ? 'Tarde' : job.workShift === 'noite' ? 'Noite' : job.workShift === 'integral' ? 'Integral' : 'Alternado'}
                            </span>
                          )}
                        </div>
                      </div>
                    </label>
                  ))}
                  {filteredJobs.length === 0 && (
                    <p className="text-gray-400 text-sm text-center py-4">Nenhuma vaga encontrada com esse filtro</p>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center py-8 text-gray-400">
                <p>Nenhuma vaga aberta no momento.</p>
                <p className="text-sm mt-1">Seu curriculo ficara em nosso banco de talentos.</p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 pt-6 border-t border-gray-100">
              <div>
                <label className={labelClass}>Pretensao Salarial (R$)</label>
                <input name="salaryExpectation" type="number" value={form.salaryExpectation} onChange={handleChange} className={inputClass} placeholder="Ex: 5000" />
              </div>
              <div>
                <label className={labelClass}>Disponibilidade para Inicio</label>
                <select name="availabilityDate" value={form.availabilityDate} onChange={handleChange} className={inputClass}>
                  <option value="">Selecione</option>
                  <option value="imediata">Imediata</option>
                  <option value="15dias">15 dias</option>
                  <option value="30dias">30 dias</option>
                  <option value="60dias">60 dias</option>
                  <option value="90dias">90 dias ou mais</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Formacao */}
        {step === 3 && (
          <div className="bg-white rounded-xl shadow-warm p-6 animate-fade-in">
            <h2 className={sectionTitle}>
              <svg className="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 14l9-5-9-5-9 5 9 5z" /><path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" /></svg>
              Formacao Academica
            </h2>

            {education.length > 0 && (
              <div className="space-y-2 mb-4">
                {education.map((ed, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-surface-50 rounded-lg">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{ed.degree}</p>
                      <p className="text-xs text-gray-500">{ed.institution} {ed.year && `- ${ed.year}`} {ed.status && `(${ed.status})`}</p>
                    </div>
                    <button type="button" onClick={() => removeEducation(i)} className="text-danger-500 hover:text-danger-600 text-sm">Remover</button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 bg-surface-50 rounded-lg">
              <div>
                <label className={labelClass}>Curso / Grau</label>
                <select name="educationDegree" value={form.educationDegree} onChange={handleChange} className={inputClass}>
                  <option value="">Selecione</option>
                  <option value="Ensino Fundamental">Ensino Fundamental</option>
                  <option value="Ensino Medio">Ensino Medio</option>
                  <option value="Tecnico">Tecnico</option>
                  <option value="Tecnologico">Tecnologico</option>
                  <option value="Graduacao">Graduacao</option>
                  <option value="Pos-Graduacao">Pos-Graduacao</option>
                  <option value="MBA">MBA</option>
                  <option value="Mestrado">Mestrado</option>
                  <option value="Doutorado">Doutorado</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Instituicao</label>
                <input name="educationInstitution" value={form.educationInstitution} onChange={handleChange} className={inputClass} placeholder="Nome da instituicao" />
              </div>
              <div>
                <label className={labelClass}>Ano de Conclusao</label>
                <input name="educationYear" value={form.educationYear} onChange={handleChange} className={inputClass} placeholder="2024" />
              </div>
              <div>
                <label className={labelClass}>Situacao</label>
                <select name="educationStatus" value={form.educationStatus} onChange={handleChange} className={inputClass}>
                  <option value="">Selecione</option>
                  <option value="Concluido">Concluido</option>
                  <option value="Cursando">Cursando</option>
                  <option value="Trancado">Trancado</option>
                  <option value="Incompleto">Incompleto</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <button type="button" onClick={addEducation} className="w-full py-2 text-sm font-medium text-brand-500 border border-brand-200 rounded-lg hover:bg-brand-50 transition-colors">
                  + Adicionar Formacao
                </button>
              </div>
            </div>

            <h2 className={`${sectionTitle} mt-8`}>
              <svg className="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" /></svg>
              Idiomas
            </h2>

            {languages.length > 0 && (
              <div className="space-y-2 mb-4">
                {languages.map((lang, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-surface-50 rounded-lg">
                    <p className="text-sm"><span className="font-medium">{lang.language}</span> - {lang.level}</p>
                    <button type="button" onClick={() => removeLanguage(i)} className="text-danger-500 hover:text-danger-600 text-sm">Remover</button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 bg-surface-50 rounded-lg">
              <div>
                <label className={labelClass}>Idioma</label>
                <input name="langLanguage" value={form.langLanguage} onChange={handleChange} className={inputClass} placeholder="Ex: Ingles" />
              </div>
              <div>
                <label className={labelClass}>Nivel</label>
                <select name="langLevel" value={form.langLevel} onChange={handleChange} className={inputClass}>
                  <option value="">Selecione</option>
                  <option value="Basico">Basico</option>
                  <option value="Intermediario">Intermediario</option>
                  <option value="Avancado">Avancado</option>
                  <option value="Fluente">Fluente</option>
                  <option value="Nativo">Nativo</option>
                </select>
              </div>
              <div className="flex items-end">
                <button type="button" onClick={addLanguage} className="w-full py-2.5 text-sm font-medium text-brand-500 border border-brand-200 rounded-lg hover:bg-brand-50 transition-colors">
                  + Adicionar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 4: Experiencia Profissional */}
        {step === 4 && (
          <div className="bg-white rounded-xl shadow-warm p-6 animate-fade-in">
            <h2 className={sectionTitle}>
              <svg className="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
              Experiencia Profissional
            </h2>

            {experience.length > 0 && (
              <div className="space-y-2 mb-4">
                {experience.map((exp, i) => (
                  <div key={i} className="flex items-start justify-between p-3 bg-surface-50 rounded-lg">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{exp.title}</p>
                      <p className="text-xs text-gray-500">{exp.company} {exp.startDate && `| ${exp.startDate}`} {exp.endDate && `- ${exp.endDate}`}</p>
                      {exp.description && <p className="text-xs text-gray-400 mt-1">{exp.description}</p>}
                    </div>
                    <button type="button" onClick={() => removeExperience(i)} className="text-danger-500 hover:text-danger-600 text-sm shrink-0">Remover</button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 bg-surface-50 rounded-lg">
              <div>
                <label className={labelClass}>Cargo</label>
                <input name="expTitle" value={form.expTitle} onChange={handleChange} className={inputClass} placeholder="Ex: Analista de RH" />
              </div>
              <div>
                <label className={labelClass}>Empresa</label>
                <input name="expCompany" value={form.expCompany} onChange={handleChange} className={inputClass} placeholder="Nome da empresa" />
              </div>
              <div>
                <label className={labelClass}>Data Inicio</label>
                <input name="expStartDate" type="month" value={form.expStartDate} onChange={handleChange} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Data Fim</label>
                <input name="expEndDate" type="month" value={form.expEndDate} onChange={handleChange} className={inputClass} />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Descricao das Atividades</label>
                <textarea name="expDescription" value={form.expDescription} onChange={handleChange} className={inputClass} rows={2} placeholder="Descreva brevemente suas atividades" />
              </div>
              <div className="md:col-span-2">
                <button type="button" onClick={addExperience} className="w-full py-2 text-sm font-medium text-brand-500 border border-brand-200 rounded-lg hover:bg-brand-50 transition-colors">
                  + Adicionar Experiencia
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 pt-6 border-t border-gray-100">
              <div>
                <label className={labelClass}>Anos de Experiencia Total</label>
                <input name="experienceYears" type="number" value={form.experienceYears} onChange={handleChange} className={inputClass} placeholder="Ex: 5" min="0" />
              </div>
              <div>
                <label className={labelClass}>Habilidades / Competencias</label>
                <input name="skills" value={form.skills} onChange={handleChange} className={inputClass} placeholder="Ex: Excel, SAP, Lideranca (separar por virgula)" />
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Dados Complementares */}
        {step === 5 && (
          <div className="bg-white rounded-xl shadow-warm p-6 animate-fade-in">
            <h2 className={sectionTitle}>
              <svg className="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              Dados Complementares
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>LinkedIn</label>
                <input name="linkedinUrl" value={form.linkedinUrl} onChange={handleChange} className={inputClass} placeholder="https://linkedin.com/in/seu-perfil" />
              </div>
              <div>
                <label className={labelClass}>Portfolio / Website</label>
                <input name="portfolioUrl" value={form.portfolioUrl} onChange={handleChange} className={inputClass} placeholder="https://seu-site.com" />
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-gray-100">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Indicacao</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Nome de quem indicou</label>
                  <input name="referralName" value={form.referralName} onChange={handleChange} className={inputClass} placeholder="Nome completo" />
                </div>
                <div>
                  <label className={labelClass}>Contato de quem indicou</label>
                  <input name="referralContact" value={form.referralContact} onChange={handleChange} className={inputClass} placeholder="Telefone ou email" />
                </div>
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-gray-100">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Informacoes Adicionais</h3>
              <div className="space-y-4">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" name="isPCD" checked={form.isPCD} onChange={handleChange} className="w-4 h-4 rounded accent-brand-500" />
                  <span className="text-sm text-gray-700">Pessoa com Deficiencia (PCD)</span>
                </label>
                {form.isPCD && (
                  <div>
                    <label className={labelClass}>Descricao da Deficiencia</label>
                    <input name="pcdDescription" value={form.pcdDescription} onChange={handleChange} className={inputClass} placeholder="Tipo e descricao" />
                  </div>
                )}

                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" name="hasOwnVehicle" checked={form.hasOwnVehicle} onChange={handleChange} className="w-4 h-4 rounded accent-brand-500" />
                  <span className="text-sm text-gray-700">Possui veiculo proprio</span>
                </label>

                {form.hasOwnVehicle && (
                  <div>
                    <label className={labelClass}>Categoria CNH</label>
                    <select name="driverLicense" value={form.driverLicense} onChange={handleChange} className={inputClass}>
                      <option value="">Selecione</option>
                      <option value="A">A (Moto)</option>
                      <option value="B">B (Carro)</option>
                      <option value="AB">AB (Moto + Carro)</option>
                      <option value="C">C (Caminhao)</option>
                      <option value="D">D (Onibus)</option>
                      <option value="E">E (Carreta)</option>
                    </select>
                  </div>
                )}

                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" name="availableForTravel" checked={form.availableForTravel} onChange={handleChange} className="w-4 h-4 rounded accent-brand-500" />
                  <span className="text-sm text-gray-700">Disponibilidade para viagem</span>
                </label>
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-gray-100">
              <label className={labelClass}>Carta de Apresentacao (opcional)</label>
              <textarea name="coverLetter" value={form.coverLetter} onChange={handleChange} className={inputClass} rows={4} placeholder="Conte-nos um pouco sobre voce, suas motivacoes e por que gostaria de fazer parte da nossa equipe..." />
            </div>
          </div>
        )}

        {/* Navigation */}
        <div className="flex justify-between mt-6">
          {step > 1 ? (
            <button type="button" onClick={() => setStep(s => s - 1)}
              className="px-6 py-2.5 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
              Voltar
            </button>
          ) : <div />}

          {step < totalSteps ? (
            <button type="button" onClick={() => setStep(s => s + 1)}
              className="px-6 py-2.5 text-sm font-medium text-white bg-brand-500 rounded-lg hover:bg-brand-600 transition-colors">
              Proximo
            </button>
          ) : (
            <button type="submit" disabled={submitting}
              className="px-8 py-2.5 text-sm font-medium text-white bg-brand-500 rounded-lg hover:bg-brand-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2">
              {submitting ? (
                <>
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                  Enviando...
                </>
              ) : 'Enviar Cadastro'}
            </button>
          )}
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          Seus dados serao tratados de forma confidencial conforme a LGPD.
        </p>
      </form>
    </div>
  );
}
