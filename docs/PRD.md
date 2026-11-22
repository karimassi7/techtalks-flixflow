# PRD_Template

# Product Requirements Document (PRD)

**TechTalks | Software Engineering Internship — November 2026**

**Document type:** Team template · **Status:** To be completed · **Version:** 1.1

> **Purpose**
> 
> 
> Define **what** the Minimum Viable Product (MVP) must deliver, **who** it serves, and **how its success will be verified**. This document describes product requirements, not the technical implementation.
> 

## Instructions for Teams

1. Create **one shared PRD per team**. The team leader coordinates the final version; all members should contribute.
2. Complete **Problem Discovery & Market Validation** before writing the PRD. Base every important decision on your findings. When something remains uncertain, state **Not yet validated**.
3. Keep the MVP focused on **one complete end-to-end user journey** and **three to five essential requirements**.
4. Be precise and testable. Avoid statements such as “user-friendly,” “works perfectly,” or “secure” without observable acceptance criteria.
5. **Do not include** technology-stack choices, architecture diagrams, ER diagrams, database schemas, or API specifications. Those belong in the subsequent Technical Design Document (TDD).
6. Do **not start coding** before the required documentation reviews and approval to begin implementation.

---

## Document Control

| Field | Team response |
| --- | --- |
| Project name | FixFlow |
| Development track | python(fast api) |
| Team leader | karim assi |
| Team members | • Karim Assi
• Jawad Koeik
• Abbas Saleh
• Houssein Samaha
• Mehdi Shreif
• Haidar Dika |
| PRD version | 1.0 |
| Last updated | 19-11-2026 |
| Discovery & Validation document | https://app.notion.com/p/Approved-Project-Discovery-Validation-Template-e1ad0a744f6c8313ad1c815a6c1ba6b2?source=copy_link |
| Review status | Approved |

> **Executive summary (2–3 sentences):** FixFlow addresses the communication and management challenges faced by electronics repair shops, where owners and employees often struggle to organize repair requests and respond to frequent customer inquiries, while customers lack visibility into their device's repair progress. The MVP provides a centralized platform for managing services, repair requests, quotations, and status tracking, with AI-assisted issue analysis to help staff review and categorize reported problems.
> 

---

## 1. Problem & Target Users

### 1.1 Problem Statement

[Electronics repair shop owners and employees often struggle to manage repair requests and respond to customer inquiries, especially when several devices are being repaired at the same time. Customers also face uncertainty because they cannot easily find out the current status of their devices or when they will be ready for pickup. Communication between repair shops and customers is often not well organized, making it difficult for customers to receive clear and timely updates about their devices. This can lead to communication gaps, wasted time, increased workload for staff, and an inconvenient experience for customers.]

### 1.2 Primary User

- **Primary user / role:** Electronics repair shop owner or staff member responsible for managing repair requests.
- **Relevant context:** They use the platform during daily shop operations to manage incoming repair requests, record device information, communicate repair updates, prepare quotations, and track devices through the repair process.
- **Primary need:**  centralized and organized way to manage repair requests and keep customers informed about their devices' repair status, reducing manual work and communication difficulties.

**Secondary users (only if necessary):** 
• **Customers:** Submit repair requests, view quotations, approve or reject repair costs, and track the status of their devices.

### 1.3 Evidence From Discovery

Summarize **two to three concrete findings** from user interviews, observation, or competitor research. Do not include names or personal contact details.

| Finding | Evidence or source | Implication for the MVP |
| --- | --- | --- |
| There is a lack of proper communication between customers and the shop, which leads to misunderstandings and problems. As a result, customers visit the stores for nothing | princetel_hamra location | Prioritize customer repair tracking, clear status updates, and a centralized repair management system. |
| Customers have to call the shop to find out the prices of services, which can be inconvenient and time-consuming. Sometimes, customers also waste employees' time. | employee at amhaz cell | Display the services and their prices online, allow customers to submit service requests, and let the shop review and approve them. This makes the process easier and more efficient for both the shop and the customers. |
| When we thought outside the box and asked them about AI-generated solutions that could help them, they said they had never seen anything like that before, but they believed it could be very efficient. | several employees in different shops | Ai generated helps customers and employees(we will discus later. |

---

## 2. MVP Goal & Product Outcome

### 2.1 One-Sentence Goal

> Our MVP enables **electronics repair shop owners and staff** to publish their repair services, receive and manage customer service requests, and track repairs from submission to delivery through one centralized platform, without relying on manual tracking and disorganized communication with customers.
> 

### 2.2 Expected User Outcome

At the end of the workflow, customers can easily explore available repair services and their prices, submit service requests, receive quotations, approve or reject them, and follow the progress of their devices until they are ready for pickup. Repair shop owners and staff can manage incoming requests, organize repair operations, provide quotations, and keep customers informed throughout the process, resulting in a smoother and more organized repair experience for both sides.

### 2.3 Success Indicator

| Metric / indicator | How it will be measured | Target or pass condition |
| --- | --- | --- |
| Successful service browsing and request submission | Test customers browse services, view pricing information, and submit repair requests. | 100% of test requests are submitted successfully with the correct service and customer information. |
| Complete repair workflow | Test a repair request from submission through admin review, quotation, customer approval, repair status updates, and final delivery. | The complete workflow works successfully from beginning to end, and invalid status transitions are rejected. |
| Accurate customer access and repair tracking | Test whether customers can view their own repair requests, quotations, and status history while attempting to access another customer's records. | Customers can access their own records, and 100% of unauthorized access attempts are blocked. |
| Repair status history | Verify that every status change records the previous status, new status, responsible user, and timestamp. | 100% of status changes are recorded correctly. |

*This indicator should agree with the end-to-end acceptance test in Section 6.*

---

## 3. Core User Journey

Describe **one realistic journey** from the user’s first action to the final useful result.

**Scenario:** [A one-sentence description of the user’s situation.]

1. **Starting point:** A customer wants to repair a smartphone with a damaged screen and uses FixFlow to find the relevant service, submit a repair request, approve the quotation, and track the repair until pickup.
2. **First action:** he customer needs to repair their smartphone and wants to know which services are available and how much the repair may cost.
3. **System response:**  The system displays the service description and pricing information, then provides a form to submit a repair request with the device details, problem description, and an optional image.
4. **Core action:The customer submits the request. The shop admin reviews it, records the diagnosis, and provides a repair quotation. The customer reviews and approves or rejects the quotation.**
5. **System outcome:** Once the quotation is approved, the repair process can begin. The admin updates the repair status as work progresses, and the system records each update in the repair history.
6. **Completion:** the customer can view the latest repair status and its history, receives confirmation when the device is ready for pickup, and collects the repaired device. The admin marks the repair request as delivered.

### Alternative & Failure Paths

| Situation | Expected product behavior |
| --- | --- |
| An employee forgets to update a repair request's status after the repair progresses. | The system reminds the responsible employee or admin to update the status when no update has been recorded for a defined period. It also displays the date and time of the last update so the customer can see when the information was last confirmed. |
| Ai service is unavailable or fails to respond | The system displays a clear message that the AI feature is temporarily unavailable, allows the user or admin to retry later, and provides a manual alternative where possible. The rest of FixFlow's functionality, including service requests, quotations, repair management, and status tracking, continues working normally |
| error occurs while submitting a repair request. | The system displays an error message and allows the customer to retry without creating duplicate requests. |
|  |  |

*Include only cases relevant to your actual product.*

---

## **4. Functional Requirements**

- **Given** [initial state], **when** [user action], **then** [observable result].
- **Given** [invalid/conflicting condition], **when** [action], **then** [expected error or safeguard].

**R1 — Service Catalogue Management**

- **Priority:** Must-have
- **User story:** As a customer, I want to browse available repair services and their prices, so that I can choose the service that matches my needs.
- **Expected behavior:** The system must display repair services organized by categories such as Smartphones, Laptops, and Other Electronics. Each service must include a name, description, and pricing information (fixed price, starting price, or requires diagnosis). Admins must be able to add, edit, activate, and deactivate services.
- **Acceptance criteria:**
    - **Given** available services exist, **when** a customer opens the services page, **then** the system displays the available services with their descriptions and pricing information.
    - **Given** an admin creates or updates a service, **when** the changes are saved, **then** the updated information appears in the customer-facing catalogue.
    - **Given** a service is deactivated, **when** a customer browses the catalogue, **then** that service is no longer available for new requests.

**R2 — Repair Request Submission and AI Assistance**

- **Priority:** Must-have
- **User story:** As a customer, I want to submit a repair request with my device information and problem description, so that the shop can review my repair needs.
- **Expected behavior:** The system must allow customers to select a service and submit their device type, brand, model, problem description, and optional images. An AI service may analyze and categorize the reported problem and provide preliminary suggestions for the shop staff. AI results must be treated as suggestions and reviewed by an employee or admin.
- **Acceptance criteria:**
    - **Given** a customer has selected a service, **when** they submit all required information, **then** the system saves the request and assigns it a unique reference number and an initial status.
    - **Given** required information is missing, **when** the customer attempts to submit the request, **then** the system highlights the missing fields and prevents submission.
    - **Given** the AI service is unavailable, **when** a repair request is submitted, **then** the request is still saved successfully and the shop staff can review it manually.

**R3 — Repair Diagnosis and Quotation Approval**

- **Priority:** Must-have
- **User story:** As an admin or authorized employee, I want to review a repair request, record the diagnosis, and provide a quotation, so that the customer can decide whether to proceed with the repair.
- **Expected behavior:** Authorized staff must be able to review submitted requests, record diagnosis details, and create repair quotations containing the estimated cost and relevant notes. Customers must be able to view, approve, or reject quotations. Repair work must not begin before customer approval.
- **Acceptance criteria:**
    - **Given** a repair request has been reviewed, **when** an authorized employee submits a quotation, **then** the quotation becomes visible to the customer.
    - **Given** a quotation is awaiting approval, **when** the customer approves or rejects it, **then** the system records the decision and updates the request accordingly.
    - **Given** a quotation has not been approved, **when** an employee attempts to start the repair, **then** the system prevents the operation.
    - **Given** a quotation is modified after being rejected or approved, **when** a new quotation is issued, **then** the customer must review and approve the revised quotation before the repair proceeds.

**R4 — Repair Status Management and Tracking**

- **Priority:** Must-have
- **User story:** As a customer, I want to track the status of my device throughout the repair process, so that I know its progress and when it is ready for pickup.
- **Expected behavior:** Admins and authorized employees must be able to update repair statuses according to the defined workflow. The system must maintain a status history containing the previous status, new status, employee responsible, and date and time of each update. Customers must be able to view their current repair status and status history. The system should remind responsible staff when a repair request has not received a status update within a defined period.
- **Acceptance criteria:**
    - **Given** an employee updates a repair status, **when** the change is saved, **then** the system records the update and makes the latest status visible to the customer.
    - **Given** an employee attempts an invalid status transition, **when** the update is submitted, **then** the system rejects the change and displays an appropriate message.
    - **Given** a repair request has not been updated within the defined period, **when** the reminder condition is reached, **then** the responsible employee or admin receives a reminder to review the status.
    - **Given** a device is marked as Ready for Pickup, **when** the customer views the request, **then** the system clearly displays that the device is ready for collection.

**R5 — Authentication and Role-Based Access Control**

- **Priority:** Must-have
- **User story:** As a user, I want to access the platform through a secure account with permissions based on my role, so that my information and repair requests remain protected.
- **Expected behavior:** The system must support customer registration and login, as well as secure accounts for admins and authorized employees. Customers must only access their own repair requests and quotations. Admins and authorized employees must have access to the repair-management functions according to their assigned permissions. Public registration must not allow users to choose an admin or employee role.
- **Acceptance criteria:**
    - **Given** a new customer registers, **when** the account is created, **then** the system assigns the Customer role by default.
    - **Given** a customer attempts to access another customer's repair request, **when** the request is made, **then** the system denies access.
    - **Given** a customer attempts to access an admin-only function, **when** the request is made, **then** the system denies access.
    - **Given** an authorized employee logs in, **when** they access the repair-management interface, **then** they can perform only the actions allowed by their assigned permissions.

> **Acceptance-criteria example — appointment booking**
> 
> 
> **Given** one available appointment slot, **when** two patients attempt to book it concurrently, **then** exactly one booking succeeds, the other request is rejected as unavailable, and the clinic sees exactly one active booking.
> 

---

## 5. MVP Scope, Boundaries & Product Rules

### 5.1 In Scope

- Service catalogue displaying smartphone, laptop, and other electronics repair services, descriptions, and pricing.
- Customer registration, login, and role-based access for customers, employees, and admins.
- Repair request submission with device details, problem description, and optional images.
- AI-assisted analysis and categorization of reported device problems.
- Admin and employee management of repair requests, diagnoses, and quotations.
- Customer approval or rejection of repair quotations.
- Repair status updates, status history, and customer tracking until device pickup.
- Basic reminders for employees when repair statuses have not been updated for a defined period.
- WhatsApp contact through an external link.

### 5.2 Explicitly Out of Scope

- Supporting multiple repair shops or creating a multi-shop platform.
- Inventory and spare-parts management.
- Online payments and billing.
- Automated WhatsApp or SMS notifications.
- Automatic AI diagnosis or AI-generated final repair prices.
- Appointment scheduling and home pickup or delivery services.
- Advanced business analytics and financial reporting.
- Complex employee scheduling and task assignment.

## **5.3 Product Rules & Constraints**

### **A. Product Rules**

| Rule ID | Product Rule | Reason |
| --- | --- | --- |
| BR-01 | Customers can submit repair requests only for active services listed in the service catalogue. | To prevent requests for unavailable services. |
| BR-02 | Customers must provide the required device information, including device type, brand, model, and problem description. Images are optional. | To ensure that shop employees receive enough information to review repair requests. |
| BR-03 | Customers can only access their own repair requests, quotations, and repair history. | To protect customer privacy and prevent unauthorized access. |
| BR-04 | Only authorized employees and admins can manage repair requests, record diagnoses, issue quotations, and update repair statuses. | To ensure that repair operations are managed by authorized staff. |
| BR-05 | Repair work cannot begin until the customer approves the latest quotation. | To ensure that customers agree to the estimated repair cost before work starts. |
| BR-06 | If a quotation is modified, the customer must review and approve the revised quotation before the repair proceeds. | To avoid misunderstandings about repair costs. |
| BR-07 | Repair status changes must follow the defined workflow. Every status change must record the previous status, new status, responsible employee, and timestamp. | To maintain an accurate repair history and keep customers informed. |
| BR-08 | AI-generated analysis must be treated as preliminary suggestions and reviewed by an authorized employee. | To prevent incorrect AI suggestions from being treated as confirmed diagnoses. |
| BR-09 | If the AI service is unavailable, employees must still be able to review repair requests manually. | To ensure that the main repair management process continues without AI. |

### **B. Product Constraints**

| Constraint ID | Product Constraint | Reason |
| --- | --- | --- |
| PC-01 | The MVP will support only one electronics repair shop. | To keep the first version focused and manageable. |
| PC-02 | Online payments and automated billing are not supported. | Payment integration is outside the MVP scope. |
| PC-03 | WhatsApp communication will be available through an external link only. Automated WhatsApp and SMS notifications are not supported. | To avoid additional communication integrations in the first version. |
| PC-04 | AI will not provide automatic final diagnoses or generate final repair prices. | Final repair decisions and quotations must remain under human control. |
| PC-05 | Inventory management, spare-parts tracking, appointment scheduling, and home pickup or delivery are not supported. | These features are not essential to the main MVP user journey. |
| PC-06 | Advanced business analytics, financial reporting, and complex employee scheduling are not included. | To keep the MVP focused on repair request and repair progress managemen |
|  |  |  |

---

## 6. End-to-End MVP Acceptance Test

Write **one repeatable test** covering the full main workflow. A reviewer should be able to run it using only the instructions below.

| Item | Required description |
| --- | --- |
| Test name | Full Repair Lifecycle — Request to Pickup |
| Related requirements | R1,R2,R3,R4, R5 |
| Test users / roles | 1 Customer account (“Customer A”), 1 Admin/authorized employee account (“Admin A”), 1 second Customer account (“Customer B”) for the unauthorized-access check |
| Test data / initial state | One active service exists in the catalogue (e.g. “Smartphone Screen Replacement — starting price $40, requires diagnosis”). Customer A and Customer B are registered with default Customer role. Admin A has an authorized employee account. |
| Test actions | 1. Customer A logs in and opens the service catalogue.                       2. Customer A selects the screen-replacement service and submits a repair request with device type, brand, model, problem description, and no image.                                      3. Admin A logs in, opens the new request, records a diagnosis, and issues a quotation.                             4. Customer A views the quotation and approves it.                                  5. Admin A attempts to move the request to “Repairing” *before* approval was recorded (run this once against a fresh unapproved request, or simulate by checking the system blocks the transition without approval).                              6. Admin A updates the status in sequence: Received → Diagnosis → Repairing → Testing → Ready for Pickup, confirming each change is saved.                                                    7. Customer A views the status history and confirms it shows previous status, new status, responsible employee, and timestamp for each change.            8. Admin A marks the request as “Delivered” once Customer A collects the device.                            9. Customer B logs in and attempts to open Customer A’s repair request directly. |
| Expected results | The request is created with a unique reference number and initial status. The quotation is visible to Customer A and not actionable by anyone else. Status transitions succeed in the defined order and are rejected if attempted out of order or before approval. The status history log is complete and accurate. Customer B’s attempt to view Customer A’s request is denied. |
| Measurable pass condition | 100% of the 9 steps above produce the expected result; 0 unauthorized views succeed; every status change in the history log contains all four required fields (previous status, new status, responsible user, timestamp). |
| Failure / abuse test | Admin A (or a simulated employee action) attempts to set the request directly to “Repairing” while the quotation is still “Pending approval.” Expected: the system rejects the transition and returns an appropriate error message, and the request remains in its prior state. |

### Test Procedure

1. **Setup:** Seed one active service and three user accounts (Customer A, Customer B, Admin A) as described above.
2. **Main user action:** Customer A submits a repair request for the seeded service.
3. **System response and verification:** Admin A diagnoses and quotes; Customer A approves; confirm the repair cannot start before approval.
4. **Completion / final verification:** Walk the status through all five stages to “Delivered,” checking the history log after each change.
5. **Failure / conflicting-action verification:** Customer B attempts to access Customer A’s request and is blocked; a premature “Repairing” transition on an unapproved quotation is also blocked.

**Pass condition:** The repair request moves from submission to delivery through every required stage with no skipped approvals, the full status history is recorded accurately at each step, and all unauthorized or out-of-order actions (cross-customer access, premature status change) are rejected.

---

## 7. Open Questions & Assumptions

List **no more than three** unresolved items. If an answer is not known, do not pretend that it is validated.

| Open question / assumption | Why it matters | How the team will resolve it |
| --- | --- | --- |
| How long should a repair request go without a status update before the system sends a reminder (R4)? No fixed interval has been validated with shop staff yet. | Too short a period creates alert fatigue for employees; too long defeats the purpose of keeping customers informed. | Ask shop staff (e.g. during a follow-up interview at Amhaz Cell or Princetel Hamra) what update frequency feels reasonable, then set a configurable default (e.g. 48 hours) for the MVP. |
| Which AI service/model will power the problem-analysis feature, and what exact output will staff see (a category label, a short suggestion, or both)? Not yet validated — only general interest in “AI-generated solutions” was confirmed with employees | This affects cost, response time, and how the UI presents AI output as a “suggestion” rather than a diagnosis (BR-08). | Prototype with a single AI provider/model, test the output format with staff during the next validation round, and confirm it doesn’t get treated as a final diagnosis. |
| Is the WhatsApp contact link a single fixed shop number for all requests, or does it need to vary (e.g. by service type or assigned employee)? | Determines whether this is a static link in the UI or needs to be configurable per service/employee in the admin panel. | Confirm with the shop owner whether one WhatsApp line handles all customer contact, or if routing by service/employee is expected. |

---

## 8. Team Readiness Checklist

- [x]  Our problem statement and primary user are supported by discovery evidence.
- [x]  Our MVP has **one clearly defined end-to-end journey**.
- [x]  We have **three to five essential requirements**, each with a clear priority.
- [x]  Every must-have requirement has **testable acceptance criteria**.
- [x]  The **in-scope** and **out-of-scope** lists are explicit and consistent.
- [x]  Important product rules, privacy expectations, and failure cases are documented.
- [x]  The main MVP acceptance test is **repeatable and measurable**.
- [x]  Unvalidated assumptions and open questions are identified.
- [x]  The PRD does not contain architecture, ER diagrams, database schemas, or API design.
- [x]  All team members have reviewed the document.
- [x]  We have **not started coding** before the required review and authorization.

---

## Submission & Next Steps

**Team deliverable:** One completed PRD document, collaboratively reviewed by all team members. The team leader submits the document according to the internship submission instructions. No submission deadline is established by this template.

After the PRD is reviewed, the team can proceed to the **Technical Design Document (TDD)**, which covers technology stack, architecture, ER diagram, database design, API contracts, security, testing, and deployment.

---

*Software Engineering Internship · November 2026*