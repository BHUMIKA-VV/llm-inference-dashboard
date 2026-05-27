const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const api = {
  getStreamUrl: () => `${BASE_URL}/api/chat/stream`,
  
  async getConversations() {
    const res = await fetch(`${BASE_URL}/api/conversations`);
    return res.json();
  },
  
  async createConversation() {
    const res = await fetch(`${BASE_URL}/api/conversations`, { method: "POST" });
    return res.json();
  },
  
  async getMessages(convId: string) {
    const res = await fetch(`${BASE_URL}/api/conversations/${convId}/messages`);
    return res.json();
  },
  
  async getMetrics() {
    const res = await fetch(`${BASE_URL}/api/metrics`);
    return res.json();
  }
};
