# Arc Chatbot

A AI chatbot that gates access behind on-chain USDC payments on the **Arc Network**. Users connect their wallet, pay **5 USDC** on **Arc Network** through a verified smart contract, and unlock **5 questions per 24 hours** powered by Google's Gemini API.

website link : https://arcbuildproject.online


<img width="1280" height="748" alt="photo_2026-05-21_11-03-46" src="https://github.com/user-attachments/assets/6dc4f96b-844c-41c4-9a52-a0162e88f84e" />

![Node](https://img.shields.io/badge/node-%3E%3D20-green.svg)
![React](https://img.shields.io/badge/react-18-61dafb.svg)
![Solidity](https://img.shields.io/badge/solidity-0.8.20-363636.svg)

## ✨ Features

- 🎨 **ChatGPT-style UI** — dark theme, sidebar with chat history, markdown rendering
- 🔐 **Wallet-based authentication** — EIP-191 `personal_sign`. No passwords, no email, no signup
- 💰 **Smart contract payments** — users pay through a verified on-chain contract, not a raw EOA transfer
- 🤖 **Gemini-powered responses** — full multi-turn conversation context preserved
- 📊 **Quota enforcement** — 5 questions per payment, valid for 24 hours, tracked per wallet
- 💾 **Persistent chat history** — SQLite stores conversations and messages
- 👋 **Welcome modal** — first-visit popup that clearly tells testers to use a test wallet
- 📄 **About / Terms / Privacy pages** — trust signals for users and wallet security scanners
- 🔒 **Production hardening** — JWT, rate limiting, helmet, CORS lockdown, HTTPS, nginx security headers, systemd sandboxing
- 💾 **Backup & restore scripts** — daily snapshots of code + database + config

## 🧱 Architecture

```
User ↔ Nginx (HTTPS) ↔ React (Vite + Tailwind)
                     ↔ Express (Node.js)
                          ├─ SQLite (better-sqlite3)
                          ├─ Gemini API
                          └─ Arc RPC (ethers.js)
                                ↓
                     ArcChatbotPayment.sol (on Arc)
                                ↓
                          Owner's wallet
```

### Payment flow

1. User clicks **Connect Wallet** → MetaMask opens
2. Backend issues a nonce + timestamp; frontend asks the user to sign it (gas-free)
3. Backend verifies the signature with `ethers.verifyMessage` and issues a 7-day JWT
4. If the user has no active quota, the paywall appears
5. User clicks **Pay 5 USDC**. The frontend makes **two transactions**:
   - `USDC.approve(paymentContract, 5e6)` — first popup
   - `paymentContract.pay()` — second popup, calls `USDC.transferFrom(user, contract, 5e6)` and emits `Payment(payer, amount, timestamp)`
   - If a prior `approve` already covers the amount, the first popup is skipped
6. Frontend submits the tx hash; the backend independently confirms on-chain:
   - The receipt is successful and has enough confirmations
   - A `Payment` event was emitted by the configured contract
   - `payer` matches the authenticated wallet
   - `amount` is ≥ the required amount
7. Quota unlocked: 5 questions × 24 hours. Conversations persist in SQLite

### Why a smart contract instead of a direct transfer?

A raw ERC-20 `transfer()` to an unknown EOA is the same shape as a wallet-drainer scam, which is why wallet security tools (Blockaid, Wallet Guard) frequently flag those flows. A **verified** contract with a public `pay()` function reads as a normal contract interaction, gives a clear audit trail through the dedicated `Payment` event, and prevents a common verification bug: counting unrelated USDC transfers to the receiver address as payments.

The backend still supports the direct-transfer mode for backwards compatibility — set `USE_PAYMENT_CONTRACT=false` to use it.

## 📁 Project Structure

```
arc-chatbot/
├── contracts/
│   └── ArcChatbotPayment.sol     # The payment contract (deploy via Remix)
├── backend/                       # Node.js + Express
│   ├── server.js                  # Routes, rate limiting, payment endpoints
│   ├── auth.js                    # Nonce + EIP-191 signature verification
│   ├── arc.js                     # On-chain payment verification (direct or contract)
│   ├── gemini.js                  # Gemini client (optional Cloudflare AI Gateway routing)
│   ├── db.js                      # SQLite schema and prepared statements
│   ├── package.json
│   └── .env.example
├── frontend/                      # React 18 + Vite + Tailwind
│   ├── src/
│   │   ├── App.jsx                # Main app, page routing, wallet wiring
│   │   ├── Sidebar.jsx
│   │   ├── ChatView.jsx
│   │   ├── PaymentGate.jsx        # Paywall UI with humanized error messages
│   │   ├── WelcomeModal.jsx       # First-visit testnet disclaimer
│   │   ├── Footer.jsx
│   │   ├── StaticPage.jsx         # About / Terms / Privacy
│   │   ├── api.js
│   │   └── wallet.js              # MetaMask + Arc network + payment helpers
│   ├── public/
│   │   ├── favicon.svg
│   │   ├── og-image.svg
│   │   ├── robots.txt
│   │   └── sitemap.xml
│   ├── index.html
│   └── package.json
└── deployment/
    ├── nginx.conf
    ├── arc-chatbot.service        # systemd unit
    ├── arc-chatbot-backup         # backup script
    └── arc-chatbot-restore        # restore script
```

## 🚀 Quick Start (Local Development)

### Prerequisites

- **Node.js 20+**
- MetaMask
- A **Gemini API key** — get one at [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey) (use *"Create API key in new project"* to ensure free-tier quota is allocated)
- The Arc Network parameters from [docs.arc.io](https://docs.arc.io)
- A **deployed payment contract** — see [Smart Contract](#-smart-contract) below

### Backend

```bash
cd backend
cp .env.example .env
# fill in JWT_SECRET, GEMINI_API_KEY, USDC_CONTRACT_ADDRESS,
# PAYMENT_CONTRACT_ADDRESS, PAYMENT_RECEIVER_ADDRESS, ARC_RPC_URL, ARC_CHAIN_ID
npm install
npm run dev
```

Generate a strong JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` to the backend on `:3001`.

## 📜 Smart Contract

The contract `contracts/ArcChatbotPayment.sol` is intentionally small and easy to audit. The full source is in this repo.

```solidity
function pay() external whenNotPaused {
    require(
        IERC20(usdc).transferFrom(msg.sender, address(this), price),
        "USDC transfer failed"
    );
    totalPayments += 1;
    emit Payment(msg.sender, price, block.timestamp);
}

function withdraw() external onlyOwner {
    uint256 balance = IERC20(usdc).balanceOf(address(this));
    require(balance > 0, "Nothing to withdraw");
    require(IERC20(usdc).transfer(owner, balance), "USDC transfer failed");
    emit Withdrawn(owner, balance);
}
```

### Deploying with Remix (recommended for testnet / beginners)

1. Go to [remix.ethereum.org](https://remix.ethereum.org)
2. Create a new file `contracts/ArcChatbotPayment.sol`, paste the source from this repo
3. Open the **Solidity Compiler** tab, set compiler to `0.8.20+`, compile
4. Open the **Deploy & Run Transactions** tab, set **Environment** to *Injected Provider - MetaMask*
5. Make sure MetaMask is on the **Arc network** and has gas ETH (get from Arc faucet for testnet)
6. Under **Contract** select `ArcChatbotPayment`. Expand the deploy button and fill in:
   - `_USDC` = the USDC contract address on Arc
   - `_PRICE` = `5000000` (5 USDC, since USDC has 6 decimals)
7. Click **transact** / **Deploy**, confirm in MetaMask
8. Copy the deployed contract address from the *Deployed Contracts* section

### Verifying on the Arc block explorer

This step is **important** — a verified contract gets much more favorable treatment from wallet security scanners (Blockaid, Wallet Guard).

1. Open the contract on the Arc block explorer (from `ARC_EXPLORER_URL`)
2. Find the *Verify and Publish* / *Contract* tab
3. Compiler: same version you used in Remix
4. License: MIT
5. Paste the full Solidity source and submit

### Wiring the contract into the backend

```bash
# In backend/.env:
PAYMENT_CONTRACT_ADDRESS=0xYourDeployedContractAddress
USE_PAYMENT_CONTRACT=true

# Restart
sudo systemctl restart arc-chatbot
```

The backend's startup log will print:

```
Payment mode: SMART CONTRACT at 0x...
```

Verify the frontend got the new config:

```bash
curl -s https://yourdomain.com/api/config | grep -E "useContract|paymentContract"
```

### Withdrawing accumulated USDC

USDC paid through the contract stays in the contract until you call `withdraw()`. The simplest way:

1. Open Remix → **Deploy & Run** → **At Address** → paste the contract address
2. Make sure MetaMask is connected with the **owner** wallet (the one that deployed it)
3. Click `withdraw` in the loaded contract panel
4. Confirm in MetaMask — all USDC in the contract is sent to the owner

Check balances anytime:

```bash
sudo -u arcbot bash -c 'set -a; source /var/www/arc-chatbot/backend/.env; set +a; node -e "
const { ethers } = require(\"/var/www/arc-chatbot/backend/node_modules/ethers\");
(async () => {
  const provider = new ethers.JsonRpcProvider(process.env.ARC_RPC_URL);
  const usdc = new ethers.Contract(process.env.USDC_CONTRACT_ADDRESS, [\"function balanceOf(address) view returns (uint256)\"], provider);
  if (process.env.PAYMENT_CONTRACT_ADDRESS) {
    const b = await usdc.balanceOf(process.env.PAYMENT_CONTRACT_ADDRESS);
    console.log(\"Contract:\", (Number(b)/1e6).toFixed(2), \"USDC\");
  }
  if (process.env.PAYMENT_RECEIVER_ADDRESS) {
    const b = await usdc.balanceOf(process.env.PAYMENT_RECEIVER_ADDRESS);
    console.log(\"Receiver:\", (Number(b)/1e6).toFixed(2), \"USDC\");
  }
})();
"'
```

### Switching back to direct-transfer mode

```bash
sudo sed -i 's|USE_PAYMENT_CONTRACT=true|USE_PAYMENT_CONTRACT=false|' /var/www/arc-chatbot/backend/.env
sudo systemctl restart arc-chatbot
```

No frontend rebuild needed — the frontend checks `useContract` from `/api/config` and picks the right path.

## 🌍 Production Deployment (Ubuntu)

> Tested on Ubuntu 22.04 / 24.04 with a public IP and a domain pointing to it.

### 1. Server prep

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git build-essential ufw nginx fail2ban rsync sqlite3
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable
```

### 2. Add swap (build needs ~2GB RAM)

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

Without this, frontend builds fail with `JavaScript heap out of memory` on small VPSs.

### 3. Create app user and directories

```bash
sudo useradd --system --shell /usr/sbin/nologin --home-dir /var/www/arc-chatbot arcbot
sudo mkdir -p /var/www/arc-chatbot/backend/data
sudo mkdir -p /var/log/arc-chatbot
```

### 4. Copy code and configure environment

```bash
# Copy the repo into /var/www/arc-chatbot/, then:
sudo cp /var/www/arc-chatbot/backend/.env.example /var/www/arc-chatbot/backend/.env
sudo nano /var/www/arc-chatbot/backend/.env
```

Required values:

```ini
JWT_SECRET=<64-byte hex string>
GEMINI_API_KEY=<from aistudio.google.com>
GEMINI_MODEL=gemini-2.0-flash

ARC_RPC_URL=<from docs.arc.io>
ARC_CHAIN_ID=<from docs.arc.io>
ARC_CHAIN_NAME=Arc
ARC_EXPLORER_URL=<from docs.arc.io>

USDC_CONTRACT_ADDRESS=<from docs.arc.io>

# Smart contract mode (recommended)
PAYMENT_CONTRACT_ADDRESS=<your deployed contract>
USE_PAYMENT_CONTRACT=true
PAYMENT_RECEIVER_ADDRESS=<your wallet — also used as fallback in direct-transfer mode>

PAYMENT_AMOUNT_USDC=5
PAYMENT_AMOUNT_RAW=5000000
PAYMENT_CONFIRMATIONS=2
QUESTIONS_PER_PAYMENT=5
QUOTA_WINDOW_HOURS=24

FRONTEND_URL=https://yourdomain.com   # MUST exactly match the URL in browser
```

> **⚠️ Important:** `FRONTEND_URL` is included in the signed authentication message. If it doesn't match the URL the browser is loaded at (protocol, host, no trailing slash), signature verification fails with "Signature does not match address".

### 5. Install and build

```bash
cd /var/www/arc-chatbot/backend
sudo npm install --omit=dev

cd /var/www/arc-chatbot/frontend
sudo npm install
sudo NODE_OPTIONS="--max-old-space-size=2048" npm run build

sudo chown -R arcbot:arcbot /var/www/arc-chatbot /var/log/arc-chatbot
sudo chmod 600 /var/www/arc-chatbot/backend/.env
```

### 6. systemd service

```bash
sudo cp /var/www/arc-chatbot/deployment/arc-chatbot.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now arc-chatbot
curl http://127.0.0.1:3001/api/health   # → {"ok":true,...}
```

> **Note on hardening:** `MemoryDenyWriteExecute=true` breaks Node.js JIT (`status=5/TRAP`) — never use it. Sandboxing directives like `ProtectSystem`, `PrivateTmp`, and `ReadWritePaths` work on bare-metal hosts but cause `status=226/NAMESPACE` inside many containerized VPSs; omit them if you hit that error.

### 7. Nginx + HTTPS

```bash
sudo cp /var/www/arc-chatbot/deployment/nginx.conf /etc/nginx/sites-available/arc-chatbot
sudo sed -i 's/yourdomain.com/<your-real-domain>/g' /etc/nginx/sites-available/arc-chatbot
sudo ln -sf /etc/nginx/sites-available/arc-chatbot /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
```

If certbot fails because the nginx config references certificates that don't exist yet, temporarily comment out the HTTPS server block, restart nginx HTTP-only, run certbot, then re-enable HTTPS. Or use webroot mode:

```bash
sudo mkdir -p /var/www/html
sudo nginx -t && sudo systemctl reload nginx

sudo apt install -y certbot python3-certbot-nginx
sudo certbot certonly --webroot -w /var/www/html -d yourdomain.com -d www.yourdomain.com
sudo systemctl reload nginx
```

### 8. Backups

Install the backup/restore scripts:

```bash
sudo cp /var/www/arc-chatbot/deployment/arc-chatbot-backup /usr/local/bin/
sudo cp /var/www/arc-chatbot/deployment/arc-chatbot-restore /usr/local/bin/
sudo chmod +x /usr/local/bin/arc-chatbot-{backup,restore}

# Manual snapshot
sudo arc-chatbot-backup working-state

# List and restore
ls /var/backups/arc-chatbot/
sudo arc-chatbot-restore /var/backups/arc-chatbot/arc-chatbot-working-state-DATE.tar.gz
```

Nightly cron:

```bash
sudo tee /etc/cron.d/arc-chatbot-backup > /dev/null <<'EOF'
0 3 * * * root /usr/local/bin/arc-chatbot-backup daily >/var/log/arc-chatbot-backup.log 2>&1
30 3 * * * root find /var/backups/arc-chatbot/ -name '*.tar.gz' -mtime +30 -delete
EOF
```

**Pull backups off the server periodically.** A backup on the same machine is no backup at all.

## 🔒 Security

| Layer | Hardening |
|---|---|
| **OS** | UFW firewall (only 22/80/443), fail2ban, SSH key-only auth |
| **TLS** | Let's Encrypt, TLS 1.2/1.3, HSTS, forward secrecy |
| **Nginx** | CSP, X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy, Permissions-Policy, per-IP rate limit, connection limit, 256k body limit |
| **Backend** | helmet, CORS pinned to FRONTEND_URL, express-rate-limit (60 req/min general, 10 req/min on `/api/chat`), 50KB JSON body limit, input validation |
| **Auth** | Server-issued one-time nonce **with timestamp** (verify can reconstruct the exact signed message), EIP-191 `personal_sign` verified via `ethers.verifyMessage`, JWT (7-day, HS256) |
| **Payment** | On-chain verification: chain ID, contract address, payer, amount, confirmations all enforced. Each tx hash usable only once (primary key in DB) |
| **DB** | Prepared statements everywhere (no SQL injection surface), foreign keys enforced, WAL mode |
| **systemd** | Runs as non-root `arcbot`, `NoNewPrivileges=true` |
| **Contract** | Owner-only `withdraw` / `setPaused` / `transferOwnership`, immutable `usdc` and `price`, `whenNotPaused` modifier on `pay` |

## 🛠️ Troubleshooting

### `status=5/TRAP` on service start
`MemoryDenyWriteExecute=true` in the systemd unit is incompatible with Node.js JIT. Remove that directive.

### `status=226/NAMESPACE` on service start
The data directory doesn't exist, or a sandboxing option like `ReadWritePaths` is unsupported inside your VPS container. Fix:

```bash
sudo mkdir -p /var/www/arc-chatbot/backend/data
sudo chown -R arcbot:arcbot /var/www/arc-chatbot/backend/data
```

…or remove the strict sandboxing options from the systemd unit.

### `Signature does not match address` during login
The most common cause: `FRONTEND_URL` in `.env` doesn't exactly match the browser's URL (protocol, host, no trailing slash). The signed message includes that URL, so any mismatch breaks verification.

```bash
sudo -u arcbot sqlite3 /var/www/arc-chatbot/backend/data/chatbot.db "DELETE FROM nonces;"
sudo systemctl restart arc-chatbot
```

Also clear `arc_token` in localStorage from the browser.

### `JavaScript heap out of memory` during build
Small VPS. Add 2GB swap (deployment step 2 above), then build with:

```bash
sudo NODE_OPTIONS="--max-old-space-size=2048" npm run build
```

### `AI service unavailable. Your quota was NOT used.` (502 on `/api/chat`)
Backend got an error from Gemini. Test the key directly:

```bash
GEMINI_KEY=$(sudo grep "^GEMINI_API_KEY=" /var/www/arc-chatbot/backend/.env | cut -d'=' -f2)
curl -s "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=$GEMINI_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"contents":[{"parts":[{"text":"hi"}]}]}'
```

- **429 with `limit: 0`** → your API key's Google Cloud project has no allocated free tier. Recreate at [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey) using *"Create API key in new project"*
- **Timeout** → your server's region can't reach Gemini. Set `GEMINI_GATEWAY_URL` to a Cloudflare AI Gateway URL

### `ERC20: transfer amount exceeds balance`
The user's wallet doesn't have enough USDC. The frontend catches this and shows a friendly *"Insufficient USDC balance"* message.

### `ERC20: transfer amount exceeds allowance` (smart-contract mode)
The `approve()` step didn't complete. Just retry — the frontend reapproves automatically.

### Two MetaMask popups instead of one (smart-contract mode)
Expected. First popup is `approve(contract, 5e6)`; second is `pay()`. If the user already has sufficient allowance from a previous payment, only the second popup appears.


## 🧪 Tech Stack

- **Smart contract:** Solidity 
- **Frontend:** React 18, Vite 5, Tailwind CSS 3, ethers.js v6, react-markdown, lucide-react
- **Backend:** Node.js 20, Express 4, better-sqlite3, ethers.js v6, jsonwebtoken, helmet, express-rate-limit
- **Infra:** Nginx, systemd, Let's Encrypt, UFW, fail2ban
- **AI:** Google Gemini (`gemini-2.0-flash`), optionally routed through Cloudflare AI Gateway

## ⚙️ Configuration Reference (`backend/.env`)

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Backend listens on this port (binds to 127.0.0.1; nginx proxies) |
| `FRONTEND_URL` | — | **Must match browser URL exactly.** Used in signed messages and CORS |
| `JWT_SECRET` | — | 64-byte hex; generate with `crypto.randomBytes(64).toString('hex')` |
| `GEMINI_API_KEY` | — | From [aistudio.google.com](https://aistudio.google.com/app/apikey) |
| `GEMINI_MODEL` | `gemini-2.0-flash` | Any Gemini model |
| `GEMINI_GATEWAY_URL` | (unset) | Cloudflare AI Gateway URL (optional) |
| `ARC_RPC_URL` | — | Arc JSON-RPC endpoint |
| `ARC_CHAIN_ID` | — | Numeric chain ID |
| `USDC_CONTRACT_ADDRESS` | — | USDC contract on Arc |
| `PAYMENT_CONTRACT_ADDRESS` | — | **Deployed `ArcChatbotPayment` contract address** |
| `USE_PAYMENT_CONTRACT` | `false` | `true` to route payments through the smart contract |
| `PAYMENT_RECEIVER_ADDRESS` | — | Fallback receiver wallet (used only when `USE_PAYMENT_CONTRACT=false`) |
| `PAYMENT_AMOUNT_USDC` | `5` | Display amount |
| `PAYMENT_AMOUNT_RAW` | `5000000` | Raw amount (USDC has 6 decimals) |
| `PAYMENT_CONFIRMATIONS` | `2` | Blocks to wait before crediting |
| `QUESTIONS_PER_PAYMENT` | `5` | Quota per payment |
| `QUOTA_WINDOW_HOURS` | `24` | Quota expiration window |

