from alembic import op

revision = "20261126_02"
down_revision = "20261122_01"
branch_labels = None
depends_on = None

_ALLOWED_STATUSES = (
    "'received', 'diagnosis', 'awaiting_quote_approval', 'quotation_approved', "
    "'quotation_rejected', 'repairing', 'testing', 'ready_for_pickup', 'delivered'"
)


def upgrade():
    """Allow admins to post arbitrary, free-text repair statuses."""
    op.execute(
        "ALTER TABLE repair_requests "
        "DROP CONSTRAINT IF EXISTS repair_requests_current_status_check"
    )
    op.execute(
        "ALTER TABLE status_history "
        "DROP CONSTRAINT IF EXISTS status_history_old_status_check"
    )
    op.execute(
        "ALTER TABLE status_history "
        "DROP CONSTRAINT IF EXISTS status_history_new_status_check"
    )
    op.execute(
        "ALTER TABLE status_history DROP CONSTRAINT IF EXISTS status_history_check"
    )
    op.execute(
        "ALTER TABLE repair_requests ALTER COLUMN current_status TYPE varchar(100)"
    )
    op.execute("ALTER TABLE status_history ALTER COLUMN old_status TYPE varchar(100)")
    op.execute("ALTER TABLE status_history ALTER COLUMN new_status TYPE varchar(100)")


def downgrade():
    """Restore the original fixed whitelist (free-text values become 'received')."""
    op.execute(
        f"UPDATE repair_requests SET current_status = 'received' "
        f"WHERE current_status NOT IN ({_ALLOWED_STATUSES})"
    )
    # status_history is append-only in the initial schema.  Temporarily disable
    # that trigger so values can be made valid before the original checks return.
    op.execute(
        "ALTER TABLE status_history " "DISABLE TRIGGER trg_status_history_append_only"
    )
    op.execute(
        f"UPDATE status_history SET new_status = 'received' "
        f"WHERE new_status NOT IN ({_ALLOWED_STATUSES})"
    )
    op.execute(
        f"UPDATE status_history SET old_status = "
        "CASE WHEN new_status = 'received' THEN 'diagnosis' ELSE 'received' END "
        f"WHERE old_status NOT IN ({_ALLOWED_STATUSES}) OR old_status = new_status"
    )
    op.execute(
        "ALTER TABLE status_history " "ENABLE TRIGGER trg_status_history_append_only"
    )
    op.execute(
        "ALTER TABLE repair_requests ALTER COLUMN current_status TYPE varchar(30)"
    )
    op.execute("ALTER TABLE status_history ALTER COLUMN old_status TYPE varchar(30)")
    op.execute("ALTER TABLE status_history ALTER COLUMN new_status TYPE varchar(30)")
    op.execute(
        f"ALTER TABLE repair_requests ADD CONSTRAINT "
        f"repair_requests_current_status_check CHECK (current_status IN ({_ALLOWED_STATUSES}))"
    )
    op.execute(
        f"ALTER TABLE status_history ADD CONSTRAINT status_history_old_status_check "
        f"CHECK (old_status IN ({_ALLOWED_STATUSES}))"
    )
    op.execute(
        f"ALTER TABLE status_history ADD CONSTRAINT status_history_new_status_check "
        f"CHECK (new_status IN ({_ALLOWED_STATUSES}))"
    )
    op.execute(
        "ALTER TABLE status_history ADD CONSTRAINT status_history_check "
        "CHECK (old_status <> new_status)"
    )
