from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import settings

# In-memory limiter: fine for a single free-tier instance.
limiter = Limiter(key_func=get_remote_address, enabled=settings.ENV != "test")
