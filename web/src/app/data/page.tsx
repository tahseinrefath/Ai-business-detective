"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { RowEditorModal, type EditableRow } from "@/components/RowEditorModal";
import { useToast } from "@/components/ToastProvider";
import { apiFetch, getApiUrl } from "@/lib/api";
import { notifyDataChanged, subscribeDataChanges } from "@/lib/dataSync";
import { fmtInr } from "@/lib/format";
import type { DataMutationResponse, PreviewResponse } from "@/types/api";

const COLS: [keyof PreviewResponse["rows"][number], string, boolean?][] = [
  ["order_date", "Date"],
  ["product", "Product"],
  ["category", "Category"],
  ["region", "Region"],
  ["quantity", "Qty", true],
  ["sales", "Sales", true],
  ["profit", "Profit", true],
  ["discount_pct", "Discount", true],
];

export default function DataExplorerPage() {
  const { loading: authLoading, authenticated, datasetId } = useAuth();
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("order_date");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [data, setData] = useState<PreviewResponse | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<EditableRow | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    if (!datasetId) return;
    try {
      const res = await apiFetch<PreviewResponse>(
        `/api/preview?dataset=${encodeURIComponent(datasetId)}&page=${page}&sort=${encodeURIComponent(sort)}&dir=${dir}&q=${encodeURIComponent(debouncedQ)}&size=15`
      );
      setData(res);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not load preview.", true);
    }
  }, [datasetId, page, sort, dir, debouncedQ, toast]);

  useEffect(() => {
    if (authLoading || !authenticated || !datasetId) return;
    void load();
  }, [authLoading, authenticated, datasetId, load]);

  useEffect(() => {
    if (!datasetId) return;
    return subscribeDataChanges((ev) => {
      if (ev.datasetId === datasetId) {
        void load();
      }
    });
  }, [datasetId, load]);

  const handleDeleteRow = async (rowId?: number) => {
    if (!datasetId || typeof rowId !== "number") return;
    setDeletingId(rowId);
    try {
      await apiFetch<DataMutationResponse>(
        `/api/data/rows/${rowId}?dataset=${encodeURIComponent(datasetId)}`,
        { method: "DELETE" }
      );
      notifyDataChanged(datasetId, "delete");
      toast("Row deleted — dashboard synced");
      void load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not delete row.", true);
    } finally {
      setDeletingId(null);
    }
  };

  if (authLoading) return <div className="card" style={{ marginTop: 32 }}>Loading…</div>;

  return (
    <>
      <div className="page-head between">
        <div>
          <h2>
            Data <span className="grad">explorer</span>
          </h2>
          <p>Add, edit, or browse cleaned rows — every change syncs automatically to the dashboard.</p>
        </div>
        <div className="row">
          {datasetId && (
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                setEditingRow(null);
                setEditorOpen(true);
              }}
            >
              + Add row
            </button>
          )}
          <Link className="btn ghost sm" href="/dashboard">
            📊 View dashboard
          </Link>
          <a
            className="btn ghost sm"
            href={datasetId ? getApiUrl(`/api/export/${datasetId}/clean.csv`) : "#"}
          >
            ⬇ Export cleaned CSV
          </a>
        </div>
      </div>

      {!datasetId ? (
        <div className="card empty">
          <div className="ico">🗂️</div>
          <h3>No dataset loaded</h3>
          <Link className="btn" href="/">
            Go to upload
          </Link>
        </div>
      ) : (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="between" style={{ marginBottom: 14 }}>
            <input
              type="text"
              placeholder="🔎 Search product, category or region…"
              style={{ width: "min(100%, 360px)", minWidth: 0, flex: "1 1 220px" }}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <span className="muted">{data ? `${data.total.toLocaleString("en-IN")} rows` : ""}</span>
          </div>

          <div className="tablewrap">
            <table className="t">
              <thead>
                <tr>
                  {COLS.map(([colKey, label, isNum]) => (
                    <th
                      key={colKey}
                      className={isNum ? "num" : undefined}
                      onClick={() => {
                        setDir((prev) => (sort === colKey && prev === "desc" ? "asc" : "desc"));
                        setSort(colKey);
                        setPage(1);
                      }}
                    >
                      {label}
                      {sort === colKey ? (dir === "asc" ? " ▲" : " ▼") : ""}
                    </th>
                  ))}
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data && data.rows.length ? (
                  data.rows.map((r, i) => (
                    <tr key={r._row_id ?? i}>
                      {COLS.map(([colKey, , isNum]) => {
                        const v = r[colKey];
                        if (v == null) {
                          return (
                            <td key={colKey} className={isNum ? "num" : undefined}>
                              <span className="muted">—</span>
                            </td>
                          );
                        }
                        if (colKey === "sales" || colKey === "profit") {
                          const num = Number(v);
                          return (
                            <td key={colKey} className="num">
                              <span className={colKey === "profit" && num < 0 ? "down" : undefined}>
                                {fmtInr(num)}
                              </span>
                            </td>
                          );
                        }
                        if (colKey === "discount_pct") {
                          return (
                            <td key={colKey} className="num">
                              {Number(v).toFixed(1)}%
                            </td>
                          );
                        }
                        return (
                          <td key={colKey} className={isNum ? "num" : undefined}>
                            {String(v)}
                          </td>
                        );
                      })}
                      <td style={{ textAlign: "right" }}>
                        <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                          <button
                            type="button"
                            className="btn ghost sm"
                            style={{ padding: "5px 10px" }}
                            title="Edit row"
                            onClick={() => {
                              setEditingRow(r);
                              setEditorOpen(true);
                            }}
                          >
                            ✎ Edit
                          </button>
                          <button
                            type="button"
                            className="x"
                            title="Delete row"
                            disabled={deletingId === r._row_id}
                            onClick={() => void handleDeleteRow(r._row_id)}
                          >
                            ✕
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="muted">
                      {data ? "No rows match." : "Loading…"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="pager">
            <button
              type="button"
              className="btn ghost sm"
              disabled={!data || data.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Prev
            </button>
            <span>{data ? `Page ${data.page} of ${data.pages}` : ""}</span>
            <button
              type="button"
              className="btn ghost sm"
              disabled={!data || data.page >= data.pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {datasetId && (
        <RowEditorModal
          open={editorOpen}
          datasetId={datasetId}
          initialRow={editingRow}
          onClose={() => setEditorOpen(false)}
          onSaved={() => void load()}
        />
      )}
    </>
  );
}
