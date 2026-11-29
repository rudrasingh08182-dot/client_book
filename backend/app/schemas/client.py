from pydantic import BaseModel, EmailStr, Field
from typing import Optional, Dict, Any, List
from datetime import date, datetime

class ClientBase(BaseModel):
    business_name: str
    website: Optional[str] = ""
    country: Optional[str] = ""
    city: Optional[str] = ""
    industry: Optional[str] = ""
    company_size: Optional[str] = ""
    address: Optional[str] = ""
    business_linkedin: Optional[str] = ""
    
    contact_person: Optional[str] = ""
    job_title: Optional[str] = ""
    email: Optional[str] = ""
    phone: Optional[str] = ""
    personal_linkedin: Optional[str] = ""
    
    source: Optional[str] = ""
    project: Optional[str] = ""
    date_collected: Optional[str] = None
    notes: Optional[str] = ""
    
    status: str = "New"
    follow_up_date: Optional[str] = None
    rejection_reason: Optional[str] = ""
    rejection_date: Optional[str] = None
    
    custom_fields: Optional[Dict[str, Any]] = Field(default_factory=dict)
    archived: bool = False
    deleted: bool = False

class ClientCreate(ClientBase):
    pass

class ClientUpdate(BaseModel):
    business_name: Optional[str] = None
    website: Optional[str] = None
    country: Optional[str] = None
    city: Optional[str] = None
    industry: Optional[str] = None
    company_size: Optional[str] = None
    address: Optional[str] = None
    business_linkedin: Optional[str] = None
    
    contact_person: Optional[str] = None
    job_title: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    personal_linkedin: Optional[str] = None
    
    source: Optional[str] = None
    project: Optional[str] = None
    date_collected: Optional[str] = None
    notes: Optional[str] = None
    
    status: Optional[str] = None
    follow_up_date: Optional[str] = None
    rejection_reason: Optional[str] = None
    rejection_date: Optional[str] = None
    
    custom_fields: Optional[Dict[str, Any]] = None
    archived: Optional[bool] = None
    deleted: Optional[bool] = None

class ClientResponse(ClientBase):
    id: str
    user_id: str
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class DashboardStats(BaseModel):
    total: int
    new_clients: int
    pending: int
    contacted: int
    interested: int
    follow_ups: int
    converted: int
    rejected: int
