const targetUrl = (process.argv[2] || 'https://hiet-digital.vercel.app').replace(/\/$/, '');

async function assertOk(path, checkFn) {
  const res = await fetch(`${targetUrl}${path}`, { redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`Smoke check failed for ${path}: HTTP ${res.status}`);
  }
  const body = await res.text();
  if (checkFn) checkFn(body, res);
  return body;
}

async function run() {
  console.log(`Running live smoke checks against ${targetUrl} ...`);

  await assertOk('/', (html, res) => {
    if (!html.includes('id="root"')) {
      throw new Error('Root mount element missing from HTML.');
    }
    if (/service_role/i.test(html)) {
      throw new Error('Unexpected service_role reference found in served HTML.');
    }
    const csp = res.headers.get('content-security-policy');
    if (!csp) {
      throw new Error('Content-Security-Policy header missing.');
    }
  });

  await assertOk('/login', (html) => {
    if (!html.includes('id="root"')) {
      throw new Error('/login route did not return SPA HTML.');
    }
  });

  await assertOk('/manifest.webmanifest', (text) => {
    const manifest = JSON.parse(text);
    if (!manifest.name) throw new Error('Manifest missing app name.');
  });

  await assertOk('/sw.js');

  console.log('Live smoke checks PASSED (/, /login, CSP, manifest, sw.js).');
}

run().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
