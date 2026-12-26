import React, { Suspense, lazy } from 'react';
import { useRole } from '@/context/RoleContext';
import { ReelsFeedContainer } from '@/components/reels/ReelsFeedContainer';
import { SkeletonBlock } from '@/components/ui/Primitives';
import type { ReelSlideDef } from '@/components/reels/types';

interface DeckViewProps {
  deckKey: string;
}

const DeckRenderer: React.FC<{ deckKey: string; slides: ReelSlideDef[] }> = ({ deckKey, slides }) => (
  <ReelsFeedContainer deckKey={deckKey} slides={slides} />
);

// Code-split each role deck into its own chunk so initial page load stays light
const StudentDeckView = lazy(() =>
  import('@/pages/reels/StudentReelsDeck').then((m) => ({
    default: ({ deckKey }: DeckViewProps) => <DeckRenderer deckKey={deckKey} slides={m.useStudentReelsDeck().slides} />,
  }))
);
const FacultyDeckView = lazy(() =>
  import('@/pages/reels/FacultyReelsDeck').then((m) => ({
    default: ({ deckKey }: DeckViewProps) => <DeckRenderer deckKey={deckKey} slides={m.useFacultyReelsDeck().slides} />,
  }))
);
const HodDeckView = lazy(() =>
  import('@/pages/reels/HodReelsDeck').then((m) => ({
    default: ({ deckKey }: DeckViewProps) => <DeckRenderer deckKey={deckKey} slides={m.useHodReelsDeck().slides} />,
  }))
);
const WardenDeckView = lazy(() =>
  import('@/pages/reels/WardenReelsDeck').then((m) => ({
    default: ({ deckKey }: DeckViewProps) => <DeckRenderer deckKey={deckKey} slides={m.useWardenReelsDeck().slides} />,
  }))
);
const ExecutiveDeckView = lazy(() =>
  import('@/pages/reels/ExecutiveReelsDeck').then((m) => ({
    default: ({ deckKey }: DeckViewProps) => <DeckRenderer deckKey={deckKey} slides={m.useExecutiveReelsDeck().slides} />,
  }))
);
const AdminDeckView = lazy(() =>
  import('@/pages/reels/SupportRoleDecks').then((m) => ({
    default: ({ deckKey }: DeckViewProps) => <DeckRenderer deckKey={deckKey} slides={m.useAdminReelsDeck().slides} />,
  }))
);
const SecurityDeckView = lazy(() =>
  import('@/pages/reels/SupportRoleDecks').then((m) => ({
    default: ({ deckKey }: DeckViewProps) => <DeckRenderer deckKey={deckKey} slides={m.useSecurityReelsDeck().slides} />,
  }))
);
const LibraryDeckView = lazy(() =>
  import('@/pages/reels/SupportRoleDecks').then((m) => ({
    default: ({ deckKey }: DeckViewProps) => <DeckRenderer deckKey={deckKey} slides={m.useLibraryReelsDeck().slides} />,
  }))
);
const ParentDeckView = lazy(() =>
  import('@/pages/reels/SupportRoleDecks').then((m) => ({
    default: ({ deckKey }: DeckViewProps) => <DeckRenderer deckKey={deckKey} slides={m.useParentReelsDeck().slides} />,
  }))
);

const DeckFallback: React.FC = () => (
  <div className="h-[100dvh] w-full bg-[#F8FAFC] flex items-center justify-center p-6">
    <div className="w-full max-w-md space-y-3">
      <SkeletonBlock className="h-10 w-44" />
      <SkeletonBlock className="h-64 w-full" />
      <SkeletonBlock className="h-12 w-full" />
    </div>
  </div>
);

export const ReelsWorkspacePage: React.FC = () => {
  const { activeRole, isHosteler, activeDepartmentId, activeHostelId } = useRole();
  const deckKey = `${activeRole}:${isHosteler ? 'hosteler' : 'day'}:${activeDepartmentId ?? ''}:${activeHostelId ?? ''}`;

  let content: React.ReactNode;
  switch (activeRole) {
    case 'student':
      content = <StudentDeckView deckKey={deckKey} />;
      break;
    case 'hod':
      content = <HodDeckView deckKey={deckKey} />;
      break;
    case 'warden':
      content = <WardenDeckView deckKey={deckKey} />;
      break;
    case 'md':
    case 'principal':
      content = <ExecutiveDeckView deckKey={deckKey} />;
      break;
    case 'admin':
      content = <AdminDeckView deckKey={deckKey} />;
      break;
    case 'security_guard':
      content = <SecurityDeckView deckKey={deckKey} />;
      break;
    case 'library_staff':
      content = <LibraryDeckView deckKey={deckKey} />;
      break;
    case 'parent':
      content = <ParentDeckView deckKey={deckKey} />;
      break;
    default:
      content = <FacultyDeckView deckKey={deckKey} />;
      break;
  }

  return <Suspense fallback={<DeckFallback />}>{content}</Suspense>;
};
