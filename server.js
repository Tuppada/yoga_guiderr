import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { buildChatPrompt, buildCheckPosePrompt, buildRecommendPrompt, buildUserContext } from './js/phi4-prompts.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbDir = join(__dirname, 'database');
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

const db = new sqlite3.Database(join(dbDir, 'yoga.db'));
const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.static(__dirname));

// ─── DB SETUP ──────────────────────────────────────────────────────────────
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL COLLATE NOCASE,
    age INTEGER NOT NULL,
    health_concern TEXT NOT NULL,
    medical_history TEXT DEFAULT '',
    surgeries TEXT DEFAULT '',
    fitness_level TEXT DEFAULT 'Beginner',
    mood TEXT DEFAULT 'neutral',
    emergency_contact TEXT DEFAULT '',
    zen_points INTEGER DEFAULT 0,
    level TEXT DEFAULT 'Beginner',
    streak_days INTEGER DEFAULT 0,
    last_session_date TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    plan_id TEXT NOT NULL,
    plan_title TEXT DEFAULT '',
    duration_seconds INTEGER DEFAULT 0,
    avg_accuracy INTEGER DEFAULT 0,
    total_reps INTEGER DEFAULT 0,
    mood_before TEXT DEFAULT '',
    ai_debrief TEXT DEFAULT '',
    completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);

  // Safe migrations for existing databases
  const userCols = [
    ['medical_history', 'TEXT DEFAULT ""'],
    ['surgeries',       'TEXT DEFAULT ""'],
    ['fitness_level',   'TEXT DEFAULT "Beginner"'],
    ['mood',            'TEXT DEFAULT "neutral"'],
    ['emergency_contact','TEXT DEFAULT ""'],
    ['streak_days',     'INTEGER DEFAULT 0'],
    ['last_session_date','TEXT DEFAULT ""']
  ];
  for (const [col, def] of userCols) {
    db.run(`ALTER TABLE users ADD COLUMN ${col} ${def}`, () => {});
  }

  const sessionCols = [
    ['plan_title',  'TEXT DEFAULT ""'],
    ['total_reps',  'INTEGER DEFAULT 0'],
    ['mood_before', 'TEXT DEFAULT ""'],
    ['ai_debrief',  'TEXT DEFAULT ""']
  ];
  for (const [col, def] of sessionCols) {
    db.run(`ALTER TABLE sessions ADD COLUMN ${col} ${def}`, () => {});
  }
});

// ─── RATE LIMITING ─────────────────────────────────────────────────────────
const rateLimitStore = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateLimitStore) {
    if (now > v.resetAt) rateLimitStore.delete(k);
  }
}, 60_000);

function rateLimit(req, max = 20, windowMs = 60_000) {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const rec = rateLimitStore.get(ip) || { count: 0, resetAt: now + windowMs };
  if (now > rec.resetAt) { rec.count = 0; rec.resetAt = now + windowMs; }
  rec.count++;
  rateLimitStore.set(ip, rec);
  return rec.count > max;
}

function rl(max = 20) {
  return (req, res, next) => {
    if (rateLimit(req, max)) return res.status(429).json({ error: 'Too many requests. Please wait.' });
    next();
  };
}

// ─── SANITIZATION ──────────────────────────────────────────────────────────
function sanitize(val, maxLen = 500) {
  if (typeof val !== 'string') return '';
  return val.replace(/<[^>]*>/g, '').replace(/[`]/g, '').trim().slice(0, maxLen);
}

// ─── OLLAMA / PHI-4 MINI CLIENT ────────────────────────────────────────────
const OLLAMA_BASE = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_PRIMARY_MODEL = process.env.OLLAMA_PRIMARY_MODEL || 'phi3:mini';
const OLLAMA_FALLBACK_MODEL = process.env.OLLAMA_FALLBACK_MODEL || 'qwen2.5:3b';
const OLLAMA_MODEL_CHAIN = [...new Set([OLLAMA_PRIMARY_MODEL, OLLAMA_FALLBACK_MODEL].filter(Boolean))];
// Backward-compatible aliases used by existing route code.
const PRIMARY_MODEL = OLLAMA_PRIMARY_MODEL;
const FALLBACK_MODEL = OLLAMA_FALLBACK_MODEL;
const MODEL_CHAIN = OLLAMA_MODEL_CHAIN;

const OPENROUTER_BASE = process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1';
const OPENROUTER_PRIMARY_MODEL = process.env.OPENROUTER_PRIMARY_MODEL || 'google/gemma-3-4b-it:free';
const OPENROUTER_FALLBACK_MODEL = process.env.OPENROUTER_FALLBACK_MODEL || 'meta-llama/llama-3.2-3b-instruct:free';
const OPENROUTER_MODEL_CHAIN = [...new Set([OPENROUTER_PRIMARY_MODEL, OPENROUTER_FALLBACK_MODEL].filter(Boolean))];

const GENAI_BASE = process.env.GENAI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta';
const GENAI_PRIMARY_MODEL = process.env.GENAI_PRIMARY_MODEL || 'gemini-1.5-flash';
const GENAI_FALLBACK_MODEL = process.env.GENAI_FALLBACK_MODEL || 'gemini-1.5-flash-8b';
const GENAI_MODEL_CHAIN = [...new Set([GENAI_PRIMARY_MODEL, GENAI_FALLBACK_MODEL].filter(Boolean))];

const DEFAULT_AI_PROVIDER = String(process.env.AI_PROVIDER || 'ollama').toLowerCase();

function inferOpenRouterKeyFromDotEnv() {
  try {
    const envPath = join(__dirname, '.env');
    if (!fs.existsSync(envPath)) return '';
    const raw = fs.readFileSync(envPath, 'utf8');
    const match = raw.match(/sk-or-v1-[A-Za-z0-9_-]+/);
    return match ? match[0] : '';
  } catch {
    return '';
  }
}

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || process.env.OPEN_ROUTER_API || inferOpenRouterKeyFromDotEnv();
const GENAI_API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GENAI_API_KEY || '';

function normalizeProvider(provider) {
  const p = String(provider || DEFAULT_AI_PROVIDER || 'ollama').toLowerCase().trim();
  if (p === 'openrouter') return 'openrouter';
  if (p === 'genai' || p === 'google' || p === 'google-ai-studio' || p === 'genaistudio') return 'genai';
  return 'ollama';
}

function getProviderFromReq(req) {
  return normalizeProvider(req.body?.aiProvider || req.query?.aiProvider || req.headers['x-ai-provider']);
}

function providerModels(provider) {
  if (provider === 'openrouter') return OPENROUTER_MODEL_CHAIN;
  if (provider === 'genai') return GENAI_MODEL_CHAIN;
  return OLLAMA_MODEL_CHAIN;
}

function parseJsonOutput(rawText) {
  if (rawText && typeof rawText === 'object') return rawText;
  const text = String(rawText || '').trim();
  if (!text) throw new Error('Empty model output');
  try { return JSON.parse(text); } catch {}
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fence?.[1]) {
    try { return JSON.parse(fence[1]); } catch {}
  }
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first >= 0 && last > first) {
    try { return JSON.parse(text.slice(first, last + 1)); } catch {}
  }
  throw new Error('Invalid JSON model output');
}

function ensureApiKey(provider) {
  if (provider === 'openrouter' && !OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY_MISSING');
  if (provider === 'genai' && !GENAI_API_KEY) throw new Error('GENAI_API_KEY_MISSING');
}

let cb = { failures: 0, openUntil: 0 };
const CB_THRESHOLD = 5, CB_COOLDOWN = 30_000;

function cbOpen() {
  if (cb.openUntil > Date.now()) return true;
  if (cb.failures >= CB_THRESHOLD) { cb.openUntil = Date.now() + CB_COOLDOWN; return true; }
  return false;
}
function cbOk() { cb.failures = 0; cb.openUntil = 0; }
function cbFail() { cb.failures++; }

async function ollamaGenerateRaw(model, system, prompt, timeoutMs = 120_000, parseAsJson = true, temperature = 0.25) {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${OLLAMA_BASE}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        system,
        stream: false,
        format: parseAsJson ? 'json' : undefined,
        keep_alive: '10m',
        options: { temperature, num_predict: 2048, top_p: 0.9 }
      }),
      signal: controller.signal
    });
    clearTimeout(tid);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    cbOk();
    return data.response || '';
  } catch (err) {
    clearTimeout(tid);
    cbFail();
    throw err;
  }
}

async function openRouterGenerateRaw(model, system, prompt, timeoutMs = 120_000, temperature = 0.25) {
  ensureApiKey('openrouter');
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENROUTER_API_KEY}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt }
        ],
        temperature
      }),
      signal: controller.signal
    });
    clearTimeout(tid);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) return content.map(p => p?.text || '').join('');
    throw new Error('Invalid OpenRouter response');
  } catch (err) {
    clearTimeout(tid);
    throw err;
  }
}

async function genAIStudioGenerateRaw(model, system, prompt, timeoutMs = 120_000, temperature = 0.25) {
  ensureApiKey('genai');
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${GENAI_BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(GENAI_API_KEY)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature, maxOutputTokens: 2048 }
      }),
      signal: controller.signal
    });
    clearTimeout(tid);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map(part => part?.text || '').join('') || '';
    if (!text) throw new Error('Invalid GenAI Studio response');
    return text;
  } catch (err) {
    clearTimeout(tid);
    throw err;
  }
}

async function providerGenerateRaw(provider, model, system, prompt, timeoutMs, parseAsJson, temperature) {
  if (provider === 'openrouter') return openRouterGenerateRaw(model, system, prompt, timeoutMs, temperature);
  if (provider === 'genai') return genAIStudioGenerateRaw(model, system, prompt, timeoutMs, temperature);
  return ollamaGenerateRaw(model, system, prompt, timeoutMs, parseAsJson, temperature);
}

async function callAI(system, prompt, opts = {}) {
  const provider = normalizeProvider(opts.provider);
  if (provider === 'ollama' && cbOpen()) throw new Error('AI_OFFLINE');
  const parseAsJson = opts.parseAsJson !== false;
  const temperature = Number(opts.temperature ?? 0.25);
  const primaryTimeoutMs = Number(opts.primaryTimeoutMs || 180_000);
  const fallbackTimeoutMs = Number(opts.fallbackTimeoutMs || 90_000);
  const models = providerModels(provider);

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const timeoutMs = i === 0 ? primaryTimeoutMs : fallbackTimeoutMs;
    try {
      const raw = await providerGenerateRaw(provider, model, system, prompt, timeoutMs, parseAsJson, temperature);
      const data = parseAsJson ? parseJsonOutput(raw) : raw;
      return { data, model, provider, offline: false };
    } catch (err) {
      console.warn(`[AI] ${provider}/${model} failed:`, err.message);
    }
  }
  throw new Error('AI_OFFLINE');
}

async function ollamaStream(model, system, prompt, res, timeoutMs = 180_000) {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const r = await fetch(`${OLLAMA_BASE}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt, system, stream: true, keep_alive: '10m', options: { temperature: 0.7, num_predict: 2048 } }),
      signal: controller.signal
    });
    clearTimeout(tid);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);

    const reader = r.body.getReader();
    const dec = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const line of dec.decode(value).split('\n').filter(l => l.trim())) {
        try {
          const p = JSON.parse(line);
          if (p.response) res.write(`data: ${JSON.stringify({ token: p.response })}\n\n`);
          if (p.done) {
            res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
            return;
          }
        } catch {}
      }
    }
  } catch (err) {
    clearTimeout(tid);
    throw err;
  }
}

async function callAIStream(system, prompt, res, opts = {}) {
  const provider = normalizeProvider(opts.provider);
  if (provider === 'ollama') {
    const models = providerModels(provider);
    for (const model of models) {
      try {
        await ollamaStream(model, system, prompt, res, Number(opts.primaryTimeoutMs || 180_000));
        return { model, provider };
      } catch (err) {
        console.warn(`[Chat] ${provider}/${model} failed:`, err.message);
      }
    }
    throw new Error('AI_OFFLINE');
  }

  const result = await callAI(system, prompt, {
    provider,
    parseAsJson: false,
    temperature: Number(opts.temperature ?? 0.7),
    primaryTimeoutMs: opts.primaryTimeoutMs,
    fallbackTimeoutMs: opts.fallbackTimeoutMs
  });
  res.write(`data: ${JSON.stringify({ token: String(result.data || '') })}\n\n`);
  res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
  return { model: result.model, provider: result.provider };
}

const userCtx = buildUserContext;

// ─── OFFLINE SAFETY MATRIX ─────────────────────────────────────────────────
const SAFETY_MATRIX = {
  upward_salute: { avoid: ['shoulder_surgery','rotator_cuff_surgery'], caution: ['hypertension','back_surgery','neck_pain'] },
  warrior_ii:    { avoid: ['knee_surgery','knee_replacement','hip_replacement','back_surgery','spine_surgery'], caution: ['arthritis','osteoporosis','pregnancy'] },
  tree_pose:     { avoid: ['hip_replacement'], caution: ['knee_surgery','arthritis','balance_issues','vertigo'] },
  mountain_pose: { avoid: [], caution: ['osteoporosis','low_blood_pressure'] },
  prayer_pose:   { avoid: [], caution: [] },
  goddess_pose:  { avoid: ['hip_replacement','knee_surgery','knee_replacement','abdominal_surgery'], caution: ['pregnancy','arthritis','back_surgery'] },
  chair_pose:    { avoid: ['knee_surgery','knee_replacement','abdominal_surgery'], caution: ['back_surgery','arthritis','low_blood_pressure'] },
  star_pose:     { avoid: ['shoulder_surgery','hip_replacement'], caution: ['hypertension','heart_disease','arthritis'] },
  downward_dog:  { avoid: ['glaucoma','detached_retina','wrist_surgery','shoulder_surgery'], caution: ['hypertension','carpal_tunnel_syndrome','pregnancy'] },
  childs_pose:   { avoid: ['knee_surgery','knee_replacement'], caution: ['pregnancy','diarrhea'] },
  cobra_pose:    { avoid: ['back_surgery','spine_surgery','pregnancy','abdominal_surgery'], caution: ['carpal_tunnel_syndrome','neck_pain'] },
  triangle_pose: { avoid: ['hip_replacement','back_surgery','spine_surgery'], caution: ['low_blood_pressure','neck_pain'] },
  plank_pose:    { avoid: ['wrist_surgery','carpal_tunnel_syndrome','shoulder_surgery'], caution: ['hypertension','pregnancy'] },
  bridge_pose:   { avoid: ['neck_surgery','spine_surgery','back_surgery'], caution: ['pregnancy','knee_pain'] },
  warrior_i:     { avoid: ['hip_replacement','knee_replacement','knee_surgery'], caution: ['hypertension','shoulder_pain'] },
  cat_cow_pose:  { avoid: ['neck_surgery','spine_surgery','back_surgery'], caution: ['wrist_pain','knee_pain'] },
  hand_stand:    { avoid: ['hypertension','glaucoma','wrist_surgery','shoulder_surgery','pregnancy','back_surgery','neck_injury'], caution: ['heart_disease','balance_issues','vertigo'] }
};

function offlineEval(conditions, surgeries) {
  const restrictions = [...(conditions||[]), ...(surgeries||[])].map(s => s.toLowerCase().replace(/ /g,'_').trim());
  const result = {};
  for (const [id, rules] of Object.entries(SAFETY_MATRIX)) {
    const avoidHit = restrictions.some(r => rules.avoid.includes(r));
    const cautionHit = restrictions.some(r => rules.caution.includes(r));
    result[id] = { tag: avoidHit ? 'avoid' : cautionHit ? 'caution' : 'safe' };
  }
  return result;
}

// ─── LEVEL CALCULATOR ──────────────────────────────────────────────────────
function calcLevel(pts) {
  if (pts >= 2000) return 'Grand Master 🏆';
  if (pts >= 1000) return 'Master Yogi 🌟';
  if (pts >= 500)  return 'Advanced 💪';
  if (pts >= 150)  return 'Intermediate 🧘';
  return 'Beginner 🌱';
}

// ═══════════════════════════════════════════════════════════
//  REST API ROUTES
// ═══════════════════════════════════════════════════════════

// ── Login / Register ────────────────────────────────────────
app.post('/api/users', rl(15), (req, res) => {
  try {
    const { username, age, health_concern, medical_history = '', surgeries = '',
            fitness_level = 'Beginner', mood = 'neutral', emergency_contact = '' } = req.body;

    // Validate
    if (!username || typeof username !== 'string' || username.trim().length < 2)
      return res.status(400).json({ error: 'Username must be at least 2 characters.' });

    const ageN = parseInt(age, 10);
    if (isNaN(ageN) || ageN < 5 || ageN > 120)
      return res.status(400).json({ error: 'Age must be between 5 and 120.' });

    const validGoals = ['back_pain','stress','diabetes','blood_pressure','heart_health','weight_loss','belly_fat'];
    if (!validGoals.includes(health_concern))
      return res.status(400).json({ error: 'Invalid health goal.' });

    const validFitness = ['Beginner','Intermediate','Advanced'];
    const validMoods   = ['great','good','neutral','tired','anxious','pain'];

    const u = {
      username:         sanitize(username).slice(0, 50),
      age:              ageN,
      health_concern,
      medical_history:  sanitize(medical_history, 300),
      surgeries:        sanitize(surgeries, 300),
      fitness_level:    validFitness.includes(fitness_level) ? fitness_level : 'Beginner',
      mood:             validMoods.includes(mood) ? mood : 'neutral',
      emergency_contact: sanitize(emergency_contact, 100)
    };

    db.get('SELECT * FROM users WHERE username = ? COLLATE NOCASE', [u.username], (err, row) => {
      if (err) return res.status(500).json({ error: 'Database error.' });

      if (row) {
        // Update existing
        db.run(`UPDATE users SET age=?,health_concern=?,medical_history=?,surgeries=?,fitness_level=?,mood=?,emergency_contact=? WHERE id=?`,
          [u.age, u.health_concern, u.medical_history, u.surgeries, u.fitness_level, u.mood, u.emergency_contact, row.id],
          (err) => {
            if (err) return res.status(500).json({ error: 'Failed to update user.' });
            db.get('SELECT * FROM users WHERE id=?', [row.id], (err, updated) =>
              err ? res.status(500).json({ error: 'Fetch error.' }) : res.json(updated));
          }
        );
      } else {
        // Insert new
        db.run(`INSERT INTO users (username,age,health_concern,medical_history,surgeries,fitness_level,mood,emergency_contact)
                VALUES (?,?,?,?,?,?,?,?)`,
          [u.username, u.age, u.health_concern, u.medical_history, u.surgeries, u.fitness_level, u.mood, u.emergency_contact],
          function(err) {
            if (err) {
              if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Username already taken.' });
              return res.status(500).json({ error: 'Failed to create user.' });
            }
            db.get('SELECT * FROM users WHERE id=?', [this.lastID], (err, newRow) =>
              err ? res.status(500).json({ error: 'Fetch error.' }) : res.status(201).json(newRow));
          }
        );
      }
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ── Save Session ────────────────────────────────────────────
app.post('/api/sessions', rl(10), (req, res) => {
  try {
    const { user_id, plan_id, plan_title='', duration_seconds=0,
            avg_accuracy=0, total_reps=0, mood_before='', ai_debrief='' } = req.body;

    const uid  = parseInt(user_id, 10);
    if (!uid || isNaN(uid)) return res.status(400).json({ error: 'Invalid user_id.' });

    const dur  = Math.max(0, Math.min(Number(duration_seconds)||0, 7200));
    const acc  = Math.max(0, Math.min(Number(avg_accuracy)||0, 100));
    const reps = Math.max(0, Number(total_reps)||0);
    const pts  = Math.round((dur/60)*10) + (acc>=80?25:acc>=60?10:0) + (reps>=10?15:0);

    db.run(`INSERT INTO sessions (user_id,plan_id,plan_title,duration_seconds,avg_accuracy,total_reps,mood_before,ai_debrief)
            VALUES (?,?,?,?,?,?,?,?)`,
      [uid, sanitize(plan_id,''), sanitize(plan_title,''), dur, acc, reps, sanitize(mood_before,''), sanitize(ai_debrief,'').slice(0,2000)],
      function(err) {
        if (err) return res.status(500).json({ error: 'Failed to save session.' });

        db.get('SELECT * FROM users WHERE id=?', [uid], (err, user) => {
          if (err || !user) return res.json({ success:true, pointsEarned:pts, newTotal:pts, level:'Beginner 🌱', streak:1 });

          const newPts  = (user.zen_points||0) + pts;
          const level   = calcLevel(newPts);
          const today   = new Date().toISOString().split('T')[0];
          const yest    = new Date(Date.now()-86400000).toISOString().split('T')[0];
          const lastD   = (user.last_session_date||'').split('T')[0];
          let streak    = user.streak_days || 0;
          if (lastD === yest) streak++;
          else if (lastD !== today) streak = 1;

          db.run('UPDATE users SET zen_points=?,level=?,streak_days=?,last_session_date=? WHERE id=?',
            [newPts, level, streak, today, uid],
            () => res.json({ success:true, pointsEarned:pts, newTotal:newPts, level, streak })
          );
        });
      }
    );
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// ── History ────────────────────────────────────────────────
app.get('/api/sessions/:userId', rl(30), (req, res) => {
  const uid = parseInt(req.params.userId, 10);
  if (!uid || isNaN(uid)) return res.status(400).json({ error: 'Invalid user ID.' });
  db.all('SELECT * FROM sessions WHERE user_id=? ORDER BY completed_at DESC LIMIT 20', [uid],
    (err, rows) => err ? res.status(500).json({ error: 'Fetch failed.' }) : res.json(rows||[]));
});

// ── Leaderboard ────────────────────────────────────────────
app.get('/api/leaderboard', rl(30), (req, res) => {
  db.all('SELECT username,zen_points,level,streak_days FROM users ORDER BY zen_points DESC LIMIT 10',
    [], (err, rows) => err ? res.status(500).json({ error: 'Fetch failed.' }) : res.json(rows||[]));
});

// ── User Profile (GET) ─────────────────────────────────────
app.get('/api/users/:userId', rl(30), (req, res) => {
  const uid = parseInt(req.params.userId, 10);
  if (!uid || isNaN(uid)) return res.status(400).json({ error: 'Invalid user ID.' });
  db.get('SELECT * FROM users WHERE id=?', [uid],
    (err, row) => err || !row ? res.status(404).json({ error: 'User not found.' }) : res.json(row));
});

// ═══════════════════════════════════════════════════════════
//  AI ENDPOINTS
// ═══════════════════════════════════════════════════════════

// ── AI: Personalised Pose Recommendation ───────────────────
app.post('/api/ai/recommend', rl(10), async (req, res) => {
  try {
    const { userProfile } = req.body;
    const aiProvider = getProviderFromReq(req);
    if (!userProfile) return res.status(400).json({ error: 'userProfile required.' });
    const { system, prompt } = buildRecommendPrompt(userProfile);

    let result;
    try {
      result = await callAI(system, prompt, { provider: aiProvider, primaryTimeoutMs: 70_000, fallbackTimeoutMs: 35_000 });

      // Validate response shape
      const plan = result.data;
      if (!Array.isArray(plan.poses) || plan.poses.length === 0) throw new Error('Invalid plan structure');
      const validIds = ['upward_salute','warrior_ii','tree_pose','mountain_pose','prayer_pose','goddess_pose','chair_pose','star_pose'];
      plan.poses = plan.poses.filter(p => validIds.includes(p.id) && p.safetyTag !== 'avoid');
      if (plan.poses.length === 0) {
        const fallbackPoses = [
          { id: 'mountain_pose', reps: 2, holdModifier: 0, safetyTag: 'safe', modification: '', benefit: 'Universally safe grounding pose.' },
          { id: 'tree_pose', reps: 2, holdModifier: 0, safetyTag: 'safe', modification: 'Use a wall for balance', benefit: 'Improves focus and stability.' },
          { id: 'upward_salute', reps: 3, holdModifier: 0, safetyTag: 'safe', modification: '', benefit: 'Gently stretches the spine.' }
        ];
        // Pick 2 random fallback poses for variety
        plan.poses = fallbackPoses.sort(() => 0.5 - Math.random()).slice(0, 2);
        plan.warnings = [...(plan.warnings||[]), 'Plan simplified to safest options due to restrictions or AI limitations.'];
      }

      res.json({ plan, model: result.model, provider: result.provider, offline: false });
    } catch (aiErr) {
      // Offline fallback
      const { generateOfflinePlan } = await import('./js/pose-safety.js');
      const conditions = (userProfile.medical_history||'').split(',').filter(Boolean);
      const surgeries  = (userProfile.surgeries||'').split(',').filter(Boolean);
      const plan = generateOfflinePlan(userProfile.health_concern, conditions, surgeries, userProfile.fitness_level);
      res.json({ plan, model: 'offline', offline: true, warning: 'AI unavailable. Using safety rules.' });
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── AI: Custom Pose Safety Check ───────────────────────────
app.post('/api/ai/check-pose', rl(15), async (req, res) => {
  try {
    const { poseName, userProfile } = req.body;
    const aiProvider = getProviderFromReq(req);
    if (!poseName || typeof poseName !== 'string' || poseName.trim().length < 2)
      return res.status(400).json({ error: 'poseName required (min 2 chars).' });
    if (!userProfile) return res.status(400).json({ error: 'userProfile required.' });

    const cleanPose = sanitize(poseName, 100);
    const { system, prompt } = buildCheckPosePrompt(cleanPose, userProfile);

    let result;
    try {
      result = await callAI(system, prompt, { provider: aiProvider, primaryTimeoutMs: 45_000, fallbackTimeoutMs: 25_000 });
      const data = result.data;
      if (!data.verdict || !['safe','caution','avoid'].includes(data.verdict)) {
        data.verdict = 'caution';
        data.reason = data.reason || 'Unable to fully assess — consult your doctor.';
      }
      res.json({ check: data, model: result.model, provider: result.provider, offline: false });
    } catch {
      const { checkSinglePose } = await import('./js/pose-safety.js');
      const conditions = (userProfile.medical_history||'').split(',').filter(Boolean);
      const surgeries  = (userProfile.surgeries||'').split(',').filter(Boolean);
      const check = checkSinglePose(cleanPose, conditions, surgeries);
      res.json({ check, model: 'offline', offline: true, warning: 'AI unavailable. Using safety rules.' });
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── AI: Chat Coach (SSE Streaming) ─────────────────────────
app.post('/api/ai/chat', rl(20), async (req, res) => {
  try {
    const { message, userProfile, sessionContext = '' } = req.body;
    const aiProvider = getProviderFromReq(req);
    if (!message || typeof message !== 'string' || message.trim().length < 1)
      return res.status(400).json({ error: 'message required.' });
    if (!userProfile) return res.status(400).json({ error: 'userProfile required.' });

    const cleanMsg = sanitize(message, 500);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    res.write(`data: ${JSON.stringify({ token: "ZenAI is preparing your customized guidance... I'm analyzing your profile to ensure everything is safe and perfectly tailored for you.", done: false })}\n\n`);
    const { system, prompt } = buildChatPrompt(cleanMsg, userProfile, sessionContext);

    try {
      await callAIStream(system, prompt, res, { provider: aiProvider, temperature: 0.7, primaryTimeoutMs: 60_000, fallbackTimeoutMs: 30_000 });
    } catch (err) {
      console.error('[Chat] Primary AI failed, trying fallback...', err.message);
      // Fallback to cloud if Ollama failed and keys exist
      const fallbackProvider = (aiProvider === 'ollama') ? (GENAI_API_KEY ? 'genai' : (OPENROUTER_API_KEY ? 'openrouter' : null)) : null;
      if (fallbackProvider) {
        try {
          await callAIStream(system, prompt, res, { provider: fallbackProvider, temperature: 0.7, primaryTimeoutMs: 30_000 });
        } catch (innerErr) {
          throw innerErr;
        }
      } else {
        throw err;
      }
    }
    res.end();
    return;
  } catch (e) {
    if (res.headersSent) {
      const fallbackMsg = "I'm currently operating in offline mode, but I'm still here for you! Remember to listen to your body, move gently, and stay hydrated. Every breath counts toward your wellness journey.";
      res.write(`data: ${JSON.stringify({ token: `\n\n${fallbackMsg}`, done: true })}\n\n`);
      res.end();
      return;
    }
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

// ── AI: Session Debrief ────────────────────────────────────
app.post('/api/ai/session-debrief', rl(10), async (req, res) => {
  try {
    const { userProfile, sessionData } = req.body;
    const aiProvider = getProviderFromReq(req);
    if (!userProfile || !sessionData) return res.status(400).json({ error: 'userProfile and sessionData required.' });

    const system = `You are ZenAI providing post-session analysis. Be encouraging, specific, and actionable. Respond ONLY with valid JSON.`;

    const prompt = `${userCtx(userProfile)}
Session — Plan: "${sanitize(sessionData.planTitle||'', 100)}", Duration: ${Math.round((sessionData.durationSeconds||0)/60)}min, Avg Accuracy: ${sessionData.avgAccuracy||0}%, Total Reps: ${sessionData.totalReps||0}, Mood before: ${sessionData.moodBefore||'neutral'}

Return ONLY this JSON:
{
  "headline": "One-sentence celebratory headline",
  "overallRating": "Good",
  "performanceSummary": "2-3 sentence personalised summary",
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["improvement area 1"],
  "nextSessionTips": ["tip 1 specific to their conditions", "tip 2"],
  "healthInsight": "Insight connecting session to their specific health conditions",
  "motivationalMessage": "Personal motivational message using their name",
  "intensityRecommendation": "maintain",
  "wellnessScore": 75,
  "nutritionTip": "A relevant hydration or nutrition tip",
  "breathworkSuggestion": "A brief pranayama or breathwork suggestion"
}
overallRating: "Excellent", "Good", "Fair", or "Needs Work"
intensityRecommendation: "increase", "maintain", or "decrease"
wellnessScore: 0-100`;

    try {
      const result = await callAI(system, prompt, { provider: aiProvider, primaryTimeoutMs: 50_000, fallbackTimeoutMs: 30_000 });
      const d = result.data;
      // Validate required fields
      const safe = {
        headline:               d.headline || 'Great session!',
        overallRating:          ['Excellent','Good','Fair','Needs Work'].includes(d.overallRating) ? d.overallRating : 'Good',
        performanceSummary:     d.performanceSummary || '',
        strengths:              Array.isArray(d.strengths) ? d.strengths.slice(0,3) : [],
        improvements:           Array.isArray(d.improvements) ? d.improvements.slice(0,2) : [],
        nextSessionTips:        Array.isArray(d.nextSessionTips) ? d.nextSessionTips.slice(0,3) : [],
        healthInsight:          d.healthInsight || '',
        motivationalMessage:    d.motivationalMessage || 'Keep up the great work!',
        intensityRecommendation:['increase','maintain','decrease'].includes(d.intensityRecommendation) ? d.intensityRecommendation : 'maintain',
        wellnessScore:          Math.max(0, Math.min(100, Number(d.wellnessScore)||70)),
        nutritionTip:           d.nutritionTip || 'Drink water after your session.',
        breathworkSuggestion:   d.breathworkSuggestion || 'Try 4-7-8 breathing to cool down.'
      };
      res.json({ debrief: safe, model: result.model, provider: result.provider });
    } catch {
      res.json({
        debrief: {
          headline: `Great job, ${userProfile.username}! 🎉`,
          overallRating: sessionData.avgAccuracy >= 80 ? 'Excellent' : sessionData.avgAccuracy >= 60 ? 'Good' : 'Fair',
          performanceSummary: `You completed your session with ${sessionData.avgAccuracy||0}% average form accuracy and ${sessionData.totalReps||0} total reps. Keep up the great work!`,
          strengths: ['Consistency', 'Commitment to practice'],
          improvements: ['Focus on breathing rhythm'],
          nextSessionTips: ['Warm up for 2 minutes', 'Hydrate well', 'Focus on form over speed'],
          healthInsight: 'Regular yoga practice is beneficial for your health goals.',
          motivationalMessage: `Keep going, ${userProfile.username}! Every session counts. 🙏`,
          intensityRecommendation: 'maintain',
          wellnessScore: Math.min(100, Math.round((sessionData.avgAccuracy||50) * 0.8 + 20)),
          nutritionTip: 'Drink 16oz of water after your session to rehydrate.',
          breathworkSuggestion: 'Try 5 rounds of box breathing (4s in, 4s hold, 4s out, 4s hold) to cool down.'
        },
        model: 'offline'
      });
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── AI: Mood-based Plan Adjustment ────────────────────────
app.post('/api/ai/mood-plan', rl(10), async (req, res) => {
  try {
    const { userProfile, mood, currentPoses } = req.body;
    const aiProvider = getProviderFromReq(req);
    if (!userProfile || !mood || !Array.isArray(currentPoses))
      return res.status(400).json({ error: 'userProfile, mood, and currentPoses required.' });

    const validMoods = ['great','good','neutral','tired','anxious','pain'];
    if (!validMoods.includes(mood)) return res.status(400).json({ error: 'Invalid mood value.' });

    const system = `You are ZenAI adjusting a yoga plan for the user's current mood. Prioritize safety. Respond ONLY with valid JSON.`;

    const prompt = `${userCtx({ ...userProfile, mood })}
Current mood: "${mood}"
Original poses: ${JSON.stringify(currentPoses.map(p => p.id))}

Mood adjustment rules:
- great/energetic: keep plan, optionally +1 rep
- good/neutral: keep plan unchanged
- tired/exhausted: reduce to 1-2 gentlest poses, -1 rep, shorter holds
- anxious/stressed: prefer restorative poses (mountain_pose, tree_pose), -1 rep
- pain: only mountain_pose with minimal effort, or rest

Return ONLY this JSON:
{
  "moodAcknowledgement": "Empathetic 1-sentence response to mood",
  "adjustedPoses": [{"id": "mountain_pose", "reps": 2, "holdModifier": -1}],
  "affirmation": "Short personal affirmation for this mood",
  "specialInstructions": "Any special instructions for this mood",
  "recommendRest": false
}`;

    try {
      const result = await callAI(system, prompt, { provider: aiProvider, primaryTimeoutMs: 35_000, fallbackTimeoutMs: 20_000 });
      const d = result.data;
      // Validate adjusted poses
      const validIds = ['upward_salute','warrior_ii','tree_pose','mountain_pose','prayer_pose','goddess_pose','chair_pose','star_pose'];
      if (!Array.isArray(d.adjustedPoses) || d.adjustedPoses.length === 0) {
        d.adjustedPoses = currentPoses.map(p => ({ id: p.id, reps: Math.max(1, (p.reps||3)-1), holdModifier: -1 }));
      }
      d.adjustedPoses = d.adjustedPoses.filter(p => validIds.includes(p.id));
      res.json({ adjustment: d, model: result.model, provider: result.provider });
    } catch {
      // Offline fallback based on mood
      const moodFallbacks = {
        tired:   { adj: p => ({ ...p, reps: Math.max(1, (p.reps||3)-2), holdModifier: -2 }), msg: 'Taking it easy today is wise — rest is part of growth. 💙' },
        anxious: { adj: p => ({ ...p, reps: Math.max(1, (p.reps||3)-1), holdModifier: -1 }), msg: 'Gentle movement will help calm your nervous system. 🌿' },
        pain:    { adj: () => ({ id: 'mountain_pose', reps: 1, holdModifier: -2 }), msg: 'Listen to your body — rest may be the best medicine today. 🙏' },
        great:   { adj: p => ({ ...p, reps: (p.reps||3)+1, holdModifier: 0 }), msg: 'Amazing energy today! Let\'s make the most of it! 🔥' },
        default: { adj: p => ({ ...p }), msg: 'Here\'s your plan for today. You\'ve got this! 💪' }
      };
      const fb = moodFallbacks[mood] || moodFallbacks.default;
      res.json({
        adjustment: {
          moodAcknowledgement: fb.msg,
          adjustedPoses: currentPoses.map(fb.adj),
          affirmation: 'Every breath is a new beginning. 🌸',
          specialInstructions: mood === 'pain' ? 'Stop immediately if any movement causes discomfort.' : 'Listen to your body throughout.',
          recommendRest: mood === 'pain'
        },
        model: 'offline'
      });
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── AI: Weekly Report ──────────────────────────────────────
app.post('/api/ai/weekly-report', rl(5), async (req, res) => {
  try {
    const { userProfile, sessions } = req.body;
    const aiProvider = getProviderFromReq(req);
    if (!userProfile || !Array.isArray(sessions))
      return res.status(400).json({ error: 'userProfile and sessions array required.' });

    if (sessions.length === 0) return res.json({ report: null, message: 'No sessions this week yet.' });

    const system = `You are ZenAI generating a weekly wellness report. Be analytical and encouraging. Respond ONLY with valid JSON.`;

    const sessionSummary = sessions.slice(0,10).map(s => ({
      date: s.completed_at?.split('T')[0] || 'unknown',
      duration: Math.round((s.duration_seconds||0)/60),
      accuracy: s.avg_accuracy || 0,
      reps: s.total_reps || 0
    }));

    const prompt = `${userCtx(userProfile)}
Sessions this week: ${JSON.stringify(sessionSummary)}

Return ONLY this JSON:
{
  "weekSummary": "2-sentence summary of their week",
  "totalSessions": 3,
  "totalMinutes": 45,
  "consistencyScore": 80,
  "topAccuracy": 90,
  "avgAccuracy": 75,
  "weeklyTrend": "improving",
  "achievements": ["achievement relevant to their sessions"],
  "nextWeekGoals": ["specific goal 1", "specific goal 2"],
  "healthCorrelation": "How this week's practice helps their specific conditions",
  "recommendation": "Specific recommendation for next week",
  "motivationalInsight": "Personalised insight for this user",
  "suggestedFocus": "One pose or skill to focus on next week"
}
weeklyTrend: "improving", "stable", or "declining"`;

    try {
      const result = await callAI(system, prompt, { provider: aiProvider, primaryTimeoutMs: 45_000, fallbackTimeoutMs: 25_000 });
      res.json({ report: result.data, model: result.model, provider: result.provider });
    } catch {
      const total = sessions.reduce((a, s) => a + (s.duration_seconds||0), 0);
      const avgAcc = Math.round(sessions.reduce((a, s) => a + (s.avg_accuracy||0), 0) / sessions.length);
      res.json({
        report: {
          weekSummary: `You completed ${sessions.length} sessions this week totaling ${Math.round(total/60)} minutes. ${avgAcc >= 70 ? 'Great form consistency!' : 'Keep focusing on form.'}`,
          totalSessions: sessions.length,
          totalMinutes: Math.round(total/60),
          consistencyScore: Math.min(100, sessions.length * 20),
          topAccuracy: Math.max(...sessions.map(s => s.avg_accuracy||0)),
          avgAccuracy: avgAcc,
          weeklyTrend: 'stable',
          achievements: sessions.length >= 3 ? ['Completed 3+ sessions this week! 🏆'] : ['Showed up and practiced! 💪'],
          nextWeekGoals: ['Aim for one more session', 'Focus on hold duration'],
          healthCorrelation: 'Consistent yoga practice reduces stress and improves your health goals.',
          recommendation: 'Try to practice at the same time each day to build a lasting habit.',
          motivationalInsight: `Every session builds toward your goal. Keep going, ${userProfile.username}!`,
          suggestedFocus: 'Mountain Pose — perfect your alignment foundation'
        },
        model: 'offline'
      });
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── AI: Real-time Form Coaching ────────────────────────────
app.post('/api/ai/form-tip', rl(30), async (req, res) => {
  try {
    const { poseName, issue, userProfile } = req.body;
    const aiProvider = getProviderFromReq(req);
    if (!poseName || !issue || !userProfile)
      return res.status(400).json({ error: 'poseName, issue, userProfile required.' });

    const system = `You are ZenAI, a yoga form coach. Give one specific, actionable correction (max 15 words). Consider the user's conditions.`;
    const prompt = `User: ${userCtx(userProfile)}. Pose: ${sanitize(poseName,50)}. Issue: ${sanitize(issue,100)}. Give ONE specific correction:`;

    try {
      const result = await callAI(system, prompt, { provider: aiProvider, parseAsJson: false, temperature: 0.2, primaryTimeoutMs: 10_000, fallbackTimeoutMs: 7_500 });
      const raw = String(result.data || '').slice(0, 150);
      const tip = raw || 'Focus on your alignment and breathe steadily.';
      res.json({ tip: tip.replace(/"/g, ''), model: result.model, provider: result.provider, offline: false });
    } catch {
      const tips = {
        arms: 'Extend arms fully, keep shoulders relaxed.',
        legs: 'Ground through your feet, engage your core.',
        balance: 'Fix your gaze on one still point ahead.',
        back: 'Lengthen your spine, avoid rounding.',
        default: 'Breathe deeply and reset your foundation.'
      };
      const category = Object.keys(tips).find(k => issue.toLowerCase().includes(k)) || 'default';
      res.json({ tip: tips[category], offline: true });
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Health Check ───────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    defaultProvider: normalizeProvider(DEFAULT_AI_PROVIDER),
    providers: {
      ollama: { models: OLLAMA_MODEL_CHAIN },
      openrouter: { models: OPENROUTER_MODEL_CHAIN, configured: Boolean(OPENROUTER_API_KEY) },
      genai: { models: GENAI_MODEL_CHAIN, configured: Boolean(GENAI_API_KEY) }
    }
  });
});

// ─── GRACEFUL STARTUP ──────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, '127.0.0.1', () => {
  console.log(`🚀 ZenAI Server running at http://localhost:${PORT}`);
  console.log(`AI default provider: ${normalizeProvider(DEFAULT_AI_PROVIDER)}`);
  console.log(`Ollama models: ${OLLAMA_MODEL_CHAIN.join(' -> ')}`);
  console.log(`OpenRouter models: ${OPENROUTER_MODEL_CHAIN.join(' -> ')} (key: ${OPENROUTER_API_KEY ? 'yes' : 'no'})`);
  console.log(`GenAI Studio models: ${GENAI_MODEL_CHAIN.join(' -> ')} (key: ${GENAI_API_KEY ? 'yes' : 'no'})`);
  console.log(`📊 DB: ${join(dbDir, 'yoga.db')}`);
});

process.on('uncaughtException', err => {
  console.error('❌ Uncaught Exception:', err.message);
  if (err.code === 'EADDRINUSE') { console.error('Port already in use.'); process.exit(1); }
});
process.on('SIGTERM', () => { db.close(); process.exit(0); });
process.on('SIGINT',  () => { db.close(); process.exit(0); });




