import type React from 'react';
import type { LucideIcon } from 'lucide-react';

export type ReelTone = 'navy' | 'black' | 'white';

export interface ReelRenderContext {
  goToSlide: (index: number) => void;
  openModuleSheet: (modulePath: string, title?: string) => void;
  openCustomSheet: (opts: { title: string; subtitle?: string; content: React.ReactNode }) => void;
  closeSheet: () => void;
}

export interface ReelSlideDef {
  id: string;
  title: string;
  shortLabel: string;
  tone: ReelTone;
  badge?: string;
  icon: LucideIcon;
  wide?: boolean;
  render: (ctx: ReelRenderContext) => React.ReactNode;
}
