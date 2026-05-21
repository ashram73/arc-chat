import { useEffect, useState } from 'react';
import { X, FlaskConical, Wallet, Shield, Github, AlertTriangle } from 'lucide-react';

const STORAGE_KEY = 'arc_welcome_seen_v1';

export default function WelcomeModal() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const seen = localStorage.getItem(STORAGE_KEY);
    if (!seen) {
      const t = setTimeout(() => {
        setOpen(true);
        setMounted(true);
      }, 400);
      return () => clearTimeout(t);
    }
  }, []);

  function dismiss(rememberChoice = true) {
    setOpen(false);
    if (rememberChoice) localStorage.setItem(STORAGE_KEY, '1');
    setTimeout(() => setMounted(false), 300);
  }

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-300 ${
        open ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={() => dismiss(true)}
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" />
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative max-w-lg w-full transition-all duration-300 ${
          open ? 'scale-100 translate-y-0' : 'scale-95 translate-y-4'
        }`}
      >
        <div className="absolute -inset-1 bg-gradient-to-r from-accent/40 via-emerald-500/30 to-accent/40 rounded-2xl blur-xl opacity-60" />

        <div className="relative rounded-2xl bg-gradient-to-b from-[#1f1f1f] to-[#161616] border border-white/10 shadow-2xl overflow-hidden">
          <button
            onClick={() => dismiss(true)}
            className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-white/10 transition-colors text-muted hover:text-text z-10"
            aria-label="Close"
          >
            <X size={18} />
          </button>

          <div className="h-1 bg-gradient-to-r from-accent via-emerald-400 to-accent" />

          <div className="p-7">
            <div className="flex items-start gap-4 mb-5">
              <div className="shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-accent/30 to-accent/10 border border-accent/30 flex items-center justify-center">
                <FlaskConical size={22} className="text-accent" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full bg-accent/15 text-accent border border-accent/30">
                    Testnet
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full bg-yellow-500/15 text-yellow-300 border border-yellow-500/30">
                    Demo
                  </span>
                </div>
                <h2 className="text-xl font-semibold text-text">Welcome to Arc Chatbot</h2>
                <p className="text-sm text-muted mt-0.5">A test environment for an experimental dApp</p>
              </div>
            </div>

            <p className="text-sm text-text/90 leading-relaxed mb-5">
              This is a <strong className="text-accent">test deployment</strong> running on the Arc
              Testnet. Please read before connecting:
            </p>

            <div className="space-y-3 mb-6">
              <Tip icon={<Wallet size={16} />} title="Use a test wallet only">
                Do <strong>not</strong> use your main wallet. Create a fresh wallet just for testing
                this dApp.
              </Tip>
              <Tip icon={<AlertTriangle size={16} />} title="Testnet USDC only">
                Payments use test USDC from the Arc faucet. No real funds are involved. Any
                transaction here has zero monetary value.
              </Tip>
              <Tip icon={<Shield size={16} />} title="Open source &amp; auditable">
                The full source code is on GitHub. You can review exactly what every transaction
                does before signing.
              </Tip>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <a
                href="https://github.com/ashram73/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm text-text transition-colors"
              >
                <Github size={15} />
                View source
              </a>
              <button
                onClick={() => dismiss(true)}
                className="flex-1 px-4 py-2.5 rounded-xl bg-accent hover:bg-accent/90 text-sm font-medium text-white transition-colors"
              >
                Got it, let's go
              </button>
            </div>

            <button
              onClick={() => dismiss(false)}
              className="w-full mt-3 text-xs text-muted hover:text-text/70 transition-colors"
            >
              Show this next time
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Tip({ icon, title, children }) {
  return (
    <div className="flex gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
      <div className="shrink-0 w-8 h-8 rounded-lg bg-accent/10 text-accent flex items-center justify-center mt-0.5">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-text mb-0.5">{title}</div>
        <div className="text-xs text-muted leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
