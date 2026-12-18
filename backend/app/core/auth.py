from functools import lru_cache

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from supabase import create_client, Client

from app.core.config import settings

security = HTTPBearer()


def get_supabase_client() -> Client:
    """Fresh anon-key client (RLS applies). Create one per request."""
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)


@lru_cache(maxsize=1)
def get_service_client() -> Client:
    """
    Service-role client. BYPASSES RLS - server-side use only.
    Never sign users in with this client (it would take over its headers);
    use get_supabase_client() for that.
    """
    if not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise RuntimeError("SUPABASE_SERVICE_ROLE_KEY is not configured on the server")
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> dict:
    token = credentials.credentials
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authorization token",
        )

    # The token is always validated by Supabase Auth. There is no demo/bypass path.
    try:
        user_response = get_supabase_client().auth.get_user(token)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token",
        )

    if not user_response or not user_response.user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token",
        )

    user = user_response.user
    return {"id": user.id, "email": user.email, "token": token}


def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    """
    Dependency for every admin API. Admin = a row in public.admin_users.
    Checked server-side on every request (never trusted from the frontend).
    """
    try:
        res = (
            get_service_client()
            .table("admin_users")
            .select("user_id, username")
            .eq("user_id", current_user["id"])
            .limit(1)
            .execute()
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not verify admin access",
        )

    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )

    return {**current_user, "username": res.data[0]["username"], "is_admin": True}
