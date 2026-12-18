from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.auth import (
    authenticate_admin,
    create_access_token,
    ensure_default_admin,
    get_current_admin,
)
from app.config import settings
from app.db import close_pool, ensure_schema_applied, get_conn, init_pool
from app.services.import_service import (
    complete_upload,
    get_batch_status,
    get_database_stats,
    init_upload,
    list_import_batches,
    list_rejected_records,
    start_import_batch,
    write_upload_chunk,
)
from app.services.search_service import (
    execute_search,
    get_filter_options,
    get_resource_by_id,
)
from app.xlsx_loader import load_reference_codes_from_xlsx


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_pool()
    try:
        ensure_schema_applied()
        ensure_default_admin()
        load_reference_codes_from_xlsx()
    except Exception as exc:
        # Allow app to start and expose error cleanly on /health if DB isn't ready yet
        print(f"[LIBRA startup warning] {exc}")
    yield
    close_pool()


app = FastAPI(
    title="LIBRA API",
    description="Library Indexing and Book Resource Access (PostgreSQL-backed OPAC API)",
    version="0.1.0",
    lifespan=lifespan,
)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class LoginRequest(BaseModel):
    username: str
    password: str


class UploadInitRequest(BaseModel):
    filename: str
    file_size_bytes: int


class StartImportRequest(BaseModel):
    upload_id: str
    import_mode: str
    allow_duplicate: bool = False


@app.get("/api/v1/health")
def health_check():
    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        return {"status": "ok", "database": "connected"}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database unavailable: {exc}",
        ) from exc


# --- Public Library OPAC Endpoints ---


@app.get("/api/v1/search")
def search_catalog(
    q: str = "",
    field: str = Query("all", pattern="^(all|title|author|isbn|subject|bibnum)$"),
    item_type: str = "",
    item_collection: str = "",
    item_location: str = "",
    publication_year: str = "",
    report_date: str = "",
    floating_item: str = "",
    sort_by: str = Query(
        "title", pattern="^(title|author|publication_year|item_count)$"
    ),
    sort_order: str = Query("asc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    return execute_search(
        q=q,
        field=field,
        item_type=item_type,
        item_collection=item_collection,
        item_location=item_location,
        publication_year=publication_year,
        report_date=report_date,
        floating_item=floating_item,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@app.get("/api/v1/filters")
def filter_options():
    return get_filter_options()


@app.get("/api/v1/resources/{resource_id}")
def resource_detail(resource_id: int):
    record = get_resource_by_id(resource_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Library resource record not found.",
        )
    return record


# --- Administrator Endpoints ---


@app.post("/api/v1/admin/login")
def admin_login(payload: LoginRequest):
    user = authenticate_admin(payload.username, payload.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid administrator username or password.",
        )
    token = create_access_token(user["username"], int(user["id"]))
    return {"access_token": token, "token_type": "bearer"}


@app.get("/api/v1/admin/me")
def admin_me(admin: Annotated[dict, Depends(get_current_admin)]):
    return {"username": admin["username"]}


@app.post("/api/v1/admin/imports/upload/init")
def admin_upload_init(
    payload: UploadInitRequest,
    _admin: Annotated[dict, Depends(get_current_admin)],
):
    return init_upload(payload.filename, payload.file_size_bytes)


@app.post("/api/v1/admin/imports/upload/{upload_id}/chunk")
async def admin_upload_chunk(
    upload_id: str,
    _admin: Annotated[dict, Depends(get_current_admin)],
    chunk: UploadFile = File(...),
    offset: int = Form(...),
):
    return await write_upload_chunk(upload_id, chunk, offset)


@app.post("/api/v1/admin/imports/upload/{upload_id}/complete")
def admin_upload_complete(
    upload_id: str,
    _admin: Annotated[dict, Depends(get_current_admin)],
):
    return complete_upload(upload_id)


@app.post("/api/v1/admin/imports/start")
def admin_start_import(
    payload: StartImportRequest,
    admin: Annotated[dict, Depends(get_current_admin)],
):
    return start_import_batch(
        upload_id=payload.upload_id,
        import_mode=payload.import_mode,
        allow_duplicate=payload.allow_duplicate,
        admin_user_id=admin["id"],
    )


@app.get("/api/v1/admin/imports")
def admin_import_history(
    _admin: Annotated[dict, Depends(get_current_admin)],
):
    return {"batches": list_import_batches()}


@app.get("/api/v1/admin/imports/{batch_id}")
def admin_import_batch_status(
    batch_id: int,
    _admin: Annotated[dict, Depends(get_current_admin)],
):
    batch = get_batch_status(batch_id)
    if batch is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Import batch not found.",
        )
    return batch


@app.get("/api/v1/admin/imports/{batch_id}/rejected")
def admin_import_rejected(
    batch_id: int,
    _admin: Annotated[dict, Depends(get_current_admin)],
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
):
    return list_rejected_records(batch_id, page=page, page_size=page_size)


@app.get("/api/v1/admin/stats")
def admin_db_stats(
    _admin: Annotated[dict, Depends(get_current_admin)],
):
    return get_database_stats()
