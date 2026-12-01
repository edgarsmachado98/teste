import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Recruta - Plataforma de Recrutamento',
  description: 'Plataforma de Recrutamento e Selecao',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="bg-gray-50 min-h-screen">{children}</body>
    </html>
  );
}
