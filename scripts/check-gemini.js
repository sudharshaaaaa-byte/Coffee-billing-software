// Live check of the Gemini integration, using the key in your local .env:
//   npm run check:ai
// 1. lists the Flash models your key can use, 2. sends a test prompt, 3. asks the real assistant
// two questions against your MongoDB data (one shop question, one off-topic). Read-only.
// Never prints the key.
try {
  process.loadEnvFile('.env');
} catch {
  console.error('No .env file found. Run this from the project folder.');
  process.exit(1);
}
const { GoogleGenAI } = await import('@google/genai');
const { generateReply, geminiModel } = await import('../server/ai/gemini.js');

const pass = (msg) => console.log(`PASS  ${msg}`);
const failAndExit = (msg) => {
  console.log(`FAIL  ${msg}`);
  process.exit(1);
};

// A run never ends silently: a watchdog reports a hang, and an unexpected exit says so.
const watchdog = setTimeout(() => failAndExit('No result after 2 minutes. Check your internet connection and try again'), 120_000);
let finished = false;
process.on('exit', (code) => {
  if (!finished && code === 0) console.log('FAIL  The check stopped before finishing (no error was reported)');
});
process.on('unhandledRejection', (e) => failAndExit(`Unexpected error: ${e?.message ?? e}`));

if (!process.env.GEMINI_API_KEY) failAndExit('GEMINI_API_KEY is empty in .env');
const model = geminiModel();
console.log(`Model: ${model}\n`);

// 1. Key works and the model exists
const flash = [];
try {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  for await (const m of await ai.models.list({ config: { pageSize: 100 } })) {
    const id = m.name.replace('models/', '');
    if (/flash/.test(id) && m.supportedActions?.includes('generateContent')) flash.push(id);
  }
  pass(`API key accepted. Flash models available: ${flash.join(', ') || '(none)'}`);
  if (!flash.includes(model)) console.log(`WARN  ${model} is not in that list; set GEMINI_MODEL to one of them`);
} catch (e) {
  failAndExit(`Could not list models (${e.status ?? ''} ${String(e.message).slice(0, 120)})`);
}

// 2. Plain generation through the app's client (timeouts and error mapping included)
console.log(`....  Sending a test prompt to ${model} (up to 25 seconds)`);
try {
  const t = Date.now();
  const r = await generateReply([{ role: 'system', content: 'Reply with exactly the word CONNECTED.' }, { role: 'user', content: 'ping' }]);
  pass(`Generation works in ${Date.now() - t} ms (reply: ${r})`);
} catch (e) {
  console.log(`FAIL  Generation with ${model} failed: ${e.message}`);
  // Try the other text Flash models so you know what to put in GEMINI_MODEL.
  if (!/GEMINI_MODEL/.test(e.message)) process.exit(1); // not a model problem: other models won't help
  const candidates = flash.filter((id) => id !== model && !/image|preview|omni|tts|audio|live/.test(id));
  if (candidates.length) console.log('\nTrying the other Flash models your key lists:');
  const working = [];
  for (const id of candidates) {
    process.env.GEMINI_MODEL = id;
    try {
      const t = Date.now();
      await generateReply([{ role: 'system', content: 'Reply with exactly the word CONNECTED.' }, { role: 'user', content: 'ping' }]);
      console.log(`  works: ${id} (${Date.now() - t} ms)`);
      working.push(id);
    } catch (err) {
      console.log(`  fails: ${id} (${err.message})`);
    }
  }
  if (working.length) console.log(`\nSet GEMINI_MODEL=${working.find((id) => !/lite/.test(id)) ?? working[0]} in .env and run npm run check:ai again.`);
  process.exit(1);
}

// 3. Full assistant pipeline against your database
if (!process.env.MONGODB_URI) {
  console.log('SKIP  assistant questions (MONGODB_URI not set)');
  finished = true;
  process.exit(0);
}
const { connectDB } = await import('../server/lib/db.js');
const { answer } = await import('../server/services/aiService.js');
const { default: mongoose } = await import('mongoose');
try {
  console.log('....  Connecting to MongoDB and asking the assistant 4 questions');
  await connectDB();
  for (const q of ["What are today's total sales?", 'What is the price of Cappuccino?', 'Which products are low in stock?', 'Who is the Prime Minister?']) {
    const t = Date.now();
    const r = await answer({ messages: [{ role: 'user', content: q }] });
    console.log(`\nQ: ${q}\n[${r.type}, ${Date.now() - t} ms] ${r.reply}`);
  }
  console.log('\nPASS  Assistant answered from shop data. Compare the figures with the Dashboard.');
  finished = true;
} catch (e) {
  failAndExit(`Assistant check failed: ${e.message}`);
} finally {
  clearTimeout(watchdog);
  await mongoose.disconnect();
}
