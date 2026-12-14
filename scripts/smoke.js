// Read-only check of a deployed site. Creates and changes nothing.
//   npm run smoke -- https://your-app.vercel.app
// Signs in with SMOKE_EMAIL / SMOKE_PASSWORD, or admin@coffeeshop.local with SEED_ADMIN_PASSWORD,
// read from the environment or your local .env. Never prints passwords or tokens.
try {
  process.loadEnvFile('.env');
} catch {
  /* optional */
}

const base = (process.argv[2] || process.env.SMOKE_URL || '').replace(/\/+$/, '');
if (!/^https?:\/\//.test(base)) {
  console.error('Usage: npm run smoke -- https://your-app.vercel.app');
  process.exit(1);
}
const email = process.env.SMOKE_EMAIL || 'admin@coffeeshop.local';
const password = process.env.SMOKE_PASSWORD || process.env.SEED_ADMIN_PASSWORD;

let failures = 0;
const pass = (m) => console.log(`PASS  ${m}`);
const fail = (m) => {
  failures += 1;
  console.log(`FAIL  ${m}`);
};
const check = (cond, m, why = '') => (cond ? pass(m) : fail(why ? `${m}: ${why}` : m));

async function get(path, { token, method = 'GET', body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(40_000),
  });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, headers: res.headers, json: type.includes('json') ? await res.json() : null, text: type.includes('json') ? '' : await res.text() };
}

console.log(`Checking ${base}\n`);
try {
  // Server configuration (booleans only)
  const health = await get('/api/health');
  const cfg = health.json?.data?.config;
  if (health.status !== 200 || !cfg) {
    console.log(`FAIL  No CoffeeShop POS found at ${base} (status ${health.status}).`);
    console.log('      Check the address: open your project in Vercel and copy the URL under Domains.');
    console.log('      If the address is right, open the latest deployment in Vercel and check its build log.');
    process.exit(1);
  }
  pass('API is up');
  check(cfg.database, 'MONGODB_URI is set on Vercel');
  check(cfg.auth, 'JWT_SECRET is set (32+ characters)');
  check(cfg.ai, 'GEMINI_API_KEY is set');

  // Front end, routing, headers, and no secrets in the browser code
  const page = await get('/orders');
  check(page.status === 200 && page.text.includes('<div id="root">'), 'Page refresh on a deep link (/orders) serves the app');
  check(page.headers.get('x-frame-options') === 'DENY', 'Security headers present');
  const scripts = [...page.text.matchAll(/src="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);
  let bundle = '';
  for (const s of scripts) bundle += (await get(s)).text;
  check(scripts.length > 0, 'Front-end bundle loads');
  if (scripts.length) {
    const leaked = ['MONGODB_URI', 'JWT_SECRET', 'GEMINI_API_KEY', 'mongodb+srv://', 'generativelanguage.googleapis.com'].filter((s) => bundle.includes(s));
    check(!leaked.length, 'No secrets or server settings in browser code', leaked.join(', '));
  }

  // Auth
  check((await get('/api/products')).status === 401, 'API refuses requests without sign-in');
  check((await get('/api/nope')).json?.success === false, 'Unknown API routes return JSON errors');
  if (!password) {
    fail('Sign-in skipped: set SEED_ADMIN_PASSWORD (or SMOKE_EMAIL and SMOKE_PASSWORD) in .env');
  } else {
    const login = await get('/api/auth/login', { method: 'POST', body: { email, password } });
    const token = login.json?.data?.token;
    check(Boolean(token), `Sign in as ${email}`, login.json?.error?.message || `status ${login.status}`);
    if (token) {
      const products = await get('/api/products', { token });
      check(products.status === 200, `Products load (${products.json?.data?.length ?? 0})`);
      const dash = await get('/api/reports/dashboard', { token });
      const t = dash.json?.data?.today;
      check(dash.status === 200, `Dashboard loads (today: ₹${t?.revenue ?? '?'} from ${t?.orders ?? '?'} orders)`);
      check((await get('/api/reports/sales?range=7d', { token })).status === 200, 'Sales report loads');
      const orders = await get('/api/orders?limit=5', { token });
      check(orders.status === 200, `Orders load (${orders.json?.data?.total ?? 0} in total)`);
      check((await get('/api/settings', { token })).status === 200, 'Settings load');

      const started = Date.now();
      const ai = await get('/api/ai/chat', { token, method: 'POST', body: { messages: [{ role: 'user', content: "What are today's total sales?" }] } });
      const reply = ai.json?.data?.reply ?? ai.json?.error?.message;
      check(ai.status === 200 && ai.json?.data?.type === 'answer', `AI answers a shop question (${Date.now() - started} ms)`, reply);
      if (ai.status === 200) console.log(`      "${reply}"`);
      const off = await get('/api/ai/chat', { token, method: 'POST', body: { messages: [{ role: 'user', content: 'Who is the Prime Minister?' }] } });
      check(off.json?.data?.type === 'rejected', 'AI rejects an off-topic question');
    }
  }
} catch (e) {
  fail(`Could not complete the check: ${e.message}`);
}

console.log(failures ? `\n${failures} check(s) failed.` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
