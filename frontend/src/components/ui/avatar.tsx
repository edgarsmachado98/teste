'use client';

import { cn } from '@/lib/utils';

const gradientPairs = [
  'from-brand-400 to-brand-600',
  'from-emerald-400 to-teal-600',
  'from-purple-400 to-purple-600',
  'from-amber-400 to-orange-500',
  'from-cyan-400 to-blue-500',
  'from-rose-400 to-pink-600',
];

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash);
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

const sizeMap = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
};

interface AvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function Avatar({ name, size = 'md', className }: AvatarProps) {
  const gradient = gradientPairs[hashName(name) % gradientPairs.length];

  return (
    <span
      className={cn(
        'rounded-full text-white font-semibold inline-flex items-center justify-center bg-gradient-to-br shrink-0',
        gradient,
        sizeMap[size],
        className,
      )}
      title={name}
    >
      {getInitials(name)}
    </span>
  );
}
