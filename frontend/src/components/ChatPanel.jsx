import { useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { request } from "../api";
import RobotIcon from "./RobotIcon";

const SUGGESTIONS = ["Suggest a weekend project", "How do I find a teammate?", "Help me plan for a hackathon"];

export default function ChatPanel({ open, onClose, token, onAuthError }) {
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState([{ role: "assistant", text: "Hey! I'm your CampusConnect AI assistant. Tell me what you're interested in building or learning, and I'll help you find your next step." }]);
  const [sending, setSending] = useState(false);
  const reply = text => setChatMessages(prev => [...prev, { role: "assistant", text }]);

  async function send(text) {
    const message = text.trim();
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

  function sendChat(e) {
    e.preventDefault();
    send(chatInput);
  }

  if (!open) return null;
  return <div className="chat-panel"><div className="chat-header"><div className="chat-avatar"><RobotIcon size={32}/></div><div><b>Campus AI</b><span><i/> Your collaboration assistant</span></div><button className="icon-button" aria-label="Close chat" onClick={onClose}><X size={18}/></button></div><div className="chat-body">{chatMessages.map((m,i)=><div key={i} className={`chat-message ${m.role}`}>{m.text}</div>)}{chatMessages.length===1&&<div className="chat-suggestions">{SUGGESTIONS.map(s=><button type="button" key={s} onClick={()=>send(s)}>{s}</button>)}</div>}{sending&&<div className="chat-message assistant typing" aria-label="Thinking"><i/><i/><i/></div>}</div><form className="chat-input" onSubmit={sendChat}><input maxLength="2000" value={chatInput} onChange={e=>setChatInput(e.target.value)} placeholder="Ask me anything..."/><button type="submit" aria-label="Send" disabled={sending}><ArrowRight size={17}/></button></form><div className="chat-foot">AI can make mistakes. Verify important information.</div></div>;
}
