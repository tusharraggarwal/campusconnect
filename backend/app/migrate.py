from pathlib import Path

from alembic import command
from alembic.config import Config

from .database import engine

MIGRATIONS = Path(__file__).resolve().parents[1] / "migrations"


def run_migrations(bind=engine) -> None:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS))
    with bind.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
