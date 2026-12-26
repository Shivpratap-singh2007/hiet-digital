import React, { useState } from 'react';
import { Sparkles, CheckCircle2, AlertTriangle, Upload } from 'lucide-react';
import { analyzeResumeWithAtsAdapter, type ResumeAtsAnalysis } from '@/services/adapters/externalAdapters';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui/Primitives';

const SAMPLE_RESUME = `Aditya Nanda — B.Tech CSE (HIET Shahpur)
Skills: React, TypeScript, Tailwind CSS, Vite, PostgreSQL, REST API, State Management.
Projects: Built HIET Digital Campus ERP with role-scoped security, automated testing, and real-time analytics.`;

export const ResumeAtsPage: React.FC = () => {
  const { pushToast } = useToast();
  const [targetRole, setTargetRole] = useState('Frontend');
  const [resumeText, setResumeText] = useState(SAMPLE_RESUME);
  const [uploadedName, setUploadedName] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [analysis, setAnalysis] = useState<ResumeAtsAnalysis | null>(null);

  const handleFileUpload = async (file?: File) => {
    if (!file) return;
    setUploadedName(file.name);
    if (file.type.startsWith('text/') || /\.(txt|md)$/i.test(file.name)) {
      const content = await file.text();
      setResumeText(content);
      pushToast('Resume Loaded', `Parsed text from ${file.name}.`, 'success');
    } else {
      pushToast(
        'File Attached',
        `${file.name} attached. Paste extracted text below if uploading a binary PDF/DOCX without the AI ATS API key.`,
        'info'
      );
    }
  };

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentChecked) {
      pushToast('Consent Required', 'Please accept the resume processing consent toggle first.', 'error');
      return;
    }
    if (!resumeText.trim()) return;
    const res = analyzeResumeWithAtsAdapter(resumeText, targetRole);
    setAnalysis(res);
    pushToast('Advisory ATS Review Complete', `Matched ${res.matchedKeywords.length} competencies.`, 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Resume ATS Reviewer & Polish Engine"
        subtitle="Consent-gated resume upload/paste with advisory 0-100 ATS score and missing keyword diagnostics"
        badge="Advisory Tool • Feature 25"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-4">
          <form onSubmit={handleAnalyze} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex-1 min-w-[180px]">
                <label className="block text-[11px] font-bold text-[#090D16] mb-1">Target Role Track</label>
                <Select value={targetRole} onChange={(e) => setTargetRole(e.target.value)}>
                  <option value="Frontend">Frontend Engineering</option>
                  <option value="Backend">Backend & Databases</option>
                  <option value="Cloud">Cloud & DevOps</option>
                  <option value="AI/ML">AI / ML Engineering</option>
                </Select>
              </div>
              <label className="mt-5 inline-flex items-center gap-2 px-3 h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#090D16] cursor-pointer hover:border-[#0A192F]">
                <Upload className="w-3.5 h-3.5" />
                <span className="truncate max-w-[150px]">{uploadedName || 'Upload Resume'}</span>
                <input
                  type="file"
                  accept=".txt,.md,.pdf,.doc,.docx"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0])}
                />
              </label>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#090D16] mb-1">
                Resume Text (Upload .txt/.md or Paste Bullets)
              </label>
              <Textarea
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                className="min-h-[170px] font-mono"
                required
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-[#090D16]">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I consent to evaluate this resume text via the HIET ATS adapter for advisory keyword feedback.
              </span>
            </label>

            <Button type="submit" variant="primary" className="w-full">
              <Sparkles className="w-4 h-4" /> Run Advisory ATS Review
            </Button>
          </form>
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h2 className="text-sm font-extrabold text-[#090D16]">ATS Advisory Diagnostic</h2>
            <Badge tone={analysis?.adapterStatus === 'configured_live' ? 'safe' : 'pending'}>
              {analysis?.adapterStatus === 'configured_live' ? 'AI API Live' : 'Local Deterministic + Ready for API Key'}
            </Badge>
          </div>

          {!analysis ? (
            <p className="text-xs text-[#475569] py-8">
              Provide consent and submit your resume text to compute keyword coverage and advisory scoring.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#0A192F] text-white p-4 flex items-center justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-300 font-bold">
                    Advisory Match Score ({analysis.targetRole})
                  </p>
                  <p className="font-mono text-3xl font-extrabold mt-1">
                    {analysis.advisoryScore} / 100
                  </p>
                </div>
                <Badge tone="neutral">Advisory Only</Badge>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase text-[#059669] flex items-center gap-1 mb-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Matched Role Keywords ({analysis.matchedKeywords.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.matchedKeywords.map((kw) => (
                    <Badge key={kw} tone="safe">{kw}</Badge>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase text-[#DC2626] flex items-center gap-1 mb-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Missing Competencies ({analysis.missingKeywords.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.missingKeywords.map((kw) => (
                    <Badge key={kw} tone="critical">{kw}</Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
                <p className="text-[11px] font-bold uppercase text-[#475569]">Actionable Polish Tips</p>
                {analysis.suggestions.map((tip) => (
                  <p key={tip} className="text-xs text-[#090D16]">• {tip}</p>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
