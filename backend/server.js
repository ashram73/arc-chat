// server.js — Main Express API server
require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { ethers } = require('ethers');

const db = require('./db');
const auth = require('./auth');
const gemini = require('./gemini');
const {
  verifyUSDCPayment,
  ARC_CHAIN_ID,
  USDC_ADDRESS,
  RECEIVER,
  PAYMENT_CONTRACT,
  USE_CONTRACT,
  REQUIRED_AMOUNT_RAW,
} = require('./arc');

const PORT = parseInt(process.env.PORT || '3001', 10);
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const QUESTIONS_PER_PAYMENT = parseInt(process.env.QUESTIONS_PER_PAYMENT || '5', 10);
const QUOTA_WINDOW_HOURS = parseInt(process.env.QUOTA_WINDOW_HOURS || '24', 10);
const QUOTA_WINDOW_MS = QUOTA_WINDOW_HOURS * 60 * 60 * 1000;

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({
  origin: FRONTEND_URL,
  credentials: false,
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '50kb' }));

const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', generalLimiter);

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: Date.now() });
});

app.get('/api/config', (req, res) => {
  res.json({
    chainId: ARC_CHAIN_ID,
    chainIdHex: '0x' + ARC_CHAIN_ID.toString(16),
    chainName: process.env.ARC_CHAIN_NAME || 'Arc',
    rpcUrl: process.env.ARC_RPC_URL,
    explorerUrl: process.env.ARC_EXPLORER_URL,
    usdcAddress: USDC_ADDRESS,
    receiverAddress: RECEIVER,
    paymentContractAddress: PAYMENT_CONTRACT,
    useContract: USE_CONTRACT,
    paymentAmount: process.env.PAYMENT_AMOUNT_USDC || '5',
    paymentAmountRaw: REQUIRED_AMOUNT_RAW,
    questionsPerPayment: QUESTIONS_PER_PAYMENT,
    quotaWindowHours: QUOTA_WINDOW_HOURS,
  });
});

// ---- Auth ----
app.post('/api/auth/nonce', (req, res) => {
  try {
    const { address } = req.body || {};
    if (!address || !ethers.isAddress(address)) {
      return res.status(400).json({ error: 'Invalid address' });
    }
    const { message } = auth.generateNonce(address);
    res.json({ message });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auth/verify', (req, res) => {
  try {
    const { address, signature } = req.body || {};
    if (!address || !signature) {
      return res.status(400).json({ error: 'Address and signature required' });
    }
    const { token, address: addr } = auth.verifySignatureAndIssueToken(address, signature);
    res.json({ token, address: addr });
  } catch (err) {
    res.status(401).json({ error: err.message });
  }
});

// ---- Quota ----
app.get('/api/quota', auth.requireAuth, (req, res) => {
  const payment = db.getActivePayment(req.user.address);
  if (!payment) {
    return res.json({ hasActivePayment: false, questionsRemaining: 0, expiresAt: null });
  }
  res.json({
    hasActivePayment: true,
    questionsRemaining: payment.questions_remaining,
    expiresAt: payment.expires_at,
    txHash: payment.tx_hash,
  });
});

// ---- Payment verification ----
app.post('/api/payment/verify', auth.requireAuth, async (req, res) => {
  try {
    const { txHash } = req.body || {};
    if (!txHash) return res.status(400).json({ error: 'txHash required' });

    const existing = db.getPaymentByTx(txHash);
    if (existing) return res.status(409).json({ error: 'Transaction already used for payment' });

    const verified = await verifyUSDCPayment(txHash, req.user.address);

    db.insertPayment(
      verified.txHash,
      req.user.address,
      verified.amountRaw,
      verified.blockNumber,
      QUESTIONS_PER_PAYMENT,
      QUOTA_WINDOW_MS
    );

    const payment = db.getActivePayment(req.user.address);
    res.json({
      ok: true,
      txHash: verified.txHash,
      questionsRemaining: payment.questions_remaining,
      expiresAt: payment.expires_at,
    });
  } catch (err) {
    console.error('Payment verify error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// ---- Conversations ----
app.get('/api/conversations', auth.requireAuth, (req, res) => {
  res.json({ conversations: db.listConversations(req.user.address) });
});

app.post('/api/conversations', auth.requireAuth, (req, res) => {
  const { title } = req.body || {};
  const safeTitle = (title || 'New chat').toString().slice(0, 80);
  const result = db.createConversation(req.user.address, safeTitle);
  res.json({ id: result.lastInsertRowid, title: safeTitle });
});

app.get('/api/conversations/:id', auth.requireAuth, (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id' });
  const conv = db.getConversation(id, req.user.address);
  if (!conv) return res.status(404).json({ error: 'Not found' });
  const messages = db.getMessages(id);
  res.json({ id: conv.id, title: conv.title, messages });
});

app.patch('/api/conversations/:id', auth.requireAuth, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { title } = req.body || {};
  if (!Number.isInteger(id) || !title) return res.status(400).json({ error: 'Bad request' });
  db.updateConversationTitle(id, req.user.address, title.toString().slice(0, 80));
  res.json({ ok: true });
});

app.delete('/api/conversations/:id', auth.requireAuth, (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id' });
  db.deleteConversation(id, req.user.address);
  res.json({ ok: true });
});

// ---- Chat ----
app.post('/api/chat', auth.requireAuth, chatLimiter, async (req, res) => {
  try {
    const { conversationId, message } = req.body || {};
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'message required' });
    }
    if (message.length > 4000) {
      return res.status(400).json({ error: 'Message too long (max 4000 chars)' });
    }

    const payment = db.getActivePayment(req.user.address);
    if (!payment) {
      return res.status(402).json({
        error: 'No active payment. Please pay to ask questions.',
        code: 'PAYMENT_REQUIRED',
      });
    }

    let convId = parseInt(conversationId, 10);
    if (!Number.isInteger(convId)) {
      const title = message.slice(0, 50);
      const created = db.createConversation(req.user.address, title);
      convId = created.lastInsertRowid;
    } else {
      const owned = db.getConversation(convId, req.user.address);
      if (!owned) return res.status(404).json({ error: 'Conversation not found' });
    }

    db.insertMessage(convId, 'user', message);

    const allMessages = db.getMessages(convId);
    const history = allMessages.slice(0, -1).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    let answer;
    try {
      answer = await gemini.chatCompletion(history, message);
    } catch (err) {
      console.error('Gemini error:', err.message);
      return res.status(502).json({ error: 'AI service unavailable. Your quota was NOT used.' });
    }

    db.insertMessage(convId, 'assistant', answer);
    db.decrementPaymentQuestions(payment.tx_hash);
    db.updateConversationTimestamp(convId);

    const updated = db.getActivePayment(req.user.address);
    res.json({
      conversationId: convId,
      answer,
      questionsRemaining: updated ? updated.questions_remaining : 0,
      expiresAt: updated ? updated.expires_at : null,
    });
  } catch (err) {
    console.error('Chat route error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

app.use((err, req, res, next) => {
  console.error('Unhandled:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Arc Chatbot backend listening on 127.0.0.1:${PORT}`);
  console.log(`USDC: ${USDC_ADDRESS}`);
  console.log(`Chain ID: ${ARC_CHAIN_ID}`);
});
