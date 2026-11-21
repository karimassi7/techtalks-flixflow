from alembic import op


revision = "20261122_01"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
        CREATE FUNCTION forbid_status_history_change() RETURNS trigger
        LANGUAGE plpgsql
        AS $$
        BEGIN
            RAISE EXCEPTION 'status_history is append-only';
        END;
        $$
    """)
    op.execute("CREATE SEQUENCE repair_ref_seq START WITH 1 INCREMENT BY 1")
    op.execute("""
        CREATE TABLE users (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            full_name varchar(100) NOT NULL CHECK (btrim(full_name) <> ''),
            email varchar(255) NOT NULL UNIQUE,
            password_hash text NOT NULL,
            role varchar(20) NOT NULL DEFAULT 'customer'
                CHECK (role IN ('customer', 'employee', 'admin')),
            is_active boolean NOT NULL DEFAULT true,
            created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    """)
    op.execute("""
        CREATE TABLE services (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            name varchar(100) NOT NULL CHECK (btrim(name) <> ''),
            category varchar(50) NOT NULL,
            description text,
            price_type varchar(30) NOT NULL
                CHECK (price_type IN ('fixed', 'starting', 'requires_diagnosis')),
            price numeric(10,2) CHECK (price >= 0),
            is_active boolean NOT NULL DEFAULT true
        )
    """)
    op.execute("""
        CREATE TABLE repair_requests (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            reference_number varchar(30) NOT NULL UNIQUE DEFAULT
                ('FX-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('repair_ref_seq')::text, 4, '0')),
            customer_id integer NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
            service_id integer NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
            device_type varchar(50) NOT NULL CHECK (btrim(device_type) <> ''),
            device_brand varchar(100) NOT NULL CHECK (btrim(device_brand) <> ''),
            device_model varchar(100) NOT NULL CHECK (btrim(device_model) <> ''),
            problem_description text NOT NULL
                CHECK (char_length(problem_description) BETWEEN 10 AND 1000),
            current_status varchar(30) NOT NULL DEFAULT 'received'
                CHECK (current_status IN (
                    'received', 'diagnosis', 'awaiting_quote_approval', 'quotation_approved',
                    'quotation_rejected', 'repairing', 'testing', 'ready_for_pickup', 'delivered'
                )),
            status_updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
            created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    """)
    op.execute("""
        CREATE TABLE quotations (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            repair_request_id integer NOT NULL REFERENCES repair_requests(id) ON DELETE RESTRICT,
            issued_by_id integer NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
            revision_no integer NOT NULL CHECK (revision_no >= 1),
            diagnosis text NOT NULL CHECK (btrim(diagnosis) <> ''),
            amount numeric(10,2) NOT NULL CHECK (amount >= 0),
            notes text,
            decision varchar(20) NOT NULL DEFAULT 'pending'
                CHECK (decision IN ('pending', 'approved', 'rejected')),
            quotation_date timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
            decided_by_id integer REFERENCES users(id) ON DELETE RESTRICT,
            decided_at timestamptz,
            CONSTRAINT quotation_decision_consistency CHECK (
                (decision = 'pending' AND decided_by_id IS NULL AND decided_at IS NULL)
                OR (decision <> 'pending' AND decided_by_id IS NOT NULL AND decided_at IS NOT NULL)
            ),
            UNIQUE (repair_request_id, revision_no)
        )
    """)
    op.execute("""
        CREATE TABLE request_images (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            repair_request_id integer NOT NULL REFERENCES repair_requests(id) ON DELETE RESTRICT,
            image_path text NOT NULL CHECK (btrim(image_path) <> ''),
            uploaded_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    """)
    op.execute("""
        CREATE TABLE status_history (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            repair_request_id integer NOT NULL REFERENCES repair_requests(id) ON DELETE RESTRICT,
            changed_by_id integer NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
            old_status varchar(30) NOT NULL CHECK (old_status IN (
                'received', 'diagnosis', 'awaiting_quote_approval', 'quotation_approved',
                'quotation_rejected', 'repairing', 'testing', 'ready_for_pickup', 'delivered'
            )),
            new_status varchar(30) NOT NULL CHECK (new_status IN (
                'received', 'diagnosis', 'awaiting_quote_approval', 'quotation_approved',
                'quotation_rejected', 'repairing', 'testing', 'ready_for_pickup', 'delivered'
            )),
            changed_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
            remarks text,
            CHECK (old_status <> new_status)
        )
    """)
    op.execute("""
        CREATE TABLE ai_analysis (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            repair_request_id integer NOT NULL UNIQUE REFERENCES repair_requests(id) ON DELETE RESTRICT,
            suggested_category varchar(100),
            suggestion text,
            analysis_status varchar(20) NOT NULL DEFAULT 'pending'
                CHECK (analysis_status IN ('pending', 'completed', 'failed')),
            created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    """)
    op.execute("CREATE INDEX idx_quotations_request ON quotations (repair_request_id)")
    op.execute("CREATE INDEX idx_repair_requests_customer ON repair_requests (customer_id)")
    op.execute("CREATE INDEX idx_repair_requests_service ON repair_requests (service_id)")
    op.execute("CREATE INDEX idx_repair_requests_status ON repair_requests (current_status, status_updated_at)")
    op.execute("CREATE INDEX idx_request_images_request ON request_images (repair_request_id)")
    op.execute("CREATE INDEX idx_services_active ON services (is_active, category)")
    op.execute("CREATE INDEX idx_status_history_request ON status_history (repair_request_id, changed_at)")
    op.execute("""
        CREATE UNIQUE INDEX uq_quotations_one_active
        ON quotations (repair_request_id)
        WHERE decision IN ('pending', 'approved')
    """)
    op.execute("""
        CREATE TRIGGER trg_status_history_append_only
        BEFORE UPDATE OR DELETE ON status_history
        FOR EACH ROW EXECUTE FUNCTION forbid_status_history_change()
    """)


def downgrade():
    op.execute("DROP TABLE ai_analysis")
    op.execute("DROP TABLE status_history")
    op.execute("DROP TABLE request_images")
    op.execute("DROP TABLE quotations")
    op.execute("DROP TABLE repair_requests")
    op.execute("DROP TABLE services")
    op.execute("DROP TABLE users")
    op.execute("DROP SEQUENCE repair_ref_seq")
    op.execute("DROP FUNCTION forbid_status_history_change()")
