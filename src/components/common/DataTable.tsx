import React from 'react';
import { Card } from '../ui/card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../ui/table';
import { cn } from '../../lib/cn';

export interface Column<T> {
  key: string;
  header: string;
  render?: (item: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (item: T) => string;
  renderMobileCard?: (item: T) => React.ReactNode;
  emptyState?: React.ReactNode;
  loading?: boolean;
  onRowClick?: (item: T) => void;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  renderMobileCard,
  emptyState,
  loading = false,
  onRowClick,
  className = ''
}: DataTableProps<T>) {
  if (loading) {
    return (
      <Card className="p-8 text-center text-xs text-slate-500">
        <div className="inline-block w-6 h-6 border-2 border-slate-200 border-t-[#0f2942] rounded-full animate-spin mb-2" />
        <p className="font-medium">Loading records...</p>
      </Card>
    );
  }

  if (data.length === 0) {
    return <>{emptyState}</>;
  }

  return (
    <div className={cn('space-y-3 w-full max-w-full overflow-hidden', className)}>
      {/* Desktop Table View */}
      <Card className="hidden md:block overflow-hidden w-full border-slate-200">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {columns.map(col => (
                <TableHead key={col.key} className={col.className}>
                  {col.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map(item => {
              const rowKey = keyExtractor(item);
              return (
                <TableRow
                  key={rowKey}
                  onClick={() => onRowClick && onRowClick(item)}
                  className={cn(onRowClick && 'cursor-pointer')}
                >
                  {columns.map(col => (
                    <TableCell key={col.key} className={col.className}>
                      {col.render ? col.render(item) : String((item as Record<string, unknown>)[col.key] ?? '')}
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      {/* Mobile Card / Stacked View */}
      <div className="block md:hidden space-y-2.5 w-full">
        {data.map(item => {
          const cardKey = keyExtractor(item);
          if (renderMobileCard) {
            return (
              <div key={cardKey} onClick={() => onRowClick && onRowClick(item)} className="w-full">
                {renderMobileCard(item)}
              </div>
            );
          }

          return (
            <Card
              key={cardKey}
              onClick={() => onRowClick && onRowClick(item)}
              className={cn('p-4 space-y-2 text-xs w-full', onRowClick && 'cursor-pointer hover:border-[#0f2942]/40')}
            >
              {columns.map(col => (
                <div key={col.key} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-1.5 last:border-b-0 last:pb-0">
                  <span className="font-semibold text-slate-500 text-[11px] uppercase tracking-wider shrink-0 mt-0.5">
                    {col.header}
                  </span>
                  <div className="text-right text-slate-900 font-medium min-w-0 break-words flex-1">
                    {col.render ? col.render(item) : String((item as Record<string, unknown>)[col.key] ?? '')}
                  </div>
                </div>
              ))}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
