'use client';

import { cn } from '@/lib/utils';

const dotSizes = {
  sm: 'w-1.5 h-1.5',
  md: 'w-2.5 h-2.5',
  lg: 'w-3.5 h-3.5',
};

const gapSizes = {
  sm: 'gap-1',
  md: 'gap-1.5',
  lg: 'gap-2',
};

interface LoadingProps {
  size?: 'sm' | 'md' | 'lg';
  fullPage?: boolean;
}

export function Loading({ size = 'md', fullPage = false }: LoadingProps) {
  const dots = (
    <div className={cn('flex items-center', gapSizes[size])}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cn(
            'rounded-full bg-brand-500 animate-pulse-soft',
            dotSizes[size],
          )}
          style={{ animationDelay: `${i * 0.2}s` }}
        />
      ))}
    </div>
  );

  if (fullPage) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 animate-fade-in">
        {dots}
        <p className="text-sm text-gray-400 font-medium">Carregando...</p>
      </div>
    );
  }

  return dots;
}
