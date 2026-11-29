from fastapi import APIRouter, Depends
from app.core.auth import get_current_user, get_supabase_client
from app.schemas.client import DashboardStats

router = APIRouter(prefix="/analytics", tags=["Analytics"])

@router.get("/dashboard", response_model=DashboardStats)
def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    sb = get_supabase_client()
    sb.postgrest.auth(current_user["token"])
    
    # Active records (not archived, not deleted)
    res = sb.table("clients").select("status").eq("user_id", current_user["id"]).eq("deleted", False).eq("archived", False).execute()
    data = res.data or []
    
    total = len(data)
    new_c = sum(1 for c in data if c.get("status") == "New")
    pending = sum(1 for c in data if c.get("status") == "Pending")
    contacted = sum(1 for c in data if c.get("status") == "Contacted")
    interested = sum(1 for c in data if c.get("status") == "Interested")
    follow_ups = sum(1 for c in data if c.get("status") == "Follow-up")
    converted = sum(1 for c in data if c.get("status") == "Converted")
    rejected = sum(1 for c in data if c.get("status") == "Rejected")
    
    return DashboardStats(
        total=total,
        new_clients=new_c,
        pending=pending,
        contacted=contacted,
        interested=interested,
        follow_ups=follow_ups,
        converted=converted,
        rejected=rejected,
    )
