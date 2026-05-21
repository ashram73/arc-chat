// gemini.js — Gemini API client supporting direct call or Cloudflare AI Gateway routing
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
const GATEWAY_URL = process.env.GEMINI_GATEWAY_URL || '';

if (!API_KEY) throw new Error('GEMINI_API_KEY is not set');

const baseUrl = GATEWAY_URL.replace(/\/$/, '') || 'https://generativelanguage.googleapis.com';

async function chatCompletion(history, message) {
  const url = `${baseUrl}/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`;
  const body = {
    contents: [...history, { role: 'user', parts: [{ text: message }] }],
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Gemini API: ${errMsg}`);
  }
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned empty response');
  return text;
}

module.exports = { chatCompletion };
