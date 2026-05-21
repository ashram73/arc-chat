import { ArrowLeft, Github, ExternalLink } from 'lucide-react';

export default function StaticPage({ page, onBack }) {
  return (
    <div className="min-h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-muted hover:text-text mb-8 transition-colors"
        >
          <ArrowLeft size={16} /> Back to chat
        </button>

        {page === 'about' && <About />}
        {page === 'terms' && <Terms />}
        {page === 'privacy' && <Privacy />}
      </div>
    </div>
  );
}

function H1({ children }) { return <h1 className="text-3xl font-semibold mb-2 text-text">{children}</h1>; }
function H2({ children }) { return <h2 className="text-xl font-semibold mt-8 mb-3 text-text">{children}</h2>; }
function P({ children }) { return <p className="text-muted leading-relaxed mb-4">{children}</p>; }
function Lead({ children }) { return <p className="text-lg text-text/90 leading-relaxed mb-6">{children}</p>; }
function Updated({ date }) { return <p className="text-xs text-muted mb-8">Last updated: {date}</p>; }

function About() {
  return (
    <>
      <H1>About Arc Chatbot</H1>
      <Updated date="May 2026" />
      <Lead>
        Arc Chatbot is an educational, open-source demonstration of how AI services can be metered
        through on-chain micropayments. It's a small experiment exploring the intersection of large
        language models and stablecoin payments via a verified smart contract.
      </Lead>

      <H2>What it does</H2>
      <P>
        Users connect a self-custodial wallet (such as MetaMask), pay <strong>5 USDC</strong> on
        the Arc Network through a verified smart contract, and unlock <strong>5 conversational
        questions</strong> powered by Google Gemini. Each payment is valid for 24 hours, after
        which a new payment is required.
      </P>
      <P>
        Authentication is handled entirely through wallet signatures — there are no email accounts,
        passwords, or third-party identity providers. The signed message is gas-free and proves
        ownership of the connected wallet address.
      </P>

      <H2>How payments are verified</H2>
      <P>
        When the user clicks Pay, the frontend asks their wallet to call <code>approve()</code> on
        the USDC contract (granting the payment contract permission to pull 5 USDC), then calls{' '}
        <code>pay()</code> on the payment contract, which emits a dedicated <code>Payment</code> event.
        After the transaction is mined, the backend independently queries Arc and verifies:
      </P>
      <ul className="list-disc list-inside text-muted space-y-1 mb-4 pl-2">
        <li>The transaction status is successful</li>
        <li>A <code>Payment</code> event was emitted by the configured payment contract</li>
        <li>The <code>payer</code> in the event matches the authenticated wallet</li>
        <li>The amount is at least 5 USDC</li>
        <li>Enough confirmations have been observed</li>
        <li>The transaction hash has not been used before</li>
      </ul>
      <P>
        Only after all of these checks pass is the user's quota activated. Failed transactions or
        manipulation attempts result in rejection.
      </P>

      <H2>Open source</H2>
      <P>
        The full source code (smart contract, frontend, backend, deployment scripts) is available on
        GitHub. Anyone is free to inspect it, audit it, fork it, or run their own instance. This
        transparency is important: users connecting a wallet should be able to verify exactly what
        the code does.
      </P>
      <a
        href="https://github.com/ashram73/"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent/15 border border-accent/30 text-accent hover:bg-accent/25 transition-colors text-sm"
      >
        <Github size={16} /> View on GitHub <ExternalLink size={12} />
      </a>

      <H2>Not affiliated</H2>
      <P>
        This project is an independent experiment. It is not affiliated with, endorsed by, or
        sponsored by Google, the Arc Network, Circle, or any other organization mentioned. All
        trademarks are the property of their respective owners.
      </P>
    </>
  );
}

function Terms() {
  return (
    <>
      <H1>Terms of Service</H1>
      <Updated date="May 2026" />
      <Lead>
        By using Arc Chatbot, you agree to these terms. Please read them carefully. If you do not
        agree, do not use the service.
      </Lead>

      <H2>1. Service description</H2>
      <P>
        Arc Chatbot ("the Service") is an experimental, educational project that provides access to
        a third-party large language model (Google Gemini) in exchange for an on-chain payment of
        5 USDC on the Arc Network. Each payment grants 5 messages, valid for 24 hours.
      </P>

      <H2>2. No warranty</H2>
      <P>
        The Service is provided "as is" and "as available" without warranties of any kind. The
        operators make no guarantee about uptime, availability, response quality, accuracy, or
        fitness for any particular purpose.
      </P>

      <H2>3. Payments are non-refundable</H2>
      <P>
        Because payments are processed on a public blockchain, transactions are final and
        irreversible. Once a payment is confirmed, it cannot be refunded. By making a payment, you
        acknowledge that:
      </P>
      <ul className="list-disc list-inside text-muted space-y-1 mb-4 pl-2">
        <li>You are sending funds voluntarily and at your own risk</li>
        <li>The Service operator cannot recover funds sent in error</li>
        <li>Unused questions expire after 24 hours and are not carried over</li>
      </ul>

      <H2>4. AI-generated content</H2>
      <P>
        Responses are generated by an AI model and may be inaccurate, biased, incomplete, outdated,
        or misleading. <strong>Do not rely on Arc Chatbot for medical, legal, financial, or other
        professional advice.</strong>
      </P>

      <H2>5. Acceptable use</H2>
      <P>You agree not to use the Service to:</P>
      <ul className="list-disc list-inside text-muted space-y-1 mb-4 pl-2">
        <li>Generate content that is illegal, harmful, harassing, or violates anyone's rights</li>
        <li>Attempt to bypass quotas, payment requirements, or any technical limitations</li>
        <li>Probe, scan, or test the vulnerability of any system without authorization</li>
        <li>Use the Service for spam, mass automated queries, or denial-of-service attempts</li>
      </ul>

      <H2>6. Wallet security</H2>
      <P>
        You are solely responsible for the security of your wallet, private keys, and seed phrase.
        The Service never asks for, stores, or has access to private keys. Always review
        transactions in your wallet carefully before signing.
      </P>

      <H2>7. Third-party services</H2>
      <P>
        The Service relies on third parties including Google Gemini (AI responses), the Arc Network
        (blockchain transactions), and your chosen wallet provider. Their respective terms apply.
      </P>

      <H2>8. Limitation of liability</H2>
      <P>
        To the maximum extent permitted by law, the operator shall not be liable for any indirect,
        incidental, special, consequential, or punitive damages arising from your use of the Service.
      </P>
    </>
  );
}

function Privacy() {
  return (
    <>
      <H1>Privacy Policy</H1>
      <Updated date="May 2026" />
      <Lead>
        We collect as little data as possible. This page explains exactly what is stored, why, and
        for how long.
      </Lead>

      <H2>What we store</H2>
      <ul className="list-disc list-inside text-muted space-y-2 mb-4 pl-2">
        <li>
          <strong>Wallet address</strong> — a pseudonymous public identifier, already visible
          on-chain.
        </li>
        <li>
          <strong>Authentication nonce</strong> — temporary, deleted after successful sign-in or
          after 5 minutes.
        </li>
        <li>
          <strong>Payment records</strong> — transaction hash, amount, block number, remaining
          quota. Used to enforce the 5-question / 24-hour limit and prevent duplicate redemption.
        </li>
        <li>
          <strong>Chat history</strong> — your prompts and AI responses, linked to your wallet
          address so you can revisit past conversations.
        </li>
      </ul>

      <H2>What we do NOT collect</H2>
      <ul className="list-disc list-inside text-muted space-y-1 mb-4 pl-2">
        <li>Names, emails, phone numbers, or other personal identifiers</li>
        <li>Private keys or seed phrases — these never leave your wallet</li>
        <li>Third-party analytics or tracking cookies</li>
      </ul>

      <H2>Cookies and local storage</H2>
      <P>
        The Service stores a JWT (authentication token) in your browser's{' '}
        <code className="px-1 py-0.5 rounded bg-userbubble text-xs">localStorage</code> after sign
        in. It expires after 7 days. We do not use cookies for tracking or advertising.
      </P>

      <H2>Third parties</H2>
      <ul className="list-disc list-inside text-muted space-y-2 mb-4 pl-2">
        <li>
          <strong>Google Gemini API</strong> — your chat messages are sent to Google for AI
          response generation. Google's privacy policy applies. We do not send your wallet address
          to Google.
        </li>
        <li>
          <strong>Arc Network RPC</strong> — public blockchain queries to verify your payment.
        </li>
      </ul>

      <H2>Data retention and deletion</H2>
      <P>
        Chat history persists until you delete it using the "Delete" button next to each
        conversation. Payment records are retained indefinitely to prevent replay attacks.
        Authentication nonces and tokens expire automatically.
      </P>

      <H2>Security</H2>
      <P>
        The Service uses HTTPS, security headers (HSTS, CSP, X-Frame-Options), rate limiting,
        prepared SQL statements, and runs as a non-privileged system user. JWT secrets and API
        keys are stored only in the server's environment file with restricted file permissions.
      </P>

      <H2>Children's privacy</H2>
      <P>
        The Service is not directed to anyone under 18. We do not knowingly collect data from
        children.
      </P>
    </>
  );
}
