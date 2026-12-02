import React, { useState } from 'react';
import {
  Bell,
  LogOut,
  User,
  Menu,
  ShieldCheck,
  Briefcase,
  GraduationCap,
  ChevronDown,
  Sparkles,
  Search,
  Download,
  Settings
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePwa } from '../../context/PwaContext';
import { dataStore } from '../../lib/mockData';
import { getAppEnvironment, isProduction } from '../../lib/envConfig';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Avatar, AvatarFallback } from '../ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '../ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '../ui/dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';

interface Props {
  onToggleSidebar: () => void;
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
  onOpenLogin?: () => void;
  onOpenAiAssistant?: () => void;
  onOpenSearch?: () => void;
  onNavigateHome?: () => void;
}

export const Navbar: React.FC<Props> = ({
  onToggleSidebar,
  onOpenNotifications,
  onOpenProfile,
  onOpenSettings,
  onOpenLogin,
  onOpenAiAssistant,
  onOpenSearch,
  onNavigateHome
}) => {
  const { user, logout, role } = useAuth();
  const { isInstallable, isInstalled, isIos, installApp, setShowIosModal } = usePwa();
  const [logoError, setLogoError] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const notificationsList = dataStore.getNotifications();
  const userNotifications = notificationsList.filter(n => {
    if (!user) return false;
    if (n.recipient_user_id === user.id || n.user_id === user.id) return true;
    if (role === 'student' && n.type === 'notice') return true;
    if (role === 'hod' && (n.type === 'complaint' || n.type === 'leave' || n.type === 'attendance')) return true;
    if (role === 'teacher' && (n.type === 'attendance' || n.type === 'doubt' || n.type === 'leave')) return true;
    if (role === 'admin' || role === 'principal') return true;
    return false;
  });

  const unreadCount = userNotifications.filter(n => !n.is_read && !n.read).length;

  const getRoleLabel = () => {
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
      case 'technical_staff':
        return 'IT / Technical Staff';
      default:
        return 'HIET Member';
    }
  };

  const getRoleIcon = () => {
    switch (role) {
      case 'student':
        return <GraduationCap className="w-3.5 h-3.5 text-[#0f2942]" />;
      case 'teacher':
      case 'hod':
        return <Briefcase className="w-3.5 h-3.5 text-[#0f2942]" />;
      default:
        return <ShieldCheck className="w-3.5 h-3.5 text-[#0f2942]" />;
    }
  };

  const handleConfirmSignOut = async () => {
    setShowLogoutConfirm(false);
    if (typeof window !== 'undefined') {
      sessionStorage.clear();
      localStorage.removeItem('hiet_current_user');
    }
    await logout();
  };

  return (
    <TooltipProvider delayDuration={200}>
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#D7DEE8] transition-colors">
        <div className="w-full px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Left: Hamburger Menu & HIET Branding */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {user && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onToggleSidebar}
                className="lg:hidden text-[#0f2942]"
                aria-label="Toggle navigation drawer"
              >
                <Menu className="w-5 h-5" />
              </Button>
            )}

            <div
              onClick={onNavigateHome}
              className={`flex items-center gap-2.5 sm:gap-3 select-none ${onNavigateHome ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''}`}
              role={onNavigateHome ? 'button' : undefined}
              tabIndex={onNavigateHome ? 0 : undefined}
              onKeyDown={onNavigateHome ? (e) => { if (e.key === 'Enter' || e.key === ' ') onNavigateHome(); } : undefined}
              aria-label="HIET Digital Campus Home"
            >
              <div className="w-10 h-10 rounded-xl bg-white p-1 border border-[#D7DEE8] flex items-center justify-center shrink-0 shadow-2xs">
                {!logoError ? (
                  <img
                    src="/images/hiet_crest.png"
                    alt="HIET Logo"
                    onError={() => setLogoError(true)}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full rounded-lg bg-[#0f2942] flex items-center justify-center text-white font-extrabold text-sm">
                    H
                  </div>
                )}
              </div>

              <div>
                <span className="font-display font-extrabold text-[#0B2545] text-xs sm:text-sm md:text-base tracking-tight block leading-tight">
                  HIET GROUP OF INSTITUTIONS
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[11px] text-[#64748B] font-semibold block leading-none">
                    HIET Digital Campus
                  </span>
                  {((role === 'principal' || role === 'admin') && !isProduction()) && (
                    <Badge variant="warning" className="hidden sm:inline-flex px-1.5 py-0 text-[9px] uppercase">
                      {getAppEnvironment() === 'staging' ? 'Staging' : 'Development'}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Search, AI Assistant, Notifications, Profile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {user && onOpenSearch && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenSearch}
                className="hidden md:flex items-center gap-2 bg-[#F3F5F8] hover:bg-slate-200/70 text-[#64748B] font-medium h-9 px-3"
                title="Search campus features (Ctrl+K)"
              >
                <Search className="w-3.5 h-3.5 text-[#64748B]" />
                <span>Search...</span>
                <kbd className="px-1.5 py-0.5 text-[9px] bg-white border border-[#D7DEE8] rounded font-mono text-[#64748B] shadow-2xs">
                  Ctrl K
                </kbd>
              </Button>
            )}

            {user && onOpenAiAssistant && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={onOpenAiAssistant}
                    aria-label="HIET Campus AI Assistant"
                    className="group"
                  >
                    <Sparkles className="w-4 h-4 text-amber-500 group-hover:scale-110 transition-transform" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>HIET Campus AI Assistant</TooltipContent>
              </Tooltip>
            )}

            {!isInstalled && (isInstallable || isIos) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (isIos) setShowIosModal(true);
                  else installApp();
                }}
                className="hidden lg:flex bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                title="Install HIET Campus App on your device"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700" />
                <span>Install App</span>
              </Button>
            )}

            {user ? (
              <>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={onOpenNotifications}
                      aria-label="View notifications"
                      className="relative"
                    >
                      <Bell className="w-4 h-4" />
                      {unreadCount > 0 && (
                        <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#0f2942] ring-2 ring-white" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Notifications</TooltipContent>
                </Tooltip>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#F3F5F8] border border-[#D7DEE8] hover:border-[#0f2942]/60 transition cursor-pointer select-none text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f2942]"
                      title="User Profile Menu"
                    >
                      <Avatar className="w-6 h-6 rounded-lg border-none">
                        <AvatarFallback className="rounded-lg text-xs bg-[#0f2942]">
                          {user.name?.charAt(0) || 'H'}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-xs font-bold text-[#172B4D] max-w-[90px] sm:max-w-[130px] truncate">
                        {user.name}
                      </span>

                      <span className="text-[10px] text-[#64748B] font-semibold hidden md:inline-flex items-center gap-1 border-l border-[#D7DEE8] pl-2">
                        {getRoleIcon()}
                        <span>{getRoleLabel()}</span>
                      </span>

                      <ChevronDown className="w-3.5 h-3.5 text-[#64748B] ml-0.5" />
                    </button>
                  </DropdownMenuTrigger>

                  <DropdownMenuContent align="end" className="w-64">
                    <DropdownMenuLabel className="p-2.5 font-normal">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="w-9 h-9 rounded-xl border-none shadow-2xs">
                          <AvatarFallback className="bg-[#0f2942] text-sm">
                            {user.name?.charAt(0) || 'H'}
                          </AvatarFallback>
                        </Avatar>
                        <div className="overflow-hidden min-w-0">
                          <h4 className="font-bold text-xs text-[#172B4D] truncate">
                            {user.name}
                          </h4>
                          <p className="text-[11px] text-[#0f2942] font-semibold truncate">
                            {getRoleLabel()}
                          </p>
                          <span className="text-[10px] text-[#64748B] block truncate font-mono">
                            {user.email || user.identifier}
                          </span>
                        </div>
                      </div>
                    </DropdownMenuLabel>

                    <DropdownMenuSeparator />

                    <DropdownMenuItem onClick={() => onOpenProfile?.()}>
                      <User className="w-4 h-4 text-[#0f2942]" />
                      <span>My Profile</span>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      onClick={() => {
                        if (onOpenSettings) onOpenSettings();
                        else onOpenProfile?.();
                      }}
                    >
                      <Settings className="w-4 h-4 text-[#0f2942]" />
                      <span>Settings</span>
                    </DropdownMenuItem>

                    <DropdownMenuSeparator />

                    <DropdownMenuItem
                      onClick={() => setShowLogoutConfirm(true)}
                      className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                    >
                      <LogOut className="w-4 h-4 text-rose-500" />
                      <span>Sign Out</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Button type="button" onClick={onOpenLogin}>
                Sign In
              </Button>
            )}
          </div>
        </div>

        {/* Accessible Logout Confirmation Dialog */}
        <Dialog open={showLogoutConfirm} onOpenChange={setShowLogoutConfirm}>
          <DialogContent className="max-w-sm text-center p-6">
            <DialogHeader className="items-center text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 mb-1">
                <LogOut className="w-6 h-6" />
              </div>
              <DialogTitle>Sign Out Confirmation</DialogTitle>
              <DialogDescription>
                Are you sure you want to sign out? Your session will be safely cleared and you will be redirected to the institutional sign in portal.
              </DialogDescription>
            </DialogHeader>

            <DialogFooter className="sm:justify-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleConfirmSignOut}
                className="flex-1"
              >
                Yes, Sign Out
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </header>
    </TooltipProvider>
  );
};
