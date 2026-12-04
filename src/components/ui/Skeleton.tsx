import React from 'react';

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = 'h-6 w-full' }) => (
  <div className={`animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800 ${className}`} />
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-3 p-4">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-4">
        <SkeletonBlock className="h-9 w-12" />
        <SkeletonBlock className="h-9 flex-1" />
        <SkeletonBlock className="h-9 w-24" />
      </div>
    ))}
  </div>
);
