# Technical Design Document (TDD)

**TechTalks | Software Engineering Internship — November 2026**

**Document type:** Team template · **Status:** To be completed · **Version:** 1.0

> **Purpose**
> 
> 
> Describe **how** the team will implement the MVP defined in its Product Requirements Document (PRD). The TDD should make the architecture, data model, interfaces, security controls, failure handling, testing, and deployment plan understandable and reviewable **before implementation begins**.
> 

## Instructions for Teams

1. Create **one TDD per team** and collaborate on it. The team leader is responsible for submitting a coherent, internally consistent document.
2. Begin with the team’s **reviewed PRD**. Every major component, data entity, and API should support an in-scope requirement; do not introduce excluded features.
3. Use **actual design decisions**, not lists of possible technologies. Explain important choices briefly and record unresolved decisions as **TBD** with an owner.
4. Add readable **system architecture and ER diagrams** as embedded images or linked files. Diagrams must match the written design.
5. Use **synthetic sample data**. Never put passwords, access tokens, private keys, real patient records, or other sensitive personal information in this document.
6. Prefer the **simplest architecture** that can reliably deliver the MVP. Advanced infrastructure is optional and must be justified.
7. **Do not start coding** until the required documentation review has been completed and implementation is authorized.

---

## Document Control

| Field | Team response |
| --- | --- |
| Project name | FixFlow |
| Development track | Python(FastAPI) |
| Team leader | Karim ASSI |
| Team members and responsibilities | • Karim ASSI
• Jawad KOEIK
• Abbas SALEH
• Houssein SAMAHA
• Mehdi SHREIF
• Haidar DIKA |
| TDD version | 1.0 |
| Last updated | 19-11-2026 |
| PRD reference | https://app.notion.com/p/PRD_Template-99dd0a744f6c831db99981b5b352a64a?source=copy_link |
| Review status | Draft |

### Executive Technical Summary

FixFlow is a single-shop web application built on a **FastAPI** backend, a browser-based frontend, and a **PostgreSQL** database accessed through **SQLModel/SQLAlchemy**. The system exposes a REST API consumed by one client application that serves both customer and admin/employee views, differentiated by role-based permissions enforced server-side. Customer-submitted repair requests pass through diagnosis, quotation, and a fixed repair-status workflow, with every status change written to an append-only history table for traceability. A pluggable AI-analysis module calls an external AI provider to suggest a problem category for new requests; it is strictly advisory, fails gracefully, and never blocks the core workflow. File uploads (optional device photos) are stored on local/server-managed disk for the MVP, with no payment or multi-shop infrastructure, keeping the system intentionally simple.

### Requirements Traceability

| PRD ID | Requirement / workflow | Proposed component(s) | Test reference |
| --- | --- | --- | --- |
| R1 | Service catalogue management | Catalogue module (API + `services` table) | T-01 |
| R2 | Repair request submission & AI assistance | Requests module + AI-analysis service | T-02 |
| R3 | Diagnosis & quotation approval | Quotations module + state-guard logic | T-03 |
| R4 | Repair status management & tracking | Status module + `status_history` table | T-04 |
| R5 | Authentication & role-based access | Auth module (JWT) + permission middleware | T-05 |
|  |  |  |  |

---

## 1. Technology Stack

List the technologies the team intends to use. Specify versions when they affect compatibility or implementation decisions.

| Layer | Technology / version | Responsibility | Justification |
| --- | --- | --- | --- |
| Frontend / UI | React (Vite), plain REST calls via `fetch`/Axios | Customer & admin-facing interface | Lightweight SPA that any teammate can contribute to without a heavy framework; matches the browsable-catalogue + dashboard needs of the PRD |
| Backend / API | FastAPI (Python 3.11) | Business logic, validation, REST API | Matches the team’s assigned track; built-in request validation via Pydantic fits the “testable acceptance criteria” requirement well |
| Database | PostgreSQL 15 | Primary data storage | Relational integrity needed for status history, FK ownership (customer ↔ request ↔ quotation), and simple ACID transactions for approval/status rules |
| ORM / database access | SQLModel (built on SQLAlchemy 2.x) | Data access & schema definitions | Native fit with FastAPI/Pydantic, reduces duplicate model definitions |
| Authentication | JWT access tokens (via `python-jose`), password hashing via `passlib[bcrypt]` | Identity, sessions, role claims | Stateless, simple to reason about for a small single-shop app; no need for a session store] |
| File storage (if needed) | Local disk (`/uploads`) behind the API, served through an authenticated endpoint | Optional device-issue photo | No external storage budget for MVP; swappable for S3-compatible storage later (noted as a future upgrade, not MVP scope) |
| Background processing (if needed) | None (synchronous calls); reminder check run via a simple scheduled script (APScheduler) | Status-update reminders (R4) | Volume is low (one shop); a full message queue is unjustified complexity |
| Hosting / deployment | Single VM or PaaS (e.g., Render/Railway) running the FastAPI app + managed Postgres | Deployment target | Minimal ops overhead appropriate for an MVP demo |
| Testing / CI | Pytest + httpx `TestClient`; GitHub Actions for lint + test on PR | Automated verification | Standard, well-supported in the FastAPI ecosystem |

**Key alternative considered: Django + DRF was considered for its built-in admin panel (useful for seeding/managing the service catalogue), but FastAPI was chosen to match the team’s assigned track and because the async-friendly, schema-first style suits the API-first design better.**

**External dependencies:** 
One external AI API for problem-category suggestions, called once per repair-request submission; expected low request volume (one call per request) so no special rate-limit handling beyond basic retry/timeout is required for MVP.

**Track alignment:** The stack is fully Python/FastAPI: backend framework, ORM, auth, and scheduler are all Python-native, matching the declared development track.

---

## 2. System Architecture

### 2.1 Architecture Diagram — Required

**Insert or link a readable diagram here:** 

 

!image.png

### 2.2 Component Responsibilities

| Component | Responsibility | Inputs / dependencies | Outputs / connected components |
| --- | --- | --- | --- |
| Customer/Admin Web UI | Renders catalogue, forms, dashboards; calls REST API with JWT attached | User input, JWT in local storage | HTTP requests to FastAPI |
| Auth module | Registers/logs in users, issues JWTs, exposes role claims | Email/password | JWT token; used by all other modules for authorization |
| Catalogue module | CRUD for services; exposes active services to customers | Admin input (create/edit), DB | Service list for UI |
| Requests module | Creates/reads repair requests, triggers AI-analysis call | Customer input, service id, auth context | Request record; calls AI module |
| Quotations module | Records diagnosis & quotation, handles approval/rejection | Admin input, customer decision | Quotation record; gates status module |
| Status module | Enforces valid status transitions, writes history, triggers reminders | Admin/employee input, current state | Updated request + `status_history` row |
| AI-analysis module | Sends problem description to external AI API, returns suggestion or failure | Request text/images | Suggested category (advisory only) |
| PostgreSQL DB | ersists all entities and status history | Writes from all modules | Query results |
| File storage | Stores optional uploaded images | File bytes from Requests module | File path reference stored in DB |

### 2.3 Primary Request / Data Flow

Main journey: customer submits a repair request → quotation → tracked repair → pickup.

1. Customer logs in; UI sends credentials to `/auth/login`, receives a JWT.
2. Customer requests `/services` (no special role needed) and selects a service.
3. Customer submits `/repair-requests` with device details + problem description; JWT identifies the customer (ownership).
4. API validates required fields (BR-02); on success, creates the `repair_requests` row with status `Received`, then asynchronously calls the AI-analysis module (best-effort, does not block the response — BR-09).
5. Admin logs in, lists open requests via `/repair-requests?status=received` (role-restricted to employee/admin).
6. Admin records diagnosis and quotation via `/repair-requests/{id}/quotation`; this requires the request to belong to this shop and the caller to hold the employee/admin role (R5).
7. Customer approves/rejects via `/quotations/{id}/decision`; ownership of the underlying request is re-validated server-side (BR-03).
8. Once approved, admin can transition status (`Diagnosis → Repairing → Testing → Ready for Pickup → Delivered`); each transition is validated against the allowed-transition table (R4) and written to `status_history` with actor + timestamp.
9. Customer polls/visits `/repair-requests/{id}` to see current status and full history; the API denies the call if the requester is not the request’s owner (BR-03).
10. On any step, invalid input, out-of-order status change, or unauthorized access returns a structured error (see §5.2, §7).

### 2.4 Architecture Boundaries

- **In-process vs external components:** All backend modules run in a single FastAPI process (monolith) for MVP simplicity; only the AI-analysis call and file storage are external to that process.
- **State ownership:** PostgreSQL is the sole source of truth for all persisted state (users, services, requests, quotations, status history). The client holds no authoritative state beyond its JWT.
- **Assumptions:** Single shop, single currency, no concurrent multi-tenant data; the AI provider is reachable over HTTPS with a reasonable timeout (assumed ≤5s, confirmed once provider is chosen).
- **Deliberately excluded complexity:** No microservices, no message broker/queue, no caching layer, no multi-shop data partitioning — all explicitly out of PRD scope.

---

## 3. Data Model & Entity–Relationship Diagram (ERD)

### 3.1 ER Diagram — Required

!image.png

Entities and relationships to be rendered:

```
users                      	    repair_requests                                	1 : N
```

```
services	                                 repair_requests	                       1 : N
```

```
users	                                            quotations	                     1 : N
```

`epair_requests        quotations`       1 : N

`users          status_history`      1 : N

`repair_requests            status_history`      1 : N

`repair_requests         ai_analysis`     1 : 0..1

`repair_requests request_images` 1 : N

## 3.2 Entity Catalog.

| Entity / Collection | Purpose | Key Attributes | Relationships |
| --- | --- | --- | --- |
| **users** | Stores customers, employees, and admins with their roles. | id (PK), full_name, email, password_hash, role | 1:N → repair_requests (customer), 1:N → quotations (employee), 1:N → status_history (actor) |
| **services** | Stores available repair services, categories, descriptions, and pricing. | id (PK), name, category, description, price_type, price, is_active | 1:N → repair_requests |
| **repair_requests** | Stores customer repair requests, device information, and current repair status. | id (PK), reference_number, customer_id (FK), service_id (FK), device_type, device_brand, device_model, problem_description, current_status, created_at | N:1 → users, N:1 → services, 1:N → quotations, 1:N → status_history, 1:N → request_images, 1:0..1 → ai_analysis |
| **quotations** | Stores repair diagnoses, estimated prices, and customer approval or rejection. Supports revised quotations. | id (PK), repair_request_id (FK), issued_by_id (FK), diagnosis, amount, notes, revision_no, decision, quotation_date | N:1 → repair_requests, N:1 → users |
| **status_history** | Tracks repair progress and records who changed the status and when. | id (PK), repair_request_id (FK), changed_by_id (FK), old_status, new_status, changed_at, remarks | N:1 → repair_requests, N:1 → users |
| **ai_analysis** | Stores preliminary AI-generated suggestions about device problems. | id (PK), repair_request_id (FK, UNIQUE), suggested_category, suggestion, analysis_status, created_at | 0..1:1 → repair_requests |
| **request_images** | Stores references to optional images uploaded with repair requests. | id (PK), repair_request_id (FK), image_path, uploaded_at | N:1 → repair_requests |

### Relationship Rules

1. **Users → Repair Requests (1:N):** One customer can create multiple repair requests. Each request belongs to one customer.
2. **Services → Repair Requests (1:N):** One service can be selected in multiple repair requests. Each request references one service.
3. **Repair Requests → Quotations (1:N):** One request can have multiple quotation revisions. Each quotation belongs to one request.
4. **Users → Quotations (1:N):** One employee or admin can issue multiple quotations.
5. **Repair Requests → Status History (1:N):** One repair request can have multiple status changes.
6. **Users → Status History (1:N):** One employee or admin can record multiple status changes.
7. **Repair Requests → AI Analysis (1:0..1):** A request may have one AI-analysis record or none if analysis has not been performed.
8. **Repair Requests → Request Images (1:N):** One request can contain zero or multiple images.

### Database Design Notes

- **PK (Primary Key):** Uniquely identifies each record.
- **FK (Foreign Key):** Connects a record to another table.
- **1:N:** One-to-Many relationship.
- **1:0..1:** Optional One-to-One relationship.
- `email` and `reference_number` must be unique.
- The `role` field supports Customer, Employee, and Admin.
- The `current_status` stores the latest repair status, while `status_history` preserves previous changes.
- Customers must approve the latest quotation before repairs can begin.
- AI results are suggestions only and must not replace employee diagnosis.
- The backend manages basic reminders without requiring a separate reminders table.

### **3.3 Data Lifecycle**

**1. Creation**

- **Users:** Customers register through the authentication system. Admins create employee accounts.
- **Services:** Admins create and manage repair services.
- **Repair Requests:** Customers submit requests for active services only (BR-01). Each new request receives a unique reference number and an initial status of `Received`.
- **Quotations:** Authorized employees/admins create quotations after reviewing and diagnosing repair requests.
- **Status History:** The system creates a new record whenever an authorized employee/admin changes a repair status.
- **AI Analysis:** The system optionally generates AI suggestions after request submission. AI failure does not prevent request creation.
- **Request Images:** Customers may upload optional device images when submitting repair requests.

**2. Update**

- **Users:** Users can update their basic profile information. Roles are managed only by authorized admins.
- **Services:** Admins can edit service information, prices, and availability.
- **Repair Requests:** The `current_status` is updated only through the Status Module, which validates every transition (BR-07).
- **Quotations:** Customers can approve or reject their own quotations. If the repair price changes, an authorized employee creates a new quotation revision that requires fresh customer approval (BR-06).
- **Status History:** Every status change creates a new record. Existing history records cannot be modified or deleted.
- **AI Analysis:** AI suggestions remain advisory and do not automatically change diagnoses, quotations, or repair statuses.

**3. Archival / Deletion**

- No permanent deletion (**hard delete**) is supported in the MVP.
- Services can be deactivated using `is_active = false`. Deactivated services are hidden from new requests but remain connected to existing repair records.
- Repair requests, quotations, and status history are preserved for tracking and auditing.
- User account deletion is outside the MVP scope.

**4. Audit Requirements**

- Every repair status change must record `old_status`, `new_status`, `changed_by_id`, and `changed_at` in the `status_history` table (BR-07).
- Each quotation must record the issuing employee (`issued_by_id`) and its creation timestamp (`quotation_date`).
- Customer quotation decisions must record the decision (`Approved` or `Rejected`), the responsible customer (`decided_by_id`), and the decision timestamp (`decided_at`).
- Quotation revisions are preserved to maintain the approval history.
- Customers can view only their own repair requests, quotations, and status history (BR-03).

---

## 4. Database Schema & Data Integrity

### 4.1 Database Overview

FixFlow uses **PostgreSQL** as its relational database to store user accounts, repair services, repair requests, quotations, repair status history, AI suggestions, and uploaded image references.

The database contains **7 main tables**, connected through Primary Keys (PK) and Foreign Keys (FK).

The database ensures data consistency, prevents invalid relationships, and supports the complete repair workflow.

### 4.2 Database Schema

**1. users — Authentication**

Stores customer, employee, and administrator accounts.

| Attribute | Data Type | Constraints |
| --- | --- | --- |
| id | INTEGER | PK |
| full_name | VARCHAR(100) | NOT NULL |
| email | VARCHAR(255) | UNIQUE, NOT NULL |
| password_hash | TEXT | NOT NULL |
| role | VARCHAR(20) | NOT NULL, DEFAULT 'Customer' |

**2. services — Service Catalogue**

Stores the repair services available in the shop.

| Attribute | Data Type | Constraints |
| --- | --- | --- |
| id | INTEGER | PK |
| name | VARCHAR(100) | NOT NULL |
| category | VARCHAR(50) | NOT NULL |
| description | TEXT | Optional |
| price_type | VARCHAR(30) | NOT NULL |
| price | DECIMAL(10,2) | Nullable, must be ≥ 0 |
| is_active | BOOLEAN | DEFAULT TRUE |

`price_type` supports Fixed, Starting, or Requires Diagnosis.

**3. repair_requests — Repair Requests**

Stores customer repair requests and device information.

| Attribute | Data Type | Constraints |
| --- | --- | --- |
| id | INTEGER | PK |
| reference_number | VARCHAR(30) | UNIQUE, NOT NULL |
| customer_id | INTEGER | FK → users.id |
| service_id | INTEGER | FK → services.id |
| device_type | VARCHAR(50) | NOT NULL |
| device_brand | VARCHAR(100) | NOT NULL |
| device_model | VARCHAR(100) | NOT NULL |
| problem_description | TEXT | NOT NULL |
| current_status | VARCHAR(30) | DEFAULT 'Received' |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

Each repair request belongs to exactly one customer and one service.

**4. quotations — Diagnosis & Repair Price**

Stores diagnosis information, quotation amounts, and customer decisions.

| Attribute | Data Type | Constraints |
| --- | --- | --- |
| id | INTEGER | PK |
| repair_request_id | INTEGER | FK → repair_requests.id |
| issued_by_id | INTEGER | FK → users.id |
| diagnosis | TEXT | NOT NULL |
| amount | DECIMAL(10,2) | NOT NULL, ≥ 0 |
| notes | TEXT | Optional |
| revision_no | INTEGER | NOT NULL, ≥ 1 |
| decision | VARCHAR(20) | DEFAULT 'Pending' |
| quotation_date | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |
| decided_by_id | INTEGER | FK → users.id, nullable |
| decided_at | TIMESTAMP | Nullable |

Possible decisions: Pending, Approved, Rejected.

A repair request may have multiple quotation revisions. Each revision must be reviewed by the customer.

**5. status_history — Repair Tracking**

Records every change in a repair request's status.

| Attribute | Data Type | Constraints |
| --- | --- | --- |
| id | INTEGER | PK |
| repair_request_id | INTEGER | FK → repair_requests.id |
| changed_by_id | INTEGER | FK → users.id |
| old_status | VARCHAR(30) | NOT NULL |
| new_status | VARCHAR(30) | NOT NULL |
| changed_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |
| remarks | TEXT | Optional |

Each history record identifies the responsible employee/admin and records when the status changed.

**6. ai_analysis — AI Suggestions**

Stores preliminary AI-generated suggestions about reported device problems.

| Attribute | Data Type | Constraints |
| --- | --- | --- |
| id | INTEGER | PK |
| repair_request_id | INTEGER | FK, UNIQUE |
| suggested_category | VARCHAR(100) | Optional |
| suggestion | TEXT | Optional |
| analysis_status | VARCHAR(20) | NOT NULL |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

One repair request can have zero or one AI-analysis record. AI suggestions are advisory and do not replace human diagnosis.

**7. request_images — Device Images**

Stores references to optional device images uploaded by customers.

| Attribute | Data Type | Constraints |
| --- | --- | --- |
| id | INTEGER | PK |
| repair_request_id | INTEGER | FK → repair_requests.id |
| image_path | TEXT | NOT NULL |
| uploaded_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

One repair request may contain multiple images.

### 4.3 Data Integrity Rules

**1. Primary Key Integrity**

- Every table has a unique Primary Key (`id`).
- Primary Keys cannot contain NULL values.
- Each record must be uniquely identifiable.

**2. Foreign Key Integrity**

- Each repair request must reference an existing customer and service.
- Quotations, status history, AI analysis, and images must reference existing repair requests.
- Foreign Keys prevent orphan records.
- Database relationships use `ON DELETE RESTRICT` to preserve historical data.

**3. Unique Constraints**

- `users.email` must be unique.
- `repair_requests.reference_number` must be unique.
- `ai_analysis.repair_request_id` must be unique to ensure at most one AI record per request.
- The combination (`repair_request_id`, `revision_no`) must be unique in quotations.

**4. Validation Constraints**

- Required fields cannot be NULL or empty.
- Prices and quotation amounts cannot be negative.
- Only allowed user roles are accepted: Customer, Employee, Admin.
- Quotations must use valid decision values: Pending, Approved, Rejected.
- Repair requests can only be created for active services (BR-01).
- Customer ownership is validated before accessing repair records (BR-03).

**5. Repair Status Integrity**

Repair statuses follow the defined workflow:

Received → Diagnosis → Repairing → Testing → Ready for Pickup → Delivered

- Only authorized employees/admins may change statuses (BR-04).
- Invalid status transitions are rejected.
- Repairing cannot begin without customer approval of the latest quotation (BR-05).
- Every status change creates a new `status_history` record (BR-07).
- Status changes and history insertion must occur within the same database transaction.

**6. Quotation Integrity**

- Only authorized staff can issue quotations.
- Customers can approve or reject only quotations linked to their own requests.
- A quotation decision records `decided_by_id` and `decided_at`.
- A revised quotation creates a new record instead of overwriting the previous quotation.
- Repairs require approval of the latest quotation revision (BR-06).

**7. AI Data Integrity**

- AI suggestions are stored separately from employee diagnoses.
- AI-generated results cannot automatically approve quotations or modify repair statuses.
- If the AI service fails, the repair request remains saved and employees can continue manually (BR-08, BR-09).

### 4.4 Data Security & Consistency

- Passwords are stored as secure hashes, never plaintext.
- FastAPI validates JWT authentication and user permissions before protected operations.
- PostgreSQL constraints ensure valid relationships, uniqueness, and acceptable data values.
- Database transactions prevent partial updates when recording repair status changes.
- `status_history` records are append-only to preserve the audit trail.
- No hard deletion is supported in the MVP.
- Sensitive database operations are performed by the backend, never directly by the frontend.

---

## 5. API & Interface Design

Document only operations required by the MVP. If your application uses **server actions**, **GraphQL**, or another interface style, use equivalent contracts instead of inventing REST endpoints.

### 5.1 Endpoint / Operation Overview

| ID | Method | Path / operation | Required role | Purpose | PRD reference |
| --- | --- | --- | --- | --- | --- |
| API-01 | POST | /auth/register | Public | Create a customer account | R5 |
| API-02 | POST | /auth/login | Public | Authenticate, issue JWT | R5 |
| API-03 | GET | /services | Public/Customer | List active services | R1 |
| API-04 | POST | /services | Admin | Create a service | R1 |
| API-05 | PATCH | /services/{id} | Admin | Edit/activate/deactivate a service | R1 |
| API-06 | POST | /repair-requests | Customer | Submit a repair request (+ triggers AI module) | R2 |
| API-07 | GET | /repair-requests/{id} | Customer (owner) / Employee / Admin | View request + status history | R3, R4, R5 |
| API-08 | GET | /repair-requests | Employee / Admin | List/filter requests for triage | R3, R4 |
| API-09 | POST | /repair-requests/{id}/quotation | Employee / Admin | Record diagnosis & issue quotation | R3 |
| API-10 | POST | /quotations/{id}/decision | Customer (owner) | Approve or reject a quotation | R3 |
| API-11 | PATCH | /repair-requests/{id}/status | Employee / Admin | Advance repair status | R4 |

### 5.2 Detailed Contract — Duplicate for 2–3 Critical Operations

### API-06 — Create Repair Request

**Method / Route:** `POST /api/v1/repair-requests`

**Purpose:** Allow an authenticated customer to submit a repair request, automatically associate it with their account and selected service, generate a unique request reference, and trigger AI-assisted analysis of the reported problem.

**Authentication and Authorization:**

- Requires a valid Customer JWT.
- The backend extracts `customer_id` from the authenticated user's token.
- The customer account must exist and be active.
- Customers cannot submit requests on behalf of other customers.
- `customer_id` must never be accepted from the request body.

**Request Parameters / Body:**

Content-Type: `multipart/form-data`

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| service_id | UUID | Yes | Selected repair service ID |
| device_type | String | Yes | Smartphone, Laptop, or Other |
| brand | String | Yes | Device brand |
| model | String | Yes | Device model |
| problem_description | String | Yes | Description of the problem (10–1000 characters) |
| image | File | No | Optional JPG, PNG, or WebP image (maximum 5 MB) |

**Expected System Workflow:**

1. Authenticate the customer and retrieve their ID from the JWT.
2. Verify that the customer account exists and is active.
3. Check that the selected service exists and is active.
4. Validate the submitted device information and problem description.
5. Automatically generate a unique repair request ID and reference number.
6. Save the repair request in the database, linked to the authenticated customer and selected service.
7. Set the initial repair status to `received` and AI analysis status to `pending`.
8. Build an AI prompt using the selected service, device type, brand, model, and problem description.
9. Send the generated prompt to the configured AI provider asynchronously.
10. Save the AI-generated analysis when available. If AI fails, keep the repair request saved and allow staff to review it manually.

**AI Analysis Expected Output:**

- Suggested problem category.
- Summary of the reported issue.
- Possible causes.
- Suggested checks for the repair technician.

AI results are preliminary suggestions and must be reviewed by shop staff. AI must not determine the final diagnosis or repair price.

**Success Response:** `201 Created`

```
{
  "success": true,
  "data": {
    "id": "uuid",
    "reference_number": "FX-2026-0001",
    "service_id": "service-uuid",
    "current_status": "received",
    "ai_analysis_status": "pending"
  }
}
```

**Failure Responses:**

| Status Code | Condition |
| --- | --- |
| 400 | Invalid request data |
| 401 | Missing or invalid authentication token |
| 403 | User is not an authorized customer or account is disabled |
| 404 | Selected service does not exist |
| 409 | Selected service is inactive |
| 413 | Uploaded image exceeds 5 MB |
| 415 | Unsupported image format |
| 422 | Missing or invalid required fields |

**Data Changes / Side Effects:**

- Insert a new row into `repair_requests`.
- Automatically associate it with `customer_id` from the JWT and the validated `service_id`.
- Generate a unique request ID and reference number.
- Save optional image information in `request_images`.
- Trigger asynchronous AI analysis.
- Save the AI results and update `ai_analysis_status` to `completed` or `failed`.

**Idempotency / Concurrency Behavior:**

- Each successful submission creates a new repair request.
- Disable the submit button while the request is being processed to reduce accidental duplicates.
- A duplicate-submission check may warn customers when a similar request is submitted within a short period.
- AI failure must never roll back or delete a successfully created repair request.

### API-09 — Record Diagnosis & Issue Quotation

**Method / Route:** `POST /api/v1/repair-requests/{id}/quotation`

**Purpose:** Allow an authorized admin or employee to review a repair request, record the device diagnosis, and issue a quotation for customer approval.

**Authentication and Authorization:**

- Requires a valid Admin or Employee JWT.
- Customers are not allowed to issue quotations.
- The repair request must exist.
- The request must not be delivered, rejected, or cancelled.

**Request Parameters / Body:**

Content-Type: `application/json`

```
{
  "diagnosis": "The screen is cracked and the touch functionality is not working.",
  "estimated_cost": 45.00,
  "notes": "Screen replacement is required."
}
```

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| diagnosis | String | Yes | Technician's diagnosis of the reported problem |
| estimated_cost | Decimal | Yes | Estimated repair cost (must be greater than or equal to zero) |
| notes | String | No | Additional quotation details or comments |

**Expected System Workflow:**

1. Authenticate the admin or employee.
2. Check whether the repair request exists and can receive a quotation.
3. Retrieve the repair request and its associated device and customer information.
4. Allow the employee to review the submitted problem and any available AI suggestions.
5. Record the technician's diagnosis.
6. Create a quotation containing the estimated cost and notes.
7. Set the quotation decision to `pending`.
8. Update the repair request status to `awaiting_quote_approval`.
9. Save the quotation, diagnosis, and status history in the database.
10. Make the quotation available to the customer for approval or rejection.

**Success Response:** `201 Created`

```
{
  "success": true,
  "data": {
    "quotation_id": "quotation-uuid",
    "repair_request_id": "request-uuid",
    "diagnosis": "Cracked screen; touch functionality not working.",
    "estimated_cost": 45.00,
    "decision": "pending",
    "current_status": "awaiting_quote_approval"
  }
}
```

**Failure Responses:**

| Status Code | Condition |
| --- | --- |
| 400 | Invalid quotation data or request cannot receive a quotation |
| 401 | Missing or invalid authentication token |
| 403 | Caller is a customer or lacks the required permission |
| 404 | Repair request not found |
| 409 | An active pending or approved quotation already exists |
| 422 | Missing or invalid required fields |

**Data Changes / Side Effects:**

- Update the repair request with the recorded diagnosis.
- Insert a new row into `quotations` with `decision = pending`.
- Record the employee/admin who created the quotation.
- Update `repair_requests.current_status` to `awaiting_quote_approval`.
- Insert a status history record containing the previous status, new status, responsible employee, and timestamp.
- Preserve previous quotations for historical reference.

**Idempotency / Concurrency Behavior:**

- Each successful request creates a new quotation.
- Multiple active quotations must not be created for the same repair request.
- Concurrent quotation submissions must be handled safely through database transactions and appropriate constraints.
- A new quotation can be issued after a previous quotation has been rejected. A revision of an approved quotation must follow a separate revision process and require new customer approval.

---

---

## 6. Authentication, Authorization & Privacy

### 6.1 User Roles

| Role | Responsibilities | Allowed resources | Restricted actions |
| --- | --- | --- | --- |
| Guest | Browse public catalogue | GET /services | Everything requiring an account |
| Customer | Submit requests, approve quotations, track own devices | Own repair_requests, own quotations, catalogue | Other customers’ data; any admin/employee endpoint |
| Admin | Full operational control, including catalogue management | Everything employees can access + services CRUD | N/A (highest role for MVP) |

### 6.2 Permission Matrix

| Action | Guest | customer | x | admin |
| --- | --- | --- | --- | --- |
| View active services | Yes | Yes | x | Yes |
| Create/edit services | No | No | x | Yes |
| Submit a repair request | No | Yes (own) | x | No |
| View a repair request | No | Yes (own only) | x | Yes (all) |
| Issue a quotation | No | No | x | Yes |
| Approve/reject a quotation | No | Yes (own only) | x | No |
| Update repair status | No | No | x | Yes |

### **6.3 Security Controls**

FixFlow will apply the following security measures:

- **Authentication:** Email/password login using short-lived JWT tokens (2-hour expiry).
- **Authorization:** Role-based permissions for Customers, Employees, and Admins, with server-side ownership checks.
- **Input Validation:** Pydantic validation for request data and file uploads.
- **Data Protection:** Collect only necessary customer and device information and use HTTPS.
- **Secrets Management:** Store database credentials, JWT secrets, and AI API keys in environment variables.
- **File Upload Security:** Allow only JPG, PNG, and WebP images up to 5 MB, with authenticated access.
- **Abuse Prevention:** Apply login rate limiting and duplicate-submission checks.
- **Data Retention:** Keep repair history for traceability; account deletion is outside the MVP scope.

**Sensitive Data:** Customer name, email, device information, and problem description. No payment details or national identification documents are collected.

**Primary Security Risk:** Unauthorized access to another customer's repair requests or quotations (BOLA). The backend will verify record ownership on every protected operation and reject unauthorized access attempts.

---

## 7. Business Rules & Workflow

### 7.1 Business Rules

| Rule / Scenario | Expected Behavior | Enforcement | User-Facing Feedback |
| --- | --- | --- | --- |
| Repair starts before quotation approval (BR-05) | Starting the repair is blocked. | Backend checks whether the quotation is approved before allowing the transition. | "This repair cannot start until the quotation is approved." |
| Invalid or incomplete request submission (BR-02) | Request is rejected and no database record is created. | Pydantic schema validation. | "Please complete all required fields." |
| Unauthorized access to another customer's request (BR-03) | Access is denied without revealing the record's existence. | Ownership checks in every request-related endpoint. | Generic "Not found" response. |
| AI service unavailable (BR-09) | Repair request is still saved and can be processed manually. | AI processing is isolated from the main request transaction. | Customer sees successful submission; staff sees "AI suggestion unavailable." |

### 7.2 State Transitions

| Current State | Allowed Action | Next State | Authorized Role |
| --- | --- | --- | --- |
| received | Start device diagnosis | diagnosis | Employee/Admin |
| diagnosis | Record diagnosis and issue quotation | awaiting_quote_approval | Employee/Admin |
| awaiting_quote_approval | Customer approves quotation | quotation_approved | Customer (own request only) |
| awaiting_quote_approval | Customer rejects quotation | quotation_rejected | Customer (own request only) |
| quotation_rejected | Issue a revised quotation | awaiting_quote_approval | Employee/Admin |
| quotation_approved | Start repair | repairing | Employee/Admin |
| repairing | Complete repair work | testing | Employee/Admin |
| testing | Pass final tests | ready_for_pickup | Employee/Admin |
| ready_for_pickup | Confirm device collection | delivered | Employee/Admin |

**Forbidden transitions:**

- Skipping stages (e.g., `received → repairing`).
- Starting repair without an approved quotation.
- Changing a request after it reaches `delivered`.
- Customers changing operational repair statuses.
- Employees or admins approving quotations on behalf of customers.

**Audit Trail:**

Every repair status transition must create a `status_history` record containing:

- `previous_status`
- `new_status`
- `changed_by`
- `changed_at`

Quotation decisions must also record the decision, `decided_at`, and the customer who made the decision.

---

## 8. Testing & Quality Strategy

Tests must trace back to the approved PRD and technical risks. Each test must have a clearly defined expected result.

### 8.1 Test Matrix

| Test ID | PRD ID / Technical Risk | Test Level | Steps / Sample Data | Expected Result |
| --- | --- | --- | --- | --- |
| T-01 | R1 | Unit | Create a service, deactivate it, and call `GET /api/v1/services`. | Deactivated service does not appear in the results. |
| T-02 | R2 / BR-02 | Integration | Submit a repair request without `problem_description`. | `422` validation error; no database record created. |
| T-03 | Main User Journey | End-to-end | Complete the flow: submit → diagnosis → quotation → approval → repair → testing → pickup → delivered. | All steps succeed in order; final status is `delivered`; seven status transitions are recorded. |
| T-04 | R3 / BR-05 | Integration | Attempt to change status to `repairing` while quotation is still pending. | `409 INVALID_TRANSITION`; status remains unchanged; no history entry is created. |
| T-05 | R5 / BR-03 | Integration | Customer B attempts to access Customer A's repair request. | `404 Not Found`; no customer data is exposed. |
| T-06 | BR-09 | Integration | Simulate an AI provider timeout during request analysis. | Request remains saved; AI analysis becomes `failed`; staff can process the request manually. |

### 8.2 Minimum Test Coverage by Concern

- **Unit Tests:** Test allowed status transitions, service validation, quotation price validation, and business rules.
- **Integration Tests:** Test database operations, repair request creation, quotation approval, status updates, and JWT role/ownership checks.
- **End-to-End Test:** Execute the complete repair workflow from customer submission to device delivery using a test database.
- **Negative / Failure Tests:** Test invalid requests, unauthorized access, invalid status transitions, and AI service failures.
- **Manual Checks:** Test the repair request form and admin dashboard on desktop and mobile screen sizes.

### 8.3 Primary MVP Acceptance Test

This test verifies that the complete FixFlow repair workflow works correctly.

**Setup:**

Prepare a test database containing:

- One active repair service.
- Customer A.
- Customer B.
- One authorized admin or employee account.

**Steps:**

1. Customer A submits a repair request using `POST /api/v1/repair-requests`.
2. Employee updates the request status to `diagnosis`.
3. Employee records the diagnosis and issues a quotation using `POST /api/v1/repair-requests/{id}/quotation`.
4. Customer A approves the quotation using `POST /api/v1/quotations/{id}/decision`.
5. Employee updates the repair status through `repairing`, `testing`, `ready_for_pickup`, and `delivered`.
6. After delivery, Customer B attempts to access Customer A's request using `GET /api/v1/repair-requests/{id}`.

**Expected Results:**

- Customer A's repair request is successfully created and linked to the correct customer and service.
- The quotation is saved and made available to Customer A.
- The quotation decision is recorded as `approved`.
- The repair reaches its final status: `delivered`.
- Seven status transitions are recorded correctly in `status_history`, each with the responsible user and timestamp.
- Customer B receives a `404 Not Found` response and cannot access Customer A's information.

**Pass / Fail Rule:**

The acceptance test passes only when all six steps produce the expected HTTP responses and database changes, with no unauthorized access or invalid status transitions.

**Recovery Test:**

Create a separate repair request, issue a quotation, and leave it pending.

Attempt to update its status to `repairing` without customer approval.

**Expected Result:** The system returns `409 INVALID_TRANSITION`, keeps the current status unchanged, and does not create a status history entry.

---

## 9. Development Workflow & Deployment

### 9.1 Repository and Collaboration

- **Repository:** A single GitHub repository named `fixflow`, containing separate `frontend/` and `backend/` directories. This monorepo approach simplifies collaboration and project management for the MVP.
- **Repository Owner:** Karim Assi.
- **Default Branch:** `main`, protected against direct pushes.
- **Feature Branches:** Developers create separate branches named `feature/<short-description>` for new functionality.
- **Pull Request Review:** At least one teammate must review and approve each Pull Request before merging. All required CI checks must pass.
- **Code Standards:**
    - Backend: `black` for formatting and `ruff` for linting.
    - Frontend: ESLint and Prettier for code quality and formatting.
    - Python uses `snake_case`; JavaScript uses `camelCase`.
- **Issue / Task Tracking:** Jira will be used to assign tasks, track progress, and manage development activities.

### 9.2 Environments & Configuration

| Environment | Purpose | Hosting / Runtime | Data Policy |
| --- | --- | --- | --- |
| Local | Developer implementation and testing | Local React, FastAPI, and PostgreSQL using Docker | Synthetic data |
| Demo / Staging | Project demonstration and review | Render or Railway (TBD) | Synthetic data |
| Production | Not planned for the MVP | Not applicable | Not applicable |

**Required Environment Variables (names only):**

- `DATABASE_URL`
- `JWT_SECRET`
- `AI_API_KEY`
- `AI_API_URL`
- `UPLOADS_DIR`

Environment-specific values must be stored securely and never committed to GitHub. A `.env.example` file will document the required variables without containing real credentials.

**Database Migrations and Initialization:**

Alembic will manage database schema migrations. Migration files will be version-controlled in the repository. Developers must be able to initialize a fresh database by running:

```
alembic upgrade head
```

Migrations will be tested against a temporary PostgreSQL database in CI before deployment.

**Seed Data:**

A `seed.py` script will insert sample repair services and other necessary demonstration data. An admin account will be created through a secure setup command or environment-based configuration. Default passwords and credentials must not be hardcoded or committed to the repository.

### 9.3 Build, Release & CI/CD

- **Continuous Integration:** GitHub Actions will run automated checks on every Pull Request.
- **Backend Checks:** Ruff linting, Black formatting checks, and Pytest.
- **Frontend Checks:** ESLint, build verification, and applicable tests.
- **Database Checks:** Validate Alembic migrations against a fresh test database.
- **Deployment:** Merging approved changes into `main` triggers deployment to the demo/staging environment.
- **Verification:** Essential API tests and the main repair workflow will be checked after deployment.

### 9.4 Logging, Monitoring & Recovery

- **Logging:** Application logs will capture API errors, request failures, and AI integration failures.
- **Data Privacy:** Logs must not expose passwords, JWT tokens, API keys, or full customer problem descriptions.
- **Monitoring:** The hosting platform's available logging and monitoring tools will be used for the MVP.
- **Rollback:** The previous successful application build or deployment will be retained to allow rollback if a deployment fails.
- **Database Recovery:** Regular database backups will be maintained where supported. Failed migrations must be reviewed and corrected manually rather than automatically applying destructive changes.

### 9.5 Hosting Limits & Costs

The MVP will target a free or low-cost hosting plan where available. Since FixFlow is designed for one repair shop with relatively low expected traffic, a basic hosting configuration should be sufficient initially. Actual provider limits and costs will be evaluated before deployment.

Frontend, backend, and PostgreSQL hosting must be configured separately or through a suitable combined hosting solution. Uploaded images must use persistent storage rather than relying on temporary application files.

---

## 10. Technical Risks & Design Decisions

### 10.1 Risk Register

| Risk | Impact | Design decision / Mitigation |
| --- | --- | --- |
| AI service unavailable | AI analysis cannot be generated. | Run AI analysis asynchronously; allow manual processing. |
| Unauthorized data access | Customer privacy violation. | Enforce JWT authentication and ownership checks. |
| Invalid repair status | Incorrect repair workflow. | Validate every status transition in FastAPI. |
| Duplicate requests | Multiple records for one submission. | Disable repeated submissions and implement duplicate detection. |
| Database failure | Requests cannot be saved or retrieved. | Use transactions, backups, and database recovery procedures. |
| Concurrent status updates | Incorrect or overwritten repair status. | Use database transactions and concurrency checks. |

---

## 11. Implementation Readiness & Milestones

These are **planning milestones**, not assigned submission deadlines.

| Milestone | Deliverable | Completion condition |
| --- | --- | --- |
| M1 — Architecture baseline | Stack selection, system diagram, repo decision | All major components and data flows defined; diagram committed |
| M2 — Data and contracts | ERD, schema, core API contracts | Main PRD workflow (submission → delivery) fully supported end-to-end on paper |
| M3 — Security and quality | Roles, key edge cases, test matrix implemented | T-01 through T-05 passing against a seeded test DB |
| M4 — Development readiness | Deployment plan, reviewed TDD | No blocking design questions remain; demo environment reachable |

**Expected first implementation slice:** Service catalogue (R1) end-to-end — admin creates/edits a service via the API and database, customer views it in the UI — since it exercises the full stack (UI → API → DB) with the least workflow complexity, before building the request/quotation/status chain on top of it.

**Known blockers:** AI provider not yet selected (see §10.3); otherwise none.

---

## 12. Final Review Checklist

### Product Alignment

- [ ]  The TDD references the **correct, reviewed PRD version**.
- [ ]  Each major technical element supports an in-scope PRD requirement.
- [ ]  Excluded product features have not been reintroduced.

### Design Completeness

- [ ]  The chosen stack is documented and justified for the development track.
- [ ]  The **system architecture diagram** is readable and matches the described components.
- [ ]  The **ER diagram** includes entities, keys, relationships, and cardinalities.
- [ ]  Core tables / collections include fields, data types, constraints, and relationships.
- [ ]  Critical transactions, concurrency issues, and duplicate requests are addressed.
- [ ]  Main API endpoints / interface contracts specify inputs, outputs, errors, and permissions.

### Security, Testing & Operations

- [ ]  Authentication, authorization, and data-minimization decisions are documented.
- [ ]  Relevant business rules, state transitions, and failure cases are specified.
- [ ]  The test matrix covers the main PRD workflow and at least two negative scenarios.
- [ ]  Development workflow and deployment steps are practical and reproducible.
- [ ]  No credentials, secrets, or real sensitive records appear in this document.
- [ ]  Major risks, trade-offs, and unresolved decisions are visible.

### Team Review

| Reviewer / team member | Responsibility | Review notes | Date |
| --- | --- | --- | --- |
| [Name] | [Role] | [Notes / approved] | [YYYY-MM-DD] |
| [Name] | [Role] | [Notes / approved] | [YYYY-MM-DD] |

**Final team status:** Draft / Ready for Review / Changes Requested / Approved

**Version submitted:** [Version]

**Outstanding blockers:** [None or list]

---

**Document principle:** Design the simplest system that **reliably satisfies the approved PRD**. Clear diagrams, defensible decisions, explicit data constraints, and repeatable tests matter more than using advanced technology.