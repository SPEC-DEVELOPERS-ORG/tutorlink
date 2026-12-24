/* eslint-disable no-console */
const fs = require('fs');
const os = require('os');
const path = require('path');
const jsonServer = require('json-server');

const PORT = Number(process.env.MOCK_SERVER_PORT || process.env.PORT || 3001);
const HOST = process.env.MOCK_SERVER_HOST || '0.0.0.0';
const DATA_FILE = path.resolve(__dirname, '../src/mocks/data/parentProfiles.json');
const ALLOWED_FIELDS = new Set(['learnerGrade', 'subjects', 'neighborhood']);

const server = jsonServer.create();
const middlewares = jsonServer.defaults({ logger: true });
server.use(middlewares);
server.use(jsonServer.bodyParser);

function readDataFile() {
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  return JSON.parse(raw);
}

function writeDataFile(data) {
  fs.writeFileSync(DATA_FILE, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function getLocalLanIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return '127.0.0.1';
}

function sendSuccess(res, data, status = 200) {
  return res.status(status).json({
    success: true,
    data,
  });
}

function sendError(res, status, code, message, errors) {
  return res.status(status).json({
    success: false,
    code,
    message,
    ...(errors ? { errors } : {}),
  });
}

function validateParentProfileBody(body, requireAtLeastOne = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return [{ field: 'body', message: 'A JSON object is required.' }];
  }

  const keys = Object.keys(body);
  if (requireAtLeastOne && keys.length === 0) {
    return [{ field: 'body', message: 'At least one field is required.' }];
  }

  const errors = [];
  for (const field of keys) {
    if (!ALLOWED_FIELDS.has(field)) {
      errors.push({ field, message: 'This field is not accepted.' });
      continue;
    }
    if (body[field] === null) {
      errors.push({ field, message: 'Null values are not accepted.' });
      continue;
    }
    if (field === 'subjects') {
      if (
        !Array.isArray(body[field]) ||
        body[field].some((item) => typeof item !== 'string')
      ) {
        errors.push({ field, message: 'Subjects must be an array of strings.' });
      }
    } else if (typeof body[field] !== 'string') {
      errors.push({ field, message: 'This field must be a string.' });
    }
  }
  return errors;
}

// ---------------------------------------------------------------------------
// Simulated auth users (local JSON Server only — never used with real backend)
// Pre-seeded fictional parent: phone 0911223344 / +251911223344, password Password123!
// ---------------------------------------------------------------------------
const initialStore = readDataFile();
const mockUsers = new Map([
  [
    '+251911223344',
    {
      id: initialStore.activeParentId || 'mock-parent-001',
      fullName: 'Abebe Bekele (Mock Parent)',
      phoneNumber: '+251911223344',
      password: 'Password123!',
      role: 'parent',
      accountStatus: 'active',
      mustChangePassword: false,
    },
  ],
]);

let currentMockUser = mockUsers.get('+251911223344');

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+251')) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `+251${digits.slice(1)}`;
  return digits;
}

function toPublicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    fullName: user.fullName,
    phoneNumber: user.phoneNumber,
    role: user.role,
    accountStatus: user.accountStatus,
    mustChangePassword: Boolean(user.mustChangePassword),
  };
}

// Health check
server.get('/api/v1/health', (req, res) => {
  return sendSuccess(res, {
    status: 'ok',
    mode: 'json-server-mock',
    simulated: true,
    dataFile: 'src/mocks/data/parentProfiles.json',
  });
});

// ---------------------------------------------------------------------------
// Mock Auth Endpoints (so R1 can be tested end-to-end without real backend)
// ---------------------------------------------------------------------------
server.post('/api/v1/auth/register', (req, res) => {
  const { fullName, phoneNumber, password, role } = req.body || {};
  const normalized = normalizePhone(phoneNumber);

  if (!fullName || !normalized || !password) {
    return sendError(res, 400, 'VALIDATION_FAILED', 'Full name, phone number, and password are required.');
  }
  if (role && role !== 'parent' && role !== 'tutor') {
    return sendError(res, 400, 'VALIDATION_FAILED', 'Public registration supports parent or tutor only.');
  }
  if (mockUsers.has(normalized)) {
    return sendError(res, 409, 'DUPLICATE_RESOURCE', 'An account with this phone number already exists.');
  }

  const user = {
    id: `mock-${role || 'parent'}-${Date.now()}`,
    fullName: String(fullName).trim(),
    phoneNumber: normalized,
    password: String(password),
    role: role || 'parent',
    accountStatus: 'active',
    mustChangePassword: false,
  };
  mockUsers.set(normalized, user);
  return sendSuccess(res, { user: toPublicUser(user) }, 201);
});

server.post('/api/v1/auth/login', (req, res) => {
  const { phoneNumber, password } = req.body || {};
  const normalized = normalizePhone(phoneNumber);
  const user = mockUsers.get(normalized);

  if (!user || user.password !== String(password || '')) {
    return sendError(
      res,
      401,
      'AUTHENTICATION_REQUIRED',
      'Invalid credentials. In mock mode try 0911223344 / Password123!',
    );
  }

  currentMockUser = user;
  return sendSuccess(res, {
    user: toPublicUser(user),
    accessToken: `mock-access-token-${user.id}`,
    refreshToken: `mock-refresh-token-${user.id}`,
    mustChangePassword: Boolean(user.mustChangePassword),
  });
});

server.post('/api/v1/auth/refresh', (req, res) => {
  const user = currentMockUser || mockUsers.get('+251911223344');
  return sendSuccess(res, {
    accessToken: `mock-access-token-${user.id}`,
    refreshToken: `mock-refresh-token-${user.id}`,
  });
});

server.post('/api/v1/auth/logout', (req, res) => {
  return sendSuccess(res, { loggedOut: true });
});

server.get('/api/v1/auth/me', (req, res) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return sendError(res, 401, 'AUTHENTICATION_REQUIRED', 'Authentication is required.');
  }
  const user = currentMockUser || mockUsers.get('+251911223344');
  return sendSuccess(res, {
    user: toPublicUser(user),
    mustChangePassword: Boolean(user.mustChangePassword),
  });
});

server.patch('/api/v1/users/me/password', (req, res) => {
  const { newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 8) {
    return sendError(res, 400, 'VALIDATION_FAILED', 'New password must be at least 8 characters.');
  }
  if (currentMockUser) {
    currentMockUser.password = String(newPassword);
    currentMockUser.mustChangePassword = false;
  }
  return sendSuccess(res, { updated: true });
});

// ---------------------------------------------------------------------------
// R1 Parent Profile Endpoints — reads/writes src/mocks/data/parentProfiles.json
// ---------------------------------------------------------------------------
server.get('/api/v1/parents/me', (req, res) => {
  const store = readDataFile();
  const profile = (store.profiles || []).find(
    (entry) => entry.userId === store.activeParentId,
  );
  if (!profile) {
    return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Parent profile not found.');
  }
  res.setHeader('Cache-Control', 'no-store');
  return sendSuccess(res, profile);
});

server.post('/api/v1/parents/me', (req, res) => {
  const errors = validateParentProfileBody(req.body, false);
  if (errors.length > 0) {
    return sendError(res, 400, 'VALIDATION_FAILED', 'Validation failed.', errors);
  }

  const store = readDataFile();
  const existing = (store.profiles || []).find(
    (entry) => entry.userId === store.activeParentId,
  );
  if (existing) {
    return sendError(res, 409, 'DUPLICATE_RESOURCE', 'Parent profile already exists.');
  }

  const now = new Date().toISOString();
  const created = {
    userId: store.activeParentId,
    learnerGrade: req.body.learnerGrade || '',
    subjects: Array.isArray(req.body.subjects) ? req.body.subjects : [],
    neighborhood: req.body.neighborhood || '',
    createdAt: now,
    updatedAt: now,
  };
  store.profiles = [...(store.profiles || []), created];
  writeDataFile(store);
  return sendSuccess(res, created, 201);
});

server.patch('/api/v1/parents/me', (req, res) => {
  const errors = validateParentProfileBody(req.body, true);
  if (errors.length > 0) {
    return sendError(res, 400, 'VALIDATION_FAILED', 'Validation failed.', errors);
  }

  const store = readDataFile();
  const index = (store.profiles || []).findIndex(
    (entry) => entry.userId === store.activeParentId,
  );
  if (index === -1) {
    return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Parent profile not found.');
  }

  const current = store.profiles[index];
  const updated = {
    ...current,
    ...(req.body.learnerGrade !== undefined ? { learnerGrade: req.body.learnerGrade } : {}),
    ...(req.body.subjects !== undefined ? { subjects: req.body.subjects } : {}),
    ...(req.body.neighborhood !== undefined ? { neighborhood: req.body.neighborhood } : {}),
    updatedAt: new Date().toISOString(),
  };
  store.profiles[index] = updated;
  writeDataFile(store);
  return sendSuccess(res, updated);
});

// Optional helper for inspecting raw JSON mock data
server.get('/mock-db', (req, res) => {
  return res.json(readDataFile());
});

server.listen(PORT, HOST, () => {
  const lanIp = getLocalLanIp();
  console.log('');
  console.log('TutorLink Mock API (JSON Server) is running!');
  console.log(`  Data file:        ${DATA_FILE}`);
  console.log(`  Web / iOS Sim:    http://localhost:${PORT}/api/v1`);
  console.log(`  Android Emulator: http://10.0.2.2:${PORT}/api/v1`);
  console.log(`  Physical Device:  http://${lanIp}:${PORT}/api/v1`);
  console.log(`  Demo login:       0911223344 / Password123! (simulated)`);
  console.log('');
});
