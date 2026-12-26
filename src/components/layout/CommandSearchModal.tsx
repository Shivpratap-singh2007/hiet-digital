import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { useDebounce } from '@/hooks/useDebounce';
import { getNavigationForActiveRole } from '@/components/layout/navigationConfig';
import { Input, Modal } from '@/components/ui/Primitives';

interface CommandSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CommandSearchModal: React.FC<CommandSearchModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { activeRole, isDayScholar } = useRole();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 200);

  const allItems = useMemo(() => {
    const plan = getNavigationForActiveRole(activeRole, isDayScholar);
    return [...plan.primaryTabs, ...plan.moreItems];
  }, [activeRole, isDayScholar]);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q)
    );
  }, [allItems, debouncedQuery]);

  const go = (path: string) => {
    setQuery('');
    onClose();
    navigate(path);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setQuery('');
        onClose();
      }}
      title="Quick Jump to Any Campus Module"
      subtitle="Role-authorized navigation • Search by feature, department, or keyword"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered[0]) {
                e.preventDefault();
                go(filtered[0].path);
              }
            }}
            placeholder="Type attendance, fees, mess, hostel, admit, library..."
            className="pl-10"
          />
        </div>

        <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1">
          {filtered.length === 0 ? (
            <p className="text-xs text-[#475569] py-6 text-center">
              No authorized campus module matched &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => go(item.path)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] hover:border-[#0A192F] hover:bg-[#F8FAFC] text-left transition-all group cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#F8FAFC] group-hover:bg-[#0A192F] group-hover:text-white text-[#0A192F] border border-[#E2E8F0] flex items-center justify-center shrink-0 transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#090D16] truncate">{item.label}</p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                        {item.section}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#0A192F] shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
};
