'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Users,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Eye,
  UserCog,
  MoreVertical,
  X,
  Check,
  AlertTriangle,
} from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'RECRUITER' | 'MANAGER' | 'VIEWER';
  isActive: boolean;
  createdAt: string;
}

const roleConfig: Record<string, { label: string; icon: any; color: string; bg: string; desc: string }> = {
  ADMIN: {
    label: 'Administrador',
    icon: ShieldCheck,
    color: 'text-red-600',
    bg: 'bg-red-50',
    desc: 'Acesso total ao sistema, gerencia equipe e configuracoes',
  },
  RECRUITER: {
    label: 'Recrutador',
    icon: Users,
    color: 'text-blue-600',
    bg: 'bg-blue-50',
    desc: 'Gerencia vagas, candidatos, entrevistas e ofertas',
  },
  MANAGER: {
    label: 'Gestor',
    icon: UserCog,
    color: 'text-purple-600',
    bg: 'bg-purple-50',
    desc: 'Aprova ofertas, visualiza relatorios e avalia candidatos',
  },
  VIEWER: {
    label: 'Visualizador',
    icon: Eye,
    color: 'text-gray-600',
    bg: 'bg-gray-50',
    desc: 'Acesso somente leitura ao sistema',
  },
};

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

function getToken() {
  return typeof window !== 'undefined' ? localStorage.getItem('token') : null;
}

function headers() {
  return { Authorization: `Bearer ${getToken()}` };
}

export default function EquipePage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editMember, setEditMember] = useState<TeamMember | null>(null);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ id: string; action: string } | null>(null);
  const [error, setError] = useState('');

  const fetchMembers = async () => {
    try {
      const res = await axios.get(`${API}/users`, { headers: headers() });
      const data = Array.isArray(res.data) ? res.data : res.data.data || [];
      setMembers(data);
    } catch {
      setError('Erro ao carregar equipe');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, []);

  const filtered = members.filter((m) => {
    const matchSearch =
      !search ||
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.email.toLowerCase().includes(search.toLowerCase());
    const matchRole = !roleFilter || m.role === roleFilter;
    return matchSearch && matchRole;
  });

  const activeCount = members.filter((m) => m.isActive).length;
  const roleCounts = members.reduce(
    (acc, m) => {
      acc[m.role] = (acc[m.role] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const handleToggleActive = async (member: TeamMember) => {
    try {
      await axios.patch(`${API}/users/${member.id}`, { isActive: !member.isActive }, { headers: headers() });
      setConfirmAction(null);
      fetchMembers();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Erro ao atualizar status');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await axios.delete(`${API}/users/${id}`, { headers: headers() });
      setConfirmAction(null);
      fetchMembers();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Erro ao remover membro');
    }
  };

  const handleChangeRole = async (member: TeamMember, newRole: string) => {
    try {
      await axios.patch(`${API}/users/${member.id}`, { role: newRole }, { headers: headers() });
      setOpenMenu(null);
      fetchMembers();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Erro ao alterar funcao');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-brand-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gestao de Equipe</h1>
          <p className="text-sm text-gray-500 mt-1">
            {members.length} membros &middot; {activeCount} ativos
          </p>
        </div>
        <button
          onClick={() => {
            setEditMember(null);
            setShowModal(true);
          }}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Novo Membro
        </button>
      </div>

      {/* Role summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Object.entries(roleConfig).map(([role, cfg]) => {
          const Icon = cfg.icon;
          return (
            <button
              key={role}
              onClick={() => setRoleFilter(roleFilter === role ? '' : role)}
              className={`p-4 rounded-2xl border transition-all text-left ${
                roleFilter === role
                  ? 'border-brand-300 bg-brand-50/50 ring-1 ring-brand-200'
                  : 'border-gray-100 bg-white hover:border-gray-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${cfg.bg}`}>
                  <Icon className={`w-4.5 h-4.5 ${cfg.color}`} />
                </div>
                <div>
                  <p className="text-xl font-bold text-gray-900">{roleCounts[role] || 0}</p>
                  <p className="text-xs text-gray-500">{cfg.label}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Search and filter */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou email..."
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
          />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Members list */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50/50">
              <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-5 py-3">
                Membro
              </th>
              <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-5 py-3">
                Funcao
              </th>
              <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-5 py-3">
                Status
              </th>
              <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-5 py-3">
                Desde
              </th>
              <th className="text-right text-xs font-medium text-gray-500 uppercase tracking-wider px-5 py-3">
                Acoes
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center py-12 text-gray-400 text-sm">
                  Nenhum membro encontrado
                </td>
              </tr>
            ) : (
              filtered.map((member) => {
                const cfg = roleConfig[member.role];
                const Icon = cfg.icon;
                return (
                  <tr key={member.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                            member.isActive ? 'gradient-brand' : 'bg-gray-300'
                          }`}
                        >
                          <span className="text-white text-xs font-semibold">
                            {getInitials(member.name)}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{member.name}</p>
                          <p className="text-xs text-gray-400">{member.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${cfg.bg}`}>
                          <Icon className={`w-3.5 h-3.5 ${cfg.color}`} />
                        </div>
                        <span className="text-sm text-gray-700">{cfg.label}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                          member.isActive
                            ? 'bg-green-50 text-green-700'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            member.isActive ? 'bg-green-500' : 'bg-gray-400'
                          }`}
                        />
                        {member.isActive ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-500">
                      {new Date(member.createdAt).toLocaleDateString('pt-BR')}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="relative inline-block">
                        <button
                          onClick={() => setOpenMenu(openMenu === member.id ? null : member.id)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {openMenu === member.id && (
                          <div className="absolute right-0 top-full mt-1 w-56 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-20">
                            <button
                              onClick={() => {
                                setEditMember(member);
                                setShowModal(true);
                                setOpenMenu(null);
                              }}
                              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                            >
                              Editar membro
                            </button>
                            <div className="border-t border-gray-100 my-1" />
                            <p className="px-4 py-1 text-xs text-gray-400 uppercase">Alterar funcao</p>
                            {Object.entries(roleConfig).map(([role, rc]) => (
                              <button
                                key={role}
                                onClick={() => handleChangeRole(member, role)}
                                className={`w-full text-left px-4 py-1.5 text-sm flex items-center gap-2 ${
                                  member.role === role
                                    ? 'text-brand-600 bg-brand-50/50'
                                    : 'text-gray-600 hover:bg-gray-50'
                                }`}
                              >
                                {member.role === role && <Check className="w-3.5 h-3.5" />}
                                <span className={member.role === role ? '' : 'ml-5.5'}>{rc.label}</span>
                              </button>
                            ))}
                            <div className="border-t border-gray-100 my-1" />
                            <button
                              onClick={() => {
                                setConfirmAction({ id: member.id, action: 'toggle' });
                                setOpenMenu(null);
                              }}
                              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                            >
                              {member.isActive ? 'Desativar membro' : 'Ativar membro'}
                            </button>
                            <button
                              onClick={() => {
                                setConfirmAction({ id: member.id, action: 'delete' });
                                setOpenMenu(null);
                              }}
                              className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                            >
                              Remover membro
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Click outside to close menu */}
      {openMenu && (
        <div className="fixed inset-0 z-10" onClick={() => setOpenMenu(null)} />
      )}

      {/* Confirm dialog */}
      {confirmAction && (
        <ConfirmDialog
          action={confirmAction.action}
          member={members.find((m) => m.id === confirmAction.id)!}
          onConfirm={() => {
            const member = members.find((m) => m.id === confirmAction.id)!;
            if (confirmAction.action === 'delete') handleDelete(member.id);
            else handleToggleActive(member);
          }}
          onCancel={() => setConfirmAction(null)}
        />
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <MemberModal
          member={editMember}
          onClose={() => {
            setShowModal(false);
            setEditMember(null);
          }}
          onSaved={() => {
            setShowModal(false);
            setEditMember(null);
            fetchMembers();
          }}
        />
      )}
    </div>
  );
}

function ConfirmDialog({
  action,
  member,
  onConfirm,
  onCancel,
}: {
  action: string;
  member: TeamMember;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const isDelete = action === 'delete';
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isDelete ? 'bg-red-50' : 'bg-yellow-50'}`}>
            <AlertTriangle className={`w-5 h-5 ${isDelete ? 'text-red-500' : 'text-yellow-500'}`} />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">
            {isDelete ? 'Remover membro' : member.isActive ? 'Desativar membro' : 'Ativar membro'}
          </h3>
        </div>
        <p className="text-sm text-gray-600 mb-6">
          {isDelete
            ? `Tem certeza que deseja remover ${member.name}? Esta acao nao pode ser desfeita.`
            : member.isActive
            ? `Desativar ${member.name}? O membro nao podera acessar o sistema.`
            : `Ativar ${member.name}? O membro podera acessar o sistema novamente.`}
        </p>
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-medium text-white rounded-xl transition-colors ${
              isDelete ? 'bg-red-500 hover:bg-red-600' : 'bg-brand-500 hover:bg-brand-600'
            }`}
          >
            {isDelete ? 'Remover' : 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  );
}

function MemberModal({
  member,
  onClose,
  onSaved,
}: {
  member: TeamMember | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!member;
  const [name, setName] = useState(member?.name || '');
  const [email, setEmail] = useState(member?.email || '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(member?.role || 'RECRUITER');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!name.trim() || (!isEdit && !email.trim())) return;
    if (!isEdit && password.length < 8) {
      setError('Senha deve ter pelo menos 8 caracteres');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (isEdit) {
        await axios.patch(
          `${API}/users/${member!.id}`,
          { name, role },
          { headers: headers() },
        );
      } else {
        await axios.post(
          `${API}/users`,
          { name, email, password, role },
          { headers: headers() },
        );
      }
      onSaved();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg">
        {/* Modal header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">
            {isEdit ? 'Editar Membro' : 'Novo Membro'}
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Nome</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
              placeholder="Nome completo"
            />
          </div>

          {!isEdit && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
                  placeholder="email@empresa.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Senha</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
                  placeholder="Minimo 8 caracteres"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Funcao</label>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(roleConfig).map(([key, cfg]) => {
                const Icon = cfg.icon;
                return (
                  <button
                    key={key}
                    onClick={() => setRole(key as 'ADMIN' | 'RECRUITER' | 'MANAGER' | 'VIEWER')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      role === key
                        ? 'border-brand-300 bg-brand-50/50 ring-1 ring-brand-200'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className={`w-4 h-4 ${cfg.color}`} />
                      <span className="text-sm font-medium text-gray-900">{cfg.label}</span>
                    </div>
                    <p className="text-xs text-gray-400 leading-tight">{cfg.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-3 justify-end p-6 border-t border-gray-100">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving || !name.trim()}
            className="btn-primary disabled:opacity-50"
          >
            {saving ? 'Salvando...' : isEdit ? 'Salvar' : 'Criar Membro'}
          </button>
        </div>
      </div>
    </div>
  );
}
