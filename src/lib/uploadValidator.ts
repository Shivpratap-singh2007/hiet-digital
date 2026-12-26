export type StorageBucketName =
  | 'assignments-bucket'
  | 'pyqs-bucket'
  | 'medical-certs-bucket'
  | 'achievements-bucket'
  | 'maintenance-bucket'
  | 'resumes-bucket'
  | 'avatars-bucket'
  | 'campus-gallery-bucket';

interface BucketRule {
  maxBytes: number;
  allowedMimes: readonly string[];
  allowedExtensions: readonly string[];
}

export const UPLOAD_BUCKET_RULES: Record<StorageBucketName, BucketRule> = {
  'assignments-bucket': {
    maxBytes: 5 * 1024 * 1024,
    allowedMimes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    allowedExtensions: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
  },
  'medical-certs-bucket': {
    maxBytes: 5 * 1024 * 1024,
    allowedMimes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    allowedExtensions: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
  },
  'achievements-bucket': {
    maxBytes: 5 * 1024 * 1024,
    allowedMimes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    allowedExtensions: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
  },
  'maintenance-bucket': {
    maxBytes: 5 * 1024 * 1024,
    allowedMimes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    allowedExtensions: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
  },
  'pyqs-bucket': {
    maxBytes: 10 * 1024 * 1024,
    allowedMimes: ['application/pdf'],
    allowedExtensions: ['.pdf'],
  },
  'resumes-bucket': {
    maxBytes: 5 * 1024 * 1024,
    allowedMimes: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    allowedExtensions: ['.pdf', '.docx'],
  },
  'avatars-bucket': {
    maxBytes: 2 * 1024 * 1024,
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp'],
  },
  'campus-gallery-bucket': {
    maxBytes: 5 * 1024 * 1024,
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp'],
  },
};

const DANGEROUS_EXTENSIONS = ['.exe', '.js', '.mjs', '.html', '.htm', '.svg', '.sh', '.bat', '.php', '.ps1'];

export interface UploadCheckResult {
  ok: boolean;
  error?: string;
}

/**
 * Validates file type, extension, double-extension tricks, and byte size
 * mirroring Supabase Storage server-side bucket constraints.
 */
export function validateUploadFile(
  file: { name: string; type: string; size: number },
  bucket: StorageBucketName
): UploadCheckResult {
  const rule = UPLOAD_BUCKET_RULES[bucket];
  const lowerName = file.name.trim().toLowerCase();

  if (!lowerName) {
    return { ok: false, error: 'File name is missing.' };
  }

  // Block dangerous script/executable extensions anywhere in double extensions (e.g. cert.php.pdf)
  const parts = lowerName.split('.');
  if (parts.length > 2) {
    const middleExts = parts.slice(1, -1).map((p) => `.${p}`);
    if (middleExts.some((ext) => DANGEROUS_EXTENSIONS.includes(ext))) {
      return { ok: false, error: 'Suspicious double file extension blocked.' };
    }
  }

  const ext = lowerName.includes('.') ? `.${parts[parts.length - 1]}` : '';
  if (!rule.allowedExtensions.includes(ext)) {
    return {
      ok: false,
      error: `Invalid file type (${ext || 'unknown'}). Allowed: ${rule.allowedExtensions.join(', ')}.`,
    };
  }

  if (file.type && !rule.allowedMimes.includes(file.type.toLowerCase())) {
    return {
      ok: false,
      error: `MIME type "${file.type}" is not permitted for ${bucket}.`,
    };
  }

  if (file.size <= 0) {
    return { ok: false, error: 'Uploaded file appears empty.' };
  }

  if (file.size > rule.maxBytes) {
    const maxMb = (rule.maxBytes / (1024 * 1024)).toFixed(0);
    return { ok: false, error: `File exceeds the ${maxMb} MB limit for ${bucket}.` };
  }

  return { ok: true };
}
