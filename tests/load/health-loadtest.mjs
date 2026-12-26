// Zero-dependency light load tester for HIET Digital Campus health/edge endpoints.
// Usage: node tests/load/health-loadtest.mjs [url] [totalRequests] [concurrency]
const targetUrl = process.argv[2] ?? 'https://hiet-digital.vercel.app/health.json';
const totalRequests = Math.min(200, Math.max(1, Number(process.argv[3] ?? 40)));
const concurrency = Math.min(20, Math.max(1, Number(process.argv[4] ?? 8)));

const latencies = [];
let okCount = 0;
let errCount = 0;
let nextIndex = 0;

const startedAll = performance.now();

async function worker() {
  while (nextIndex < totalRequests) {
    const idx = nextIndex;
    nextIndex += 1;
    void idx;
    const t0 = performance.now();
    try {
      const res = await fetch(targetUrl, { cache: 'no-store' });
      await res.text();
      latencies.push(performance.now() - t0);
      if (res.ok) okCount += 1;
      else errCount += 1;
    } catch {
      errCount += 1;
    }
  }
}

await Promise.all(Array.from({ length: concurrency }, () => worker()));
const elapsedSec = (performance.now() - startedAll) / 1000;
latencies.sort((a, b) => a - b);

const pct = (p) => {
  if (latencies.length === 0) return 0;
  const i = Math.min(latencies.length - 1, Math.ceil((p / 100) * latencies.length) - 1);
  return Math.round(latencies[i] * 10) / 10;
};

console.log(
  JSON.stringify(
    {
      targetUrl,
      totalRequests,
      concurrency,
      okCount,
      errCount,
      errorRatePct: Math.round((errCount / totalRequests) * 1000) / 10,
      rps: Math.round((totalRequests / elapsedSec) * 10) / 10,
      p50Ms: pct(50),
      p95Ms: pct(95),
      p99Ms: pct(99),
    },
    null,
    2
  )
);
