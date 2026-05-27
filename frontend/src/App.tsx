import React, { useState, useEffect } from 'react';
import { PlusCircle, Activity, MessageSquare } from 'lucide-react';
import { api } from './api';
import ChatLayout from './components/ChatLayout';
import Dashboard from './components/Dashboard';

function App() {
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | 'dashboard'>('dashboard');

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    try {
      const data = await api.getConversations();
      setConversations(data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleNewChat = async () => {
    try {
      const conv = await api.createConversation();
      await loadConversations();
      setActiveConvId(conv.id);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="layout">
      <div className="sidebar">
        <h2>LLM Platform</h2>
        
        <button className="new-chat-btn" onClick={handleNewChat}>
          <PlusCircle size={18} /> New Chat
        </button>

        <button 
          className={`new-chat-btn ${activeConvId === 'dashboard' ? 'active' : ''}`}
          style={{marginBottom: '1.5rem', borderColor: activeConvId === 'dashboard' ? 'var(--accent)' : ''}}
          onClick={() => setActiveConvId('dashboard')}
        >
          <Activity size={18} /> Dashboard
        </button>

        <h3 style={{fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem'}}>CONVERSATIONS</h3>
        <div className="conv-list">
          {conversations.map(conv => (
            <div 
              key={conv.id} 
              className={`conv-item ${activeConvId === conv.id ? 'active' : ''}`}
              onClick={() => setActiveConvId(conv.id)}
            >
              <MessageSquare size={14} style={{display: 'inline', marginRight: '6px'}}/>
              {conv.title}
            </div>
          ))}
        </div>
      </div>

      <div className="main-area">
        {activeConvId === 'dashboard' ? (
          <Dashboard />
        ) : (
          <ChatLayout conversationId={activeConvId} />
        )}
      </div>
    </div>
  );
}

export default App;
