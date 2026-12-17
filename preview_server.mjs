import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import nunjucks from 'nunjucks';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const contentProc = spawnSync('python3', [path.join(__dirname, 'content_data.py')], {
  encoding: 'utf8',
});
if (contentProc.status !== 0) {
  throw new Error(`Failed to load content_data.py: ${contentProc.stderr}`);
}
const CONTENT = JSON.parse(contentProc.stdout);
const {
  TRANSLATIONS,
  SAFETY_LESSONS,
  FARMER_GUIDES,
  QUIZ_QUESTIONS,
  ALGORITHMS_MATRIX,
} = CONTENT;

function runPythonCrypto(payload) {
  const proc = spawnSync('python3', [path.join(__dirname, 'crypto_engine.py')], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
  });
  if (proc.status !== 0) {
    throw new Error(`crypto_engine.py failed: ${proc.stderr}`);
  }
  return JSON.parse(proc.stdout);
}

const app = express();
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use('/static', express.static(path.join(__dirname, 'static')));

const env = nunjucks.configure(path.join(__dirname, 'templates'), {
  autoescape: true,
  express: app,
  noCache: true,
});

env.addGlobal('url_for', (endpoint, kwargs) => {
  const params = kwargs && typeof kwargs === 'object' ? { ...kwargs } : {};
  delete params.__keywords;

  const baseRoutes = {
    index: '/',
    about: '/about',
    exhibition: '/exhibition',
    dashboard: '/lab',
    classical: '/lab/classical',
    modern: '/lab/modern',
    hashing: '/lab/hashing',
    encoding: '/lab/encoding',
    cryptanalysis: '/lab/cryptanalysis',
    key_generator: '/lab/key-generator',
    signatures: '/lab/signatures',
    key_exchange: '/lab/key-exchange',
    comparison: '/lab/comparison',
    safety_home: '/safety',
    safety_farmers: '/safety/farmers',
    safety_quiz: '/safety/quiz',
  };

  if (endpoint === 'static') {
    const filename = String(params.filename || '').replace(/^\/+/, '');
    return `/static/${filename}`;
  }
  if (endpoint === 'set_language') {
    const lang = params.lang === 'ne' ? 'ne' : 'en';
    return `/set-language/${lang}`;
  }
  if (endpoint === 'safety_lessons') {
    return params.slug ? `/safety/lessons/${encodeURIComponent(params.slug)}` : '/safety/lessons';
  }

  let target = baseRoutes[endpoint] || '/';
  const queryEntries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  if (queryEntries.length > 0) {
    const qs = new URLSearchParams(queryEntries.map(([k, v]) => [k, String(v)])).toString();
    target += `?${qs}`;
  }
  return target;
});

function getLang(req) {
  const cookieLang = req.cookies?.lang;
  return cookieLang === 'ne' ? 'ne' : 'en';
}

function getParam(req, name, fallback = '') {
  if (req.body && req.body[name] !== undefined) return String(req.body[name]);
  if (req.query && req.query[name] !== undefined) return String(req.query[name]);
  return fallback;
}

function commonContext(req, activeNav = 'home', activeLab = 'dashboard') {
  const lang = getLang(req);
  return {
    lang,
    t: TRANSLATIONS[lang],
    active_nav: activeNav,
    active_lab: activeLab,
  };
}

app.get('/set-language/:lang', (req, res) => {
  const lang = req.params.lang === 'ne' ? 'ne' : 'en';
  res.cookie('lang', lang, { path: '/', sameSite: 'lax' });
  const nextUrl = req.query.next || req.get('Referer') || '/';
  res.redirect(nextUrl);
});

app.get('/', (req, res) => {
  res.render('index.html', commonContext(req, 'home'));
});

app.get('/about', (req, res) => {
  res.render('about.html', commonContext(req, 'about'));
});

app.get('/exhibition', (req, res) => {
  const sampleText = 'Send 50kg Rice Payment';
  const encoded = runPythonCrypto({ action: 'encode', text: sampleText });
  res.render('exhibition.html', {
    ...commonContext(req, 'exhibition'),
    sample_text: sampleText,
    sample_encoded: encoded.base64,
  });
});

app.get('/lab', (req, res) => {
  const stats = [
    { label: 'Available Tools', value: '18', sub: 'Interactive modules', accent: 'text-dark-primary' },
    { label: 'Cipher Algorithms', value: '12', sub: 'Classical & modern', accent: 'text-dark-secondary' },
    { label: 'Hash Functions', value: '5', sub: 'SHA-2, SHA-3 & legacy', accent: 'text-dark-on-surface' },
    { label: 'Guided Experiments', value: '24', sub: 'Step-by-step walkthroughs', accent: 'text-dark-tertiary' },
  ];
  res.render('dashboard.html', {
    ...commonContext(req, 'lab', 'dashboard'),
    stats,
  });
});

app.all('/lab/classical', (req, res) => {
  let algo = getParam(req, 'algo', 'caesar');
  if (!['caesar', 'vigenere', 'affine', 'atbash', 'rail_fence', 'playfair'].includes(algo)) {
    algo = 'caesar';
  }
  const mode = getParam(req, 'mode', 'encrypt');
  const text = getParam(req, 'text', 'Hello CipherLab! Security for everyone.');
  const defaultKeys = {
    caesar: '3',
    vigenere: 'CIPHER',
    affine: '5,8',
    atbash: 'Mirror',
    rail_fence: '3',
    playfair: 'CIPHERLAB',
  };
  const key = getParam(req, 'key', defaultKeys[algo] || '3');
  const result = runPythonCrypto({ action: 'cipher', algo, text, key, mode });
  res.render('cryptography/classical.html', {
    ...commonContext(req, 'lab', algo),
    algo,
    mode,
    text,
    key,
    result,
  });
});

app.all('/lab/modern', (req, res) => {
  const algo = getParam(req, 'algo', 'aes');
  const mode = getParam(req, 'mode', 'encrypt');
  const text = getParam(req, 'text', 'Transfer NPR 15,000 to Cooperative Account');
  const key = getParam(req, 'key', 'CipherLab2026Key');
  const result = runPythonCrypto({ action: 'cipher', algo: 'aes', text, key, mode });
  res.render('cryptography/modern.html', {
    ...commonContext(req, 'lab', algo),
    algo,
    mode,
    text,
    key,
    result,
  });
});

app.all('/lab/hashing', (req, res) => {
  const algo = getParam(req, 'algo', 'SHA-256');
  const text = getParam(req, 'text', 'CipherLab 2026');
  const expected = getParam(req, 'expected', '');
  const avaA = getParam(req, 'ava_a', 'CipherLab');
  const avaB = getParam(req, 'ava_b', 'cipherLab');
  const hashResult = runPythonCrypto({ action: 'hash', algo, text });
  const avalancheResult = runPythonCrypto({ action: 'avalanche', text_a: avaA, text_b: avaB });
  let compareMatch = '';
  if (expected.trim()) {
    compareMatch = expected.trim().toLowerCase() === hashResult.digest.toLowerCase() ? 'match' : 'mismatch';
  }
  res.render('cryptography/hashing.html', {
    ...commonContext(req, 'lab', 'hashing'),
    algo,
    text,
    expected,
    ava_a: avaA,
    ava_b: avaB,
    hash_result: hashResult,
    avalanche_result: avalancheResult,
    compare_match: compareMatch,
  });
});

app.all('/lab/encoding', (req, res) => {
  const text = getParam(req, 'text', 'CipherLab Security');
  const decodeInput = getParam(req, 'decode_input', '');
  const decodeFmt = getParam(req, 'decode_fmt', 'base64');
  const encoded = runPythonCrypto({ action: 'encode', text });
  const decoded = decodeInput.trim()
    ? runPythonCrypto({ action: 'decode', payload: decodeInput, fmt: decodeFmt })
    : null;
  res.render('cryptography/encoding.html', {
    ...commonContext(req, 'lab', 'encoding'),
    text,
    encoded,
    decode_input: decodeInput,
    decode_fmt: decodeFmt,
    decoded,
  });
});

app.all('/lab/cryptanalysis', (req, res) => {
  const text = getParam(req, 'text', 'KHOOR FLSKHUODE! VHFXULWB IRU HYHUBRQH.');
  const analysis = runPythonCrypto({ action: 'cryptanalysis', text });
  res.render('cryptography/cryptanalysis.html', {
    ...commonContext(req, 'lab', 'cryptanalysis'),
    text,
    analysis,
  });
});

app.all('/lab/key-generator', (req, res) => {
  const bits = parseInt(getParam(req, 'bits', '2048'), 10) || 2048;
  const rsaMath = runPythonCrypto({ action: 'rsa', bits });
  res.render('cryptography/key_generator.html', {
    ...commonContext(req, 'lab', 'rsa_keys'),
    bits,
    rsa_math: rsaMath,
  });
});

app.all('/lab/signatures', (req, res) => {
  const message = getParam(req, 'message', 'Approved Cooperative Grant #402: NPR 50,000');
  const key = getParam(req, 'key', 'CooperativeRootKey2026');
  const verifySig = getParam(req, 'verify_sig', '');
  const sigData = runPythonCrypto({ action: 'sign', message, key, signature: verifySig });
  res.render('cryptography/signatures.html', {
    ...commonContext(req, 'lab', 'signatures'),
    message,
    key,
    verify_sig: verifySig,
    sig_data: sigData,
  });
});

app.all('/lab/key-exchange', (req, res) => {
  const p = parseInt(getParam(req, 'p', '23'), 10) || 23;
  const g = parseInt(getParam(req, 'g', '5'), 10) || 5;
  const a = parseInt(getParam(req, 'a', '6'), 10) || 6;
  const b = parseInt(getParam(req, 'b', '15'), 10) || 15;
  const dh = runPythonCrypto({ action: 'dh', p, g, a, b });
  res.render('cryptography/key_exchange.html', {
    ...commonContext(req, 'lab', 'key_exchange'),
    dh,
  });
});

app.get('/lab/comparison', (req, res) => {
  const category = getParam(req, 'category', 'all');
  const rows = ALGORITHMS_MATRIX.filter(
    (r) => category === 'all' || r.category.toLowerCase() === category.toLowerCase()
  );
  res.render('cryptography/comparison.html', {
    ...commonContext(req, 'lab', 'comparison'),
    rows,
    category,
  });
});

app.get('/safety', (req, res) => {
  res.render('safety/index.html', {
    ...commonContext(req, 'safety'),
    lessons: SAFETY_LESSONS,
  });
});

app.get('/safety/farmers', (req, res) => {
  res.render('safety/farmers.html', {
    ...commonContext(req, 'safety'),
    guides: FARMER_GUIDES,
  });
});

function handleSafetyLessons(req, res) {
  const slug = req.params.slug || 'otp';
  const lesson = SAFETY_LESSONS.find((item) => item.slug === slug) || SAFETY_LESSONS[1];
  const ctx = commonContext(req, 'safety');
  const stepsData = ctx.lang === 'ne' ? lesson.steps_ne : lesson.steps_en;
  res.render('safety/lessons.html', {
    ...ctx,
    lesson,
    all_lessons: SAFETY_LESSONS,
    steps_json: JSON.stringify(stepsData),
  });
}

app.get('/safety/lessons', handleSafetyLessons);
app.get('/safety/lessons/:slug', handleSafetyLessons);

app.get('/safety/quiz', (req, res) => {
  const ctx = commonContext(req, 'safety');
  const quizItems = QUIZ_QUESTIONS.map((item) => ({
    q: ctx.lang === 'ne' ? item.q_ne : item.q_en,
    opts: ctx.lang === 'ne' ? item.opts_ne : item.opts_en,
    correct: item.correct,
    explain: ctx.lang === 'ne' ? item.explain_ne : item.explain_en,
  }));
  res.render('safety/quiz.html', {
    ...ctx,
    questions: QUIZ_QUESTIONS,
    questions_json: JSON.stringify(quizItems),
  });
});

app.post('/api/crypto', (req, res) => {
  const data = req.body || {};
  const action = data.action;
  if (action === 'cipher') {
    return res.json(runPythonCrypto({
      action: 'cipher',
      algo: data.algo || 'caesar',
      text: data.text || '',
      key: data.key || '3',
      mode: data.mode || 'encrypt',
    }));
  }
  if (action === 'hash') {
    return res.json(runPythonCrypto({
      action: 'hash',
      algo: data.algo || 'SHA-256',
      text: data.text || '',
    }));
  }
  if (action === 'avalanche') {
    return res.json(runPythonCrypto({
      action: 'avalanche',
      text_a: data.text_a || '',
      text_b: data.text_b || '',
    }));
  }
  if (action === 'encode') {
    return res.json(runPythonCrypto({
      action: 'encode',
      text: data.text || '',
    }));
  }
  if (action === 'cryptanalysis') {
    return res.json(runPythonCrypto({
      action: 'cryptanalysis',
      text: data.text || '',
    }));
  }
  return res.status(400).json({ error: 'Unsupported action' });
});

const port = parseInt(process.env.PORT || '3000', 10);
app.listen(port, '0.0.0.0', () => {
  console.log(`CipherLab preview server running on http://0.0.0.0:${port}`);
});
