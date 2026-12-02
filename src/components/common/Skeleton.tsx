import React from 'react';
import { Skeleton as ShadSkeleton } from '../ui/skeleton';
import { cn } from '../../lib/cn';

interface SkeletonProps {
  className?: string;
  variant?: 'text' | 'circular' | 'rectangular' | 'card' | 'statCard';
  count?: number;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  variant = 'rectangular',
  count = 1
}) => {
  const getVariantClasses = () => {
    switch (variant) {
      case 'circular':
        return 'rounded-full';
      case 'text':
        return 'h-3.5 rounded-md';
      case 'card':
        return 'h-32 rounded-2xl';
      case 'statCard':
        return 'h-24 rounded-2xl';
      case 'rectangular':
      default:
        return 'rounded-xl';
    }
  };

  if (count === 1) {
    return <ShadSkeleton className={cn(getVariantClasses(), className)} />;
  }

  return (
    <div className="space-y-2">
      {Array.from({ length: count }).map((_, i) => (
        <ShadSkeleton key={i} className={cn(getVariantClasses(), className)} />
      ))}
    </div>
  );
};
