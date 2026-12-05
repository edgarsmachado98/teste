'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import {
  Building2,
  Mail,
  FileText,
  Save,
  Users,
  UserPlus,
  Shield,
  Trash2,
  X,
  Inbox,
  RefreshCw,
  CheckCircle,
  Clock,
  Send,
  Eye,
} from 'lucide-react';

interface OrgData {
  id: string;
  name: string;
  slug: string;
  document: string | null;
  emailInbox: string | null;
  imapHost: string | null;
  imapPort: number | null;
  imapUser: string | null;
  imapPass: string | null;
  plan: string;
}

interface PreRegistration {
  id: string;
  token: string;
  senderEmail: string;
  senderName: string | null;
  status: string;
  createdAt: string;
  expiresAt: string;
  candidate: { id: string; name: string; email: string } | null;
}

interface UserData {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
}

export default function ConfiguracoesPage() {
  const [org, setOrg] = useState<OrgData | null>(null);
  const [users, setUsers] = useState<UserData[]>([]);
  const [preRegs, setPreRegs] = useState<PreRegistration[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'empresa' | 'usuarios' | 'email'>('empresa');
  const [success, setSuccess] = useState('');
  const [checkingInbox, setCheckingInbox] = useState(false);
  const [inboxResult, setInboxResult] = useState('');

  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [imapHost, setImapHost] = useState('');
  const [imapPort, setImapPort] = useState('993');
  const [imapUser, setImapUser] = useState('');
  const [imapPass, setImapPass] = useState('');

  const [showInvite, setShowInvite] = useState(false);
  const [inviteForm, setInviteForm] = useState({ name: '', email: '', password: '', role: 'RECRUITER' });
  const [inviteSaving, setInviteSaving] = useState(false);
  const [inviteError, setInviteError] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [orgRes, usersRes] = await Promise.all([
        api.get('/organizations/me'),
        api.get('/users'),
      ]);
      setOrg(orgRes.data);
      setUsers(usersRes.data);
      setFormName(orgRes.data.name);
      setFormEmail(orgRes.data.emailInbox || '');
      setImapHost(orgRes.data.imapHost || '');
      setImapPort(String(orgRes.data.imapPort || 993));
      setImapUser(orgRes.data.imapUser || '');
      setImapPass(orgRes.data.imapPass || '');
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function loadPreRegistrations() {
    try {
      const res = await api.get('/email-intake/pre-registrations');
      setPreRegs(res.data);
    } catch (err) {
      console.error(err);
    }
  }

  async function handleSaveEmail(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/organizations/me', {
        emailInbox: formEmail || undefined,
        imapHost: imapHost || undefined,
        imapPort: imapPort ? Number(imapPort) : undefined,
        imapUser: imapUser || undefined,
        imapPass: imapPass || undefined,
      });
      setSuccess('Configuracoes de email salvas!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleCheckInbox() {
    setCheckingInbox(true);
    setInboxResult('');
    try {
      const res = await api.post('/email-intake/check-inbox');
      setInboxResult(res.data.message);
      loadPreRegistrations();
    } catch (err: any) {
      setInboxResult(err.response?.data?.message || 'Erro ao verificar caixa de entrada');
    } finally {
      setCheckingInbox(false);
    }
  }

  async function handleManualIntake(email: string) {
    try {
      await api.post('/email-intake/process', { senderEmail: email });
      setSuccess('Pre-cadastro enviado!');
      setTimeout(() => setSuccess(''), 3000);
      loadPreRegistrations();
    } catch (err) {
      console.error(err);
    }
  }

  async function handleSaveOrg(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/organizations/me', {
        name: formName,
        emailInbox: formEmail || undefined,
      });
      setSuccess('Dados salvos com sucesso!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviteError('');
    setInviteSaving(true);
    try {
      await api.post('/users', inviteForm);
      setShowInvite(false);
      setInviteForm({ name: '', email: '', password: '', role: 'RECRUITER' });
      loadData();
    } catch (err: any) {
      setInviteError(
        err.response?.data?.message?.[0] ||
          err.response?.data?.message ||
          'Erro ao convidar membro',
      );
    } finally {
      setInviteSaving(false);
    }
  }

  const roleLabels: Record<string, string> = {
    ADMIN: 'Administrador',
    RECRUITER: 'Recrutador',
    MANAGER: 'Gestor',
    VIEWER: 'Visualizador',
  };

  const roleColors: Record<string, string> = {
    ADMIN: 'bg-brand-50 text-brand-700',
    RECRUITER: 'bg-purple-50 text-purple-700',
    MANAGER: 'bg-success-50 text-success-700',
    VIEWER: 'bg-surface-100 text-gray-600',
  };

  const planLabels: Record<string, string> = {
    STARTER: 'Starter',
    PROFESSIONAL: 'Professional',
    ENTERPRISE: 'Enterprise',
  };

  if (loading) {
    return (
      <div className="page-enter">
        <div className="mb-8">
          <div className="h-8 w-48 bg-surface-100 rounded-xl animate-pulse" />
          <div className="h-4 w-64 bg-surface-100 rounded-lg animate-pulse mt-2" />
        </div>
        <div className="card p-8">
          <div className="space-y-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-12 bg-surface-100 rounded-xl animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-enter">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Configuracoes</h1>
        <p className="text-sm text-gray-500 mt-1">
          Gerencie sua organizacao e equipe
        </p>
      </div>

      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setActiveTab('empresa')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
            activeTab === 'empresa'
              ? 'bg-brand-50 text-brand-700 border border-brand-200'
              : 'bg-white border border-surface-200 text-gray-600 hover:bg-surface-50'
          }`}
        >
          <Building2 size={16} />
          Empresa
        </button>
        <button
          onClick={() => setActiveTab('usuarios')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
            activeTab === 'usuarios'
              ? 'bg-brand-50 text-brand-700 border border-brand-200'
              : 'bg-white border border-surface-200 text-gray-600 hover:bg-surface-50'
          }`}
        >
          <Users size={16} />
          Equipe
        </button>
        <button
          onClick={() => { setActiveTab('email'); loadPreRegistrations(); }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
            activeTab === 'email'
              ? 'bg-brand-50 text-brand-700 border border-brand-200'
              : 'bg-white border border-surface-200 text-gray-600 hover:bg-surface-50'
          }`}
        >
          <Inbox size={16} />
          Email / Captacao
        </button>
      </div>

      {activeTab === 'empresa' && (
        <div className="animate-fade-in">
          <form onSubmit={handleSaveOrg}>
            <div className="card p-8">
              <h2 className="text-lg font-bold text-gray-900 mb-6">
                Dados da Empresa
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    <Building2 size={14} className="inline mr-1.5 text-gray-400" />
                    Nome da empresa
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    <Mail size={14} className="inline mr-1.5 text-gray-400" />
                    Email para curriculos
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="input-field"
                    placeholder="vagas@suaempresa.com"
                  />
                  <p className="text-xs text-gray-400 mt-1">
                    Curriculos enviados para este email serao importados automaticamente
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    <FileText size={14} className="inline mr-1.5 text-gray-400" />
                    CNPJ
                  </label>
                  <input
                    type="text"
                    value={org?.document || ''}
                    className="input-field bg-surface-50"
                    disabled
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    <Shield size={14} className="inline mr-1.5 text-gray-400" />
                    Plano
                  </label>
                  <div className="input-field bg-surface-50 flex items-center gap-2">
                    <span className="badge bg-brand-50 text-brand-700">
                      {planLabels[org?.plan || 'STARTER']}
                    </span>
                  </div>
                </div>
              </div>

              {success && (
                <div className="mt-4 rounded-xl bg-success-50 border border-success-500/20 px-4 py-3 text-sm text-success-700 animate-slide-up">
                  {success}
                </div>
              )}

              <div className="mt-8 flex justify-end">
                <button type="submit" className="btn-primary" disabled={saving}>
                  <Save size={16} />
                  {saving ? 'Salvando...' : 'Salvar alteracoes'}
                </button>
              </div>
            </div>
          </form>

          {/* Careers page link */}
          {org?.slug && (
            <div className="card p-8 mt-6">
              <h2 className="text-lg font-bold text-gray-900 mb-2">
                Pagina de Carreiras
              </h2>
              <p className="text-sm text-gray-500 mb-4">
                Compartilhe este link para candidatos verem suas vagas abertas e se candidatarem.
              </p>
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-surface-50 border border-surface-200 rounded-xl px-4 py-2.5 text-sm text-gray-700 font-mono">
                  {typeof window !== 'undefined' ? window.location.origin : ''}/carreiras/{org.slug}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/carreiras/${org.slug}`;
                    navigator.clipboard.writeText(url);
                    setSuccess('Link copiado!');
                    setTimeout(() => setSuccess(''), 2000);
                  }}
                  className="btn-primary whitespace-nowrap"
                >
                  Copiar link
                </button>
                <a
                  href={`/carreiras/${org.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary whitespace-nowrap"
                >
                  <Eye size={16} />
                  Visualizar
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'usuarios' && (
        <div className="animate-fade-in">
          <div className="card overflow-hidden">
            <div className="p-6 border-b border-surface-100 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Equipe</h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  {users.length} {users.length === 1 ? 'membro' : 'membros'}
                </p>
              </div>
              <button className="btn-primary" onClick={() => setShowInvite(true)}>
                <UserPlus size={16} />
                Convidar
              </button>
            </div>

            <div>
              {users.map((u, idx) => (
                <div
                  key={u.id}
                  className="table-row flex items-center justify-between px-6 py-4"
                  style={{ animationDelay: `${idx * 50}ms` }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white text-sm font-semibold">
                      {u.name
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-gray-900">
                        {u.name}
                      </p>
                      <p className="text-xs text-gray-400">{u.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`badge ${roleColors[u.role] || 'bg-surface-100 text-gray-600'}`}
                    >
                      {roleLabels[u.role] || u.role}
                    </span>
                    {!u.isActive && (
                      <span className="badge bg-danger-50 text-danger-600">
                        Inativo
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {activeTab === 'email' && (
        <div className="animate-fade-in space-y-6">
          <form onSubmit={handleSaveEmail}>
            <div className="card p-8">
              <h2 className="text-lg font-bold text-gray-900 mb-2">Configuracao de Email</h2>
              <p className="text-sm text-gray-500 mb-6">
                Configure o email de recebimento de curriculos. Quando um candidato enviar um curriculo,
                o sistema identificara o remetente e enviara um link de pre-cadastro automaticamente.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    <Mail size={14} className="inline mr-1.5 text-gray-400" />
                    Email para curriculos
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="input-field"
                    placeholder="vagas@suaempresa.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Servidor IMAP</label>
                  <input
                    type="text"
                    value={imapHost}
                    onChange={(e) => setImapHost(e.target.value)}
                    className="input-field"
                    placeholder="imap.gmail.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Porta IMAP</label>
                  <input
                    type="number"
                    value={imapPort}
                    onChange={(e) => setImapPort(e.target.value)}
                    className="input-field"
                    placeholder="993"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Usuario IMAP</label>
                  <input
                    type="text"
                    value={imapUser}
                    onChange={(e) => setImapUser(e.target.value)}
                    className="input-field"
                    placeholder="vagas@suaempresa.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Senha IMAP</label>
                  <input
                    type="password"
                    value={imapPass}
                    onChange={(e) => setImapPass(e.target.value)}
                    className="input-field"
                    placeholder="Senha ou App Password"
                  />
                </div>
              </div>

              <div className="p-4 bg-surface-50 rounded-xl mt-6">
                <p className="text-xs text-gray-500">
                  <strong>Gmail:</strong> Use imap.gmail.com, porta 993. Ative o acesso IMAP nas configuracoes do Gmail e use uma &quot;Senha de App&quot; em vez da senha normal.
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  <strong>Outlook:</strong> Use outlook.office365.com, porta 993.
                </p>
              </div>

              {success && activeTab === 'email' && (
                <div className="mt-4 rounded-xl bg-success-50 border border-success-500/20 px-4 py-3 text-sm text-success-700 animate-slide-up">
                  {success}
                </div>
              )}

              <div className="mt-6 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleCheckInbox}
                  disabled={checkingInbox || !imapHost}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-brand-600 bg-brand-50 border border-brand-200 hover:bg-brand-100 transition-colors disabled:opacity-50"
                >
                  <RefreshCw size={14} className={checkingInbox ? 'animate-spin' : ''} />
                  {checkingInbox ? 'Verificando...' : 'Verificar Caixa de Entrada'}
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  <Save size={16} />
                  {saving ? 'Salvando...' : 'Salvar Configuracoes'}
                </button>
              </div>

              {inboxResult && (
                <div className="mt-4 rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-700">
                  {inboxResult}
                </div>
              )}
            </div>
          </form>

          {/* Pre-registrations list */}
          <div className="card overflow-hidden">
            <div className="p-6 border-b border-surface-100">
              <h2 className="text-lg font-bold text-gray-900">Pre-Cadastros Recebidos</h2>
              <p className="text-sm text-gray-500 mt-0.5">
                {preRegs.length} pre-cadastro{preRegs.length !== 1 ? 's' : ''}
              </p>
            </div>

            {preRegs.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                <Inbox size={40} className="mx-auto mb-3 opacity-50" />
                <p className="text-sm">Nenhum pre-cadastro recebido ainda</p>
                <p className="text-xs mt-1">Simule um envio de curriculo ou configure o IMAP para comecar</p>
              </div>
            ) : (
              <div>
                {preRegs.map((pr, idx) => (
                  <div key={pr.id} className="table-row flex items-center justify-between px-6 py-4" style={{ animationDelay: `${idx * 50}ms` }}>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-100 to-brand-200 flex items-center justify-center text-brand-600 text-sm font-semibold">
                        {(pr.senderName || pr.senderEmail).charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-gray-900">
                          {pr.senderName || pr.senderEmail}
                        </p>
                        <p className="text-xs text-gray-400">{pr.senderEmail}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`badge flex items-center gap-1 ${
                        pr.status === 'COMPLETED' ? 'bg-success-50 text-success-700' :
                        pr.status === 'SENT' ? 'bg-blue-50 text-blue-700' :
                        pr.status === 'OPENED' ? 'bg-purple-50 text-purple-700' :
                        pr.status === 'EXPIRED' ? 'bg-gray-100 text-gray-500' :
                        'bg-warning-50 text-warning-600'
                      }`}>
                        {pr.status === 'COMPLETED' && <><CheckCircle size={12} /> Cadastrado</>}
                        {pr.status === 'SENT' && <><Send size={12} /> Enviado</>}
                        {pr.status === 'OPENED' && <><Eye size={12} /> Aberto</>}
                        {pr.status === 'PENDING' && <><Clock size={12} /> Pendente</>}
                        {pr.status === 'EXPIRED' && 'Expirado'}
                      </span>
                      <span className="text-xs text-gray-400">
                        {new Date(pr.createdAt).toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {showInvite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fade-in"
          onClick={() => setShowInvite(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-warm-xl w-full max-w-md mx-4 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-6 border-b border-surface-100">
              <h2 className="text-lg font-bold text-gray-900">Convidar Membro</h2>
              <button
                onClick={() => setShowInvite(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleInvite} className="p-6 space-y-4">
              {inviteError && (
                <div className="rounded-xl bg-danger-50 border border-danger-100 px-4 py-3 text-sm text-danger-600 animate-slide-up">
                  {inviteError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Nome</label>
                <input
                  type="text"
                  required
                  value={inviteForm.name}
                  onChange={(e) => setInviteForm((f) => ({ ...f, name: e.target.value }))}
                  className="input-field"
                  placeholder="Nome completo"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
                <input
                  type="email"
                  required
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm((f) => ({ ...f, email: e.target.value }))}
                  className="input-field"
                  placeholder="email@empresa.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Senha inicial</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={inviteForm.password}
                  onChange={(e) => setInviteForm((f) => ({ ...f, password: e.target.value }))}
                  className="input-field"
                  placeholder="Minimo 8 caracteres"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Perfil</label>
                <select
                  value={inviteForm.role}
                  onChange={(e) => setInviteForm((f) => ({ ...f, role: e.target.value }))}
                  className="input-field"
                >
                  <option value="ADMIN">Administrador</option>
                  <option value="RECRUITER">Recrutador</option>
                  <option value="MANAGER">Gestor</option>
                  <option value="VIEWER">Visualizador</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInvite(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={inviteSaving}>
                  <UserPlus size={16} />
                  {inviteSaving ? 'Convidando...' : 'Convidar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
