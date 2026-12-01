'use client';

import { Plus } from 'lucide-react';

interface HeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function Header({ title, subtitle, actionLabel, onAction }: HeaderProps) {
  return (
    <header className="py-6 flex items-center justify-between">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>
        )}
      </div>
      {actionLabel && onAction && (
        <button onClick={onAction} className="btn-primary">
          <Plus className="h-4 w-4" />
          {actionLabel}
        </button>
      )}
    </header>
  );
}
