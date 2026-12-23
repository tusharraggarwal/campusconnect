from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
import pytest
from sqlalchemy import inspect, text

from app.database import Base, engine
from app.migrate import run_migrations
from conftest import drop_everything


def execute(*statements):
    with engine.begin() as connection:
        for statement in statements:
            connection.execute(text(statement))


def legacy_schema(with_owner_column):
    """The tables as the pre-Alembic app left them."""
    drop_everything()
    Base.metadata.create_all(engine, tables=[Base.metadata.tables["users"]])
    owner = ", owner_id INTEGER" if with_owner_column else ""
    execute(
        "CREATE TABLE students (id INTEGER NOT NULL PRIMARY KEY, name VARCHAR(100) NOT NULL, course VARCHAR(120) NOT NULL,"
        " year VARCHAR(40) NOT NULL, bio TEXT NOT NULL, skills JSON NOT NULL, interests JSON NOT NULL,"
        f" goals JSON NOT NULL, looking_for VARCHAR(200) NOT NULL, avatar VARCHAR(500) NOT NULL{owner})",
        "CREATE INDEX ix_students_id ON students (id)",
        "INSERT INTO students (id, name, course, year, bio, skills, interests, goals, looking_for, avatar)"
        " VALUES (1, 'Kept', '', '', '', '[]', '[]', '[]', '', '')",
    )


def assert_matches_models():
    with engine.connect() as connection:
        assert compare_metadata(MigrationContext.configure(connection), Base.metadata) == []


def test_fresh_database():
    drop_everything()
    run_migrations()
    run_migrations()
    assert_matches_models()


@pytest.mark.parametrize("with_owner_column", [False, True])
def test_legacy_database_is_repaired_and_keeps_rows(with_owner_column):
    legacy_schema(with_owner_column)
    run_migrations()
    assert inspect(engine).get_foreign_keys("students")[0]["constrained_columns"] == ["owner_id"]
    assert inspect(engine).get_unique_constraints("students")[0]["column_names"] == ["owner_id"]
    with engine.connect() as connection:
        assert connection.execute(text("SELECT name FROM students")).scalar() == "Kept"
    assert_matches_models()


def test_bad_owner_data_stops_the_migration():
    legacy_schema(True)
    execute("UPDATE students SET owner_id = 999")
    with pytest.raises(RuntimeError, match="missing owner"):
        run_migrations()
