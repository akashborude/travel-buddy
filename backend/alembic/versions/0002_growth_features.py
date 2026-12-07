"""v1.2 growth features: leads, coupons, webhook events, order discount snapshot, payment provider columns.

Revision ID: 0002_growth_features
Revises: 0001

MERGE NOTE (Codex): set `down_revision` to the CURRENT head of backend/alembic/versions
(run `alembic heads`). Do not edit migrations that are already applied. Safe on a populated
PostgreSQL database: only new tables, nullable or server-defaulted columns, and an UPDATE backfill.
"""

import sqlalchemy as sa
from alembic import op

revision = "0002_growth_features"
down_revision = "0001"  # <-- set to current head
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "leads",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("phone", sa.String(15), nullable=False),
        sa.Column("source", sa.String(40), nullable=False),
        sa.Column("landing_path", sa.String(300), nullable=False),
        sa.Column("utm_source", sa.String(120), nullable=False),
        sa.Column("utm_medium", sa.String(120), nullable=False),
        sa.Column("utm_campaign", sa.String(120), nullable=False),
        sa.Column("utm_content", sa.String(120), nullable=False),
        sa.Column("visits", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("admin_note", sa.Text(), nullable=False),
        sa.Column("consent_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_leads_phone", "leads", ["phone"], unique=True)
    op.create_index("ix_leads_status", "leads", ["status"])
    op.create_index("ix_leads_created_at", "leads", ["created_at"])

    op.create_table(
        "coupons",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("code", sa.String(20), nullable=False),
        sa.Column("description", sa.String(255), nullable=False),
        sa.Column("discount_type", sa.String(10), nullable=False),
        sa.Column("discount_value", sa.Integer(), nullable=False),
        sa.Column("min_pax", sa.Integer(), nullable=False),
        sa.Column("max_pax", sa.Integer(), nullable=True),
        sa.Column("trek_id", sa.Integer(), sa.ForeignKey("treks.id", ondelete="CASCADE"), nullable=True),
        sa.Column("valid_from", sa.Date(), nullable=True),
        sa.Column("valid_until", sa.Date(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("max_uses", sa.Integer(), nullable=True),
        sa.Column("max_discount_amount", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("code", "trek_id", name="uq_coupons_code_trek"),
    )
    op.create_index("ix_coupons_code", "coupons", ["code"])
    op.create_index("ix_coupons_trek_id", "coupons", ["trek_id"])
    op.create_index("ix_coupons_is_active", "coupons", ["is_active"])
    op.create_index("ix_coupons_code_active", "coupons", ["code", "is_active"])

    op.create_table(
        "webhook_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("provider", sa.String(20), nullable=False),
        sa.Column("event_id", sa.String(120), nullable=False),
        sa.Column("received_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("processed", sa.Boolean(), nullable=False),
        sa.Column("result", sa.String(60), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.UniqueConstraint("provider", "event_id", name="uq_webhook_events_provider_event"),
    )

    with op.batch_alter_table("orders") as b:
        b.add_column(sa.Column("subtotal", sa.Integer(), server_default="0", nullable=False))
        b.add_column(sa.Column("discount_amount", sa.Integer(), server_default="0", nullable=False))
        b.add_column(sa.Column("coupon_code", sa.String(20), nullable=True))
    op.execute("UPDATE orders SET subtotal = amount")  # backfill: existing orders had no discount

    with op.batch_alter_table("order_items") as b:
        b.add_column(sa.Column("discount_amount", sa.Integer(), server_default="0", nullable=False))
        b.add_column(sa.Column("coupon_id", sa.Integer(), nullable=True))
        b.create_foreign_key("fk_order_items_coupon_id_coupons", "coupons", ["coupon_id"], ["id"], ondelete="SET NULL")
        b.create_index("ix_order_items_coupon_id", ["coupon_id"])

    with op.batch_alter_table("payments") as b:
        b.add_column(sa.Column("provider_ref", sa.String(120), server_default="", nullable=False))
        b.add_column(sa.Column("provider_status", sa.String(30), server_default="", nullable=False))
        b.add_column(sa.Column("provider_payload", sa.JSON(), nullable=True))
        b.create_index("ix_payments_provider_ref", ["provider_ref"])


def downgrade() -> None:
    with op.batch_alter_table("payments") as b:
        b.drop_index("ix_payments_provider_ref")
        b.drop_column("provider_payload")
        b.drop_column("provider_status")
        b.drop_column("provider_ref")
    with op.batch_alter_table("order_items") as b:
        b.drop_index("ix_order_items_coupon_id")
        b.drop_constraint("fk_order_items_coupon_id_coupons", type_="foreignkey")
        b.drop_column("coupon_id")
        b.drop_column("discount_amount")
    with op.batch_alter_table("orders") as b:
        b.drop_column("coupon_code")
        b.drop_column("discount_amount")
        b.drop_column("subtotal")
    op.drop_table("webhook_events")
    op.drop_index("ix_coupons_code_active", table_name="coupons")
    op.drop_index("ix_coupons_is_active", table_name="coupons")
    op.drop_index("ix_coupons_trek_id", table_name="coupons")
    op.drop_index("ix_coupons_code", table_name="coupons")
    op.drop_table("coupons")
    op.drop_index("ix_leads_created_at", table_name="leads")
    op.drop_index("ix_leads_status", table_name="leads")
    op.drop_index("ix_leads_phone", table_name="leads")
    op.drop_table("leads")
