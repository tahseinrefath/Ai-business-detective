"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch } from "@/lib/api";
import { subscribeDataChanges } from "@/lib/dataSync";
import type { AssistantResponse } from "@/types/api";

interface ChatMsg {
  id: number;
  role: "bot" | "user";
  text: string;
}

const DATA_PROMPTS = [
  "Summarize my KPIs & health score",
  "Why did profit change this month?",
  "Which products and regions perform best?",
  "Are there any unusual days or anomalies?",
  "How do discounts affect profit margin?",
  "What is next month's forecast?",
];

const GUIDE_PROMPTS = [
  "What file formats can I upload?",
  "How is the Health Score calculated?",
  "How does anomaly detection work?",
  "Why does AI only explain computed numbers?",
];

function localGuideReply(raw: string): { answer: string; followUps: string[] } {
  const q = raw.toLowerCase();
  if (q.includes("format") || q.includes("upload") || q.includes("excel") || q.includes("csv") || q.includes("pbix")) {
    return {
      answer:
        "Supported formats (up to 50 MB): Excel (.xlsx, .xlsm, .xls), CSV, TSV, TXT, OpenDocument (.ods), JSON, text-based PDF tables, and Power BI (.pbix with embedded/imported data). Unrecognized headers trigger an interactive column mapper.",
      followUps: GUIDE_PROMPTS.slice(1),
    };
  }
  if (q.includes("health") || q.includes("score")) {
    return {
      answer:
        "The 0–100 Business Health Score uses four transparent components: Growth (30 pts), Profitability (30 pts), Stability (20 pts), and Data Quality (20 pts). It is a diagnostic indicator, not an external industry standard.",
      followUps: GUIDE_PROMPTS,
    };
  }
  if (q.includes("anomal") || q.includes("isolation") || q.includes("z-score") || q.includes("unusual")) {
    return {
      answer:
        "Unusual days are flagged using two independent methods: Robust z-score (median + MAD) and scikit-learn Isolation Forest. Flagged days are reported as statistically unusual spikes or dips for human review.",
      followUps: GUIDE_PROMPTS,
    };
  }
  return {
    answer:
      "I'm the **AI Business Detective Assistant**. Sign in and upload a sales file (or load a demo case) so I can analyze your actual KPIs, product/region contributors, unusual days, discount impact, and trends directly from computed Pandas figures.",
    followUps: GUIDE_PROMPTS,
  };
}

export function openDetectiveAssistant(prefill?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("abd:open-detective-ai", { detail: prefill }));
}

export function DetectiveAssistant() {
  const { authenticated, datasetId, datasetName } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [prompts, setPrompts] = useState<string[]>(GUIDE_PROMPTS);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 1,
      role: "bot",
      text: "Hello! I'm the **AI Business Detective Assistant**. Ask me about your uploaded dataset's KPIs, profit/sales drivers, anomalies, discount impact, or forecast.",
    },
  ]);

  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const nextId = useRef(2);

  useEffect(() => {
    setPrompts(authenticated && datasetId ? DATA_PROMPTS : GUIDE_PROMPTS);
  }, [authenticated, datasetId]);

  useEffect(() => {
    if (!datasetId) return;
    return subscribeDataChanges((ev) => {
      if (ev.datasetId === datasetId) {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId.current++,
            role: "bot",
            text: `Dataset synced (${ev.action}). Ask a question anytime to inspect the updated metrics.`,
          },
        ]);
      }
    });
  }, [datasetId]);

  const ask = async (raw: string) => {
    const q = raw.trim();
    if (!q || busy) return;
    setMessages((prev) => [...prev, { id: nextId.current++, role: "user", text: q }]);
    setInput("");

    if (!authenticated || !datasetId) {
      const g = localGuideReply(q);
      setMessages((prev) => [...prev, { id: nextId.current++, role: "bot", text: g.answer }]);
      setPrompts(g.followUps);
      return;
    }

    setBusy(true);
    try {
      const res = await apiFetch<AssistantResponse>("/api/assistant", {
        method: "POST",
        body: { dataset: datasetId, question: q },
      });
      setMessages((prev) => [...prev, { id: nextId.current++, role: "bot", text: res.answer }]);
      if (res.follow_ups?.length) setPrompts(res.follow_ups);
    } catch (err) {
      const fallback = localGuideReply(q);
      const errMsg = err instanceof Error ? err.message : "Backend unavailable.";
      setMessages((prev) => [
        ...prev,
        {
          id: nextId.current++,
          role: "bot",
          text: `${fallback.answer}\n\n*(Live API note: ${errMsg})*`,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onOpen = (e: Event) => {
      setOpen(true);
      const custom = e as CustomEvent<string | undefined>;
      if (typeof custom.detail === "string" && custom.detail.trim()) {
        void ask(custom.detail);
      } else {
        setTimeout(() => inputRef.current?.focus(), 40);
      }
    };
    window.addEventListener("abd:open-detective-ai", onOpen);
    return () => window.removeEventListener("abd:open-detective-ai", onOpen);
  });

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [open, messages]);

  return (
    <>
      <button
        type="button"
        className="det-fab"
        aria-label="Open AI Business Detective Assistant"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="dot" aria-hidden="true" />
        <span>{open ? "Close Detective AI" : "AI Detective"}</span>
      </button>

      {open && (
        <aside className="det-panel" role="dialog" aria-label="AI Business Detective Assistant">
          <div className="det-head">
            <div>
              <b style={{ display: "block", fontSize: 14.5 }}>🕵️ AI Business Detective</b>
              <small className="muted" style={{ fontSize: 11.5 }}>
                {authenticated && datasetId
                  ? `Active dataset: ${datasetName || datasetId}`
                  : "Upload or load a demo case for live data Q&A"}
              </small>
            </div>
            <button type="button" className="x" aria-label="Close assistant" onClick={() => setOpen(false)}>
              ✕
            </button>
          </div>

          <div className="det-msgs" ref={listRef}>
            {messages.map((m) => (
              <div key={m.id} className={`det-msg ${m.role}`}>
                {m.text}
              </div>
            ))}
          </div>

          <div className="det-prompts">
            {prompts.slice(0, 4).map((p) => (
              <button key={p} type="button" disabled={busy} onClick={() => void ask(p)}>
                {p}
              </button>
            ))}
          </div>

          <form
            className="det-form"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(input);
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                authenticated && datasetId
                  ? "Ask about KPIs, trends, anomalies, drivers..."
                  : "Ask how AI Business Detective works..."
              }
              aria-label="Ask AI Business Detective"
            />
            <button type="submit" className="btn sm" disabled={busy}>
              {busy ? "…" : "Ask"}
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
