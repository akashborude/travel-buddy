from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.security import COOKIE_NAME, decode_access_token
from app.models import Admin


async def require_admin(request: Request, db: AsyncSession = Depends(get_db)) -> Admin:
    token = request.cookies.get(COOKIE_NAME)
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.lower().startswith("bearer "):
            token = auth[7:]
    admin_id = decode_access_token(token) if token else None
    admin = await db.get(Admin, admin_id) if admin_id else None
    if admin is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please log in as admin")
    return admin
