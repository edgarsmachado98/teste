'use client';

import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import {
  FileText,
  Plus,
  Search,
  Edit3,
  Trash2,
  Copy,
  Eye,
  X,
  Save,
  ChevronDown,
  Mail,
  UserCheck,
  Calendar,
  ArrowRight,
  XCircle,
  Gift,
  Sparkles,
  Code,
  Info,
} from 'lucide-react';

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  category: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

interface Variable {
  key: string;
  label: string;
  example: string;
}

const categoryLabels: Record<string, string> = {
  APPLICATION_RECEIVED: 'Candidatura Recebida',
  INTERVIEW_INVITE: 'Convite de Entrevista',
  INTERVIEW_REMINDER: 'Lembrete de Entrevista',
  STAGE_ADVANCE: 'Avanco de Etapa',
  REJECTION: 'Feedback Negativo',
  OFFER: 'Proposta',
  WELCOME: 'Boas-vindas',
  CUSTOM: 'Personalizado',
};

const categoryIcons: Record<string, any> = {
  APPLICATION_RECEIVED: Mail,
  INTERVIEW_INVITE: Calendar,
  INTERVIEW_REMINDER: Calendar,
  STAGE_ADVANCE: ArrowRight,
  REJECTION: XCircle,
  OFFER: Gift,
  WELCOME: Sparkles,
  CUSTOM: Code,
};

const categoryColors: Record<string, string> = {
  APPLICATION_RECEIVED: 'text-blue-500 bg-blue-50',
  INTERVIEW_INVITE: 'text-purple-500 bg-purple-50',
  INTERVIEW_REMINDER: 'text-purple-500 bg-purple-50',
  STAGE_ADVANCE: 'text-cyan-500 bg-cyan-50',
  REJECTION: 'text-red-500 bg-red-50',
  OFFER: 'text-green-500 bg-green-50',
  WELCOME: 'text-amber-500 bg-amber-50',
  CUSTOM: 'text-gray-500 bg-gray-50',
};

const categoryOptions = [
  'APPLICATION_RECEIVED',
  'INTERVIEW_INVITE',
  'INTERVIEW_REMINDER',
  'STAGE_ADVANCE',
  'REJECTION',
  'OFFER',
  'WELCOME',
  'CUSTOM',
];

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [variables, setVariables] = useState<Variable[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  const [editing, setEditing] = useState<EmailTemplate | null>(null);
  const [creating, setCreating] = useState(false);
  const [previewing, setPreviewing] = useState<string | null>(null);
  const [previewHtml, setPreviewHtml] = useState('');

  const [formName, setFormName] = useState('');
  const [formSubject, setFormSubject] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formCategory, setFormCategory] = useState('CUSTOM');
  const [saving, setSaving] = useState(false);

  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [templatesRes, varsRes] = await Promise.all([
        api.get('/email-templates'),
        api.get('/email-templates/variables'),
      ]);
      setTemplates(Array.isArray(templatesRes.data) ? templatesRes.data : []);
      setVariables(Array.isArray(varsRes.data) ? varsRes.data : []);
    } catch {
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  };

  const seedDefaults = async () => {
    try {
      await api.post('/email-templates/seed-defaults');
      await loadData();
    } catch {}
  };

  const openCreate = () => {
    setFormName('');
    setFormSubject('');
    setFormBody('');
    setFormCategory('CUSTOM');
    setEditing(null);
    setCreating(true);
  };

  const openEdit = (t: EmailTemplate) => {
    setFormName(t.name);
    setFormSubject(t.subject);
    setFormBody(t.body);
    setFormCategory(t.category);
    setCreating(false);
    setEditing(t);
  };

  const closeForm = () => {
    setEditing(null);
    setCreating(false);
  };

  const handleSave = async () => {
    if (!formName.trim() || !formSubject.trim() || !formBody.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: formName,
        subject: formSubject,
        body: formBody,
        category: formCategory,
      };
      if (editing) {
        await api.patch(`/email-templates/${editing.id}`, payload);
      } else {
        await api.post('/email-templates', payload);
      }
      closeForm();
      await loadData();
    } catch {}
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/email-templates/${id}`);
      await loadData();
    } catch {}
  };

  const handleDuplicate = async (id: string) => {
    try {
      await api.post(`/email-templates/${id}/duplicate`);
      await loadData();
    } catch {}
  };

  const handlePreview = async (body: string) => {
    try {
      const exampleVars: Record<string, string> = {};
      variables.forEach((v) => (exampleVars[v.key] = v.example));
      const res = await api.post('/email-templates/preview', {
        body,
        variables: exampleVars,
      });
      setPreviewHtml(res.data.html);
      setPreviewing(body);
    } catch {}
  };

  const insertVariable = (key: string) => {
    const textarea = bodyRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const tag = `{{${key}}}`;
    const newBody = formBody.substring(0, start) + tag + formBody.substring(end);
    setFormBody(newBody);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + tag.length, start + tag.length);
    }, 0);
  };

  const filtered = templates.filter((t) => {
    if (filterCategory && t.category !== filterCategory) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        t.name.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const isFormOpen = creating || editing;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Templates de Email</h1>
          <p className="text-sm text-gray-500 mt-1">
            Modelos reutilizaveis para comunicacao com candidatos
          </p>
        </div>
        <div className="flex items-center gap-3">
          {templates.length === 0 && !loading && (
            <button
              onClick={seedDefaults}
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-brand-600 bg-brand-50 rounded-xl hover:bg-brand-100 transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              Criar Templates Padrao
            </button>
          )}
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-brand-500 rounded-xl hover:bg-brand-600 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Novo Template
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar templates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-100 focus:border-brand-300 outline-none"
          />
        </div>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="px-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-100 focus:border-brand-300 outline-none bg-white"
        >
          <option value="">Todas as categorias</option>
          {categoryOptions.map((c) => (
            <option key={c} value={c}>
              {categoryLabels[c]}
            </option>
          ))}
        </select>
      </div>

      {/* Template List */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-brand-500" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <FileText className="w-12 h-12 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">Nenhum template encontrado</p>
          <p className="text-xs text-gray-400 mt-1">
            Crie seu primeiro template ou importe os modelos padrao
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((t) => {
            const Icon = categoryIcons[t.category] || Code;
            const colorClass = categoryColors[t.category] || 'text-gray-500 bg-gray-50';
            return (
              <div
                key={t.id}
                className="bg-white rounded-2xl border border-gray-100 p-5 hover:shadow-warm transition-shadow group"
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${colorClass}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-gray-900 truncate">
                        {t.name}
                      </h3>
                      {t.isDefault && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-50 text-brand-600 font-medium">
                          Padrao
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                      {categoryLabels[t.category]}
                    </p>
                    <p className="text-xs text-gray-400 mt-2 line-clamp-1">
                      Assunto: {t.subject}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 mt-4 pt-3 border-t border-gray-50 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handlePreview(t.body)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Visualizar
                  </button>
                  <button
                    onClick={() => openEdit(t)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Editar
                  </button>
                  <button
                    onClick={() => handleDuplicate(t.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Duplicar
                  </button>
                  <button
                    onClick={() => handleDelete(t.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Editor Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto m-4">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-gray-100 flex items-center justify-between rounded-t-2xl z-10">
              <h2 className="text-lg font-bold text-gray-900">
                {editing ? 'Editar Template' : 'Novo Template'}
              </h2>
              <button
                onClick={closeForm}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Name and Category */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Nome do template
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Ex: Convite para Entrevista"
                    className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-100 focus:border-brand-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Categoria
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-100 focus:border-brand-300 outline-none bg-white"
                  >
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>
                        {categoryLabels[c]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Subject */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Assunto do email
                </label>
                <input
                  type="text"
                  value={formSubject}
                  onChange={(e) => setFormSubject(e.target.value)}
                  placeholder="Ex: Convite para entrevista - {{jobTitle}}"
                  className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-100 focus:border-brand-300 outline-none"
                />
              </div>

              {/* Variables bar */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Info className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-xs text-gray-500">
                    Clique para inserir variaveis no corpo do email
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {variables.map((v) => (
                    <button
                      key={v.key}
                      onClick={() => insertVariable(v.key)}
                      title={`${v.label} — Ex: ${v.example}`}
                      className="px-2.5 py-1 text-[11px] font-mono bg-gray-100 text-gray-600 rounded-lg hover:bg-brand-50 hover:text-brand-600 transition-colors"
                    >
                      {`{{${v.key}}}`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Body */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Corpo do email (HTML)
                </label>
                <textarea
                  ref={bodyRef}
                  value={formBody}
                  onChange={(e) => setFormBody(e.target.value)}
                  rows={12}
                  placeholder="<p>Ola <strong>{{candidateName}}</strong>,</p>"
                  className="w-full px-4 py-3 text-sm font-mono border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-100 focus:border-brand-300 outline-none resize-y"
                />
              </div>

              {/* Preview button */}
              <div className="flex items-center gap-3">
                <button
                  onClick={() => handlePreview(formBody)}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
                >
                  <Eye className="w-4 h-4" />
                  Pre-visualizar
                </button>
              </div>
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-gray-50 px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-3 rounded-b-2xl">
              <button
                onClick={closeForm}
                className="px-5 py-2.5 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={saving || !formName.trim() || !formSubject.trim() || !formBody.trim()}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-brand-500 rounded-xl hover:bg-brand-600 transition-colors disabled:opacity-40 shadow-sm"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewing !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-y-auto m-4">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-gray-100 flex items-center justify-between rounded-t-2xl z-10">
              <h2 className="text-lg font-bold text-gray-900">Pre-visualizacao</h2>
              <button
                onClick={() => setPreviewing(null)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <div className="bg-gray-50 rounded-xl p-6 border border-gray-100">
                <div
                  className="prose prose-sm max-w-none text-gray-700"
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              </div>
              <p className="text-[11px] text-gray-400 mt-3 text-center">
                Variaveis substituidas por valores de exemplo
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
