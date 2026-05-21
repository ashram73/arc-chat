import { useEffect, useState, useCallback } from 'react';
import { Wallet, Loader2 } from 'lucide-react';
import { api } from './api';
import {
  hasWallet, connectWallet, disconnectWallet, getCurrentAccount,
  ensureArcNetwork, signMessage, onWalletChange,
} from './wallet';
import Sidebar from './Sidebar';
import ChatView from './ChatView';
import PaymentGate from './PaymentGate';
import Footer from './Footer';
import StaticPage from './StaticPage';
import WelcomeModal from './WelcomeModal';

export default function App() {
  const [config, setConfig] = useState(null);
  const [address, setAddress] = useState(null);
  const [authed, setAuthed] = useState(false);
  const [quota, setQuota] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [sending, setSending] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [page, setPage] = useState(() => {
    const hash = window.location.hash.slice(1);
    return ['about', 'terms', 'privacy'].includes(hash) ? hash : 'chat';
  });

  useEffect(() => {
    const handler = () => {
      const hash = window.location.hash.slice(1);
      setPage(['about', 'terms', 'privacy'].includes(hash) ? hash : 'chat');
    };
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);

  function navigate(target) {
    window.location.hash = target === 'chat' ? '' : target;
    setPage(target);
  }

  useEffect(() => {
    api.config().then(setConfig).catch((e) => setError(e.message));
  }, []);

  // Restore session
  useEffect(() => {
    if (!config) return;
    const token = api.getToken();
    (async () => {
      const account = await getCurrentAccount();
      if (token && account) {
        setAddress(account);
        setAuthed(true);
      }
    })();
  }, [config]);

  // Wallet change listener
  useEffect(() => {
    const off = onWalletChange({
      onAccount: (acc) => {
        if (!acc || acc.toLowerCase() !== (address || '').toLowerCase()) {
          handleDisconnect();
        }
      },
      onChain: () => {},
    });
    return off;
  }, [address]);

  const refreshQuota = useCallback(async () => {
    if (!authed) return;
    try { setQuota(await api.quota()); }
    catch (err) { if (err.status === 401) handleDisconnect(); }
  }, [authed]);

  const refreshConversations = useCallback(async () => {
    if (!authed) return;
    try {
      const { conversations } = await api.listConversations();
      setConversations(conversations);
    } catch (err) {
      if (err.status === 401) handleDisconnect();
    }
  }, [authed]);

  useEffect(() => {
    if (authed) {
      refreshQuota();
      refreshConversations();
    }
  }, [authed, refreshQuota, refreshConversations]);

  async function handleConnect() {
    setError(null);
    setAuthBusy(true);
    try {
      if (!hasWallet()) throw new Error('No wallet detected. Install MetaMask first.');
      const account = await connectWallet();
      await ensureArcNetwork(config);
      const { message } = await api.nonce(account);
      const signature = await signMessage(account, message);
      const { token, address: addr } = await api.verify(account, signature);
      api.setToken(token);
      setAddress(addr);
      setAuthed(true);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Connection failed');
    } finally {
      setAuthBusy(false);
    }
  }

  function handleDisconnect() {
    api.setToken(null);
    setAuthed(false);
    setAddress(null);
    setQuota(null);
    setConversations([]);
    setActiveId(null);
    setMessages([]);
    try { disconnectWallet(); } catch {}
  }

  function handleNewChat() {
    setActiveId(null);
    setMessages([]);
  }

  async function handleSelectConversation(id) {
    setActiveId(id);
    setMessages([]);
    try {
      const conv = await api.getConversation(id);
      setMessages(conv.messages);
    } catch (err) { console.error(err); }
  }

  async function handleDeleteConversation(id) {
    await api.deleteConversation(id);
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
    }
    refreshConversations();
  }

  async function handleRenameConversation(id, title) {
    await api.renameConversation(id, title);
    refreshConversations();
  }

  async function handleSend(text) {
    setError(null);
    const tempUser = { id: `tmp-${Date.now()}`, role: 'user', content: text };
    setMessages((m) => [...m, tempUser]);
    setSending(true);
    try {
      const res = await api.chat(activeId, text);
      setActiveId(res.conversationId);
      const conv = await api.getConversation(res.conversationId);
      setMessages(conv.messages);
      setQuota({
        hasActivePayment: true,
        questionsRemaining: res.questionsRemaining,
        expiresAt: res.expiresAt,
      });
      refreshConversations();
    } catch (err) {
      console.error(err);
      setMessages((m) => m.filter((x) => x.id !== tempUser.id));
      if (err.code === 'PAYMENT_REQUIRED') {
        setQuota({ hasActivePayment: false, questionsRemaining: 0 });
      } else if (err.status === 401) {
        handleDisconnect();
      } else {
        setError(err.message);
      }
    } finally {
      setSending(false);
    }
  }

  function handlePaid(result) {
    setQuota({
      hasActivePayment: true,
      questionsRemaining: result.questionsRemaining,
      expiresAt: result.expiresAt,
    });
  }

  // ---- Render ----

  if (page !== 'chat') {
    return (
      <div className="h-full flex flex-col">
        <WelcomeModal />
        <div className="flex-1 overflow-hidden">
          <StaticPage page={page} onBack={() => navigate('chat')} />
        </div>
        <Footer onNavigate={navigate} />
      </div>
    );
  }

  if (!config) {
    return (
      <div className="h-full flex flex-col">
        <WelcomeModal />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="animate-spin" />
        </div>
        <Footer onNavigate={navigate} />
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="h-full flex flex-col">
        <WelcomeModal />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent/20 mb-5">
              <Wallet size={30} className="text-accent" />
            </div>
            <h1 className="text-3xl font-semibold mb-2">Arc Chatbot</h1>
            <p className="text-muted mb-8">
              Connect your wallet to start. Sign a message to authenticate — no password, no email.
            </p>
            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-200">
                {error}
              </div>
            )}
            <button
              onClick={handleConnect}
              disabled={authBusy}
              className="px-6 py-3 rounded-xl bg-accent hover:bg-accent/90 transition-colors font-medium inline-flex items-center gap-2 disabled:opacity-60"
            >
              {authBusy ? <Loader2 size={18} className="animate-spin" /> : <Wallet size={18} />}
              Connect wallet
            </button>
            <p className="text-xs text-muted mt-6">
              On {config.chainName}. Pay {config.paymentAmount} USDC to unlock {config.questionsPerPayment} questions per 24h.
            </p>
            <p className="text-xs text-muted mt-4">
              By connecting, you agree to the{' '}
              <button onClick={() => navigate('terms')} className="underline hover:text-text">Terms</button>
              {' '}and{' '}
              <button onClick={() => navigate('privacy')} className="underline hover:text-text">Privacy Policy</button>.
            </p>
          </div>
        </div>
        <Footer onNavigate={navigate} />
      </div>
    );
  }

  const noQuota = !quota?.hasActivePayment || quota.questionsRemaining <= 0;

  return (
    <div className="h-full flex flex-col">
      <WelcomeModal />
      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          conversations={conversations}
          activeId={activeId}
          onNew={handleNewChat}
          onSelect={handleSelectConversation}
          onDelete={handleDeleteConversation}
          onRename={handleRenameConversation}
          address={address}
          onDisconnect={handleDisconnect}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        />
        <div className="flex-1 flex flex-col overflow-hidden">
          {noQuota && messages.length === 0 ? (
            <div className="flex-1 overflow-y-auto flex items-center justify-center p-6">
              <PaymentGate config={config} onPaid={handlePaid} />
            </div>
          ) : (
            <>
              {noQuota && (
                <div className="bg-yellow-500/10 border-b border-yellow-500/30 px-4 py-2 text-sm text-yellow-200 text-center">
                  You've used your {config.questionsPerPayment} questions. Pay {config.paymentAmount} USDC to unlock more.
                </div>
              )}
              {error && (
                <div className="bg-red-500/10 border-b border-red-500/30 px-4 py-2 text-sm text-red-200 text-center">
                  {error}
                </div>
              )}
              <ChatView
                messages={messages}
                onSend={handleSend}
                sending={sending}
                disabled={noQuota}
                quotaInfo={quota}
              />
            </>
          )}
        </div>
      </div>
      <Footer onNavigate={navigate} />
    </div>
  );
}
