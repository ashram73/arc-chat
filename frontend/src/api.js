// api.js — Backend API wrapper
const API_BASE = import.meta.env.VITE_API_BASE || '/api';

function getToken() { return localStorage.getItem('arc_token'); }
function setToken(t) {
  if (t) localStorage.setItem('arc_token', t);
  else localStorage.removeItem('arc_token');
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const text = await res.text();
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch { data = { error: text }; }

  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

export const api = {
  getToken,
  setToken,
  config: () => request('/config'),
  nonce: (address) => request('/auth/nonce', { method: 'POST', body: JSON.stringify({ address }) }),
  verify: (address, signature) =>
    request('/auth/verify', { method: 'POST', body: JSON.stringify({ address, signature }) }),
  quota: () => request('/quota'),
  verifyPayment: (txHash) =>
    request('/payment/verify', { method: 'POST', body: JSON.stringify({ txHash }) }),
  listConversations: () => request('/conversations'),
  createConversation: (title) =>
    request('/conversations', { method: 'POST', body: JSON.stringify({ title }) }),
  getConversation: (id) => request(`/conversations/${id}`),
  renameConversation: (id, title) =>
    request(`/conversations/${id}`, { method: 'PATCH', body: JSON.stringify({ title }) }),
  deleteConversation: (id) => request(`/conversations/${id}`, { method: 'DELETE' }),
  chat: (conversationId, message) =>
    request('/chat', { method: 'POST', body: JSON.stringify({ conversationId, message }) }),
};
