"use client";

import { useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import { ApiError, apiFetch } from "@/lib/api";
import type { TargetField, UploadNeedsMappingError, UploadSuccessResponse } from "@/types/api";

const MAPPING_FIELDS: [TargetField, string, boolean][] = [
  ["order_date", "Date of sale", true],
  ["sales", "Sales amount", true],
  ["profit", "Profit", false],
  ["product", "Product / item", false],
  ["category", "Category", false],
  ["region", "Region / city / store", false],
  ["quantity", "Quantity / units", false],
  ["discount_pct", "Discount %", false],
];

interface DatasetUploadModalProps {
  open: boolean;
  onClose: () => void;
  onUploaded?: () => void;
}

export function DatasetUploadModal({ open, onClose, onUploaded }: DatasetUploadModalProps) {
  const { setActiveDataset } = useAuth();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [mappingData, setMappingData] = useState<UploadNeedsMappingError | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  if (!open) return null;

  const runIngest = async (fn: () => Promise<UploadSuccessResponse>) => {
    setBusy(true);
    setErr("");
    try {
      const r = await fn();
      setMappingData(null);
      setActiveDataset(r.dataset.id, r.dataset.filename);
      toast(`Analyzed ${r.dataset.filename} (${r.dataset.row_count} rows)`);
      onUploaded?.();
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.data?.needs_mapping) {
        const md = e.data as unknown as UploadNeedsMappingError;
        const initial: Record<string, string> = {};
        for (const [k] of MAPPING_FIELDS) {
          const val = md.suggestions?.[k];
          if (val) initial[k] = val;
        }
        setMapping(initial);
        setMappingData(md);
      } else {
        setErr(e instanceof Error ? e.message : "Upload failed.");
      }
    } finally {
      setBusy(false);
    }
  };

  const uploadFile = (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    void runIngest(() => apiFetch<UploadSuccessResponse>("/api/upload", { method: "POST", body: fd }));
  };

  const submitMapping = () => {
    if (!mappingData) return;
    if (!mapping.order_date || !mapping.sales) {
      toast("Please choose the Date and Sales columns.", true);
      return;
    }
    const chosen = Object.values(mapping).filter(Boolean);
    if (new Set(chosen).size !== chosen.length) {
      toast("Each column can only be used once.", true);
      return;
    }
    void runIngest(() =>
      apiFetch<UploadSuccessResponse>("/api/upload/map", {
        method: "POST",
        body: { token: mappingData.token, filename: mappingData.filename, mapping },
      })
    );
  };

  return (
    <div className="modal-bg open" role="dialog" aria-modal="true" aria-label="Upload or switch dataset">
      <div className="modal" style={{ width: "min(620px, 100%)", maxHeight: "90vh", overflowY: "auto" }}>
        <div className="between" style={{ marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>📂 Upload or Switch Dataset</h3>
          <button type="button" className="x" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="row" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className="btn sm"
            disabled={busy}
            onClick={() =>
              void runIngest(() =>
                apiFetch<UploadSuccessResponse>("/api/sample", { method: "POST", body: { kind: "clean" } })
              )
            }
          >
            🔎 Load Clean Demo
          </button>
          <button
            type="button"
            className="btn ghost sm"
            disabled={busy}
            onClick={() =>
              void runIngest(() =>
                apiFetch<UploadSuccessResponse>("/api/sample", { method: "POST", body: { kind: "dirty" } })
              )
            }
          >
            🧹 Load Dirty Demo
          </button>
        </div>

        <div
          className={`drop${dragOver ? " over" : ""}`}
          onClick={() => fileRef.current?.click()}
          onDragEnter={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f) uploadFile(f);
          }}
        >
          <div className="ico">📂</div>
          <b>Drop Excel, CSV, TSV, PDF, Power BI, JSON, or ODS</b>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: 13 }}>
            Up to 50 MB · automatically cleans &amp; refreshes the dashboard
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.tsv,.txt,.xlsx,.xlsm,.xls,.ods,.json,.pdf,.pbix"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadFile(f);
              e.target.value = "";
            }}
          />
        </div>

        {busy && <div className="skel" style={{ width: "65%", marginTop: 14 }} />}
        {err && <div className="warnbox">⚠ {err}</div>}

        {mappingData && (
          <div style={{ marginTop: 16 }}>
            <h4 style={{ margin: "0 0 6px" }}>🧭 Match columns in {mappingData.filename}</h4>
            <div className="grid g2" style={{ gap: 10 }}>
              {MAPPING_FIELDS.map(([key, label, req]) => (
                <label className="maplab" key={key}>
                  <span>
                    {label}
                    {req ? " *" : ""}
                  </span>
                  <select
                    value={mapping[key] || ""}
                    onChange={(e) => setMapping({ ...mapping, [key]: e.target.value })}
                  >
                    <option value="">{req ? "— choose column —" : "— not in file —"}</option>
                    {mappingData.columns.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <div className="row" style={{ marginTop: 14, justifyContent: "flex-end" }}>
              <button type="button" className="btn sm" disabled={busy} onClick={submitMapping}>
                Analyze &amp; update dashboard →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
