from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import List, Optional
from datetime import datetime
from app.core.auth import get_current_user, get_supabase_client
from app.schemas.client import ClientCreate, ClientUpdate, ClientResponse

router = APIRouter(prefix="/clients", tags=["Clients"])

def get_user_supabase(token: str):
    sb = get_supabase_client()
    sb.postgrest.auth(token)
    return sb

@router.get("", response_model=List[ClientResponse])
def get_clients(
    status: Optional[str] = None,
    archived: Optional[bool] = False,
    deleted: Optional[bool] = False,
    search: Optional[str] = None,
    current_user: dict = Depends(get_current_user),
):
    sb = get_user_supabase(current_user["token"])
    query = sb.table("clients").select("*").eq("user_id", current_user["id"])
    
    if deleted is not None:
        query = query.eq("deleted", deleted)
    if archived is not None:
        query = query.eq("archived", archived)
    if status and status != "All":
        query = query.eq("status", status)
        
    query = query.order("created_at", desc=True)
    res = query.execute()
    clients = res.data or []
    
    if search:
        s = search.lower()
        clients = [
            c for c in clients
            if s in (c.get("business_name") or "").lower()
            or s in (c.get("contact_person") or "").lower()
            or s in (c.get("email") or "").lower()
            or s in (c.get("city") or "").lower()
            or s in (c.get("country") or "").lower()
            or s in (c.get("industry") or "").lower()
        ]
        
    return clients

@router.post("", response_model=ClientResponse, status_code=status.HTTP_201_CREATED)
def create_client(
    payload: ClientCreate,
    current_user: dict = Depends(get_current_user),
):
    sb = get_user_supabase(current_user["token"])
    data = payload.model_dump()
    data["user_id"] = current_user["id"]
    data["created_at"] = datetime.utcnow().isoformat()
    data["updated_at"] = datetime.utcnow().isoformat()
    
    res = sb.table("clients").insert(data).execute()
    if not res.data:
        raise HTTPException(status_code=400, detail="Failed to create client record")
    return res.data[0]

@router.get("/{client_id}", response_model=ClientResponse)
def get_client(
    client_id: str,
    current_user: dict = Depends(get_current_user),
):
    sb = get_user_supabase(current_user["token"])
    res = sb.table("clients").select("*").eq("id", client_id).eq("user_id", current_user["id"]).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Client not found")
    return res.data[0]

@router.put("/{client_id}", response_model=ClientResponse)
def update_client(
    client_id: str,
    payload: ClientUpdate,
    current_user: dict = Depends(get_current_user),
):
    sb = get_user_supabase(current_user["token"])
    update_data = {k: v for k, v in payload.model_dump().items() if v is not None}
    update_data["updated_at"] = datetime.utcnow().isoformat()
    
    res = sb.table("clients").update(update_data).eq("id", client_id).eq("user_id", current_user["id"]).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Client not found or update failed")
    return res.data[0]

@router.patch("/{client_id}/archive", response_model=ClientResponse)
def toggle_archive(
    client_id: str,
    archived: bool = True,
    current_user: dict = Depends(get_current_user),
):
    sb = get_user_supabase(current_user["token"])
    res = sb.table("clients").update({
        "archived": archived,
        "updated_at": datetime.utcnow().isoformat()
    }).eq("id", client_id).eq("user_id", current_user["id"]).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Client not found")
    return res.data[0]

@router.patch("/{client_id}/trash", response_model=ClientResponse)
def toggle_trash(
    client_id: str,
    deleted: bool = True,
    current_user: dict = Depends(get_current_user),
):
    sb = get_user_supabase(current_user["token"])
    res = sb.table("clients").update({
        "deleted": deleted,
        "updated_at": datetime.utcnow().isoformat()
    }).eq("id", client_id).eq("user_id", current_user["id"]).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Client not found")
    return res.data[0]

@router.delete("/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_client_permanently(
    client_id: str,
    current_user: dict = Depends(get_current_user),
):
    sb = get_user_supabase(current_user["token"])
    sb.table("clients").delete().eq("id", client_id).eq("user_id", current_user["id"]).execute()
    return None

@router.delete("/trash/empty", status_code=status.HTTP_204_NO_CONTENT)
def empty_trash(
    current_user: dict = Depends(get_current_user),
):
    sb = get_user_supabase(current_user["token"])
    sb.table("clients").delete().eq("user_id", current_user["id"]).eq("deleted", True).execute()
    return None
