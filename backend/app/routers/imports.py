"""
Bulk lead import (Excel / CSV).

Flow (called by the frontend wizard):
  1. POST /imports/start            -> creates the import-history record
  2. POST /imports/{id}/rows  (xN)  -> inserts up to 500 leads per call
  3. POST /imports/{id}/finish      -> closes the record with the summary

Security
* The owner is ALWAYS the authenticated user from the JWT. user_id / id /
  import_id sent by the browser are ignored.
* Leads are inserted with the USER's own token, so Row Level Security still
  applies. Only lead_imports (history) is written with the service role.
* Every column is whitelisted, trimmed, length-limited and type-checked.
* Nothing is ever deleted or overwritten by an import.
"""
import re
import uuid
from datetime import date
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.auth import get_current_user, get_service_client, get_supabase_client

router = APIRouter(prefix="/imports", tags=["Lead Import"])

MAX_BATCH = 500
MAX_TOTAL_ROWS = 20000
MAX_ERRORS_STORED = 50

ALLOWED_STATUS = {
    "New", "Pending", "Contacted", "Interested", "Follow-up", "Converted", "Rejected",
}

# column -> max length
TEXT_COLUMNS: Dict[str, int] = {
    "business_name": 500,
    "contact_person": 2000,
    "job_title": 2000,
    "phone": 2000,
    "email": 2000,
    "website": 2000,
    "industry": 2000,
    "country": 2000,
    "state": 2000,
    "city": 2000,
    "address": 2000,
    "business_linkedin": 2000,
    "personal_linkedin": 2000,
    "company_size": 2000,
    "client_requirement": 2000,
    "source": 2000,
    "project": 2000,
    "notes": 5000,
}
DATE_COLUMNS = ("follow_up_date", "date_collected")
IDENTITY = (
    "business_name", "contact_person", "phone", "email", "website",
    "job_title", "business_linkedin", "personal_linkedin", "address",
)
ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class StartImport(BaseModel):
    file_name: str = Field(min_length=1, max_length=255)
    file_size: Optional[int] = Field(default=None, ge=0)
    total_rows: int = Field(ge=0, le=MAX_TOTAL_ROWS)
    column_mapping: Dict[str, str] = Field(default_factory=dict)


class RowsBatch(BaseModel):
    rows: List[Dict[str, Any]] = Field(min_length=1, max_length=MAX_BATCH)


class FinishImport(BaseModel):
    duplicate_rows: int = Field(default=0, ge=0, le=MAX_TOTAL_ROWS)
    invalid_rows: int = Field(default=0, ge=0, le=MAX_TOTAL_ROWS)


# ---------------------------------------------------------------- helpers

def _clean_text(value: Any, limit: int) -> Optional[str]:
    if value is None:
        return None
    text = str(value).replace("\x00", "").strip()
    return text[:limit] if text else None


def _clean_date(value: Any) -> Optional[str]:
    text = _clean_text(value, 10)
    if not text or not ISO_DATE.match(text):
        return None
    try:
        date.fromisoformat(text)
    except ValueError:
        return None
    return text


def _clean_custom_fields(value: Any) -> Dict[str, str]:
    if not isinstance(value, dict):
        return {}
    out: Dict[str, str] = {}
    for key, val in list(value.items())[:60]:
        k = _clean_text(key, 80)
        v = _clean_text(val, 2000)
        if k and v:
            out[k] = v
    return out


def sanitize_row(raw: Dict[str, Any], import_id: str) -> Optional[Dict[str, Any]]:
    """Whitelist + clean one lead. Returns None when the row has nothing usable."""
    if not isinstance(raw, dict):
        return None

    row: Dict[str, Any] = {}
    for column, limit in TEXT_COLUMNS.items():
        cleaned = _clean_text(raw.get(column), limit)
        if cleaned is not None:
            row[column] = cleaned

    for column in DATE_COLUMNS:
        cleaned_date = _clean_date(raw.get(column))
        if cleaned_date:
            row[column] = cleaned_date

    if not any(row.get(c) for c in IDENTITY):
        return None

    if not row.get("business_name"):
        row["business_name"] = (
            row.get("contact_person")
            or row.get("email")
            or row.get("phone")
            or row.get("website")
            or "Unnamed lead"
        )[:500]

    stat = _clean_text(raw.get("status"), 40)
    row["status"] = stat if stat in ALLOWED_STATUS else "New"

    row["follow_up_required"] = bool(
        raw.get("follow_up_required") is True
        or row.get("follow_up_date")
        or row["status"] == "Follow-up"
    )
    row["custom_fields"] = _clean_custom_fields(raw.get("custom_fields"))

    # set by the server only - never taken from the browser
    row["archived"] = False
    row["deleted"] = False
    row["import_id"] = import_id
    return row


def _parse_uuid(value: str) -> str:
    try:
        return str(uuid.UUID(value))
    except ValueError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Import not found")


def _get_own_import(import_id: str, user_id: str) -> Dict[str, Any]:
    res = (
        get_service_client()
        .table("lead_imports")
        .select("*")
        .eq("id", import_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Import not found")
    return res.data[0]


def _user_client(token: str):
    sb = get_supabase_client()
    sb.postgrest.auth(token)
    return sb


def _short_error(exc: Exception) -> str:
    message = getattr(exc, "message", None) or str(exc)
    return str(message)[:200]


# -------------------------------------------------------------- endpoints

@router.post("/start")
def start_import(payload: StartImport, current_user: dict = Depends(get_current_user)):
    mapping = {str(k)[:80]: str(v)[:40] for k, v in list(payload.column_mapping.items())[:100]}
    res = (
        get_service_client()
        .table("lead_imports")
        .insert(
            {
                "user_id": current_user["id"],  # from the verified token
                "file_name": payload.file_name.strip()[:255],
                "file_size": payload.file_size,
                "total_rows": payload.total_rows,
                "column_mapping": mapping,
                "status": "processing",
            }
        )
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=500, detail="Could not start the import")
    return {"import_id": res.data[0]["id"], "batch_size": MAX_BATCH}


@router.post("/{import_id}/rows")
def add_rows(
    import_id: str,
    payload: RowsBatch,
    current_user: dict = Depends(get_current_user),
):
    import_id = _parse_uuid(import_id)
    record = _get_own_import(import_id, current_user["id"])
    if record["status"] != "processing":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This import is already finished")

    prepared: List[Dict[str, Any]] = []
    row_numbers: List[Any] = []
    failed: List[Dict[str, Any]] = []

    for raw in payload.rows:
        number = raw.get("row_number") if isinstance(raw, dict) else None
        clean = sanitize_row(raw, import_id)
        if clean is None:
            failed.append({"row": number, "reason": "No usable lead data in this row"})
        else:
            prepared.append(clean)
            row_numbers.append(number)

    inserted = 0
    if prepared:
        sb = _user_client(current_user["token"])
        try:
            res = sb.table("clients").insert(prepared).execute()
            inserted = len(res.data or prepared)
        except Exception:
            # one bad row must not sink the whole batch: retry row by row
            for row, number in zip(prepared, row_numbers):
                try:
                    sb.table("clients").insert(row).execute()
                    inserted += 1
                except Exception as exc:
                    failed.append({"row": number, "reason": _short_error(exc)})

    # update history counters (service role; owner already verified above)
    stored_errors = list(record.get("error_summary") or [])
    room = MAX_ERRORS_STORED - len(stored_errors)
    if room > 0 and failed:
        stored_errors.extend(failed[:room])

    get_service_client().table("lead_imports").update(
        {
            "imported_rows": int(record.get("imported_rows") or 0) + inserted,
            "error_summary": stored_errors,
        }
    ).eq("id", import_id).eq("user_id", current_user["id"]).execute()

    return {"inserted": inserted, "failed": failed[:MAX_ERRORS_STORED]}


@router.post("/{import_id}/finish")
def finish_import(
    import_id: str,
    payload: FinishImport,
    current_user: dict = Depends(get_current_user),
):
    import_id = _parse_uuid(import_id)
    record = _get_own_import(import_id, current_user["id"])

    total = int(record.get("total_rows") or 0)
    imported = int(record.get("imported_rows") or 0)
    errors = list(record.get("error_summary") or [])

    # leads that were neither imported nor skipped on purpose = failed
    unaccounted = max(total - imported - payload.duplicate_rows - payload.invalid_rows, 0)
    failed_total = max(unaccounted, len(errors))

    if record["status"] != "processing":
        final_status = record["status"]
    elif total > 0 and imported == 0:
        final_status = "failed"
    elif failed_total > 0:
        final_status = "partial"
    else:
        final_status = "completed"

    if record["status"] == "processing":  # closing twice must not change the numbers
        update = {
            "status": final_status,
            "duplicate_rows": payload.duplicate_rows,
            # history shows ONE "failed" number: bad rows in the file + rows the database rejected
            "invalid_rows": payload.invalid_rows + failed_total,
        }
        get_service_client().table("lead_imports").update(update).eq("id", import_id).eq(
            "user_id", current_user["id"]
        ).execute()

    return {
        "import_id": import_id,
        "status": final_status,
        "total_rows": total,
        "imported_rows": imported,
        "duplicate_rows": payload.duplicate_rows,
        "invalid_rows": payload.invalid_rows,
        "failed_rows": failed_total,
        "errors": errors,
    }