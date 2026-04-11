# Business and Client Creation Spec (v2)

## Overview

A Client cannot exist without a Business.
A Business cannot be created without at least one Client.

Creation flow:
- Create Business
- Create first Client
- First Client = Primary Contact

---

## Core Rules

- One Business → many Clients
- One Client → one Business (at a time)
- Clients can move between Businesses (history tracked)

---

## Business

### Required
- id
- name
- industry_id
- created_at
- updated_at
- deleted_at (soft delete)

### Expected
- website
- address fields

### Optional
- notes

---

## Client

### Required
- id
- business_id
- first_name
- last_name
- email
- phone
- status (lead | active | inactive)
- is_primary_contact
- created_at
- updated_at
- deleted_at

### Rules
- email unique per business
- phone required
- first client = primary contact

---

## Industry

- id
- name (unique)
- created_at
- updated_at

---

## History

### business_industry_history
- business_id
- old_industry_id
- new_industry_id
- changed_at

### client_business_history
- client_id
- from_business_id
- to_business_id
- moved_at

---

## Deletion

- Soft delete only
- Cannot delete business with active clients
- Clients must be reassigned or soft-deleted first

---

## Notes

- Notes allowed on both business and client
