"""Data explorer (search / sort / page), live row CRUD, and CSV exports."""
import io
import math

from fastapi import APIRouter, Body, Depends, Query, Request
from fastapi.responses import JSONResponse, Response
import pandas as pd

from src.analytics.contribution import rank_contributors, rank_segments
from src.analytics.filters import filter_options
from src.analytics.trends import compare_periods
from src.auth.security import require_user
from src.database.repository import DatasetNotFound
from src.schemas import DataRowRequest
from src.utils import jsonable

router = APIRouter(tags=["data"])
SORTABLE = {"order_date", "product", "category", "region", "quantity", "sales", "profit", "discount_pct"}


def _load(request: Request, ds: str, uid: int):
    return request.app.state.repo.load_dataset(ds, uid)


def _clean_text(val: str, fallback: str) -> str:
    txt = str(val or "").strip()
    return txt.title() if txt else fallback


def _to_finite_float(val, label: str, required: bool = False) -> float | None:
    if val is None or (isinstance(val, str) and not val.strip()):
        if required:
            raise ValueError(f"{label} is required.")
        return None
    try:
        num = float(val)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{label} must be a valid number.") from exc
    if not math.isfinite(num):
        raise ValueError(f"{label} must be finite.")
    return num


def _parse_row(d: DataRowRequest) -> dict:
    dt = pd.to_datetime(str(d.order_date or "").strip(), errors="coerce")
    if pd.isna(dt):
        raise ValueError("Please enter a valid order date (YYYY-MM-DD).")
    product = str(d.product or "").strip().title()
    if not product:
        raise ValueError("Product name is required.")
    category = _clean_text(d.category, "Unknown")
    region = _clean_text(d.region, "Unknown")
    sales = _to_finite_float(d.sales, "Sales", required=True)
    profit = _to_finite_float(d.profit, "Profit", required=False)
    quantity = _to_finite_float(d.quantity, "Quantity", required=False)
    if quantity is None:
        quantity = 1.0
    discount = _to_finite_float(d.discount_pct, "Discount %", required=False)
    if discount is None:
        discount = 0.0
    if discount < 0 or discount > 100:
        raise ValueError("Discount % must be between 0 and 100.")
    return {
        "order_date": dt,
        "product": product,
        "category": category,
        "region": region,
        "quantity": quantity,
        "sales": sales,
        "profit": float("nan") if profit is None else profit,
        "discount_pct": discount,
        "month": dt.to_period("M").strftime("%Y-%m"),
    }


@router.get("/api/preview")
def preview(
    request: Request,
    dataset: str = "",
    q: str = "",
    sort: str = "order_date",
    dir: str = "desc",
    page: int = 1,
    size: int = 15,
    user=Depends(require_user),
):
    try:
        df = _load(request, dataset, user["id"]).copy()
    except DatasetNotFound:
        return JSONResponse({"error": "Dataset not found."}, status_code=404)
    df["_row_id"] = df.index
    query = (q or "").strip().lower()[:60]
    if query:
        mask = df[["product", "category", "region"]].apply(lambda c: c.str.lower().str.contains(query, regex=False)).any(axis=1)
        df = df[mask]
    sort_col = sort if sort in SORTABLE else "order_date"
    df = df.sort_values(sort_col, ascending=(dir == "asc"), na_position="last")
    page_size = min(max(int(size or 15), 5), 100)
    page_num = max(int(page or 1), 1)
    rows = df.iloc[(page_num - 1) * page_size : page_num * page_size].drop(columns=["month"]).copy()
    rows["order_date"] = rows["order_date"].dt.strftime("%Y-%m-%d")
    return jsonable({
        "rows": rows.to_dict("records"),
        "total": int(len(df)),
        "page": page_num,
        "size": page_size,
        "pages": max(1, -(-len(df) // page_size)),
    })


@router.post("/api/data/rows")
def add_row(
    request: Request,
    d: DataRowRequest = Body(default_factory=DataRowRequest),
    user=Depends(require_user),
):
    repo = request.app.state.repo
    try:
        df = repo.load_dataset(d.dataset, user["id"]).copy()
    except DatasetNotFound:
        return JSONResponse({"error": "Dataset not found."}, status_code=404)
    try:
        row = _parse_row(d)
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=422)
    new_df = pd.concat([df, pd.DataFrame([row])], ignore_index=True)
    meta = repo.update_dataset(d.dataset, user["id"], new_df)
    return jsonable({"ok": True, "dataset": meta})


@router.put("/api/data/rows/{row_id}")
def edit_row(
    row_id: int,
    request: Request,
    d: DataRowRequest = Body(default_factory=DataRowRequest),
    user=Depends(require_user),
):
    repo = request.app.state.repo
    try:
        df = repo.load_dataset(d.dataset, user["id"]).copy()
    except DatasetNotFound:
        return JSONResponse({"error": "Dataset not found."}, status_code=404)
    if row_id < 0 or row_id >= len(df):
        return JSONResponse({"error": "Row not found."}, status_code=404)
    try:
        row = _parse_row(d)
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=422)
    for col, val in row.items():
        df.at[row_id, col] = val
    meta = repo.update_dataset(d.dataset, user["id"], df)
    return jsonable({"ok": True, "dataset": meta})


@router.delete("/api/data/rows/{row_id}")
def delete_row(
    row_id: int,
    request: Request,
    dataset: str = Query(default=""),
    user=Depends(require_user),
):
    repo = request.app.state.repo
    try:
        df = repo.load_dataset(dataset, user["id"]).copy()
    except DatasetNotFound:
        return JSONResponse({"error": "Dataset not found."}, status_code=404)
    if row_id < 0 or row_id >= len(df):
        return JSONResponse({"error": "Row not found."}, status_code=404)
    if len(df) <= 1:
        return JSONResponse({"error": "Cannot delete the last remaining row."}, status_code=422)
    new_df = df.drop(index=row_id).reset_index(drop=True)
    meta = repo.update_dataset(dataset, user["id"], new_df)
    return jsonable({"ok": True, "dataset": meta})


def _csv_response(df: pd.DataFrame, name: str) -> Response:
    buf = io.StringIO()
    df.to_csv(buf, index=False)
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={name}"},
    )


@router.get("/api/export/{ds}/clean.csv", responses={200: {"content": {"text/csv": {}}}})
def export_clean(request: Request, ds: str, user=Depends(require_user)):
    try:
        df = _load(request, ds, user["id"]).drop(columns=["month"])
    except DatasetNotFound:
        return JSONResponse({"error": "Dataset not found."}, status_code=404)
    df["order_date"] = df["order_date"].dt.strftime("%Y-%m-%d")
    return _csv_response(df, f"cleaned_{ds}.csv")


@router.get("/api/export/{ds}/contributors.csv", responses={200: {"content": {"text/csv": {}}}})
def export_contributors(
    request: Request,
    ds: str,
    metric: str = "profit",
    previous: str | None = None,
    current: str | None = None,
    user=Depends(require_user),
):
    try:
        df = _load(request, ds, user["id"])
        comp = compare_periods(df, metric, previous or None, current or None)
    except DatasetNotFound:
        return JSONResponse({"error": "Dataset not found."}, status_code=404)
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=422)
    p, c, d = comp["previous_period"], comp["current_period"], comp["delta"]
    frames = []
    for dim in ("category", "product", "region"):
        f = pd.DataFrame(rank_contributors(df, p, c, metric, dim, d))
        f.insert(0, "dimension", dim)
        frames.append(f)
    f = pd.DataFrame(rank_segments(df, p, c, metric, d, top=50))
    f.insert(0, "dimension", "product x region")
    frames.append(f)
    return _csv_response(pd.concat(frames), f"contributors_{metric}_{p}_to_{c}.csv")


@router.get("/api/options")
def options(request: Request, dataset: str = "", user=Depends(require_user)):
    try:
        return filter_options(_load(request, dataset, user["id"]))
    except DatasetNotFound:
        return JSONResponse({"error": "Dataset not found."}, status_code=404)
