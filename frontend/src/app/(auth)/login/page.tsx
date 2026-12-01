'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import api from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('token', data.access_token);
      localStorage.setItem('user', JSON.stringify(data.user));
      localStorage.setItem('organization', JSON.stringify(data.organization));
      router.push('/dashboard');
    } catch (err: any) {
      setError(
        err.response?.data?.message?.[0] ||
          err.response?.data?.message ||
          'Erro ao fazer login',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex">
      {/* Left panel */}
      <div className="hidden md:flex md:w-1/2 lg:w-[45%] gradient-sidebar relative overflow-hidden">
        <div className="pattern-dots absolute inset-0 opacity-5" />
        <div className="relative z-10 flex flex-col items-center justify-center w-full px-12">
          <div className="w-16 h-16 rounded-2xl gradient-brand flex items-center justify-center shadow-warm-lg">
            <span className="text-white text-2xl font-bold">R</span>
          </div>
          <h1 className="text-3xl font-bold text-white mt-6">Recruta</h1>
          <p className="text-lg text-white/60 mt-2 text-center">
            Encontre os melhores talentos
          </p>

          <div className="mt-12 space-y-4 w-full max-w-xs">
            {[
              'Pipeline visual de candidatos',
              'Gestao inteligente de vagas',
              'Acompanhamento completo',
            ].map((text) => (
              <div key={text} className="flex items-center gap-3">
                <span className="w-2 h-2 rounded-full bg-brand-500 shrink-0" />
                <span className="text-sm text-white/40">{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center bg-surface-50 px-6 py-12">
        <div className="w-full max-w-md animate-fade-in">
          {/* Mobile logo */}
          <div className="flex flex-col items-center mb-10 md:hidden">
            <div className="w-12 h-12 rounded-xl gradient-brand flex items-center justify-center">
              <span className="text-white text-lg font-bold">R</span>
            </div>
            <span className="text-xl font-bold text-gray-900 mt-3">Recruta</span>
          </div>

          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Bem-vindo de volta</h2>
            <p className="text-sm text-gray-500 mt-1">
              Entre na sua conta para continuar
            </p>
          </div>

          {error && (
            <div className="mb-6 rounded-xl bg-danger-50 border border-danger-100 px-4 py-3 text-sm text-danger-600 animate-slide-up">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-700 mb-1.5"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="seu@email.com"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700 mb-1.5"
              >
                Senha
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="Sua senha"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full h-12 text-base disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg
                    className="animate-spin h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                  </svg>
                  Entrando...
                </span>
              ) : (
                'Entrar'
              )}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-gray-500">
            Nao tem conta?{' '}
            <Link
              href="/registro"
              className="text-brand-500 hover:text-brand-600 font-semibold transition-colors"
            >
              Criar conta
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
