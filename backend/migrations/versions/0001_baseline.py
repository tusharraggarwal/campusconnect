"""Baseline schema.

Works on an empty database and on one created before Alembic was introduced.
"""
from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    inspector = sa.inspect(op.get_bind())
    tables = set(inspector.get_table_names())

    if "users" not in tables:
        op.create_table(
            "users",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("full_name", sa.String(100), nullable=False),
            sa.Column("email", sa.String(255), nullable=False),
            sa.Column("password_hash", sa.String(255), nullable=False),
            sa.Column("is_verified", sa.Boolean(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_users_id", "users", ["id"])
        op.create_index("ix_users_email", "users", ["email"], unique=True)

    if "email_verifications" not in tables:
        op.create_table(
            "email_verifications",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("code_hash", sa.String(64), nullable=False),
            sa.Column("expires_at", sa.DateTime(), nullable=False),
            sa.Column("attempts", sa.Integer(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_email_verifications_user_id", "email_verifications", ["user_id"])

    if "students" not in tables:
        op.create_table(
            "students",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(100), nullable=False),
            sa.Column("course", sa.String(120), nullable=False),
            sa.Column("year", sa.String(40), nullable=False),
            sa.Column("bio", sa.Text(), nullable=False),
            sa.Column("skills", sa.JSON(), nullable=False),
            sa.Column("interests", sa.JSON(), nullable=False),
            sa.Column("goals", sa.JSON(), nullable=False),
            sa.Column("looking_for", sa.String(200), nullable=False),
            sa.Column("avatar", sa.String(500), nullable=False),
            sa.Column("owner_id", sa.Integer(), sa.ForeignKey("users.id", name="fk_students_owner_id_users"), nullable=True),
            sa.UniqueConstraint("owner_id", name="uq_students_owner_id"),
        )
        op.create_index("ix_students_id", "students", ["id"])
    else:
        repair_students(inspector)


def repair_students(inspector):
    """Older databases gained owner_id through a bare ALTER TABLE."""
    bind = op.get_bind()
    if "owner_id" not in {c["name"] for c in inspector.get_columns("students")}:
        op.add_column("students", sa.Column("owner_id", sa.Integer(), nullable=True))
        inspector = sa.inspect(bind)

    unique = any(
        c["column_names"] == ["owner_id"] for c in inspector.get_unique_constraints("students")
    ) or any(
        i["unique"] and i["column_names"] == ["owner_id"] for i in inspector.get_indexes("students")
    )
    foreign_key = any(
        k["constrained_columns"] == ["owner_id"] for k in inspector.get_foreign_keys("students")
    )
    if unique and foreign_key:
        return

    duplicates = bind.execute(sa.text(
        "SELECT owner_id FROM students WHERE owner_id IS NOT NULL GROUP BY owner_id HAVING COUNT(*) > 1"
    )).fetchall()
    orphans = bind.execute(sa.text(
        "SELECT id FROM students WHERE owner_id IS NOT NULL AND owner_id NOT IN (SELECT id FROM users)"
    )).fetchall()
    if duplicates or orphans:
        raise RuntimeError(
            "Fix students.owner_id before migrating. "
            f"Owners with several profiles: {[r[0] for r in duplicates]}; "
            f"profiles with a missing owner: {[r[0] for r in orphans]}."
        )
    with op.batch_alter_table("students") as batch:
        if not unique:
            batch.create_unique_constraint("uq_students_owner_id", ["owner_id"])
        if not foreign_key:
            batch.create_foreign_key("fk_students_owner_id_users", "users", ["owner_id"], ["id"])


def downgrade():
    raise NotImplementedError("The baseline cannot be downgraded without deleting data.")
