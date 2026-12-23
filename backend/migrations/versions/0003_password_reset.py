"""Password reset: code purpose, and a version that invalidates old logins."""
from alembic import op
import sqlalchemy as sa

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade():
    inspector = sa.inspect(op.get_bind())
    added = {
        "users": sa.Column("token_version", sa.Integer(), nullable=False, server_default="0"),
        "email_verifications": sa.Column("purpose", sa.String(10), nullable=False, server_default="verify"),
    }
    for table, column in added.items():
        if column.name not in {c["name"] for c in inspector.get_columns(table)}:
            op.add_column(table, column)


def downgrade():
    op.drop_column("email_verifications", "purpose")
    op.drop_column("users", "token_version")
