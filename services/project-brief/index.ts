export type { BriefSectionId, BriefReadinessLevel } from './brief-sections'
export {
  ALL_BRIEF_SECTION_IDS,
  GUIDED_SECTION_ORDER,
  REQUIRED_FOR_READINESS,
  SECTION_HEADING,
} from './brief-sections'
export { DEFAULT_PROJECT_BRIEF_MARKDOWN, buildProjectBriefFromTemplate } from './template'
export type { NewBriefInputs } from './template'
export {
  parseProjectBrief,
  mergeFrontmatter,
  serializeFrontmatter,
  getSectionHeading,
} from './parse-project-brief'
export type { ParsedProjectBrief } from './parse-project-brief'
export {
  analyseProjectBrief,
  sectionHeadingLabel,
} from './analyse-project-brief'
export type { BriefAnalysis, SectionAnalysis, SectionStatus } from './analyse-project-brief'
export {
  updateProjectBriefSection,
  touchProjectBriefFrontmatter,
  getSectionBody,
} from './update-project-brief'
export { applyComposerSourceNotesToBrief } from './apply-composer-source-notes'
export {
  combineComposerSourcesForBriefExtraction,
  stripComposerSourceSectionFromBody,
} from './brief-extraction-sources'
export type { BriefExtractionSourceParts } from './brief-extraction-sources'
export {
  getBriefReadiness,
  getNextBriefQuestion,
  getNextGuidedSectionId,
} from './brief-readiness'
export type { BriefReadinessResult } from './brief-readiness'

import { updateProject } from '@/services/projects'
export { createProjectFromBrief } from './create-project-from-brief'
export type { CreateProjectFromBriefPayload } from './create-project-from-brief'
export {
  extractBriefSectionsFromNotes,
  applyBriefExtractionsToMarkdown,
} from './extract-brief-from-notes'
export type { BriefExtractionResult } from './extract-brief-from-notes'
export {
  labelsForBriefSectionMap,
  mergeBriefExtractionsPreferAiThenRules,
} from './extract-brief-from-notes'
export {
  extractBriefSectionsFromNotesAsync,
} from './extract-brief-from-notes-async'
export type { BriefNotesExtractionSource } from './extract-brief-from-notes-async'
import { buildProjectBriefFromTemplate } from './template'
import { updateProjectBriefSection } from './update-project-brief'
import type { BriefSectionId } from './brief-sections'
import { getTodayDateString } from '@/lib/utils/date'
import type { ActionResponse } from '@/types/actions'

export async function saveProjectBriefMarkdown(
  projectId: string,
  markdown: string
): Promise<ActionResponse<void>> {
  return updateProject(projectId, { projectBriefMarkdown: markdown })
}

export function createInitialProjectBriefMarkdown(args: {
  projectId: string
  projectName: string
  owner: string
  client: string
  desiredOutcome?: string
}): string {
  const ymd = getTodayDateString()
  let md = buildProjectBriefFromTemplate({
    id: args.projectId,
    title: args.projectName,
    owner: args.owner,
    client: args.client,
    createdYmd: ymd,
    updatedYmd: ymd,
  })
  if (args.desiredOutcome?.trim()) {
    md = updateProjectBriefSection(md, 'outcome', args.desiredOutcome.trim())
  }
  return md
}

export async function applyAnswerToBriefSection(args: {
  projectId: string
  currentMarkdown: string
  sectionId: BriefSectionId
  answer: string
}): Promise<ActionResponse<void>> {
  const next = updateProjectBriefSection(
    args.currentMarkdown,
    args.sectionId,
    args.answer
  )
  return saveProjectBriefMarkdown(args.projectId, next)
}
