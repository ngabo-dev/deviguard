"""Store owner contact details on devices, not owner accounts."""

from alembic import op
import sqlalchemy as sa

revision = "0003_staff_registered_owners"
down_revision = "0002_system_roles"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("devices") as batch_op:
        batch_op.alter_column(
            "owner_id",
            existing_type=sa.String(length=36),
            nullable=True,
        )
        batch_op.add_column(sa.Column("owner_name", sa.String(length=160), nullable=True))
        batch_op.add_column(sa.Column("owner_phone", sa.String(length=32), nullable=True))


def downgrade() -> None:
    has_staff_registered_devices = op.get_bind().execute(
        sa.text("SELECT 1 FROM devices WHERE owner_id IS NULL LIMIT 1")
    ).first()
    if has_staff_registered_devices:
        raise RuntimeError("Cannot downgrade while devices are registered without owner accounts.")
    with op.batch_alter_table("devices") as batch_op:
        batch_op.drop_column("owner_phone")
        batch_op.drop_column("owner_name")
        batch_op.alter_column(
            "owner_id",
            existing_type=sa.String(length=36),
            nullable=False,
        )
