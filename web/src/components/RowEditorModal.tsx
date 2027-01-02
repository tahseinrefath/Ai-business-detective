"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { notifyDataChanged } from "@/lib/dataSync";
import { useToast } from "@/components/ToastProvider";
import type { DataMutationResponse } from "@/types/api";

export interface EditableRow {
  _row_id?: number;
  order_date: string;
  product: string;
  category: string;
  region: string;
  quantity: number | null;
  sales: number;
  profit: number | null;
  discount_pct: number | null;
}

interface RowEditorModalProps {
  open: boolean;
  datasetId: string;
  initialRow: EditableRow | null;
  onClose: () => void;
  onSaved?: () => void;
}

const EMPTY_FORM = {
  order_date: new Date().toISOString().slice(0, 10),
  product: "",
  category: "",
  region: "",
  quantity: "1",
  sales: "",
  profit: "",
  discount_pct: "0",
};

export function RowEditorModal({ open, datasetId, initialRow, onClose, onSaved }: RowEditorModalProps) {
  const { toast } = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setErr("");
    if (initialRow) {
      setForm({
        order_date: initialRow.order_date || EMPTY_FORM.order_date,
        product: initialRow.product || "",
        category: initialRow.category || "",
        region: initialRow.region || "",
        quantity: initialRow.quantity == null ? "1" : String(initialRow.quantity),
        sales: initialRow.sales == null ? "" : String(initialRow.sales),
        profit: initialRow.profit == null ? "" : String(initialRow.profit),
        discount_pct: initialRow.discount_pct == null ? "0" : String(initialRow.discount_pct),
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        order_date: new Date().toISOString().slice(0, 10),
      });
    }
  }, [open, initialRow]);

  if (!open) return null;

  const isEdit = initialRow != null && typeof initialRow._row_id === "number";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setSaving(true);
    try {
      const payload = {
        dataset: datasetId,
        order_date: form.order_date,
        product: form.product,
        category: form.category || "General",
        region: form.region || "General",
        quantity: form.quantity === "" ? 1 : Number(form.quantity),
        sales: form.sales === "" ? null : Number(form.sales),
        profit: form.profit === "" ? null : Number(form.profit),
        discount_pct: form.discount_pct === "" ? 0 : Number(form.discount_pct),
      };

      if (isEdit) {
        await apiFetch<DataMutationResponse>(`/api/data/rows/${initialRow._row_id}`, {
          method: "PUT",
          body: payload,
        });
        notifyDataChanged(datasetId, "edit");
        toast("Row updated — dashboard synced");
      } else {
        await apiFetch<DataMutationResponse>("/api/data/rows", {
          method: "POST",
          body: payload,
        });
        notifyDataChanged(datasetId, "add");
        toast("Row added — dashboard synced");
      }
      onSaved?.();
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not save row.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-bg open" role="dialog" aria-modal="true" aria-label={isEdit ? "Edit sales row" : "Add sales row"}>
      <div className="modal" style={{ width: "min(560px, 100%)" }}>
        <div className="between" style={{ marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>{isEdit ? "Edit sales row" : "Add sales row"}</h3>
          <button type="button" className="x" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {err && <p className="err">{err}</p>}
        <form onSubmit={handleSubmit} className="form2">
          <div className="field">
            <label>Order Date *</label>
            <input
              type="date"
              required
              value={form.order_date}
              onChange={(e) => setForm({ ...form, order_date: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Product *</label>
            <input
              type="text"
              required
              placeholder="e.g. Laptop"
              value={form.product}
              onChange={(e) => setForm({ ...form, product: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Category</label>
            <input
              type="text"
              placeholder="e.g. Electronics"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Region</label>
            <input
              type="text"
              placeholder="e.g. South"
              value={form.region}
              onChange={(e) => setForm({ ...form, region: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Sales (₹) *</label>
            <input
              type="number"
              step="any"
              required
              placeholder="e.g. 48000"
              value={form.sales}
              onChange={(e) => setForm({ ...form, sales: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Profit (₹, optional)</label>
            <input
              type="number"
              step="any"
              placeholder="Leave blank if unknown"
              value={form.profit}
              onChange={(e) => setForm({ ...form, profit: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Quantity</label>
            <input
              type="number"
              step="any"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Discount %</label>
            <input
              type="number"
              step="any"
              min="0"
              max="100"
              value={form.discount_pct}
              onChange={(e) => setForm({ ...form, discount_pct: e.target.value })}
            />
          </div>
          <div className="full row" style={{ justifyContent: "flex-end", marginTop: 8 }}>
            <button type="button" className="btn ghost sm" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn sm" disabled={saving}>
              {saving ? "Saving…" : isEdit ? "Save changes" : "Add row"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
