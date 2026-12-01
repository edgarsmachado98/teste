'use client';

import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  trend?: { value: number; isPositive: boolean };
  className?: string;
}

export function StatsCard({
  title,
  value,
  icon,
  iconBg = 'bg-brand-50',
  iconColor = 'text-brand-500',
  trend,
  className,
}: StatsCardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-surface-200 bg-white shadow-warm p-6 transition-all duration-200 hover:shadow-warm-md',
        className,
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-500 uppercase tracking-wide">
            {title}
          </p>
          <div className="mt-3 flex items-baseline gap-3">
            <p className="text-3xl font-bold text-gray-900 animate-count-up">
              {value}
            </p>
            {trend && (
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 text-xs font-semibold rounded-full px-2 py-0.5',
                  trend.isPositive
                    ? 'bg-success-50 text-success-600'
                    : 'bg-danger-50 text-danger-500',
                )}
              >
                {trend.isPositive ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {trend.value}%
              </span>
            )}
          </div>
        </div>
        {icon && (
          <div
            className={cn(
              'w-11 h-11 rounded-xl flex items-center justify-center shrink-0',
              iconBg,
              iconColor,
            )}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
