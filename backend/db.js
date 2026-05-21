// db.js — SQLite database for users, payments, quotas, chat history
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

const db = new Database(path.join(DB_DIR, 'chatbot.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    wallet_address TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    last_login INTEGER
  );

  CREATE TABLE IF NOT EXISTS nonces (
    wallet_address TEXT PRIMARY KEY,
    nonce TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS payments (
    tx_hash TEXT PRIMARY KEY,
    wallet_address TEXT NOT NULL,
    amount_raw TEXT NOT NULL,
    block_number INTEGER,
    confirmed_at INTEGER NOT NULL,
    questions_remaining INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    FOREIGN KEY (wallet_address) REFERENCES users(wallet_address)
  );
  CREATE INDEX IF NOT EXISTS idx_payments_wallet ON payments(wallet_address);
  CREATE INDEX IF NOT EXISTS idx_payments_expires ON payments(expires_at);

  CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    wallet_address TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT 'New chat',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (wallet_address) REFERENCES users(wallet_address)
  );
  CREATE INDEX IF NOT EXISTS idx_conversations_wallet ON conversations(wallet_address);

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
`);

const now = () => Date.now();

const upsertUser = db.prepare(`
  INSERT INTO users (wallet_address, created_at, last_login)
  VALUES (?, ?, ?)
  ON CONFLICT(wallet_address) DO UPDATE SET last_login = excluded.last_login
`);

const setNonce = db.prepare(`
  INSERT INTO nonces (wallet_address, nonce, expires_at)
  VALUES (?, ?, ?)
  ON CONFLICT(wallet_address) DO UPDATE SET nonce = excluded.nonce, expires_at = excluded.expires_at
`);
const getNonce = db.prepare(`SELECT nonce, expires_at FROM nonces WHERE wallet_address = ?`);
const deleteNonce = db.prepare(`DELETE FROM nonces WHERE wallet_address = ?`);

const insertPayment = db.prepare(`
  INSERT INTO payments (tx_hash, wallet_address, amount_raw, block_number, confirmed_at, questions_remaining, expires_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);
const getPaymentByTx = db.prepare(`SELECT * FROM payments WHERE tx_hash = ?`);
const getActivePayment = db.prepare(`
  SELECT * FROM payments
  WHERE wallet_address = ? AND questions_remaining > 0 AND expires_at > ?
  ORDER BY confirmed_at DESC
  LIMIT 1
`);
const decrementPaymentQuestions = db.prepare(`
  UPDATE payments SET questions_remaining = questions_remaining - 1
  WHERE tx_hash = ? AND questions_remaining > 0
`);

const createConversation = db.prepare(`
  INSERT INTO conversations (wallet_address, title, created_at, updated_at)
  VALUES (?, ?, ?, ?)
`);
const listConversations = db.prepare(`
  SELECT id, title, created_at, updated_at FROM conversations
  WHERE wallet_address = ?
  ORDER BY updated_at DESC
`);
const getConversation = db.prepare(`
  SELECT * FROM conversations WHERE id = ? AND wallet_address = ?
`);
const updateConversationTimestamp = db.prepare(`UPDATE conversations SET updated_at = ? WHERE id = ?`);
const updateConversationTitle = db.prepare(`
  UPDATE conversations SET title = ? WHERE id = ? AND wallet_address = ?
`);
const deleteConversation = db.prepare(`DELETE FROM conversations WHERE id = ? AND wallet_address = ?`);

const insertMessage = db.prepare(`
  INSERT INTO messages (conversation_id, role, content, created_at)
  VALUES (?, ?, ?, ?)
`);
const getMessages = db.prepare(`
  SELECT id, role, content, created_at FROM messages
  WHERE conversation_id = ?
  ORDER BY id ASC
`);

module.exports = {
  db,
  now,
  upsertUser: (address) => upsertUser.run(address, now(), now()),
  setNonce: (address, nonce, ttlMs = 5 * 60 * 1000) =>
    setNonce.run(address, nonce, now() + ttlMs),
  getNonce: (address) => getNonce.get(address),
  deleteNonce: (address) => deleteNonce.run(address),
  insertPayment: (txHash, address, amountRaw, blockNumber, questionsTotal, windowMs) => {
    const t = now();
    return insertPayment.run(txHash, address, amountRaw, blockNumber, t, questionsTotal, t + windowMs);
  },
  getPaymentByTx: (txHash) => getPaymentByTx.get(txHash),
  getActivePayment: (address) => getActivePayment.get(address, now()),
  decrementPaymentQuestions: (txHash) => decrementPaymentQuestions.run(txHash),
  createConversation: (address, title = 'New chat') => {
    const t = now();
    return createConversation.run(address, title, t, t);
  },
  listConversations: (address) => listConversations.all(address),
  getConversation: (id, address) => getConversation.get(id, address),
  updateConversationTimestamp: (id) => updateConversationTimestamp.run(now(), id),
  updateConversationTitle: (id, address, title) =>
    updateConversationTitle.run(title, id, address),
  deleteConversation: (id, address) => deleteConversation.run(id, address),
  insertMessage: (conversationId, role, content) =>
    insertMessage.run(conversationId, role, content, now()),
  getMessages: (conversationId) => getMessages.all(conversationId),
};
