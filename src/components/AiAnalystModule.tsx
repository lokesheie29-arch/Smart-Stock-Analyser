import React, { useEffect, useRef, useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, isToolUIPart, getToolName } from 'ai';
import {
  AlertCircle,
  Bot,
  Loader2,
  Send,
  Sparkles,
  User,
  Wrench,
} from 'lucide-react';

interface AiAnalystModuleProps {
  asOfDate: string;
  onSelectSymbol: (symbol: string) => void;
}

interface AgentStatusInfo {
  configured: boolean;
  authMode: string;
  model: string;
}

const STARTER_PROMPTS = [
  'Show the top Trending NSE stocks today (CMP > EMA 21 > EMA 50 and Vol > 4x)',
  'Which NSE stocks converted from S1/S2/S3 to B1/B2/B3 on Daily and Weekly?',
  'Summarize Nifty 50, Market Breadth, and strongest sectors right now',
  'Analyze AURIONPRO and CUPID across Day, Week, and Month timeframes',
];

export const AiAnalystModule: React.FC<AiAnalystModuleProps> = ({
  asOfDate,
  onSelectSymbol,
}) => {
  const [input, setInput] = useState('');
  const [agentStatus, setAgentStatus] = useState<AgentStatusInfo | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({
      api: '/api/agent/chat',
      body: { asOfDate },
    }),
  });

  useEffect(() => {
    fetch('/api/agent/status')
      .then((r) => r.json())
      .then((d: AgentStatusInfo) => setAgentStatus(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, status]);

  const isBusy = status === 'submitted' || status === 'streaming';

  const handleSend = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isBusy) return;
    sendMessage({ text: trimmed });
    setInput('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Bot className="h-5 w-5 text-[#084b83]" />
            AI Stock Analyst (Vercel AI SDK)
          </h1>
          <p className="text-xs text-slate-500">
            Tool-calling AI analyst inspecting live NSE EOD data ({asOfDate}), Trending, Shockers, Reversals, and D·W·M signals.
          </p>
        </div>

        {agentStatus && (
          <div className="flex items-center gap-2 text-[11px] font-semibold">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
              Model: {agentStatus.model}
            </span>
            <span
              className={`rounded-full px-2.5 py-1 ${
                agentStatus.configured
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              {agentStatus.configured
                ? `Gateway Auth: ${agentStatus.authMode}`
                : 'Gateway Key / Vercel OIDC Pending'}
            </span>
          </div>
        )}
      </div>

      {agentStatus && !agentStatus.configured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">AI Gateway Authentication Required</div>
            <div className="mt-0.5 text-amber-800">
              To enable the AI Stock Analyst on Vercel: open <strong>Vercel Dashboard → AI Gateway → API Keys</strong>, create a key, add <code>AI_GATEWAY_API_KEY</code> in <strong>Project Settings → Environment Variables</strong> (or enable OIDC), and redeploy.
            </div>
          </div>
        </div>
      )}

      {/* Main Chat Container */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col h-[calc(100vh-250px)] min-h-[480px]">
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto space-y-4">
              <div className="h-12 w-12 rounded-2xl bg-[#eef6ff] text-[#084b83] flex items-center justify-center">
                <Sparkles className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-800">
                  Ask the Smart Stock Analyser AI Agent
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Powered by Vercel AI SDK <code>ToolLoopAgent</code> with direct access to live NSE Day, Week &amp; Month technical screens.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                {STARTER_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handleSend(p)}
                    className="text-left rounded-xl border border-slate-200 hover:border-[#084b83] hover:bg-blue-50/40 p-3 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex gap-3 ${
                message.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {message.role !== 'user' && (
                <div className="h-7 w-7 rounded-lg bg-[#084b83] text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed space-y-2 ${
                  message.role === 'user'
                    ? 'bg-[#084b83] text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-800'
                }`}
              >
                {message.parts.map((part, idx) => {
                  if (part.type === 'text') {
                    // Render text cleanly and allow quick symbol lookup if user clicks a ticker chip
                    return (
                      <div key={idx} className="whitespace-pre-wrap">
                        {part.text}
                      </div>
                    );
                  }
                  if (isToolUIPart(part)) {
                    const toolName = getToolName(part);
                    const done = part.state === 'output-available';
                    const inputObj =
                      part.input && typeof part.input === 'object'
                        ? (part.input as Record<string, unknown>)
                        : null;
                    const queriedSym =
                      typeof inputObj?.symbol === 'string' ? inputObj.symbol.toUpperCase() : null;

                    return (
                      <div
                        key={idx}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#084b83] mr-1.5"
                      >
                        <Wrench className="h-3 w-3 text-[#f97316]" />
                        <span>
                          {toolName}
                          {done ? ' ✓' : '...'}
                        </span>
                        {queriedSym && (
                          <button
                            type="button"
                            onClick={() => onSelectSymbol(queriedSym)}
                            className="ml-1 underline text-[#0b5fa5] hover:text-[#084b83] cursor-pointer"
                          >
                            Open {queriedSym} Chart
                          </button>
                        )}
                      </div>
                    );
                  }
                  return null;
                })}
              </div>

              {message.role === 'user' && (
                <div className="h-7 w-7 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}

          {isBusy && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#084b83]" />
              Analyzing NSE Day, Week &amp; Month data...
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error.message}
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="border-t border-slate-200 p-3 flex items-center gap-2 bg-slate-50/70 rounded-b-xl"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isBusy}
            placeholder="Ask about Trending stocks, B1-B3 / S1-S3 reversals, Volume Shockers, or any NSE symbol..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs focus:outline-none focus:border-[#084b83]"
          />
          <button
            type="submit"
            disabled={isBusy || !input.trim()}
            className="rounded-lg bg-[#084b83] hover:bg-[#063a66] disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            Ask AI
          </button>
        </form>
      </div>
    </div>
  );
};
