import React, { useState, useEffect, useRef } from 'react';
import { Send, Square } from 'lucide-react';
import { api } from '../api';
import Markdown from 'markdown-to-jsx';

export default function ChatLayout({ conversationId }: { conversationId: string }) {
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [model, setModel] = useState('gpt-3.5-turbo');
  const [isGenerating, setIsGenerating] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadMessages();
    return () => stopGeneration();
  }, [conversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadMessages = async () => {
    try {
      const data = await api.getMessages(conversationId);
      setMessages(data);
    } catch (e) {
      console.error(e);
    }
  };

  const stopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isGenerating) return;

    const userMessage = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    
    // Add empty assistant message placeholder
    setMessages(prev => [...prev, { role: 'assistant', content: '' }]);
    setIsGenerating(true);

    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch(api.getStreamUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: conversationId,
          message: userMessage,
          model: model
        }),
        signal: abortControllerRef.current.signal
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let streamedContent = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        
        streamedContent += decoder.decode(value, { stream: true });
        
        // Update the last message
        setMessages(prev => {
          const newMsgs = [...prev];
          newMsgs[newMsgs.length - 1].content = streamedContent;
          return newMsgs;
        });
      }
    } catch (e: any) {
      if (e.name === 'AbortError') {
        console.log('Stream stopped by user');
      } else {
        console.error(e);
      }
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <>
      <div className="topbar">
        <select 
          className="model-selector" 
          value={model} 
          onChange={(e) => setModel(e.target.value)}
          disabled={isGenerating}
        >
          <option value="gpt-3.5-turbo">OpenAI: GPT-3.5 Turbo</option>
          <option value="gpt-4o">OpenAI: GPT-4o</option>
          <option value="claude-3-haiku-20240307">Anthropic: Claude 3 Haiku</option>
          <option value="gemini/gemini-pro">Google: Gemini Pro</option>
        </select>
        
        {isGenerating && (
          <div style={{color: 'var(--accent)', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '8px'}}>
            <span className="spinner" style={{width: '8px', height: '8px', backgroundColor: 'var(--accent)', borderRadius: '50%', display: 'inline-block'}} />
            Generating...
          </div>
        )}
      </div>

      <div className="messages-container">
        {messages.length === 0 ? (
          <div style={{margin: 'auto', color: 'var(--text-muted)'}}>Send a message to start the conversation...</div>
        ) : (
          messages.map((msg, idx) => (
            <div key={idx} className={`message-row ${msg.role}`}>
              <div className="message-bubble">
                <Markdown>{msg.content}</Markdown>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input-wrapper">
        <form className="chat-input-form" onSubmit={handleSubmit}>
          <textarea 
            disabled={isGenerating}
            placeholder="Send a message..." 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            style={{
              height: 'auto',
              minHeight: '44px'
            }}
          />
          {isGenerating ? (
            <button type="button" className="cancel-btn" onClick={stopGeneration} title="Stop generating">
              <Square size={16} fill="currentColor" />
            </button>
          ) : (
            <button type="submit" className="send-btn" disabled={!input.trim()}>
              <Send size={18} />
            </button>
          )}
        </form>
      </div>
    </>
  );
}
