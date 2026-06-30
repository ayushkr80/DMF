"""
Lightweight, idempotent schema migrations for the SQLite database.

SQLAlchemy's `Base.metadata.create_all` creates brand-new tables (e.g. file_movements)
but it will NOT add new columns to a table that already exists. This module adds any
missing columns to existing tables using plain `ALTER TABLE ... ADD COLUMN`, which is
safe to run on every startup.
"""
import logging
from sqlalchemy import inspect, text

logger = logging.getLogger(__name__)

# table -> { column_name: column_type_sql }
REQUIRED_COLUMNS = {
    "works": {
        "current_stage": "VARCHAR",
        "current_holder": "VARCHAR",
        "stage_since": "DATETIME",
    },
}

def run_migrations(engine):
    """Add any missing columns to existing tables. Never drops or modifies data."""
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())

    with engine.begin() as conn:
        for table_name, columns in REQUIRED_COLUMNS.items():
            if table_name not in existing_tables:
                # Table doesn't exist yet; create_all will build it with all columns.
                continue

            existing_cols = {col["name"] for col in inspector.get_columns(table_name)}
            for col_name, col_type in columns.items():
                if col_name not in existing_cols:
                    try:
                        conn.execute(
                            text(f'ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type}')
                        )
                        logger.info(f"Migration: added column {table_name}.{col_name}")
                    except Exception as e:
                        logger.warning(
                            f"Migration: could not add {table_name}.{col_name}: {e}"
                        )
