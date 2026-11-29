from fastapi import APIRouter, Depends, HTTPException, Response
from typing import List, Dict, Any
import csv
import io
import json
from app.core.auth import get_current_user, get_supabase_client

router = APIRouter(prefix="/backup", tags=["Backup & Export"])

@router.get("/export/json")
def export_json_backup(current_user: dict = Depends(get_current_user)):
    sb = get_supabase_client()
    sb.postgrest.auth(current_user["token"])
    
    res = sb.table("clients").select("*").eq("user_id", current_user["id"]).execute()
    data = res.data or []
    
    json_bytes = json.dumps(data, indent=2, default=str).encode("utf-8")
    return Response(
        content=json_bytes,
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="clientdesk-backup.json"'}
    )

@router.post("/import/json")
def import_json_backup(records: List[Dict[str, Any]], current_user: dict = Depends(get_current_user)):
    sb = get_supabase_client()
    sb.postgrest.auth(current_user["token"])
    
    imported_count = 0
    for record in records:
        record.pop("id", None)  # Generate new ID
        record["user_id"] = current_user["id"]
        res = sb.table("clients").insert(record).execute()
        if res.data:
            imported_count += 1
            
    return {"message": f"Successfully imported {imported_count} records"}

@router.get("/export/csv")
def export_csv(current_user: dict = Depends(get_current_user)):
    sb = get_supabase_client()
    sb.postgrest.auth(current_user["token"])
    
    res = sb.table("clients").select("*").eq("user_id", current_user["id"]).eq("deleted", False).execute()
    records = res.data or []
    
    output = io.StringIO()
    if records:
        headers = [k for k in records[0].keys() if k not in ("user_id", "custom_fields")]
        writer = csv.DictWriter(output, fieldnames=headers, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(records)
    
    return Response(
        content=output.getvalue().encode("utf-8"),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="clientdesk-clients.csv"'}
    )
