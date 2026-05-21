import { useEffect, useRef, useState } from 'react';
import { Send, Bot } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function ChatView({ messages, onSend, sending, disabled, quotaInfo }) {
  const [input, setInput] = useState('');
  const endRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, sending]);

  function handleSubmit(e) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || sending || disabled) return;
    onSend(text);
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  }

  function handleInput(e) {
    setInput(e.target.value);
    const ta = e.target;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 200) + 'px';
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  const isEmpty = messages.length === 0;

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        {isEmpty ? (
          <div className="h-full flex items-center justify-center px-6">
            <div className="text-center max-w-md">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-accent/20 mb-4">
                <Bot size={28} className="text-accent" />
              </div>
              <h1 className="text-2xl font-semibold mb-2">How can I help you today?</h1>
              <p className="text-muted text-sm">
                Ask anything. Powered by Gemini, paid with USDC on Arc.
              </p>
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto px-4 py-6">
            {messages.map((m) => (
              <div key={m.id || `${m.role}-${m.created_at}`} className="mb-6">
                {m.role === 'user' ? (
                  <div className="flex justify-end">
                    <div className="max-w-[80%] bg-userbubble rounded-2xl px-4 py-2.5 whitespace-pre-wrap">
                      {m.content}
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-3 items-start">
                    <div className="w-7 h-7 rounded-full bg-accent/20 flex items-center justify-center shrink-0 mt-1">
                      <Bot size={15} className="text-accent" />
                    </div>
                    <div className="flex-1 markdown">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                    </div>
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="flex gap-3 items-start mb-6">
                <div className="w-7 h-7 rounded-full bg-accent/20 flex items-center justify-center shrink-0 mt-1">
                  <Bot size={15} className="text-accent" />
                </div>
                <div className="flex items-center pt-2">
                  <span className="typing-dot"></span>
                  <span className="typing-dot"></span>
                  <span className="typing-dot"></span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      <div className="border-t border-border bg-chatbg">
        <div className="max-w-3xl mx-auto px-4 py-3">
          <form onSubmit={handleSubmit} className="relative">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={handleInput}
              onKeyDown={handleKey}
              placeholder={disabled ? 'Quota used up — pay to continue' : 'Message Arc Chatbot…'}
              disabled={disabled || sending}
              rows={1}
              className="w-full resize-none rounded-2xl bg-userbubble border border-border px-4 py-3 pr-12 outline-none focus:border-white/30 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending || disabled}
              className="absolute right-2 bottom-2 p-2 rounded-lg bg-text text-black disabled:bg-white/20 disabled:text-muted disabled:cursor-not-allowed"
              title="Send"
            >
              <Send size={16} />
            </button>
          </form>
          <div className="flex justify-between items-center mt-2 text-xs text-muted">
            <span>Press Enter to send · Shift+Enter for newline</span>
            {quotaInfo && (
              <span>
                {quotaInfo.questionsRemaining} question{quotaInfo.questionsRemaining === 1 ? '' : 's'} left
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
