import { useState } from 'react';
import { Zap, Loader2, CheckCircle2, ExternalLink } from 'lucide-react';
import { api } from './api';
import { sendUSDCPayment, waitForTx } from './wallet';

function humanizeWalletError(err, config) {
  const raw = (err?.message || '').toString();
  const reason = (err?.reason || err?.shortMessage || '').toString();
  const code = err?.code;
  const text = `${raw} ${reason}`.toLowerCase();

  if (code === 4001 || code === 'ACTION_REJECTED' || text.includes('user rejected') || text.includes('user denied')) {
    return 'You cancelled the transaction in your wallet.';
  }
  if (text.includes('transfer amount exceeds balance') || text.includes('erc20: transfer amount')) {
    return `Insufficient USDC balance. You need at least ${config.paymentAmount} USDC on the ${config.chainName} network to continue.`;
  }
  if (text.includes('insufficient funds for gas') || text.includes('insufficient funds')) {
    return `Not enough gas on ${config.chainName}. Add a small amount of ETH to cover the transaction fee.`;
  }
  if (text.includes('transfer amount exceeds allowance') || text.includes('exceeds allowance')) {
    return 'Token allowance is insufficient. Please retry — the app will reapprove automatically.';
  }
  if (text.includes('paused')) {
    return 'Payments are currently paused on the contract. Please try again later.';
  }
  if (text.includes('chain') && (text.includes('mismatch') || text.includes('unsupported') || text.includes('switch'))) {
    return `Please switch your wallet to the ${config.chainName} network and try again.`;
  }
  if (text.includes('nonce')) {
    return 'Transaction nonce error. Please try again.';
  }
  if (text.includes('network error') || text.includes('failed to fetch')) {
    return 'Network error reaching the Arc RPC. Please check your connection and try again.';
  }
  if (text.includes('execution reverted') || text.includes('call_exception')) {
    return 'The transaction was rejected on-chain. Please check your USDC balance and try again.';
  }

  const firstLine = raw.split('\n')[0].split('(')[0].trim();
  return firstLine || 'Payment failed. Please try again.';
}

export default function PaymentGate({ config, onPaid }) {
  const [stage, setStage] = useState('idle'); // idle | sending | mining | verifying | done
  const [txHash, setTxHash] = useState(null);
  const [error, setError] = useState(null);

  async function handlePay() {
    setError(null);
    try {
      setStage('sending');
      const hash = await sendUSDCPayment(config);
      setTxHash(hash);

      setStage('mining');
      await waitForTx(hash, 1);

      setStage('verifying');
      let lastErr = null;
      for (let i = 0; i < 10; i++) {
        try {
          const result = await api.verifyPayment(hash);
          setStage('done');
          onPaid(result);
          return;
        } catch (err) {
          lastErr = err;
          if (/confirmation|pending|not found/i.test(err.message)) {
            await new Promise((r) => setTimeout(r, 4000));
            continue;
          }
          throw err;
        }
      }
      throw lastErr || new Error('Payment verification timed out');
    } catch (err) {
      console.error(err);
      setError(humanizeWalletError(err, config));
      setStage('idle');
    }
  }

  // Choose receiver display: contract address if smart contract mode, else receiver wallet
  const payTo = config.useContract && config.paymentContractAddress
    ? { address: config.paymentContractAddress, label: 'contract' }
    : config.receiverAddress
      ? { address: config.receiverAddress, label: null }
      : null;

  return (
    <div className="max-w-md mx-auto p-8 rounded-2xl bg-userbubble border border-border">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 rounded-lg bg-accent/20">
          <Zap size={24} className="text-accent" />
        </div>
        <div>
          <h2 className="text-xl font-semibold">Pay to chat</h2>
          <p className="text-sm text-muted">on Arc Network</p>
        </div>
      </div>

      <div className="space-y-3 mb-6 text-sm">
        <div className="flex justify-between py-2 border-b border-border">
          <span className="text-muted">Amount</span>
          <span className="font-medium">{config.paymentAmount} USDC</span>
        </div>
        <div className="flex justify-between py-2 border-b border-border">
          <span className="text-muted">Questions unlocked</span>
          <span className="font-medium">{config.questionsPerPayment}</span>
        </div>
        <div className="flex justify-between py-2 border-b border-border">
          <span className="text-muted">Valid for</span>
          <span className="font-medium">{config.quotaWindowHours} hours</span>
        </div>
        <div className="flex justify-between py-2 border-b border-border">
          <span className="text-muted">Network</span>
          <span className="font-medium">{config.chainName}</span>
        </div>
        {payTo && (
          <div className="flex justify-between py-2">
            <span className="text-muted">Paying to</span>
            <a
              href={config.explorerUrl ? `${config.explorerUrl}/address/${payTo.address}` : '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-xs hover:text-accent transition-colors"
              title={payTo.address}
            >
              {payTo.address.slice(0, 6)}…{payTo.address.slice(-4)}
              {payTo.label && ` (${payTo.label})`}
            </a>
          </div>
        )}
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-200">
          {error}
        </div>
      )}

      {stage === 'idle' && (
        <button
          onClick={handlePay}
          className="w-full py-3 rounded-xl bg-accent hover:bg-accent/90 transition-colors font-medium"
        >
          Pay {config.paymentAmount} USDC
        </button>
      )}

      {stage !== 'idle' && (
        <div className="space-y-3">
          <StatusRow active={stage === 'sending'} done={['mining', 'verifying', 'done'].includes(stage)}>
            {config.useContract
              ? 'Confirm in wallet (approve, then pay)…'
              : 'Confirm in wallet…'}
          </StatusRow>
          <StatusRow active={stage === 'mining'} done={['verifying', 'done'].includes(stage)}>
            Waiting for transaction on {config.chainName}…
          </StatusRow>
          <StatusRow active={stage === 'verifying'} done={stage === 'done'}>
            Verifying payment with server…
          </StatusRow>

          {txHash && config.explorerUrl && (
            <a
              href={`${config.explorerUrl}/tx/${txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-muted hover:text-text pt-2"
            >
              View on explorer <ExternalLink size={11} />
            </a>
          )}
        </div>
      )}

      <p className="text-xs text-muted mt-6 text-center">
        {config.useContract
          ? 'Your wallet will pop up to confirm approve + pay transactions.'
          : 'Your wallet will pop up to confirm a single USDC transfer.'}
      </p>
    </div>
  );
}

function StatusRow({ active, done, children }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      {done ? (
        <CheckCircle2 size={16} className="text-accent shrink-0" />
      ) : active ? (
        <Loader2 size={16} className="animate-spin shrink-0" />
      ) : (
        <div className="w-4 h-4 rounded-full border border-border shrink-0" />
      )}
      <span className={done ? 'text-text' : active ? 'text-text' : 'text-muted'}>{children}</span>
    </div>
  );
}
