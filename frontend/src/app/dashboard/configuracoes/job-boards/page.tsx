'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import {
  Globe,
  Save,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Settings2,
  PlugZap,
} from 'lucide-react';

interface Platform {
  id: string;
  name: string;
  description: string;
  requiresConfig: boolean;
  features: string[];
  configured: boolean;
  hasCredentials: boolean;
}

interface Config {
  id: string;
  platform: string;
  apiKey?: string;
  apiSecret?: string;
  accessToken?: string;
  partnerId?: string;
  isActive: boolean;
}

const platformColors: Record<string, { bg: string; text: string; gradient: string }> = {
  LINKEDIN: { bg: 'bg-blue-50', text: 'text-blue-700', gradient: 'from-blue-500 to-blue-600' },
  INFOJOBS: { bg: 'bg-orange-50', text: 'text-orange-700', gradient: 'from-orange-500 to-orange-600' },
  INDEED: { bg: 'bg-indigo-50', text: 'text-indigo-700', gradient: 'from-indigo-500 to-indigo-600' },
  GLASSDOOR: { bg: 'bg-green-50', text: 'text-green-700', gradient: 'from-green-500 to-green-600' },
  CATHO: { bg: 'bg-purple-50', text: 'text-purple-700', gradient: 'from-purple-500 to-purple-600' },
  CAREERS_PAGE: { bg: 'bg-amber-50', text: 'text-amber-700', gradient: 'from-amber-500 to-amber-600' },
};

const platformLogos: Record<string, string> = {
  LINKEDIN: 'in',
  INFOJOBS: 'IJ',
  INDEED: 'iD',
  GLASSDOOR: 'GD',
  CATHO: 'Ca',
  CAREERS_PAGE: '',
};

const platformFields: Record<string, { label: string; fields: { key: string; label: string; placeholder: string }[] }> = {
  LINKEDIN: {
    label: 'LinkedIn API',
    fields: [
      { key: 'accessToken', label: 'Access Token', placeholder: 'Token de acesso do LinkedIn Partner' },
      { key: 'partnerId', label: 'Partner ID', placeholder: 'ID do parceiro LinkedIn' },
    ],
  },
  INFOJOBS: {
    label: 'Infojobs API',
    fields: [
      { key: 'apiKey', label: 'API Key', placeholder: 'Chave da API Infojobs' },
      { key: 'apiSecret', label: 'API Secret', placeholder: 'Segredo da API Infojobs' },
    ],
  },
  INDEED: {
    label: 'Indeed API',
    fields: [
      { key: 'apiKey', label: 'API Key', placeholder: 'Chave da API Indeed' },
      { key: 'partnerId', label: 'Employer ID', placeholder: 'ID do empregador Indeed' },
    ],
  },
  GLASSDOOR: {
    label: 'Glassdoor API',
    fields: [
      { key: 'apiKey', label: 'API Key', placeholder: 'Chave da API Glassdoor' },
      { key: 'partnerId', label: 'Partner ID', placeholder: 'ID do parceiro Glassdoor' },
    ],
  },
  CATHO: {
    label: 'Catho API',
    fields: [
      { key: 'apiKey', label: 'API Key', placeholder: 'Chave da API Catho' },
      { key: 'apiSecret', label: 'API Secret', placeholder: 'Segredo da API Catho' },
    ],
  },
};

export default function JobBoardsConfigPage() {
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [configs, setConfigs] = useState<Config[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [editingPlatform, setEditingPlatform] = useState<string | null>(null);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [platformsRes, configsRes] = await Promise.all([
        api.get('/job-boards/platforms'),
        api.get('/job-boards/config'),
      ]);
      setPlatforms(platformsRes.data);
      setConfigs(configsRes.data);
    } catch {
      /* */
    } finally {
      setLoading(false);
    }
  }

  function getConfigForPlatform(platformId: string) {
    return configs.find((c) => c.platform === platformId);
  }

  function handleEdit(platformId: string) {
    const config = getConfigForPlatform(platformId);
    setEditingPlatform(platformId);
    setFormData({
      apiKey: config?.apiKey || '',
      apiSecret: config?.apiSecret || '',
      accessToken: config?.accessToken || '',
      partnerId: config?.partnerId || '',
    });
  }

  async function handleSave(platformId: string) {
    setSaving(platformId);
    try {
      const fields = platformFields[platformId]?.fields || [];
      const payload: any = { platform: platformId, isActive: true };
      for (const f of fields) {
        if (formData[f.key]) payload[f.key] = formData[f.key];
      }
      await api.post('/job-boards/config', payload);
      await loadData();
      setEditingPlatform(null);
      setFormData({});
    } catch {
      alert('Erro ao salvar configuracao');
    } finally {
      setSaving(null);
    }
  }

  async function handleDelete(configId: string) {
    if (!confirm('Remover configuracao?')) return;
    try {
      await api.delete(`/job-boards/config/${configId}`);
      await loadData();
    } catch {
      /* */
    }
  }

  async function handleToggle(platformId: string) {
    const config = getConfigForPlatform(platformId);
    if (!config) return;
    try {
      await api.post('/job-boards/config', {
        platform: platformId,
        isActive: !config.isActive,
      });
      await loadData();
    } catch {
      /* */
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
      </div>
    );
  }

  const configurablePlatforms = platforms.filter((p) => p.requiresConfig);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Job Boards</h1>
        <p className="text-gray-500 mt-1">
          Configure as credenciais das plataformas de emprego para publicacao automatica
        </p>
      </div>

      {/* Info Box */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
        <PlugZap className="h-5 w-5 text-blue-600 mt-0.5" />
        <div>
          <p className="font-medium text-blue-800">Como funciona</p>
          <p className="text-sm text-blue-700 mt-1">
            Configure as credenciais de API de cada plataforma para habilitar a publicacao
            automatica. LinkedIn e Pagina de Carreiras funcionam sem configuracao — LinkedIn
            gera um link de compartilhamento e a Pagina de Carreiras usa o modulo interno.
          </p>
        </div>
      </div>

      {/* Built-in platforms */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-3">
          Plataformas Integradas
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {platforms
            .filter((p) => !p.requiresConfig)
            .map((platform) => {
              const colors = platformColors[platform.id];
              return (
                <div
                  key={platform.id}
                  className="bg-white rounded-xl border border-gray-200 p-5"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-12 h-12 rounded-xl bg-gradient-to-br ${colors.gradient} flex items-center justify-center`}
                    >
                      {platform.id === 'CAREERS_PAGE' ? (
                        <Globe className="h-6 w-6 text-white" />
                      ) : (
                        <span className="text-lg font-bold text-white">
                          {platformLogos[platform.id]}
                        </span>
                      )}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900">{platform.name}</h3>
                      <p className="text-xs text-gray-500">{platform.description}</p>
                    </div>
                    <span className="flex items-center gap-1 text-xs font-medium text-green-600 bg-green-50 px-2.5 py-1 rounded-full">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Ativo
                    </span>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Configurable platforms */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-3">
          Plataformas com API
        </h2>
        <div className="space-y-4">
          {configurablePlatforms.map((platform) => {
            const config = getConfigForPlatform(platform.id);
            const colors = platformColors[platform.id];
            const fields = platformFields[platform.id];
            const isEditing = editingPlatform === platform.id;
            const isSaving = saving === platform.id;

            return (
              <div
                key={platform.id}
                className="bg-white rounded-xl border border-gray-200 overflow-hidden"
              >
                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-12 h-12 rounded-xl bg-gradient-to-br ${colors.gradient} flex items-center justify-center`}
                      >
                        <span className="text-lg font-bold text-white">
                          {platformLogos[platform.id]}
                        </span>
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">{platform.name}</h3>
                        <p className="text-xs text-gray-500">{platform.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {config ? (
                        <>
                          <button
                            onClick={() => handleToggle(platform.id)}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                              config.isActive ? 'bg-brand-500' : 'bg-gray-300'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                config.isActive ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                          <span
                            className={`text-xs font-medium ${
                              config.isActive ? 'text-green-600' : 'text-gray-500'
                            }`}
                          >
                            {config.isActive ? 'Ativo' : 'Inativo'}
                          </span>
                        </>
                      ) : (
                        <span className="flex items-center gap-1 text-xs font-medium text-gray-400">
                          <XCircle className="h-3.5 w-3.5" />
                          Nao configurado
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Config form */}
                  {isEditing && fields && (
                    <div className="mt-4 space-y-3 p-4 bg-gray-50 rounded-lg">
                      <p className="text-sm font-medium text-gray-700">{fields.label}</p>
                      {fields.fields.map((field) => (
                        <div key={field.key}>
                          <label className="block text-xs font-medium text-gray-600 mb-1">
                            {field.label}
                          </label>
                          <div className="relative">
                            <input
                              type={
                                showSecrets[field.key] ? 'text' : 'password'
                              }
                              value={formData[field.key] || ''}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  [field.key]: e.target.value,
                                }))
                              }
                              placeholder={field.placeholder}
                              className="w-full px-3 py-2 pr-10 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setShowSecrets((prev) => ({
                                  ...prev,
                                  [field.key]: !prev[field.key],
                                }))
                              }
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                              {showSecrets[field.key] ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      ))}
                      <div className="flex gap-2 pt-2">
                        <button
                          onClick={() => handleSave(platform.id)}
                          disabled={isSaving}
                          className="flex items-center gap-2 px-4 py-2 bg-brand-500 text-white text-sm font-medium rounded-lg hover:bg-brand-600 transition-colors disabled:opacity-50"
                        >
                          {isSaving ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="h-4 w-4" />
                          )}
                          Salvar
                        </button>
                        <button
                          onClick={() => {
                            setEditingPlatform(null);
                            setFormData({});
                          }}
                          className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Actions footer */}
                <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex items-center gap-2">
                  {!isEditing && (
                    <>
                      <button
                        onClick={() => handleEdit(platform.id)}
                        className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                      >
                        <Settings2 className="h-4 w-4" />
                        {config ? 'Editar credenciais' : 'Configurar'}
                      </button>
                      {config && (
                        <button
                          onClick={() => handleDelete(config.id)}
                          className="flex items-center gap-1.5 px-3 py-2 text-sm text-red-500 hover:bg-red-50 rounded-lg transition-colors ml-auto"
                        >
                          <Trash2 className="h-4 w-4" />
                          Remover
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
