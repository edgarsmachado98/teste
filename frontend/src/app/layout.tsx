import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Recruta - Plataforma de Recrutamento e Selecao',
  description:
    'Plataforma completa para gestao do processo de recrutamento e selecao de talentos.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-screen bg-surface-50 font-sans text-gray-900 antialiased">
        {children}
      </body>
    </html>
  );
}
