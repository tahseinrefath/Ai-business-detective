import re

from fastapi import APIRouter, Body, Depends, Request
from fastapi.responses import JSONResponse

from src import gamify
from src.ai.insight_generator import build_findings, generate_explanation, next_checks, rule_based_explanation
from src.analytics import extras, kpi
from src.analytics.investigation import investigate
from src.auth.security import require_user
from src.database.repository import DatasetNotFound
from src.schemas import AskRequest, AssistantRequest, InvestigateRequest
from src.utils import inr, jsonable, pct

router = APIRouter(tags=["investigation"])


def _metric_from_question(q: str, default="profit") -> str:
    q = q.lower()
    if re.search(r"\b(sales|revenue|turnover)\b", q) and "profit" not in q:
        return "sales"
    return default


def _run(request: Request, uid: int, payload: InvestigateRequest, question: str) -> dict:
    df = request.app.state.repo.load_dataset(payload.dataset, uid)
    metric = payload.metric
    if metric not in ("sales", "profit"):
        metric = _metric_from_question(question)
    inv = investigate(df, metric, payload.previous or None, payload.current or None)
    gamify.record(uid, "investigate")
    cfg = request.app.state.config
    expl = generate_explanation(inv, question, cfg.ANTHROPIC_API_KEY, cfg.LLM_MODEL)
    return {
        "investigation": inv,
        "findings": build_findings(inv),
        "next_checks": next_checks(inv),
        "explanation": expl,
        "question": question,
    }


def _handle(request: Request, uid: int, payload: InvestigateRequest, question: str):
    try:
        return jsonable(_run(request, uid, payload, question))
    except DatasetNotFound:
        return JSONResponse({"error": "Dataset not found. Upload a file first."}, status_code=404)
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=422)


@router.post("/api/investigate")
def api_investigate(
    request: Request,
    p: InvestigateRequest = Body(default_factory=InvestigateRequest),
    user=Depends(require_user),
):
    return _handle(request, user["id"], p, f"Why did {p.metric or 'profit'} change?")


@router.post("/api/ask")
def api_ask(
    request: Request,
    p: AskRequest = Body(default_factory=AskRequest),
    user=Depends(require_user),
):
    q = (p.question or "").strip()[:300]
    if not q:
        return JSONResponse({"error": "Please type a question."}, status_code=400)
    return _handle(request, user["id"], p, q)


def _assistant_reply(df, meta: dict, question: str, metric_hint: str | None = None) -> tuple[str, list[str]]:
    """Build deterministic, evidence-grounded answers strictly from the user's uploaded dataset."""
    q = question.lower()
    k = kpi.compute_kpis(df)
    monthly = kpi.monthly_summary(df)
    prods = kpi.group_summary(df, "product")
    regs = kpi.group_summary(df, "region")
    cats = kpi.group_summary(df, "category")
    health = extras.health_score(df, monthly, (meta.get("quality") or {}).get("quality_score"))
    fc = extras.forecast_next_month(monthly)
    bands = extras.discount_bands(df)
    metric = metric_hint if metric_hint in ("sales", "profit") else _metric_from_question(question)

    sections: list[str] = []
    follow_ups: list[str] = []

    asks_kpi = bool(re.search(r"\b(summary|overview|kpi|total|health|score|how are|status|how much)\b", q))
    asks_top = bool(re.search(r"\b(top|best|worst|rank|product|region|categor|leading|weakest)", q))
    asks_anom = bool(re.search(r"\b(anomal|unusual|spike|dip|outlier|strange|weird)", q))
    asks_fc = bool(re.search(r"\b(forecast|predict|project|next month|future|trend)", q))
    asks_disc = bool(re.search(r"\b(discount|pricing|margin band)", q))
    asks_qual = bool(re.search(r"\b(quality|clean|issue|missing|duplicate|rows)", q))
    asks_why = bool(re.search(r"\b(why|drop|fell|fall|declin|rise|rose|increas|decreas|change|driver|cause)", q))

    if asks_kpi or not any([asks_top, asks_anom, asks_fc, asks_disc, asks_qual, asks_why]):
        margin_txt = "n/a" if k["profit_margin"] is None else f"{k['profit_margin']:.1f}%"
        aov_txt = "n/a" if k["avg_order_value"] is None else inr(k["avg_order_value"])
        date_rng = " → ".join((meta.get("quality") or {}).get("date_range") or []) or "n/a"
        sections.append(
            f"Dataset **{meta.get('filename', 'dataset')}** ({len(df):,} rows · {date_rng}):\n"
            f"• Total Sales: {inr(k['total_sales'])} | Total Profit: {inr(k['total_profit'])} | Margin: {margin_txt}\n"
            f"• Orders: {k['total_orders']:,} | Units: {k['units_sold']:,.0f} | Avg Order Value: {aov_txt}\n"
            f"• Business Health Score: **{health['score']}/100 ({health['grade']})**"
        )

    if asks_why and len(monthly) >= 2:
        inv = investigate(df, metric)
        sections.append(rule_based_explanation(inv))

    if asks_top:
        top_p = prods[:3]
        low_p = prods[-1] if prods else None
        top_r = regs[:3]
        top_c = cats[:3]
        p_line = "; ".join(f"{r['name']} ({inr(r['profit'])} profit, {inr(r['sales'])} sales)" for r in top_p)
        r_line = "; ".join(f"{r['name']} ({inr(r['profit'])} profit)" for r in top_r)
        c_line = "; ".join(f"{r['name']} ({inr(r['profit'])} profit)" for r in top_c)
        msg = f"**Performance Rankings:**\n• Top Products: {p_line}\n• Top Regions: {r_line}\n• Categories: {c_line}"
        if low_p and len(prods) > 1:
            msg += f"\n• Lowest Profit Product: {low_p['name']} ({inr(low_p['profit'])} profit, {low_p['margin']:.1f}% margin)"
        sections.append(msg)

    if asks_anom:
        from src.analytics.anomaly_detection import detect_daily_anomalies
        anoms = detect_daily_anomalies(df)
        if anoms:
            lines = "\n".join(
                f"• {a['date']} ({a['direction']}): Sales {inr(a['sales'])} vs typical {inr(a['typical_daily_sales'])} [{', '.join(a['methods'])}]"
                for a in anoms[:4]
            )
            sections.append(f"**Unusual Days Flagged ({len(anoms)}):**\n{lines}")
        else:
            sections.append("No statistically unusual spike or dip days were flagged in this dataset.")

    if asks_fc:
        if fc:
            sections.append(
                f"**Next-Month Linear Projection ({fc['next_month']}):**\n"
                f"• Projected Sales: {inr(fc['sales']['projected'])} ({inr(fc['sales']['trend_per_month'])}/month slope)\n"
                f"• Projected Profit: {inr(fc['profit']['projected'])} ({inr(fc['profit']['trend_per_month'])}/month slope)\n"
                f"*(Based on {fc['history_months']} months of linear trend — directional guide only.)*"
            )
        elif monthly:
            m_line = "; ".join(f"{m['month']}: {inr(m['sales'])} sales ({pct(m['sales_change'])})" for m in monthly[-4:])
            sections.append(f"At least 3 months are needed for linear projection. Monthly totals: {m_line}")

    if asks_disc:
        if bands:
            b_line = "; ".join(f"{b['band']} discount → {b['margin']:.1f}% margin ({b['orders']} orders)" for b in bands)
            sections.append(f"**Discount Impact:** {b_line}")
        else:
            sections.append("No discount data is present in this dataset.")

    if asks_qual:
        qrep = meta.get("quality") or {}
        issues = qrep.get("issues") or []
        issue_txt = "; ".join(f"{i['type'].replace('_', ' ')} ({i['count']})" for i in issues) or "none"
        sections.append(
            f"**Data Quality Audit:** {qrep.get('rows_in', len(df))} rows in → {qrep.get('rows_out', len(df))} analysed "
            f"(Score: {qrep.get('quality_score', 100)}/100; Issues: {issue_txt})."
        )

    if not asks_why and len(monthly) >= 2:
        follow_ups.append("Why did profit change this month?")
    if not asks_top:
        follow_ups.append("Which products and regions perform best?")
    if not asks_anom:
        follow_ups.append("Are there any unusual days or anomalies?")
    if not asks_fc:
        follow_ups.append("What is next month's forecast?")
    if not asks_disc:
        follow_ups.append("How do discounts affect profit margin?")

    return "\n\n".join(sections), follow_ups[:4]


@router.post("/api/assistant")
def api_assistant(
    request: Request,
    p: AssistantRequest = Body(default_factory=AssistantRequest),
    user=Depends(require_user),
):
    q = (p.question or "").strip()[:400]
    if not q:
        return JSONResponse({"error": "Please ask a question."}, status_code=400)
    if not p.dataset:
        return jsonable({
            "answer": (
                "No dataset is currently loaded. Upload a CSV, Excel, JSON, PDF, or Power BI file "
                "(or load one of the demo cases) to analyze live KPIs, trends, anomalies, and forecasts."
            ),
            "follow_ups": ["Open the demo case", "Upload a sales dataset"],
            "source": "guide",
        })
    repo = request.app.state.repo
    try:
        df = repo.load_dataset(p.dataset, user["id"])
        meta = repo.get_meta(p.dataset, user["id"])
    except DatasetNotFound:
        return JSONResponse({"error": "Dataset not found. Upload a file first."}, status_code=404)
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=422)

    answer, follow_ups = _assistant_reply(df, meta, q, p.metric)
    return jsonable({
        "answer": answer,
        "follow_ups": follow_ups,
        "dataset": {"id": meta["id"], "filename": meta["filename"], "row_count": len(df)},
        "source": "analytics",
    })
