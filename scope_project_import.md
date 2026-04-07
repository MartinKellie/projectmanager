# Focus Hub — Project Scope Import & Creation Spec

## Purpose

Define a predictable, review-first flow for creating a new project from an uploaded scope file, so the system produces trustworthy structure and better downstream daily-planning suggestions.

This spec is designed to solve the current trust gap where planning logic becomes opaque once AI starts generating actions. The fix is to make project creation structured, reviewable, and conservative.

Relevant context:
- The current planner already ranks projects deterministically, then hands action generation to AI. fileciteturn3file1
- The uploaded `scope.md` for the bookmark manager contains extractable title, overview, tech stack, feature areas, development phases, and structural requirements. fileciteturn3file0

---


## Scope boundary for this implementation stage

This spec is **not** a `Plan My Day` implementation spec. It is a **project import and project-shape sanity** spec.

### What this stage is responsible for
- getting uploaded scope data into a sane, reviewable project shell
- making extracted fields editable before save
- enforcing the minimum required fields
- generating a modest amount of believable supporting structure after save
- making the resulting project look and feel trustworthy in the UI and data model

### What this stage must not do
- auto-run `Plan My Day` after project creation
- change or expand daily-planning logic
- generate a full project backlog
- auto-schedule work into calendar blocks
- introduce hidden optimisation, reprioritisation, or smart sequencing
- make the planner appear more intelligent than the underlying data really is

### Guiding rule
For this implementation pass, the goal is to make imported projects look **sane, legible, and trustworthy**. The goal is **not** to make daily planning smarter yet.

## Product decision

Use this creation flow:

1. User uploads a scope file
2. System extracts candidate fields
3. A review modal opens with editable values
4. Required missing fields must be completed by the user
5. User saves the project shell
6. Only after save, the system generates project structure underneath:
   - workstreams
   - milestones / phases
   - a small starter action set
   - open questions / assumptions

### Why this approach

- It keeps the user in control of the project definition
- It avoids instant black-box creation
- It gives the planner real structure to work with
- It reduces AI hallucination by generating from approved data, not raw guesses

---

## Design principles

### 1. Review first, generate second
Nothing below the project shell should be created before the user confirms the core project fields.

### 2. Extract structure aggressively, tasks conservatively
The system should confidently extract project metadata and workstream shape, but should not invent a huge fake backlog.

### 3. Require only what downstream logic genuinely needs
Do not turn project creation into tax paperwork. Mandatory fields should be minimal and meaningful.

### 4. Show provenance clearly
The UI should make it obvious what came from the uploaded file and what the user entered or changed manually.

### 5. Support multiple project types
Most projects may be software, but the model should remain usable for writing, research, business, or personal projects.

---

## Recommended user flow

### Step 1 — Upload
User uploads a source document such as:
- `scope.md`
- product brief
- notes document
- project outline

### Step 2 — Extraction
System extracts candidate values and prepares a draft project definition.

### Step 3 — Review modal
The modal opens with:
- prefilled editable fields
- required-field validation
- optional structure preview
- source attribution labels such as “Extracted from scope”

### Step 4 — Save project shell
The system creates the core project record only after required fields pass validation.

### Step 5 — Post-save generation
Using the approved project data, the system creates:
- workstreams
- milestones / phases
- starter actions
- open questions / assumptions

### Step 6 — Ready for planning
The project can now feed the daily planner with real project structure and seeded actions, rather than relying on AI to invent actions from scratch. This directly addresses the current planner weakness documented in `plan-my-day-current-logic.md`. fileciteturn3file1

---

## Modal field schema

## A. Core fields (visible in modal)

These fields should always be visible.

### Required

#### `title`
- Type: string
- Required: yes
- Source: extracted if possible, otherwise user must enter
- Purpose: project identity

#### `summary`
- Type: short text
- Required: yes
- Source: extracted if possible, otherwise user must enter
- Purpose: plain-English description of the project

#### `projectType`
- Type: enum
- Required: yes
- Allowed values:
  - `software`
  - `writing`
  - `research`
  - `business`
  - `personal`
  - `other`
- Purpose: controls downstream structure profile

#### `desiredOutcome`
- Type: short text
- Required: yes
- Purpose: defines the end result the project is trying to achieve

#### `currentPhase`
- Type: enum or string
- Required: yes
- Suggested default options:
  - `idea`
  - `scoping`
  - `setup`
  - `build`
  - `test`
  - `launch`
  - `maintain`
- Purpose: gives the system a starting point for action generation and planning

### Optional

#### `description`
- Type: long text
- Required: no
- Purpose: additional project notes or context

#### `constraints`
- Type: list of strings or long text
- Required: no
- Purpose: captures restrictions, requirements, or non-negotiables

#### `deadlineType`
- Type: enum
- Required: no
- Allowed values:
  - `none`
  - `soft`
  - `hard`

#### `targetDate`
- Type: date
- Required: no

#### `priorityLevel`
- Type: enum
- Required: no
- Allowed values:
  - `low`
  - `normal`
  - `high`
  - `critical`

#### `definitionOfProgress`
- Type: short text
- Required: no in v1, recommended for v2
- Purpose: helps planning logic distinguish real movement from vague activity

---

## B. Software-specific fields

These fields appear when `projectType = software`.

#### `productType`
- Type: enum
- Suggested values:
  - `web_app`
  - `browser_extension`
  - `mobile_app`
  - `api`
  - `library`
  - `tool`
  - `other`

#### `techStack`
- Type: list of strings
- Example from uploaded scope:
  - React (Vite)
  - Tailwind CSS
  - Framer Motion
  - Firebase Auth
  - Firestore
  - OpenAI API
  - Vertex AI
  - Vitest fileciteturn3file0

#### `architectureNotes`
- Type: long text
- Example extraction source:
  - modular component architecture
  - service-based data layer
  - optional testing setup fileciteturn3file0

#### `deliveryPhases`
- Type: list of structured items
- Example from uploaded scope:
  - Phase 1: local build with Local Storage and direct OpenAI use
  - Phase 2: Firebase Auth, Firestore, Vertex AI migration fileciteturn3file0

#### `keyFeatureAreas`
- Type: list of strings
- Example from uploaded scope:
  - Dashboard Layout
  - Bookmark Management
  - Design & Aesthetic fileciteturn3file0

---

## C. Extraction transparency fields

These may be shown in the modal UI or stored internally.

#### `sourceFileName`
- Example: `scope.md`

#### `sourceDocumentType`
- Example values:
  - `scope`
  - `brief`
  - `notes`
  - `outline`
  - `unknown`

#### `fieldConfidence`
- Per-field extraction confidence score
- Used to flag uncertain values

#### `fieldOrigin`
- Allowed values:
  - `extracted`
  - `user_entered`
  - `user_edited`
  - `defaulted`

#### `needsClarification`
- Boolean or per-field markers for ambiguous extraction

---

## Validation rules

## Required before save
A project cannot be created until all of the following exist:
- `title`
- `summary`
- `projectType`
- `desiredOutcome`
- `currentPhase`

## Editable fields
All prefilled values must remain editable.

## Missing required fields
If extraction fails to populate a required field, the modal must clearly mark it as:
- `Required before saving`

## Low-confidence extracted fields
If a value is low confidence, show a visual indicator such as:
- `Check this value`

---

## Post-save generation rules

Generation should happen only after the user saves the project shell.

## 1. Create workstreams

### Universal rule
Create 3–7 workstreams from major areas of work.

### Software rule
Prefer workstreams based on:
- major feature groups
- technical foundation needs
- delivery phases

### Example for the bookmark manager scope
Likely workstreams:
- UI shell and layout
- bookmark ingestion and metadata
- categorisation logic
- container organisation and drag-and-drop
- themes and neumorphic polish
- local persistence
- cloud sync and migration

These are grounded in the uploaded scope’s core features and phase split. fileciteturn3file0

## 2. Create milestones / phases

If the source document contains explicit phases, preserve them.

### Example
- Phase 1 — local build
- Phase 2 — cloud migration fileciteturn3file0

## 3. Create starter actions

### Rule
Generate a small, credible set of starter actions only.

### Limits
- 1–3 actions per workstream maximum at initial creation
- Prefer fewer if confidence is low
- Never auto-generate a giant backlog

### Action style rules
Starter actions should be:
- concrete
- executable
- short
- outcome-linked

Good examples:
- Set up Vite extension shell and new-tab entry point
- Define bookmark data model and storage service interface
- Build first dashboard layout with search bar and top rows

Bad examples:
- Work on bookmark manager
- Improve app
- Do architecture

## 4. Create open questions / assumptions

If the scope leaves meaningful gaps, create an “Open questions” list rather than pretending those details are settled.

Examples:
- How should container creation rules behave when AI confidence is low?
- Should theme presets be user-configurable in v1 or deferred?
- What data migration path is needed from Local Storage to Firestore?

---

## Internal planning fields to store

These do not all need to appear in the creation modal, but they should exist in the data model.

#### `planningProfile`
- Example values:
  - `software`
  - `writing`
  - `generic`

#### `actionGenerationMode`
- Example values:
  - `conservative`
  - `standard`
  - `aggressive`
- Recommended default: `conservative`

#### `structureConfidence`
- Overall confidence for generated workstreams / milestones / actions

#### `definitionOfProgress`
- Stored even if initially empty
- Useful later for daily planning and weekly review

#### `initialStructureSnapshot`
- Immutable snapshot of what the system generated at creation time
- Useful for auditability and trust

---

## Recommended defaults

### Default import behaviour
- Extract candidate fields automatically
- Open review modal immediately
- Require confirmation before creation
- Auto-generate workstreams and starter actions after save

### Default action generation mode
- `conservative`

### Default planner interaction
New projects created from a scope should contribute to daily planning only after:
- the project shell exists
- at least one workstream exists
- at least one action exists

Even then, this spec does **not** include any new `Plan My Day` behaviour. It only ensures future planning has saner inputs to work from.

This prevents the planner from falling back to vague AI-generated suggestions too early. That matters because the current planner depends on projects and existing actions as core inputs before AI composes a daily draft. fileciteturn3file1

---

## Non-goals for v1

Do not try to do all of this in the first version:
- full dependency mapping across all generated tasks
- accurate effort estimation
- automatic scheduling of milestones into calendar dates
- perfect task decomposition from sparse scopes
- fully autonomous planning from upload alone
- any expansion of `Plan My Day` logic or automation

That road leads straight back to black-box nonsense.

---

## Suggested UI notes

The modal should be calm and compact, not a giant wizard.

### Recommended sections
1. Core project info
2. Optional context
3. Structure preview

### Helpful UI details
- Labels showing “Extracted from scope”
- Clear badges for missing required fields
- Optional preview of proposed workstreams and phases
- Checkbox defaulted on:
  - `Generate starter workstreams and actions after save`

---

## Implementation summary

### Mandatory modal fields
- title
- summary
- projectType
- desiredOutcome
- currentPhase

### Generated after save
- workstreams
- milestones / phases
- starter actions
- open questions / assumptions

### Core rule
Review first. Save second. Generate third.

That order is the backbone of a planner the user can trust.
