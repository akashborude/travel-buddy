from pathlib import Path
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Query
from starlette.concurrency import run_in_threadpool

from app.api.deps import require_admin
from app.core.config import BACKEND_DIR, settings
from instagram_service import InstagramService

router = APIRouter(prefix="/instagram", tags=["instagram"])
cache_path = Path(settings.IG_CACHE_PATH)
service = InstagramService(settings.IG_USERNAME, cache_path if cache_path.is_absolute() else BACKEND_DIR / cache_path, settings.IG_MAX_POSTS)


@router.get("/feed")
async def feed(
    background_tasks: BackgroundTasks, limit: int = Query(9, ge=1, le=30),
    offset: int = Query(0, ge=0, le=500), media_type: Literal["ALL", "REEL", "POST"] = "ALL",
):
    cache = await run_in_threadpool(service.read)
    if not service.fresh(cache):
        if cache.posts:
            background_tasks.add_task(service.refresh)
        else:
            # Cold start waits off the event loop; subsequent visitors use disk immediately.
            await run_in_threadpool(service.refresh)
            cache = await run_in_threadpool(service.read)
    return service.payload(cache, limit, offset, media_type)


@router.post("/refresh", dependencies=[Depends(require_admin)])
async def refresh():
    status = await run_in_threadpool(service.refresh, True)
    cache = await run_in_threadpool(service.read)
    return {**service.payload(cache), "refresh_status": status}
