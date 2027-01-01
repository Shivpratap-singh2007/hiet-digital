export type RequestPriority = 'critical' | 'normal' | 'background';

export class LoadShedError extends Error {
  readonly retryAfterMs: number;
  readonly priority: RequestPriority;

  constructor(priority: RequestPriority, retryAfterMs: number = 1500) {
    super(
      priority === 'background'
        ? 'Campus traffic is high right now. Non-essential updates are paused briefly so payments and logins stay fast.'
        : 'Server is busy handling peak rush. Please retry in a moment.'
    );
    this.name = 'LoadShedError';
    this.priority = priority;
    this.retryAfterMs = retryAfterMs;
  }
}

export interface LoadShedderConfig {
  /** Absolute maximum concurrent operations allowed. */
  maxConcurrent: number;
  /** Once active count hits this, background traffic is shed immediately. */
  shedBackgroundAt: number;
  /** Once active count hits this, normal traffic is shed so critical flows (payments/SOS/auth) keep working. */
  shedNormalAt: number;
}

const DEFAULT_CONFIG: LoadShedderConfig = {
  maxConcurrent: 24,
  shedBackgroundAt: 10,
  shedNormalAt: 18,
};

/**
 * Priority-aware load shedder that protects payments, SOS, and login flows during traffic spikes.
 */
export class PriorityLoadShedder {
  private active = 0;
  private shedCount = 0;
  private readonly cfg: LoadShedderConfig;

  constructor(config: Partial<LoadShedderConfig> = {}) {
    this.cfg = { ...DEFAULT_CONFIG, ...config };
  }

  getStats() {
    return {
      active: this.active,
      shedCount: this.shedCount,
      maxConcurrent: this.cfg.maxConcurrent,
    };
  }

  async run<T>(priority: RequestPriority, task: () => Promise<T>): Promise<T> {
    const shouldShed =
      (priority === 'background' && this.active >= this.cfg.shedBackgroundAt) ||
      (priority === 'normal' && this.active >= this.cfg.shedNormalAt) ||
      this.active >= this.cfg.maxConcurrent;

    if (shouldShed) {
      this.shedCount += 1;
      throw new LoadShedError(priority, priority === 'background' ? 3000 : 1200);
    }

    this.active += 1;
    try {
      return await task();
    } finally {
      this.active = Math.max(0, this.active - 1);
    }
  }
}

export const appLoadShedder = new PriorityLoadShedder();
