"""Blocking, reporting and account suspension."""
from alembic import op
import sqlalchemy as sa

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def user_column(name):
    return sa.Column(name, sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)


def upgrade():
    inspector = sa.inspect(op.get_bind())
    tables = inspector.get_table_names()
    if "is_suspended" not in {c["name"] for c in inspector.get_columns("users")}:
        op.add_column("users", sa.Column("is_suspended", sa.Boolean(), nullable=False, server_default=sa.false()))
    if "blocks" not in tables:
        op.create_table(
            "blocks",
            sa.Column("id", sa.Integer(), primary_key=True),
            user_column("blocker_id"),
            user_column("blocked_id"),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.UniqueConstraint("blocker_id", "blocked_id", name="uq_blocks_pair"),
        )
        op.create_index("ix_blocks_blocked_id", "blocks", ["blocked_id"])
    if "reports" not in tables:
        op.create_table(
            "reports",
            sa.Column("id", sa.Integer(), primary_key=True),
            user_column("reporter_id"),
            user_column("reported_id"),
            sa.Column("reason", sa.String(20), nullable=False),
            sa.Column("details", sa.Text(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_reports_reported_id", "reports", ["reported_id"])


def downgrade():
    op.drop_table("reports")
    op.drop_table("blocks")
    op.drop_column("users", "is_suspended")
