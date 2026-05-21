// auth.js — Wallet-based authentication using signed messages (EIP-191 personal_sign)
const { ethers } = require('ethers');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('./db');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set and at least 32 characters');
}

const DOMAIN = process.env.FRONTEND_URL || 'http://localhost:5173';

/**
 * Build the message the user signs. issuedAt is passed in so verify can
 * reconstruct the same message exactly (we store it alongside the nonce).
 */
function buildSignInMessage(address, nonce, issuedAt) {
  return [
    `${new URL(DOMAIN).host} wants you to sign in with your Ethereum account:`,
    address,
    '',
    'Sign this message to authenticate with Arc Chatbot. This will not trigger a transaction or cost any gas.',
    '',
    `URI: ${DOMAIN}`,
    `Version: 1`,
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
  ].join('\n');
}

function generateNonce(address) {
  const checksumAddress = ethers.getAddress(address);
  const nonce = crypto.randomBytes(16).toString('hex');
  const issuedAt = new Date().toISOString();
  // Store nonce + issuedAt together so verify can rebuild the exact message
  db.setNonce(checksumAddress, nonce + '|' + issuedAt);
  const message = buildSignInMessage(checksumAddress, nonce, issuedAt);
  return { message, nonce };
}

function verifySignatureAndIssueToken(address, signature) {
  const checksumAddress = ethers.getAddress(address);
  const stored = db.getNonce(checksumAddress);
  if (!stored) throw new Error('No nonce found. Request one first.');
  if (Date.now() > stored.expires_at) {
    db.deleteNonce(checksumAddress);
    throw new Error('Nonce expired. Request a new one.');
  }

  const parts = stored.nonce.split('|');
  const storedNonce = parts[0];
  const storedIssuedAt = parts[1];
  if (!storedIssuedAt) {
    db.deleteNonce(checksumAddress);
    throw new Error('Stale nonce format. Please retry.');
  }

  const message = buildSignInMessage(checksumAddress, storedNonce, storedIssuedAt);

  let recovered;
  try {
    recovered = ethers.verifyMessage(message, signature);
  } catch (err) {
    throw new Error('Invalid signature');
  }

  if (recovered.toLowerCase() !== checksumAddress.toLowerCase()) {
    console.error('Signature mismatch:');
    console.error('  Expected:', checksumAddress);
    console.error('  Recovered:', recovered);
    throw new Error('Signature does not match address');
  }

  db.deleteNonce(checksumAddress);
  db.upsertUser(checksumAddress);

  const token = jwt.sign(
    { sub: checksumAddress, iat: Math.floor(Date.now() / 1000) },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
  return { token, address: checksumAddress };
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing auth token' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = { address: payload.sub };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

module.exports = {
  generateNonce,
  verifySignatureAndIssueToken,
  requireAuth,
};
