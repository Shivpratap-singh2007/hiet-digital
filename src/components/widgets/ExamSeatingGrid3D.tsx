import React, { useState } from 'react';
import { DoorOpen, Eye, MapPin, Monitor } from 'lucide-react';
import { Badge, Button, Card } from '@/components/ui/Primitives';

interface ExamSeatingGrid3DProps {
  hallName: string;
  assignedSeat: string; // e.g., "Desk C-3"
  studentName?: string;
  rollNo?: string;
  rows?: string[];
  cols?: number;
}

export const ExamSeatingGrid3D: React.FC<ExamSeatingGrid3DProps> = ({
  hallName,
  assignedSeat,
  studentName,
  rollNo,
  rows = ['A', 'B', 'C', 'D', 'E'],
  cols = 4,
}) => {
  const [perspective3D, setPerspective3D] = useState(true);
  const normalizedAssigned = assignedSeat.replace(/^Desk\s+/i, '').trim().toUpperCase();

  return (
    <Card className="p-5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#0A192F]" />
            <h3 className="text-sm font-extrabold text-[#090D16]">{hallName}</h3>
            <Badge tone="navy" className="font-mono">
              {assignedSeat}
            </Badge>
          </div>
          {studentName && (
            <p className="text-xs text-[#475569] mt-1">
              Examinee: <span className="font-bold text-[#090D16]">{studentName}</span>{' '}
              {rollNo && <span className="font-mono">({rollNo})</span>}
            </p>
          )}
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setPerspective3D((p) => !p)}
        >
          <Eye className="w-3.5 h-3.5" />
          {perspective3D ? 'Switch to 2D Top View' : 'Switch to 3D Hall View'}
        </Button>
      </div>

      {/* 3D Hall Visualization Stage */}
      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 sm:p-8 flex flex-col items-center overflow-x-auto">
        <div
          className="w-full max-w-xl transition-transform duration-500"
          style={
            perspective3D
              ? {
                  transform: 'perspective(920px) rotateX(18deg)',
                  transformStyle: 'preserve-3d',
                }
              : undefined
          }
        >
          {/* Invigilator podium + Blackboard */}
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[10px] font-bold text-[#475569]">
              <DoorOpen className="w-3.5 h-3.5 text-[#0A192F]" /> Entry Gate
            </div>
            <div className="flex-1 bg-[#090D16] text-white py-2 px-4 rounded-xl text-center border border-slate-800 shadow-md">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest">
                <Monitor className="w-3.5 h-3.5" /> Invigilator Desk & Whiteboard Front
              </div>
            </div>
          </div>

          {/* Configurable 5x4 Seat Matrix */}
          <div className="space-y-3">
            {rows.map((rowLetter) => (
              <div key={rowLetter} className="grid grid-cols-[24px_1fr] items-center gap-3">
                <span className="font-mono text-xs font-extrabold text-[#475569] text-center">
                  {rowLetter}
                </span>
                <div
                  className="grid gap-3"
                  style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: cols }, (_, idx) => {
                    const seatCode = `${rowLetter}-${idx + 1}`;
                    const isMine = seatCode === normalizedAssigned;

                    return (
                      <div
                        key={seatCode}
                        className={`relative rounded-xl py-3 px-2 text-center border transition-all ${
                          isMine
                            ? 'bg-[#0A192F] text-white border-[#090D16] shadow-lg scale-105 ring-2 ring-[#1D3B66]/40'
                            : 'bg-white text-[#475569] border-[#E2E8F0]'
                        }`}
                      >
                        <p className="font-mono text-xs font-extrabold">{seatCode}</p>
                        <p className="text-[9px] uppercase tracking-wider mt-0.5 font-bold opacity-80">
                          {isMine ? 'YOUR DESK' : 'Seat'}
                        </p>
                        {isMine && (
                          <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-[#059669] border-2 border-white animate-pulse" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#0A192F] inline-block" /> Assigned Desk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-white border border-[#E2E8F0] inline-block" /> Other Desks
          </span>
        </div>
        <span className="font-mono font-semibold text-[#090D16]">
          Grid: {rows.length} Rows × {cols} Columns
        </span>
      </div>
    </Card>
  );
};
