# APPLY BRIDGE — Data Retention & Deletion Policy

> **Draft: requires legal review before launch**

## 1. Purpose & Legal Alignment
This policy outlines how APPLY BRIDGE collects, stores, retains, and deletes personal data in accordance with India's **Digital Personal Data Protection (DPDP) Act** and operational requirements.

## 2. Data Minimization & Consent
- Only information required to deliver the managed job application service is collected.
- Explicit, versioned, and timestamped consent is recorded for Terms of Service, Privacy Policy, and Application Authorization prior to onboarding.
- APPLY BRIDGE **never** asks for or stores customer passwords for external job portals or email accounts.

## 3. Retention Schedule (Proposed — Pending Legal Review)
- **Active Account Data & Resumes:** Retained while the customer account is active or paused.
- **Application Proofs & Status History:** Retained for auditability and dispute resolution for up to 24 months after account closure unless earlier deletion is legally mandated.
- **Financial & Payment Records (Subscriptions, Invoices, Refunds):** Retained for the statutory period required under Indian tax and accounting laws.
- **Audit Logs (`activity_logs`):** Immutable, append-only security and compliance logs retained for operational security.

## 4. Customer Rights (Export, Correction, Deletion)
- **Export:** Customers can download a machine-readable JSON export of their profile, preferences, and application history via `/customer/settings`.
- **Correction:** Customers can update their profile and preferences at any time; staff cannot alter declared salary or experience facts.
- **Deletion:** Customers can submit an account and data deletion request from `/customer/settings`. Personal data and private resume/proof files are scheduled for erasure subject to statutory payment/audit retention rules.
