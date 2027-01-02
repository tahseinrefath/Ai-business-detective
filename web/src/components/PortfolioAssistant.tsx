"use client";

import { useEffect, useRef, useState } from "react";
import { CREATOR_PROFILE } from "@/data/profile";
import { answerVisitorQuestion } from "@/lib/assistantEngine";

interface ChatMessage {
  id: number;
  role: "bot" | "user";
  text: string;
}

const INITIAL_PROMPTS = [
  "Tell me about Tahsein",
  "What are Tahsein's skills?",
  "Show his projects & experience",
  "List key achievements",
  "How does the 3D engine work?",
  "How can I contact him?",
];

export function openPortfolioAssistant(prefillQuestion?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("abd:open-assistant", { detail: prefillQuestion }));
}

export function PortfolioAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [prompts, setPrompts] = useState<string[]>(INITIAL_PROMPTS);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: "bot",
      text: `Hi! I'm **${CREATOR_PROFILE.name}'s AI Assistant**. Ask me about education, skills, experience, projects, achievements, services, or how the live dashboard & 3D engine work.`,
    },
  ]);

  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const nextId = useRef(2);

  const submitQuery = (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    const userMsg: ChatMessage = { id: nextId.current++, role: "user", text: q };
    const reply = answerVisitorQuestion(q);
    const botMsg: ChatMessage = { id: nextId.current++, role: "bot", text: reply.answer };
    setMessages((prev) => [...prev, userMsg, botMsg]);
    setPrompts(reply.followUps);
    setInput("");
  };

  useEffect(() => {
    const onOpen = (e: Event) => {
      setOpen(true);
      const custom = e as CustomEvent<string | undefined>;
      if (typeof custom.detail === "string" && custom.detail.trim()) {
        submitQuery(custom.detail);
      } else {
        setTimeout(() => inputRef.current?.focus(), 40);
      }
    };
    window.addEventListener("abd:open-assistant", onOpen);
    return () => window.removeEventListener("abd:open-assistant", onOpen);
  }, []);

  useEffect(() => {
    if (!open || !listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [open, messages]);

  return (
    <>
      <button
        type="button"
        className="ai-fab"
        aria-label="Open AI Portfolio Assistant"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="dot" aria-hidden="true" />
        <span>{open ? "Close AI" : "Ask AI Assistant"}</span>
      </button>

      {open && (
        <aside className="ai-panel" role="dialog" aria-label="AI Portfolio & Detective Assistant">
          <div className="ai-head">
            <div>
              <b style={{ display: "block", fontSize: 14.5 }}>🕵️ AI Detective Assistant</b>
              <small className="muted" style={{ fontSize: 11.5 }}>
                Profile · Projects · Skills · 3D &amp; Dashboard Guide
              </small>
            </div>
            <button
              type="button"
              className="x"
              aria-label="Close assistant"
              onClick={() => setOpen(false)}
            >
              ✕
            </button>
          </div>

          <div className="ai-msgs" ref={listRef}>
            {messages.map((m) => (
              <div key={m.id} className={`ai-msg ${m.role}`}>
                {m.text}
              </div>
            ))}
          </div>

          <div className="ai-prompts">
            {prompts.slice(0, 4).map((p) => (
              <button key={p} type="button" onClick={() => submitQuery(p)}>
                {p}
              </button>
            ))}
          </div>

          <form
            className="ai-form"
            onSubmit={(e) => {
              e.preventDefault();
              submitQuery(input);
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about skills, projects, education..."
              aria-label="Ask AI Assistant"
            />
            <button type="submit" className="btn sm">
              Ask
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
