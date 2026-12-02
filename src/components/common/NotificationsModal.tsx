import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  CheckCheck,
  Clock,
  Trophy,
  AlertCircle,
  HelpCircle,
  Award,
  ShieldAlert,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { dataStore } from '../../lib/mockData';
import { apiService } from '../../lib/supabase';
import { Notification } from '../../types';
import { formatIndiaDateTime } from '../../lib/utils';
import { NavTab } from './Sidebar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { cn } from '../../lib/cn';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab?: (tab: NavTab) => void;
}

export const NotificationsModal: React.FC<Props> = ({ isOpen, onClose, onNavigateTab }) => {
  const { user, role } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [activeFilter, setActiveFilter] = useState<'all' | 'unread' | 'academic' | 'leaves'>('all');

  const loadNotifications = useCallback(() => {
    if (!user) return;
    const all = dataStore.getNotifications();
    const filtered = all.filter(n => {
      if (n.recipient_user_id === user.id) return true;
      if (n.user_id === user.id) return true;
      if (role === 'student' && n.type === 'notice') return true;
      if (role === 'principal' && (n.type === 'complaint' || n.type === 'leave' || n.type === 'report')) return true;
      if (role === 'managing_director' && (n.type === 'complaint' || n.type === 'report')) return true;
      if (role === 'hod' && (n.type === 'complaint' || n.type === 'leave' || n.type === 'attendance')) return true;
      if (role === 'teacher' && (n.type === 'attendance' || n.type === 'doubt' || n.type === 'leave')) return true;
      if (role === 'admin') return true;
      return false;
    });
    setNotifications(filtered);
  }, [user, role]);

  useEffect(() => {
    if (isOpen) {
      loadNotifications();
    }
  }, [isOpen, loadNotifications]);

  const unreadCount = notifications.filter(n => !n.is_read && !n.read).length;

  const handleMarkAsRead = async (id: string) => {
    await apiService.markNotificationAsRead(id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true, read: true } : n));
  };

  const handleMarkAllRead = async () => {
    if (user?.id) {
      await apiService.markAllNotificationsAsRead(user.id);
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true, read: true })));
    }
  };

  const handleItemClick = (n: Notification) => {
    handleMarkAsRead(n.id);
    if (!onNavigateTab) return;

    if (n.type === 'leave') {
      onNavigateTab('leaves');
      onClose();
    } else if (n.type === 'achievement') {
      onNavigateTab('achievements');
      onClose();
    } else if (n.type === 'complaint') {
      onNavigateTab('complaints');
      onClose();
    } else if (n.type === 'attendance') {
      onNavigateTab('attendance');
      onClose();
    } else if (n.type === 'doubt') {
      onNavigateTab('doubts');
      onClose();
    } else if (n.type === 'notice') {
      onNavigateTab('notices');
      onClose();
    }
  };

  const getNotificationIcon = (type?: string) => {
    switch (type) {
      case 'leave':
        return <Clock className="w-4 h-4 text-purple-600" />;
      case 'achievement':
        return <Trophy className="w-4 h-4 text-amber-600" />;
      case 'complaint':
        return <AlertCircle className="w-4 h-4 text-rose-600" />;
      case 'attendance':
        return <ShieldAlert className="w-4 h-4 text-rose-600" />;
      case 'doubt':
        return <HelpCircle className="w-4 h-4 text-cyan-600" />;
      case 'academic':
        return <Award className="w-4 h-4 text-emerald-600" />;
      default:
        return <Bell className="w-4 h-4 text-[#0f2942]" />;
    }
  };

  const getFilteredList = () => {
    switch (activeFilter) {
      case 'unread':
        return notifications.filter(n => !n.is_read && !n.read);
      case 'academic':
        return notifications.filter(n => n.type === 'academic' || n.type === 'achievement' || n.type === 'attendance');
      case 'leaves':
        return notifications.filter(n => n.type === 'leave');
      default:
        return notifications;
    }
  };

  const displayList = getFilteredList();

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[85vh] p-0 flex flex-col overflow-hidden gap-0">
        {/* Header */}
        <DialogHeader className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/80 shrink-0 pr-12 space-y-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0f2942] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <DialogTitle className="text-sm sm:text-base">College Notifications</DialogTitle>
                {unreadCount > 0 && (
                  <Badge variant="destructive" className="text-[10px] px-2 py-0">
                    {unreadCount} New
                  </Badge>
                )}
              </div>
              <DialogDescription className="text-[11px] mt-0.5">
                Official college circulars, leaves &amp; academic alerts
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Filter Pills & Mark All Read */}
        <div className="px-4 py-2.5 bg-white border-b border-slate-100 flex items-center justify-between gap-2 overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5 shrink-0">
            {[
              { id: 'all', label: `All (${notifications.length})` },
              { id: 'unread', label: `Unread (${unreadCount})` },
              { id: 'academic', label: 'Academics' },
              { id: 'leaves', label: 'Leaves' },
            ].map((filter) => (
              <Button
                key={filter.id}
                type="button"
                size="sm"
                variant={activeFilter === filter.id ? 'default' : 'secondary'}
                onClick={() => setActiveFilter(filter.id as typeof activeFilter)}
                className="h-7 px-2.5 text-[11px]"
              >
                {filter.label}
              </Button>
            ))}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="text-[11px] font-bold text-[#0f2942] hover:underline flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark all read</span>
            </button>
          )}
        </div>

        {/* Notifications List */}
        <div className="p-3 sm:p-4 overflow-y-auto flex-1 space-y-1.5">
          {displayList.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Bell className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-xs font-bold text-slate-600">No notifications in this filter</p>
              <p className="text-[11px] text-slate-400">You are all caught up with official college updates!</p>
            </div>
          ) : (
            displayList.map(n => {
              const isUnread = !n.is_read && !n.read;
              return (
                <div
                  key={n.id}
                  onClick={() => handleItemClick(n)}
                  className={cn(
                    'p-3 rounded-2xl transition cursor-pointer flex items-start gap-3 border',
                    isUnread
                      ? 'bg-blue-50/60 hover:bg-blue-50 border-blue-100'
                      : 'hover:bg-slate-50 border-transparent'
                  )}
                >
                  <div className="w-8 h-8 rounded-xl bg-white shadow-2xs border border-slate-200/80 flex items-center justify-center shrink-0 mt-0.5">
                    {getNotificationIcon(n.type)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-extrabold text-xs text-slate-900 truncate">
                        {n.title}
                      </h4>
                      <span className="text-[10px] text-slate-400 font-medium shrink-0">
                        {n.created_at ? formatIndiaDateTime(n.created_at) : (n.time || 'Today')}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">
                      {n.message || n.text}
                    </p>

                    <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-100/80">
                      <span className="text-[10px] font-bold text-[#0f2942] uppercase tracking-wider">
                        {n.type || 'Notice'}
                      </span>
                      <span className="text-[11px] font-semibold text-[#0f2942] hover:underline flex items-center gap-0.5">
                        <span>View Details</span>
                        <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>

                  {isUnread && (
                    <span className="w-2 h-2 rounded-full bg-[#0f2942] shrink-0 mt-2" />
                  )}
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
