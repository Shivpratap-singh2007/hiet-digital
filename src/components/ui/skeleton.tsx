import React from 'react';
import { cn } from '../../lib/cn';

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-xl bg-slate-200/80', className)}
      aria-hidden="true"
      {...props}
    />
  );
}

export { Skeleton };

