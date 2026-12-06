'use client';

import { useEffect, useState } from 'react';
import {
  Webhook,
  Plus,
  Trash2,
  Edit3,
  ToggleLeft,
  ToggleRight,
  Send,
  Eye,
  EyeOff,
  Copy,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Zap,
  X,
  Key,
  Check,
} from 'lucide-react';
import api from '@/lib/api';

interface WebhookEvent {
  value: string;
  label: string;
  description: string;
}

interface WebhookDelivery {
  id: string;
  event: string;
  statusCode: number | null;
  success: boolean;
  duration: number | null;
  error: string | null;
  deliveredAt: string;
}

interface WebhookItem {
  id: string;
  name: string;
  url: string;
  secret: string;
  events: string[];
  isActive: boolean;
  createdAt: string;
  _count?: { deliveries: number };
}

const eventColors: Record<string, string> = {
  CANDIDATE_CREATED: 'bg-blue-100 text-blue-700',
  CANDIDATE_UPDATED: 'bg-blue-50 text-blue-600',
  APPLICATION_RECEIVED: 'bg-emerald-100 text-emerald-700',
  STAGE_CHANGED: 'bg-purple-100 text-purple-700',
  JOB_CREATED: 'bg-amber-100 text-amber-700',
  JOB_OPENED: 'bg-green-100 text-green-700',
  JOB_CLOSED: 'bg-red-100 text-red-700',
  INTERVIEW_SCHEDULED: 'bg-indigo-100 text-indigo-700',
  EVALUATION_SUBMITTED: 'bg-cyan-100 text-cyan-700',
  OFFER_CREATED: 'bg-pink-100 text-pink-700',
  OFFER_ACCEPTED: 'bg-emerald-100 text-emerald-700',
  OFFER_REJECTED: 'bg-rose-100 text-rose-700',
};

export default function IntegracoesPage() {
  const [webhooks, setWebhooks] = useState<WebhookItem[]>([]);
  const [availableEvents, setAvailableEvents] = useState<WebhookEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formEvents, setFormEvents] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Secret visibility
  const [visibleSecrets, setVisibleSecrets] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Deliveries
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [loadingDeliveries, setLoadingDeliveries] = useState(false);

  // Testing
  const [testingId, setTestingId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [webhooksRes, eventsRes] = await Promise.all([
        api.get<WebhookItem[]>('/webhooks'),
        api.get<WebhookEvent[]>('/webhooks/events'),
      ]);
      setWebhooks(webhooksRes.data);
      setAvailableEvents(eventsRes.data);
    } catch {
      setError('Erro ao carregar webhooks');
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setEditingId(null);
    setFormName('');
    setFormUrl('');
    setFormEvents([]);
    setShowModal(true);
  }

  function openEdit(wh: WebhookItem) {
    setEditingId(wh.id);
    setFormName(wh.name);
    setFormUrl(wh.url);
    setFormEvents([...wh.events]);
    setShowModal(true);
  }

  async function handleSave() {
    if (!formName.trim() || !formUrl.trim() || formEvents.length === 0) return;
    setSaving(true);
    try {
      if (editingId) {
        await api.patch(`/webhooks/${editingId}`, {
          name: formName,
          url: formUrl,
          events: formEvents,
        });
      } else {
        await api.post('/webhooks', {
          name: formName,
          url: formUrl,
          events: formEvents,
        });
      }
      setShowModal(false);
      loadData();
    } catch {
      setError('Erro ao salvar webhook');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.delete(`/webhooks/${id}`);
      setWebhooks((prev) => prev.filter((w) => w.id !== id));
    } catch {
      setError('Erro ao excluir webhook');
    }
  }

  async function handleToggle(id: string) {
    try {
      const res = await api.patch<WebhookItem>(`/webhooks/${id}/toggle`);
      setWebhooks((prev) => prev.map((w) => (w.id === id ? { ...w, isActive: res.data.isActive } : w)));
    } catch {
      setError('Erro ao alterar status');
    }
  }

  async function handleTest(id: string) {
    setTestingId(id);
    try {
      await api.post(`/webhooks/${id}/test`);
      if (expandedId === id) loadDeliveries(id);
    } catch {
      setError('Erro ao testar webhook');
    } finally {
      setTimeout(() => setTestingId(null), 1000);
    }
  }

  async function handleRegenerateSecret(id: string) {
    try {
      const res = await api.post<WebhookItem>(`/webhooks/${id}/regenerate-secret`);
      setWebhooks((prev) => prev.map((w) => (w.id === id ? { ...w, secret: res.data.secret } : w)));
      setVisibleSecrets((prev) => { const s = new Set(prev); s.add(id); return s; });
    } catch {
      setError('Erro ao regenerar secret');
    }
  }

  async function loadDeliveries(id: string) {
    setLoadingDeliveries(true);
    try {
      const res = await api.get<WebhookDelivery[]>(`/webhooks/${id}/deliveries`);
      setDeliveries(res.data);
    } catch {
      setDeliveries([]);
    } finally {
      setLoadingDeliveries(false);
    }
  }

  function toggleExpand(id: string) {
    if (expandedId === id) {
      setExpandedId(null);
    } else {
      setExpandedId(id);
      loadDeliveries(id);
    }
  }

  function toggleSecret(id: string) {
    setVisibleSecrets((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function copySecret(secret: string, id: string) {
    navigator.clipboard.writeText(secret).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function toggleEvent(event: string) {
    setFormEvents((prev) =>
      prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event],
    );
  }

  function getEventLabel(value: string) {
    return availableEvents.find((e) => e.value === value)?.label || value;
  }

  function formatDate(date: string) {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    }).format(new Date(date));
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Integracoes & Webhooks</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            Configure webhooks para integrar o Recruta com outros sistemas
          </p>
        </div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Novo Webhook
        </button>
      </div>

      {error && (
        <div className="rounded-2xl bg-danger-50 border border-danger-100 p-4 flex items-center justify-between">
          <p className="text-danger-600 text-sm font-medium">{error}</p>
          <button onClick={() => setError('')} className="text-danger-400 hover:text-danger-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Info box */}
      <div className="rounded-2xl bg-brand-50/50 border border-brand-100 p-5">
        <div className="flex gap-3">
          <Zap className="w-5 h-5 text-brand-500 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-gray-800 mb-1">Como funcionam os webhooks</h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              Webhooks enviam notificacoes HTTP POST automaticamente quando eventos acontecem no Recruta.
              Configure uma URL de destino e selecione os eventos que deseja receber.
              Cada entrega inclui uma assinatura HMAC-SHA256 no header <code className="bg-white px-1.5 py-0.5 rounded text-brand-600 font-mono text-[11px]">X-Webhook-Signature</code> para validacao.
            </p>
          </div>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="rounded-2xl border border-surface-200 bg-white p-6 animate-pulse">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-surface-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-5 bg-surface-200 rounded w-48" />
                  <div className="h-3 bg-surface-100 rounded w-72" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && webhooks.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-surface-300 p-16 text-center">
          <div className="w-16 h-16 rounded-2xl bg-surface-100 flex items-center justify-center mx-auto mb-4">
            <Webhook className="w-6 h-6 text-surface-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-600">Nenhum webhook configurado</h3>
          <p className="text-sm text-gray-400 mt-1 max-w-sm mx-auto">
            Crie um webhook para enviar eventos do Recruta para sistemas externos
          </p>
          <button onClick={openCreate} className="btn-primary mt-4">
            <Plus className="w-4 h-4 inline mr-1" />
            Criar Webhook
          </button>
        </div>
      )}

      {/* Webhook list */}
      {!loading && webhooks.length > 0 && (
        <div className="space-y-4">
          {webhooks.map((wh) => (
            <div key={wh.id} className="rounded-2xl border border-surface-200 bg-white shadow-warm overflow-hidden">
              {/* Header */}
              <div className="p-5">
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    wh.isActive ? 'bg-emerald-50' : 'bg-surface-100'
                  }`}>
                    <Webhook className={`w-5 h-5 ${wh.isActive ? 'text-emerald-500' : 'text-surface-400'}`} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-gray-900">{wh.name}</h3>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        wh.isActive ? 'bg-emerald-50 text-emerald-600' : 'bg-surface-100 text-gray-400'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${wh.isActive ? 'bg-emerald-400' : 'bg-gray-300'}`} />
                        {wh.isActive ? 'Ativo' : 'Inativo'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 font-mono truncate mb-2">{wh.url}</p>

                    {/* Events */}
                    <div className="flex flex-wrap gap-1">
                      {wh.events.map((ev) => (
                        <span
                          key={ev}
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${eventColors[ev] || 'bg-gray-100 text-gray-600'}`}
                        >
                          {getEventLabel(ev)}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleTest(wh.id)}
                      className="p-2 rounded-lg hover:bg-surface-50 text-gray-400 hover:text-brand-500 transition-colors"
                      title="Testar webhook"
                      disabled={testingId === wh.id}
                    >
                      {testingId === wh.id ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      onClick={() => handleToggle(wh.id)}
                      className="p-2 rounded-lg hover:bg-surface-50 text-gray-400 hover:text-gray-600 transition-colors"
                      title={wh.isActive ? 'Desativar' : 'Ativar'}
                    >
                      {wh.isActive ? <ToggleRight className="w-4 h-4 text-emerald-500" /> : <ToggleLeft className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => openEdit(wh)}
                      className="p-2 rounded-lg hover:bg-surface-50 text-gray-400 hover:text-gray-600 transition-colors"
                      title="Editar"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(wh.id)}
                      className="p-2 rounded-lg hover:bg-danger-50 text-gray-400 hover:text-danger-500 transition-colors"
                      title="Excluir"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Secret */}
                <div className="mt-3 flex items-center gap-2 bg-surface-50 rounded-lg px-3 py-2">
                  <Key className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span className="text-xs text-gray-500 shrink-0">Secret:</span>
                  <code className="text-xs font-mono text-gray-600 flex-1 truncate">
                    {visibleSecrets.has(wh.id) ? wh.secret : '••••••••••••••••••••••••••••••••'}
                  </code>
                  <button
                    onClick={() => toggleSecret(wh.id)}
                    className="p-1 rounded hover:bg-surface-200 text-gray-400"
                    title={visibleSecrets.has(wh.id) ? 'Ocultar' : 'Mostrar'}
                  >
                    {visibleSecrets.has(wh.id) ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={() => copySecret(wh.secret, wh.id)}
                    className="p-1 rounded hover:bg-surface-200 text-gray-400"
                    title="Copiar"
                  >
                    {copiedId === wh.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={() => handleRegenerateSecret(wh.id)}
                    className="p-1 rounded hover:bg-surface-200 text-gray-400"
                    title="Regenerar secret"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Expand deliveries */}
                <button
                  onClick={() => toggleExpand(wh.id)}
                  className="mt-3 flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors"
                >
                  {expandedId === wh.id ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  <span>Historico de entregas ({wh._count?.deliveries || 0})</span>
                </button>
              </div>

              {/* Deliveries panel */}
              {expandedId === wh.id && (
                <div className="border-t border-surface-100 bg-surface-50/50 px-5 py-4">
                  {loadingDeliveries ? (
                    <div className="space-y-2">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="flex items-center gap-3 animate-pulse">
                          <div className="w-5 h-5 rounded-full bg-surface-200" />
                          <div className="flex-1 h-4 bg-surface-200 rounded" />
                        </div>
                      ))}
                    </div>
                  ) : deliveries.length === 0 ? (
                    <p className="text-xs text-gray-400 text-center py-4">Nenhuma entrega registrada</p>
                  ) : (
                    <div className="space-y-2">
                      {deliveries.map((d) => (
                        <div key={d.id} className="flex items-center gap-3 text-xs bg-white rounded-xl px-3 py-2.5 border border-surface-100">
                          {d.success ? (
                            <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-danger-500 shrink-0" />
                          )}
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${eventColors[d.event] || 'bg-gray-100 text-gray-600'}`}>
                            {getEventLabel(d.event)}
                          </span>
                          <span className="text-gray-400">
                            {d.statusCode ? `HTTP ${d.statusCode}` : 'Falha'}
                          </span>
                          {d.duration && (
                            <span className="flex items-center gap-0.5 text-gray-300">
                              <Clock className="w-3 h-3" />
                              {d.duration}ms
                            </span>
                          )}
                          {d.error && (
                            <span className="text-danger-500 truncate max-w-[200px]" title={d.error}>
                              {d.error}
                            </span>
                          )}
                          <span className="text-gray-300 ml-auto shrink-0">{formatDate(d.deliveredAt)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto animate-slide-up">
            <div className="p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-1">
                {editingId ? 'Editar Webhook' : 'Novo Webhook'}
              </h3>
              <p className="text-sm text-gray-400 mb-5">
                {editingId ? 'Atualize as configuracoes do webhook' : 'Configure uma URL para receber eventos do Recruta'}
              </p>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Nome</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Ex: Slack Notifications, HubSpot Sync"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">URL de destino</label>
                  <input
                    type="url"
                    value={formUrl}
                    onChange={(e) => setFormUrl(e.target.value)}
                    placeholder="https://api.example.com/webhooks/recruta"
                    className="input-field font-mono text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Eventos ({formEvents.length} selecionado{formEvents.length !== 1 ? 's' : ''})
                  </label>
                  <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto rounded-xl border border-surface-200 p-3">
                    {availableEvents.map((ev) => {
                      const selected = formEvents.includes(ev.value);
                      return (
                        <label
                          key={ev.value}
                          className={`flex items-start gap-3 p-2.5 rounded-lg cursor-pointer transition-colors ${
                            selected ? 'bg-brand-50/50 ring-1 ring-brand-200' : 'hover:bg-surface-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleEvent(ev.value)}
                            className="mt-0.5 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                          />
                          <div>
                            <span className="text-sm font-medium text-gray-800">{ev.label}</span>
                            <p className="text-xs text-gray-400 mt-0.5">{ev.description}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-3 px-6 pb-6">
              <button onClick={() => setShowModal(false)} className="btn-secondary flex-1" disabled={saving}>
                Cancelar
              </button>
              <button
                onClick={handleSave}
                className="btn-primary flex-1"
                disabled={saving || !formName.trim() || !formUrl.trim() || formEvents.length === 0}
              >
                {saving ? 'Salvando...' : editingId ? 'Atualizar' : 'Criar Webhook'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
