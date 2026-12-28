const crypto = require('crypto');

const SESSION_SECRET = process.env.SESSION_SECRET || 'mochizza-artisan-secret-key-2026-change-in-prod';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, original] = stored.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const originalBuf = Buffer.from(original, 'hex');
  if (derived.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derived, originalBuf);
}

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function fromBase64url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

function createSessionToken(payload, expiresInSeconds = 60 * 60 * 24 * 7) {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64url(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSeconds }));
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${body}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(fromBase64url(body));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(otp) {
  return crypto.createHash('sha256').update(`${SESSION_SECRET}:${String(otp).trim()}`).digest('hex');
}

function generateOrderNumber() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 6; i++) rand += chars[crypto.randomInt(0, chars.length)];
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `MCZ-${datePart}-${rand}`;
}

function generateReservationCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 5; i++) rand += chars[crypto.randomInt(0, chars.length)];
  return `TBL-${rand}`;
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

async function sendOtpEmail({ to, name, code, purpose }) {
  const subject = purpose === 'reset'
    ? `MOCHIZZA Password Reset Code: ${code}`
    : `MOCHIZZA Verification Code: ${code}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 28px; background: #FAF7F2; border-radius: 16px; border: 1px solid #E5DCCF;">
      <h1 style="font-family: Georgia, serif; color: #1B1714; letter-spacing: 0.12em; margin: 0 0 8px;">MOCHIZZA</h1>
      <p style="color: #655A50; margin: 0 0 20px;">Hi ${escapeHtml(name || 'there')}, use the one-time verification code below. It expires in 10 minutes.</p>
      <div style="background: #FFFFFF; border: 1px dashed #C2410C; border-radius: 12px; padding: 18px; text-align: center; font-size: 32px; font-weight: 700; letter-spacing: 0.3em; color: #C2410C;">${escapeHtml(code)}</div>
      <p style="color: #8C7F73; font-size: 12px; margin-top: 20px;">If you did not request this code, you can safely ignore this email.</p>
    </div>
  `;

  if (process.env.RESEND_API_KEY) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'MOCHIZZA <no-reply@mochizza.com>',
          to: [to],
          subject,
          html
        })
      });
      if (resp.ok) return { delivered: true, mode: 'email' };
    } catch (err) {
      console.error('[MOCHIZZA] Email delivery failed:', err.message);
    }
  }

  console.log(`[MOCHIZZA OTP] Purpose=${purpose} To=${to} Code=${code}`);
  return { delivered: false, mode: 'preview', previewCode: code };
}

module.exports = {
  hashPassword,
  verifyPassword,
  createSessionToken,
  verifySessionToken,
  generateOtp,
  hashOtp,
  generateOrderNumber,
  generateReservationCode,
  slugify,
  escapeHtml,
  isValidEmail,
  sendOtpEmail
};
