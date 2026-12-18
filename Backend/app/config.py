from __future__ import annotations

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = "postgresql://libra:libra_dev_password@localhost:5432/libra"
    csv_staging_dir: Path = Path("/data/staging")
    codes_xlsx_path: Path = Path(
        "/app/dataset_sample/CollectionInventory_Codes_EXCLUDED_INCLUDED.xlsx"
    )
    schema_sql_path: Path = Path("/app/db_init/01_schema.sql")

    jwt_secret: str = "dev-insecure-secret-change-in-env"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 480

    admin_username: str = "admin"
    admin_password: str = "libra-admin-local"
    admin_password_hash: str = ""

    chunk_size_bytes: int = 4 * 1024 * 1024  # 4 MiB chunks
    copy_batch_rows: int = 25000
    cors_origins: str = "http://localhost:3000"


settings = Settings()
