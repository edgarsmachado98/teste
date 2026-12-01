'use client';

interface EmptyStateProps {
  title: string;
  description: string;
  children?: React.ReactNode;
}

export function EmptyState({ title, description, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 animate-fade-in">
      <svg
        width="120"
        height="120"
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="mb-6 opacity-60"
      >
        <rect
          x="24"
          y="16"
          width="72"
          height="88"
          rx="8"
          stroke="#D4C9AE"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="6 4"
        />
        <rect
          x="36"
          y="36"
          width="32"
          height="3"
          rx="1.5"
          fill="#D4C9AE"
        />
        <rect
          x="36"
          y="46"
          width="48"
          height="3"
          rx="1.5"
          fill="#D4C9AE"
        />
        <rect
          x="36"
          y="56"
          width="40"
          height="3"
          rx="1.5"
          fill="#D4C9AE"
        />
        <rect
          x="36"
          y="66"
          width="24"
          height="3"
          rx="1.5"
          fill="#D4C9AE"
        />
        <circle cx="88" cy="88" r="20" fill="#F8F4EC" stroke="#D4C9AE" strokeWidth="2" />
        <path
          d="M82 88L86 92L94 84"
          stroke="#E8613C"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <h3 className="text-lg font-semibold text-gray-700">{title}</h3>
      <p className="mt-1.5 text-sm text-gray-400 max-w-sm text-center leading-relaxed">
        {description}
      </p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}
