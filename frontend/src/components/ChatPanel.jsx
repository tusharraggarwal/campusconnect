import { useState } from "react";
import { ArrowRight, Bot, X } from "lucide-react";
import { request } from "../api";

export default function ChatPanel({ open, onClose, token, onAuthError }) {
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState([{ role: "assistant", text: "Hey! I'm your CampusConnect AI assistant. Tell me what you're interested in building or learning, and I'll help you find your next step." }]);
  const [sending, setSending] = useState(false);
  const reply = text => setChatMessages(prev => [...prev, { role: "assistant", text }]);

  async function sendChat(e) {
    e.preventDefault();
    const message = chatInput.trim();
    if (!message || sending) return;
    setChatInput("");
    setChatMessages(prev => [...prev, { role: "user", text: message }]);
    if (!token) return reply("Please log in with your IILM email to use Campus AI.");
    setSending(true);
    try {
      const data = await request("/assistant", { method: "POST", token, body: { message } });
      reply(data.reply);
    } catch (err) {
      if (err.status === 401) onAuthError();
      reply(err.status ? err.message : "I can't reach the backend right now. Please try again shortly.");
    } finally {
      setSending(false);
    }
  }

  if (!open) return null;
  return <div className="chat-panel"><div className="chat-header"><div className="chat-avatar"><Bot size={19}/></div><div><b>Campus AI</b><span><i/> Your collaboration assistant</span></div><button className="icon-button" onClick={onClose}><X size={18}/></button></div><div className="chat-body">{chatMessages.map((m,i)=><div key={i} className={`chat-message ${m.role}`}>{m.text}</div>)}{sending&&<div className="chat-message assistant">Thinking...</div>}</div><form className="chat-input" onSubmit={sendChat}><input maxLength="2000" value={chatInput} onChange={e=>setChatInput(e.target.value)} placeholder="Ask me anything..."/><button type="submit" disabled={sending}><ArrowRight size={17}/></button></form><div className="chat-foot">AI can make mistakes. Verify important information.</div></div>;
}
