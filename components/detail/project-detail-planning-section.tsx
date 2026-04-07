'use client'

import type { Project, ProjectPhase, ProjectSoftwareProfile, ProjectType } from '@/types/database'
import { DetailFieldList, DetailFieldRow } from './detail-field-list'

const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  software: 'Software',
  writing: 'Writing',
  research: 'Research',
  business: 'Business',
  personal: 'Personal',
  other: 'Other',
}

const PHASE_LABELS: Record<ProjectPhase, string> = {
  idea: 'Idea',
  scoping: 'Scoping',
  setup: 'Setup',
  build: 'Build',
  test: 'Test',
  launch: 'Launch',
  maintain: 'Maintain',
}

const PRODUCT_TYPE_LABELS: Record<
  NonNullable<ProjectSoftwareProfile['productType']>,
  string
> = {
  web_app: 'Web app',
  browser_extension: 'Browser extension',
  mobile_app: 'Mobile app',
  api: 'API',
  library: 'Library',
  tool: 'Tool',
  other: 'Other',
}

function hasSoftwareProfileContent(sp: ProjectSoftwareProfile | null | undefined): boolean {
  if (!sp) return false
  if (sp.productType) return true
  if (sp.architectureNotes?.trim()) return true
  if (sp.techStack?.length) return true
  if (sp.deliveryPhases?.length) return true
  if (sp.keyFeatureAreas?.length) return true
  return false
}

export function hasPlanningBriefContent(project: Project): boolean {
  return Boolean(
    project.summary?.trim() ||
      project.projectType ||
      project.currentPhase ||
      project.desiredOutcome?.trim() ||
      project.description?.trim() ||
      project.constraints?.trim() ||
      hasSoftwareProfileContent(project.softwareProfile) ||
      (project.importCandidateWorkstreams?.length ?? 0) > 0 ||
      (project.openQuestions?.length ?? 0) > 0
  )
}

function Multiline({ text }: { text: string }) {
  return <span className="whitespace-pre-wrap">{text}</span>
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc pl-4 space-y-1 text-sm text-white/90">
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  )
}

interface ProjectDetailPlanningSectionProps {
  project: Project
}

export function ProjectDetailPlanningSection({ project }: ProjectDetailPlanningSectionProps) {
  if (!hasPlanningBriefContent(project)) return null

  const sp = project.softwareProfile

  return (
    <section className="mt-6 space-y-3 rounded-lg border border-white/10 bg-white/[0.03] p-4">
      <div>
        <h3 className="text-sm font-semibold text-white/90">Project brief</h3>
        <p className="text-xs text-white/45 mt-1">
          Structured fields from scope import and planning metadata.
        </p>
      </div>

      <DetailFieldList>
        {project.summary?.trim() ? (
          <DetailFieldRow label="Summary" value={<Multiline text={project.summary.trim()} />} />
        ) : null}
        <DetailFieldRow
          label="Type"
          value={
            project.projectType ? PROJECT_TYPE_LABELS[project.projectType] ?? project.projectType : null
          }
        />
        <DetailFieldRow
          label="Phase"
          value={
            project.currentPhase ? PHASE_LABELS[project.currentPhase] ?? project.currentPhase : null
          }
        />
        {project.desiredOutcome?.trim() ? (
          <DetailFieldRow
            label="Desired outcome"
            value={<Multiline text={project.desiredOutcome.trim()} />}
          />
        ) : null}
        {project.description?.trim() ? (
          <DetailFieldRow
            label="Description"
            value={<Multiline text={project.description.trim()} />}
          />
        ) : null}
        {project.constraints?.trim() ? (
          <DetailFieldRow
            label="Constraints"
            value={<Multiline text={project.constraints.trim()} />}
          />
        ) : null}

        {sp?.productType ? (
          <DetailFieldRow
            label="Product type"
            value={PRODUCT_TYPE_LABELS[sp.productType] ?? sp.productType}
          />
        ) : null}

        {sp?.techStack?.length ? (
          <div className="py-2.5 border-b border-white/10 last:border-b-0">
            <dt className="text-[11px] uppercase tracking-wide text-white/45">Tech stack</dt>
            <dd className="mt-1">
              <BulletList items={sp.techStack} />
            </dd>
          </div>
        ) : null}

        {sp?.keyFeatureAreas?.length ? (
          <div className="py-2.5 border-b border-white/10 last:border-b-0">
            <dt className="text-[11px] uppercase tracking-wide text-white/45">Key feature areas</dt>
            <dd className="mt-1">
              <BulletList items={sp.keyFeatureAreas} />
            </dd>
          </div>
        ) : null}

        {sp?.deliveryPhases?.length ? (
          <div className="py-2.5 border-b border-white/10 last:border-b-0">
            <dt className="text-[11px] uppercase tracking-wide text-white/45">Delivery phases</dt>
            <dd className="mt-1">
              <BulletList items={sp.deliveryPhases} />
            </dd>
          </div>
        ) : null}

        <DetailFieldRow
          label="Architecture notes"
          value={
            sp?.architectureNotes?.trim() ? (
              <Multiline text={sp.architectureNotes.trim()} />
            ) : null
          }
        />

        {project.importCandidateWorkstreams?.length ? (
          <div className="py-2.5 border-b border-white/10 last:border-b-0">
            <dt className="text-[11px] uppercase tracking-wide text-white/45">
              Candidate workstreams
            </dt>
            <dd className="mt-1">
              <BulletList items={project.importCandidateWorkstreams} />
            </dd>
          </div>
        ) : null}

        {project.openQuestions?.length ? (
          <div className="py-2.5 border-b border-white/10 last:border-b-0">
            <dt className="text-[11px] uppercase tracking-wide text-white/45">Open questions</dt>
            <dd className="mt-1">
              <BulletList items={project.openQuestions} />
            </dd>
          </div>
        ) : null}
      </DetailFieldList>
    </section>
  )
}
