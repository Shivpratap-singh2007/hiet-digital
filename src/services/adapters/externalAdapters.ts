import type { DeliveryLogEntry } from '@/types';

export type AdapterConfigState = 'configured_live' | 'ready_for_api_key';

export interface AdapterDescriptor {
  id: 'whatsapp' | 'sim_sms' | 'bus_gps' | 'ai_ats' | 'payment_gateway';
  name: string;
  status: AdapterConfigState;
  statusLabel: string;
  endpointHint: string;
}

export interface ResumeAtsAnalysis {
  targetRole: string;
  advisoryScore: number;
  isAdvisory: true;
  matchedKeywords: string[];
  missingKeywords: string[];
  suggestions: string[];
  adapterStatus: AdapterConfigState;
}

const ROLE_KEYWORDS: Record<string, string[]> = {
  Frontend: ['React', 'TypeScript', 'Tailwind', 'Vite', 'Accessibility', 'REST API', 'State Management', 'Testing'],
  Backend: ['PostgreSQL', 'Node.js', 'SQL', 'RLS', 'REST', 'Redis', 'Docker', 'Authentication'],
  Cloud: ['AWS', 'Docker', 'Kubernetes', 'CI/CD', 'Terraform', 'Linux', 'Monitoring', 'IAM'],
  'AI/ML': ['Python', 'PyTorch', 'Transformers', 'RAG', 'Embeddings', 'Scikit-Learn', 'FastAPI', 'Evaluation'],
};

export function getExternalAdapterStatuses(): AdapterDescriptor[] {
  const hasWhatsapp = Boolean(import.meta.env.VITE_WHATSAPP_WEBHOOK_URL);
  const hasSms = Boolean(import.meta.env.VITE_SMS_GATEWAY_URL);
  const hasBusGps = Boolean(import.meta.env.VITE_BUS_GPS_FEED_URL);
  const hasAiKey = Boolean(import.meta.env.VITE_AI_ATS_API_URL);
  const hasPayment = Boolean(import.meta.env.VITE_PAYMENT_GATEWAY_KEY);

  return [
    {
      id: 'whatsapp',
      name: 'WhatsApp Business API Adapter',
      status: hasWhatsapp ? 'configured_live' : 'ready_for_api_key',
      statusLabel: hasWhatsapp ? 'Configured' : 'Ready for API Key',
      endpointHint: 'VITE_WHATSAPP_WEBHOOK_URL',
    },
    {
      id: 'sim_sms',
      name: 'Telecom SIM SMS Fallback Adapter',
      status: hasSms ? 'configured_live' : 'ready_for_api_key',
      statusLabel: hasSms ? 'Configured' : 'Ready for API Key',
      endpointHint: 'VITE_SMS_GATEWAY_URL',
    },
    {
      id: 'bus_gps',
      name: 'Bus Hardware GPS Telemetry Adapter',
      status: hasBusGps ? 'configured_live' : 'ready_for_api_key',
      statusLabel: hasBusGps ? 'Configured' : 'Ready for API Key',
      endpointHint: 'VITE_BUS_GPS_FEED_URL',
    },
    {
      id: 'ai_ats',
      name: 'AI Resume ATS Engine Adapter',
      status: hasAiKey ? 'configured_live' : 'ready_for_api_key',
      statusLabel: hasAiKey ? 'Configured' : 'Ready for API Key',
      endpointHint: 'VITE_AI_ATS_API_URL',
    },
    {
      id: 'payment_gateway',
      name: 'Institutional Fee Payment Gateway',
      status: hasPayment ? 'configured_live' : 'ready_for_api_key',
      statusLabel: hasPayment ? 'Configured' : 'Ready for API Key',
      endpointHint: 'VITE_PAYMENT_GATEWAY_KEY',
    },
  ];
}

const recentDispatchHashes = new Set<string>();

export function dispatchExternalNotificationAdapter(params: {
  channel: 'in_app' | 'whatsapp_adapter' | 'sim_sms_adapter';
  recipient: string;
  templateKey: string;
  messagePreview: string;
}): DeliveryLogEntry {
  const dedupeKey = `${params.channel}:${params.recipient}:${params.templateKey}:${params.messagePreview.slice(0, 40)}`;
  const isDuplicate = recentDispatchHashes.has(dedupeKey);
  recentDispatchHashes.add(dedupeKey);

  let status: DeliveryLogEntry['status'] = 'ready_for_api_key';
  if (isDuplicate && params.channel === 'sim_sms_adapter') {
    status = 'suppressed_duplicate';
  } else if (params.channel === 'in_app') {
    status = 'delivered';
  }

  return {
    id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    channel: params.channel,
    recipient: params.recipient,
    templateKey: params.templateKey,
    messagePreview: params.messagePreview,
    status,
    createdAt: new Date().toISOString(),
  };
}

export function analyzeResumeWithAtsAdapter(
  resumeText: string,
  targetRole: keyof typeof ROLE_KEYWORDS | string
): ResumeAtsAnalysis {
  const targetKeywords = ROLE_KEYWORDS[targetRole] ?? ROLE_KEYWORDS.Frontend;
  const lower = resumeText.toLowerCase();

  const matchedKeywords = targetKeywords.filter((kw) => lower.includes(kw.toLowerCase()));
  const missingKeywords = targetKeywords.filter((kw) => !lower.includes(kw.toLowerCase()));
  const rawScore = Math.round((matchedKeywords.length / targetKeywords.length) * 85 + (resumeText.trim().length > 180 ? 15 : 5));
  const advisoryScore = Math.min(98, Math.max(18, rawScore));

  return {
    targetRole,
    advisoryScore,
    isAdvisory: true,
    matchedKeywords,
    missingKeywords,
    suggestions: [
      missingKeywords.length > 0
        ? `Add concrete project impact bullets demonstrating ${missingKeywords.slice(0, 3).join(', ')}.`
        : 'Strong keyword coverage across the selected role competencies.',
      'Quantify results using metrics (e.g., latency reduction %, user scale, test coverage).',
      'Keep resume formatting single-column with clear section headers for ATS parsing.',
    ],
    adapterStatus: import.meta.env.VITE_AI_ATS_API_URL ? 'configured_live' : 'ready_for_api_key',
  };
}
