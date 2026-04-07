'use client'

import type { ProjectSoftwareProfile } from '@/types/database'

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

export function ScopeImportSoftwareProfileReadback({
  softwareProfile,
}: {
  softwareProfile: ProjectSoftwareProfile | null | undefined
}) {
  if (!hasSoftwareProfileContent(softwareProfile)) {
    return (
      <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-xs text-white/60">
        No software-specific details were extracted (product type, tech stack, architecture notes).
        You can still save; starter structure will use your other fields and scope text.
      </div>
    )
  }

  const sp = softwareProfile!

  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-3 space-y-2 text-xs text-white/80">
      <p className="font-medium text-white/90 text-sm">Software profile (from scope)</p>
      {sp.productType ? (
        <p>
          <span className="text-white/45">Product type: </span>
          {PRODUCT_TYPE_LABELS[sp.productType] ?? sp.productType}
        </p>
      ) : null}
      {sp.techStack?.length ? (
        <div>
          <p className="text-white/45 mb-1">Tech stack</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {sp.techStack.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {sp.keyFeatureAreas?.length ? (
        <div>
          <p className="text-white/45 mb-1">Key feature areas</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {sp.keyFeatureAreas.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {sp.deliveryPhases?.length ? (
        <div>
          <p className="text-white/45 mb-1">Delivery phases</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {sp.deliveryPhases.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {sp.architectureNotes?.trim() ? (
        <div>
          <p className="text-white/45 mb-1">Architecture notes</p>
          <p className="whitespace-pre-wrap text-white/85">{sp.architectureNotes.trim()}</p>
        </div>
      ) : null}
    </div>
  )
}
