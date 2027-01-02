"use client";

export interface DataChangeEvent {
  datasetId: string;
  action: "add" | "edit" | "delete" | "upload" | "sample" | "refresh";
  ts: number;
}

const CHANNEL_NAME = "abd_data_sync";
const STORAGE_KEY = "abd_last_mutation";
const DOM_EVENT = "abd:data-changed";

export function notifyDataChanged(
  datasetId: string,
  action: DataChangeEvent["action"] = "refresh"
) {
  if (typeof window === "undefined") return;
  const payload: DataChangeEvent = { datasetId, action, ts: Date.now() };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }

  window.dispatchEvent(new CustomEvent<DataChangeEvent>(DOM_EVENT, { detail: payload }));

  if ("BroadcastChannel" in window) {
    try {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage(payload);
      ch.close();
    } catch {
      // Ignore BroadcastChannel errors in restricted contexts
    }
  }
}

export function subscribeDataChanges(
  handler: (event: DataChangeEvent) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  const onDom = (e: Event) => {
    const custom = e as CustomEvent<DataChangeEvent>;
    if (custom.detail) handler(custom.detail);
  };

  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return;
    try {
      handler(JSON.parse(e.newValue) as DataChangeEvent);
    } catch {
      // Ignore malformed JSON
    }
  };

  let bc: BroadcastChannel | null = null;
  if ("BroadcastChannel" in window) {
    try {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (msg) => {
        if (msg.data) handler(msg.data as DataChangeEvent);
      };
    } catch {
      bc = null;
    }
  }

  window.addEventListener(DOM_EVENT, onDom);
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener(DOM_EVENT, onDom);
    window.removeEventListener("storage", onStorage);
    bc?.close();
  };
}
