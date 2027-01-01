import React, { useRef, useState } from 'react';
import { Download, Plus, Receipt, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { getExternalAdapterStatuses } from '@/services/adapters/externalAdapters';
import { getIstDateString } from '@/lib/istDate';
import { IdempotencyStore, createIdempotencyKey } from '@/lib/resilience';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  SkeletonBlock,
  StatCard,
} from '@/components/ui/Primitives';

export const FeesPage: React.FC = () => {
  const { user } = useAuth();
  const { activeRole, isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [selectedStudentId, setSelectedStudentId] = useState('usr-std-sahil');
  const [payAmount, setPayAmount] = useState(15000);
  const [payMode, setPayMode] = useState('UPI / NetBanking');
  const paymentIdempotencyRef = useRef(new IdempotencyStore());
  const lastIntentRef = useRef<{ sig: string; key: string } | null>(null);

  if (isLoading || !snapshot) {
    return <SkeletonBlock className="h-72" />;
  }

  const isParent = activeRole === 'parent';
  const canManageFees = ['admin', 'md', 'principal'].includes(activeRole);
  const students = snapshot.accounts.filter((a) => a.studentProfile);
  const linkedWard = students.find((a) => a.studentProfile?.parentUserId === user?.id);

  const targetStudent = isStudent
    ? user
    : isParent
    ? linkedWard ?? students[0]
    : students.find((a) => a.id === selectedStudentId) ?? students[0];

  const targetId = targetStudent?.id ?? 'usr-std-aditya';
  const feeData = snapshot.feesByStudent[targetId] ?? {
    academicYear: '2026-27',
    totalFeeInr: 80000,
    paidFeeInr: 80000,
    balanceInr: 0,
    receipts: [],
  };

  const payAdapter = getExternalAdapterStatuses().find((a) => a.id === 'payment_gateway');

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (payAmount <= 0) return;
    const sig = `${targetId}:${payAmount}:${payMode}`;
    if (!lastIntentRef.current || lastIntentRef.current.sig !== sig) {
      lastIntentRef.current = { sig, key: createIdempotencyKey('fee_payment') };
    }
    const { deduplicated, result: receiptNo } = paymentIdempotencyRef.current.runOnce(
      lastIntentRef.current.key,
      () => {
        const generatedNo = `HIET-FEE-2026-${Math.floor(100 + Math.random() * 899)}`;
        campusService.mutate((draft) => {
          if (!draft.feesByStudent[targetId]) {
            draft.feesByStudent[targetId] = { ...feeData, receipts: [...feeData.receipts] };
          }
          const ledger = draft.feesByStudent[targetId];
          const applied = Math.min(payAmount, ledger.balanceInr > 0 ? ledger.balanceInr : payAmount);
          ledger.paidFeeInr += applied;
          ledger.balanceInr = Math.max(0, ledger.totalFeeInr - ledger.paidFeeInr);
          ledger.receipts.unshift({
            id: `rcp-${Date.now()}`,
            receiptNo: generatedNo,
            amountInr: applied,
            paymentMode: payMode,
            paidAt: getIstDateString(),
          });
          if (ledger.balanceInr === 0 && draft.noDuesByStudent[targetId]) {
            const acct = draft.noDuesByStudent[targetId].find((u) => u.unit === 'accounts');
            if (acct) {
              acct.status = 'approved';
              acct.holdReason = undefined;
              acct.reviewedByName = user?.fullName ?? 'Accounts Office';
              acct.reviewedAt = getIstDateString();
            }
          }
        });
        return generatedNo;
      },
      10_000
    );
    if (deduplicated) {
      pushToast('Duplicate Prevented', `Receipt ${receiptNo} was already posted.`, 'info');
      return;
    }
    pushToast('Payment Recorded', `Receipt ${receiptNo} issued cleanly.`, 'success');
  };

  const handleDownloadReceipt = (receiptNo: string, amount: number, mode: string, paidAt: string) => {
    const content = [
      'HIET DIGITAL CAMPUS — OFFICIAL FEE RECEIPT',
      `Student: ${targetStudent?.fullName ?? ''} (${targetStudent?.studentProfile?.rollNo ?? ''})`,
      `Receipt Number: ${receiptNo}`,
      `Amount Paid: Rs. ${amount.toLocaleString('en-IN')}`,
      `Payment Mode: ${mode}`,
      `Date: ${paidAt}`,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receiptNo}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Receipt Downloaded', `${receiptNo} saved.`, 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Digital Fee Receipts & Accounts Ledger"
        subtitle={`Academic Year ${feeData.academicYear} • Auditable transaction history for ${targetStudent?.fullName ?? 'Student'}`}
        badge="Feature 19"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManageFees && (
              <Select
                value={targetId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-60"
              >
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName} ({st.studentProfile?.rollNo})
                  </option>
                ))}
              </Select>
            )}
            <Badge tone={payAdapter?.status === 'configured_live' ? 'safe' : 'pending'}>
              Payment Gateway: {payAdapter?.statusLabel ?? 'Ready for API Key'}
            </Badge>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Annual Institutional Fee" value={`Rs. ${feeData.totalFeeInr.toLocaleString('en-IN')}`} icon={Receipt} tone="navy" />
        <StatCard label="Total Paid" value={`Rs. ${feeData.paidFeeInr.toLocaleString('en-IN')}`} icon={ShieldCheck} tone="safe" />
        <StatCard
          label="Outstanding Balance"
          value={`Rs. ${feeData.balanceInr.toLocaleString('en-IN')}`}
          tone={feeData.balanceInr === 0 ? 'safe' : 'critical'}
          badge={feeData.balanceInr === 0 ? 'Zero Dues' : 'Pending'}
          icon={Receipt}
        />
      </div>

      {canManageFees && feeData.balanceInr > 0 && (
        <Card className="p-4">
          <form onSubmit={handleRecordPayment} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Amount Received (INR)</label>
              <Input name="payment-amount" type="number" inputMode="numeric" autoComplete="transaction-amount" min={100} value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Mode</label>
              <Select value={payMode} onChange={(e) => setPayMode(e.target.value)}>
                <option value="UPI / NetBanking">UPI / NetBanking</option>
                <option value="NEFT Institutional">NEFT Institutional</option>
                <option value="Bank Challan">Bank Challan</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant="primary" className="w-full">
                <Plus className="w-4 h-4" /> Record Payment & Auto-Clear Accounts No-Dues
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
          Auditable Payment Receipts
        </h2>
        {feeData.receipts.length === 0 ? (
          <p className="text-xs text-[#475569]">No receipts posted in current cycle.</p>
        ) : (
          <div className="space-y-2.5">
            {feeData.receipts.map((rcp) => (
              <div
                key={rcp.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="font-mono text-xs font-extrabold text-[#090D16]">{rcp.receiptNo}</p>
                  <p className="text-[11px] text-[#475569]">
                    {rcp.paymentMode} • Paid on {rcp.paidAt}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-extrabold text-[#059669]">
                    Rs. {rcp.amountInr.toLocaleString('en-IN')}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleDownloadReceipt(rcp.receiptNo, rcp.amountInr, rcp.paymentMode, rcp.paidAt)
                    }
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
