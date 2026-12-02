// =============================================================================
// HIET DIGITAL CAMPUS — ROLE-AWARE CAMPUS AI ASSISTANT MODAL
// Himachal Institute of Engineering & Technology, Shahpur
// Strict UI/UX preservation with interactive conversation & role isolation
// =============================================================================

import React from 'react';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { NavTab } from '../common/Sidebar';
import { CampusAssistant } from './CampusAssistant';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Badge } from '../ui/badge';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab?: (tab: NavTab) => void;
}

export const CampusAiAssistantModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onNavigateTab
}) => {
  const { role, activeWorkspaceRole } = useAuth();
  const effectiveRole = (activeWorkspaceRole || role || 'student').toLowerCase();

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-xl p-0 flex flex-col overflow-hidden max-h-[92vh] gap-0 rounded-3xl">
        {/* Header */}
        <DialogHeader className="px-5 py-4 border-b border-slate-100 bg-slate-50/80 shrink-0 pr-12 space-y-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0f2942] text-amber-400 flex items-center justify-center shadow-xs shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <DialogTitle className="text-sm">HIET Campus Assistant</DialogTitle>
                <Badge variant="info" className="text-[10px] uppercase tracking-wider">
                  {effectiveRole}
                </Badge>
              </div>
              <DialogDescription className="text-[11px] leading-tight mt-0.5">
                Role-Aware Academic &amp; Campus Intelligence
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Modal Body: Active Campus Assistant */}
        <div className="flex-1 overflow-hidden flex flex-col">
          <CampusAssistant onNavigateTab={onNavigateTab} onClose={onClose} />
        </div>
      </DialogContent>
    </Dialog>
  );
};
