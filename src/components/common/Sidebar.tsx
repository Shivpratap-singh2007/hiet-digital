import React, { useEffect } from 'react';
import {
  LayoutDashboard,
  User,
  Settings,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getNavigationForRole } from '../../config/navigation';
import { isStudentHosteler } from '../../lib/utils';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Separator } from '../ui/separator';
import { cn } from '../../lib/cn';

export type NavTab = 
  | 'dashboard'
  | 'attendance'
  | 'classes'
  | 'academics'
  | 'services'
  | 'department'
  | 'reports'
  | 'sessional_results'
  | 'timetable'
  | 'syllabus_progress'
  | 'social_links'
  | 'gate_pass'
  | 'gate_scanner'
  | 'reconciliation'
  | 'fines'
  | 'principal_analytics'
  | 'push_settings'
  | 'cgpa'
  | 'maps'
  | 'gallery'
  | 'assignments'
  | 'submissions'
  | 'achievements'
  | 'syllabus'
  | 'pyqs'
  | 'leaves'
  | 'complaints'
  | 'doubts'
  | 'calendar'
  | 'notices'
  | 'profile'
  | 'students_mgmt'
  | 'teachers_mgmt'
  | 'academic_mgmt'
  | 'academic_catalog'
  | 'resources'
  | 'content_mgmt'
  | 'audit_log'
  | 'import_data'
  | 'smartboard'
  | 'campus_presence'
  | 'hostel_outpass'
  | 'no_dues'
  | 'events'
  | 'lost_found'
  | 'maintenance'
  | 'campus_zones'
  | 'campus_operations'
  | 'ai_campus'
  | 'ai_attendance_insights'
  | 'ai_smart_board_summary'
  | 'ai_complaint_routing'
  | 'ai_campus_assistant'
  | 'ai_zone_presence'
  | 'ai_ble_zone_pilot'
  | 'ai_knowledge_search'
  | 'ai_occupancy_analytics'
  | 'ai_smart_waste'
  | 'fees'
  | 'admit_card'
  | 'library'
  | 'transport'
  | 'mess'
  | 'placements'
  | 'id_card'
  | 'parent_portal'
  | 'emergency_sos'
  | 'settings';

interface Props {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<Props> = ({
  currentTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile
}) => {
  const { role, user } = useAuth();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpenMobile) {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpenMobile, onCloseMobile]);

  useEffect(() => {
    if (isOpenMobile) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpenMobile]);

  const getMenuItems = () => {
    const configuredItems = getNavigationForRole(role);
    if (configuredItems.length > 0) {
      const student = user?.studentMaster;
      const isHosteler = isStudentHosteler(student);

      return configuredItems
        .filter(item => {
          if (role === 'student' && item.id === 'hostel_outpass' && !isHosteler) {
            return false;
          }
          return true;
        })
        .map(item => ({
          id: item.id as NavTab,
          label: item.label,
          icon: item.icon
        }));
    }
    return [
      { id: 'dashboard' as NavTab, label: 'Overview', icon: LayoutDashboard },
      { id: 'profile' as NavTab, label: 'My Profile', icon: User },
      { id: 'settings' as NavTab, label: 'Settings', icon: Settings }
    ];
  };

  const getRoleDisplayName = () => {
    switch (role) {
      case 'managing_director':
      case 'md':
        return 'Managing Director';
      case 'admin':
      case 'principal':
        return 'Principal';
      case 'hod':
        return 'HOD';
      case 'teacher':
      case 'faculty':
        return user?.activeRoles?.includes('hod') ? 'Faculty Member (HOD)' : 'Faculty Member';
      case 'student':
        return 'Student';
      case 'security_guard':
      case 'security':
        return 'Security Staff';
      case 'warden':
        return 'Hostel Warden';
      case 'library_staff':
        return 'Library Staff';
      case 'lab_staff':
        return 'Laboratory In-Charge';
      case 'it_staff':
        return 'IT Administrator';
      case 'technical_staff':
        return 'Technical Staff';
      default:
        return 'HIET Member';
    }
  };

  const menuItems = getMenuItems();

  const handleItemClick = (tab: NavTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  return (
    <>
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-xs lg:hidden transition-opacity"
          aria-hidden="true"
        />
      )}

      <aside
        id="side-navigation-drawer"
        role="navigation"
        aria-label="Campus Navigation Drawer"
        className={cn(
          'fixed top-16 bottom-0 left-0 z-40 w-72 sm:w-80 lg:w-64 bg-[#0f2942] text-white border-r border-white/10 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0',
          isOpenMobile ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        )}
      >
        {/* Drawer Header: HIET Identity & Authenticated User Profile */}
        <div className="p-4 border-b border-white/10 bg-[#0b1f33] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar className="w-10 h-10 rounded-xl border border-white/20 shadow-xs">
              <AvatarFallback className="bg-white/15 text-white font-extrabold text-sm">
                {user?.name?.charAt(0) || 'H'}
              </AvatarFallback>
            </Avatar>
            <div className="overflow-hidden min-w-0">
              <h4 className="text-xs font-bold text-white truncate">
                {user?.name || 'Verified Member'}
              </h4>
              <p className="text-[11px] text-sky-300 truncate font-semibold">
                {getRoleDisplayName()}
              </p>
              <span className="text-[10px] text-slate-300/80 block truncate font-mono">
                {user?.identifier || user?.email}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 lg:hidden transition cursor-pointer"
            aria-label="Close Navigation Drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Label */}
        <div className="px-4 pt-3.5 pb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-300/80 shrink-0">
          <span>Campus Modules</span>
          <Badge variant="outline" className="text-[9px] font-mono px-1.5 py-0.5 bg-white/10 text-sky-200 border-white/15">
            {menuItems.length}
          </Badge>
        </div>

        {/* Navigation Items List */}
        <div className="flex-1 overflow-y-auto px-2.5 py-1.5 space-y-0.5">
          {menuItems.map(item => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleItemClick(item.id)}
                className={cn(
                  'group w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer',
                  isActive
                    ? 'bg-white text-[#0f2942] shadow-sm font-bold'
                    : 'text-slate-200/90 hover:text-white hover:bg-white/10'
                )}
                aria-current={isActive ? 'page' : undefined}
              >
                <div
                  className={cn(
                    'p-1 rounded-lg transition-colors',
                    isActive
                      ? 'text-[#0f2942] bg-[#0f2942]/10'
                      : 'text-slate-300/80 group-hover:text-white'
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                </div>
                <span className="truncate flex-1">{item.label}</span>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0f2942] shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        <Separator className="bg-white/10" />

        {/* Drawer Footer */}
        <div className="p-3 bg-[#0b1f33] shrink-0">
          <div className="flex items-center justify-center gap-2 text-[11px] text-slate-300">
            <img
              src="/images/hiet_crest.png"
              alt="HIET"
              className="w-4 h-4 object-contain rounded-full bg-white p-0.5"
            />
            <span className="font-bold text-white/90 tracking-tight">
              HIET GROUP OF INSTITUTIONS
            </span>
          </div>
        </div>
      </aside>
    </>
  );
};
