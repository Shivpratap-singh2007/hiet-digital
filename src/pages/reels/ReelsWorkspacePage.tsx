import React from 'react';
import { useRole } from '@/context/RoleContext';
import { ReelsFeedContainer } from '@/components/reels/ReelsFeedContainer';
import { useStudentReelsDeck } from '@/pages/reels/StudentReelsDeck';
import { useFacultyReelsDeck } from '@/pages/reels/FacultyReelsDeck';
import { useHodReelsDeck } from '@/pages/reels/HodReelsDeck';
import { useWardenReelsDeck } from '@/pages/reels/WardenReelsDeck';
import { useExecutiveReelsDeck } from '@/pages/reels/ExecutiveReelsDeck';
import {
  useAdminReelsDeck,
  useLibraryReelsDeck,
  useParentReelsDeck,
  useSecurityReelsDeck,
} from '@/pages/reels/SupportRoleDecks';

/**
 * Orchestrates the role-scoped Instagram Reels vertical snap deck.
 * Switching roles immediately swaps slides and resets scroll to Slide 1.
 */
export const ReelsWorkspacePage: React.FC = () => {
  const { activeRole, isHosteler, activeDepartmentId, activeHostelId } = useRole();

  // Call hooks unconditionally to satisfy React Rules of Hooks
  const studentDeck = useStudentReelsDeck();
  const facultyDeck = useFacultyReelsDeck();
  const hodDeck = useHodReelsDeck();
  const wardenDeck = useWardenReelsDeck();
  const execDeck = useExecutiveReelsDeck();
  const adminDeck = useAdminReelsDeck();
  const securityDeck = useSecurityReelsDeck();
  const libraryDeck = useLibraryReelsDeck();
  const parentDeck = useParentReelsDeck();

  const deckKey = `${activeRole}:${isHosteler ? 'hosteler' : 'day'}:${activeDepartmentId ?? ''}:${activeHostelId ?? ''}`;

  let activeSlides = facultyDeck.slides;
  switch (activeRole) {
    case 'student':
      activeSlides = studentDeck.slides;
      break;
    case 'hod':
      activeSlides = hodDeck.slides;
      break;
    case 'warden':
      activeSlides = wardenDeck.slides;
      break;
    case 'md':
    case 'principal':
      activeSlides = execDeck.slides;
      break;
    case 'admin':
      activeSlides = adminDeck.slides;
      break;
    case 'security_guard':
      activeSlides = securityDeck.slides;
      break;
    case 'library_staff':
      activeSlides = libraryDeck.slides;
      break;
    case 'parent':
      activeSlides = parentDeck.slides;
      break;
    default:
      activeSlides = facultyDeck.slides;
      break;
  }

  return <ReelsFeedContainer deckKey={deckKey} slides={activeSlides} />;
};
