"""Enforce one global coupon per code on SQLite and PostgreSQL."""
import sqlalchemy as sa
from alembic import op

revision = "0003_global_coupon_unique"
down_revision = "0002_growth_features"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index("uq_coupons_global_code", "coupons", ["code"], unique=True,
                    sqlite_where=sa.text("trek_id IS NULL"), postgresql_where=sa.text("trek_id IS NULL"))


def downgrade() -> None:
    op.drop_index("uq_coupons_global_code", table_name="coupons")
