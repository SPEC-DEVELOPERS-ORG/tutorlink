# TutorLink

A platform that connects students with tutors for personalized academic support.

## Overview

TutorLink makes finding and booking the right tutor simple:

- **Find tutors** — search by subject, availability, and rating.
- **Booking** — schedule sessions and manage appointments.
- **Sessions** — in-person or online tutoring support.
- **Reviews & progress** — feedback and tracking to improve outcomes.

## Status

🚧 Early development — structure and features are being defined.

## Getting Started

Setup and usage instructions will be added as the project evolves.

## Maintained by

[SPEC Developers](https://github.com/SPEC-DEVELOPERS-ORG)

## Project Structure

This project is organized as a monorepo with three applications sharing **one** centralized backend:

```
tutorlink/
├── backend/     # Database, auth, shared services, APIs, core business logic (single source of truth)
├── dashboard/   # Admin dashboard — own env config, administrative operations
└── frontend/    # User-facing app — user interactions and role-based access control (RBAC)
```

> **Important:** The dashboard and frontend both connect to the **same** backend. Do not create separate backends for them.

Mentors initialize each of the three applications and keep the implementation clean.
