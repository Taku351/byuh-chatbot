'use client';

import { useCompletion } from '@ai-sdk/react';
import { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send, Bot, Sparkles, Loader2 } from 'lucide-react';

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
};

export default function Home() {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    setConversationId(crypto.randomUUID());
  }, []);

  const { completion, input, handleInputChange, isLoading, complete, setInput } = useCompletion({
    api: '/api/chat',
    body: conversationId ? { conversationId } : undefined,
    streamProtocol: 'text',
    onFinish: (_prompt, completion) => {
      setMessages(prev => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: completion,
        },
      ]);
    },
    onError: () => {
      // Keep the UI responsive if the request fails.
    },
  });

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sampleQuestions = [
    "What are the admission requirements for international students?",
    "How much is tuition and cost of attendance?",
    "When is the deadline to apply for Fall semester?",
  ];

  const submitPrompt = async (prompt: string) => {
    if (!prompt.trim() || !conversationId) return;

    setMessages(prev => [
      ...prev,
      {
        id: crypto.randomUUID(),
        role: 'user',
        content: prompt.trim(),
      },
    ]);

    setInput('');
    await complete(prompt.trim());
  };

  const handleSubmitForm = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!input?.trim() || !conversationId) return;
    await submitPrompt(input);
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50 text-slate-800 antialiased">
      <header className="bg-white border-b border-slate-200 px-6 py-4 shadow-sm flex items-center justify-between shrink-0">
        <div className="flex items-center space-x-3">
          <div className="bg-red-800 text-white p-2 rounded-lg shadow-inner">
            <Bot size={24} />
          </div>
          <div>
            <h1 className="font-bold text-lg text-slate-900 tracking-tight">BYU-Hawaii Admissions</h1>
            <p className="text-xs text-slate-500 font-medium">Official AI Assistant</p>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-8 md:px-8 max-w-4xl w-full mx-auto space-y-6">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full max-w-xl mx-auto text-center space-y-6 pt-12">
            <div className="bg-white p-4 rounded-full shadow-md border border-slate-100 text-red-800">
              <Sparkles size={40} className="animate-spin-slow" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-slate-900">Aloha! Welcome to BYU-Hawaii</h2>
              <p className="text-slate-600 text-sm leading-relaxed">
                I am your automated admissions advisor. Ask me anything about application deadlines, requirements, or costs.
              </p>
            </div>
            <div className="w-full pt-4 space-y-3">
              <div className="grid grid-cols-1 gap-2">
                {sampleQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => submitPrompt(q)}
                    className="text-left w-full bg-white hover:bg-slate-100 text-slate-700 p-3.5 rounded-xl border border-slate-200 shadow-sm text-sm font-medium transition-all"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {messages.map((m) => (
              <div key={m.id} className={`flex space-x-4 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {m.role !== 'user' && (
                  <div className="bg-red-800 text-white h-9 w-9 rounded-xl flex items-center justify-center shadow shrink-0">
                    <Bot size={18} />
                  </div>
                )}
                <div className={`max-w-[85%] rounded-2xl p-4 shadow-sm border ${m.role === 'user' ? 'bg-slate-900 text-white border-slate-800 rounded-br-none' : 'bg-white text-slate-800 border-slate-200 rounded-bl-none'}`}>
                  <div className="prose prose-slate max-w-none text-sm leading-relaxed break-words">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                  </div>
                </div>
              </div>
            ))}
            {isLoading && messages[messages.length - 1]?.role === 'user' && (
              <div className="flex space-x-4 justify-start">
                <div className="bg-red-800 text-white h-9 w-9 rounded-xl flex items-center justify-center shadow shrink-0 animate-pulse">
                  <Bot size={18} />
                </div>
                {completion ? (
                  <div className="max-w-[85%] rounded-2xl p-4 shadow-sm border bg-white text-slate-800 border-slate-200 rounded-bl-none">
                    <div className="prose prose-slate max-w-none text-sm leading-relaxed break-words">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{completion}</ReactMarkdown>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white text-slate-500 border border-slate-200 rounded-2xl rounded-bl-none p-4 shadow-sm flex items-center space-x-2 text-sm">
                    <Loader2 size={16} className="animate-spin text-red-800" />
                    <span>Reviewing official records...</span>
                  </div>
                )}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 p-4 shrink-0 shadow-lg">
        <div className="max-w-4xl w-full mx-auto">
          <form onSubmit={handleSubmitForm} className="relative flex items-center">
            <input
              type="text"
              name="prompt"
              value={input}
              onChange={handleInputChange}
              placeholder="Ask a question..."
              disabled={isLoading}
              className="w-full bg-slate-50 border border-slate-200 focus:border-slate-400 focus:ring-0 rounded-xl py-3.5 pl-4 pr-14 text-sm font-medium transition-all text-slate-900"
            />
            <button
              type="submit"
              disabled={!input?.trim() || isLoading}
              className="absolute right-2.5 bg-red-800 hover:bg-red-900 text-white p-2 rounded-lg transition-all shadow-sm disabled:opacity-50 disabled:hover:bg-red-800"
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      </footer>
    </div>
  );
}