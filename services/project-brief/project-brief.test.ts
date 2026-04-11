import assert from 'node:assert/strict'
import test from 'node:test'
import { analyseProjectBrief } from './analyse-project-brief'
import { getBriefReadiness, getNextBriefQuestion, getNextGuidedSectionId } from './brief-readiness'
import { parseProjectBrief } from './parse-project-brief'
import { DEFAULT_PROJECT_BRIEF_MARKDOWN, buildProjectBriefFromTemplate } from './template'
import { updateProjectBriefSection } from './update-project-brief'
import { applyComposerSourceNotesToBrief } from './apply-composer-source-notes'
import { combineComposerSourcesForBriefExtraction } from './brief-extraction-sources'
import { extractBriefSectionsFromNotes } from './extract-brief-from-notes'

test('parseProjectBrief extracts frontmatter and sections', () => {
  const p = parseProjectBrief(DEFAULT_PROJECT_BRIEF_MARKDOWN)
  assert.equal(p.frontmatter.client, 'TBD')
  assert.ok((p.sections.customer?.length ?? 0) > 10)
})

test('buildProjectBriefFromTemplate fills ids and dates', () => {
  const md = buildProjectBriefFromTemplate({
    id: 'proj_abc',
    title: 'Alpha',
    owner: 'Sam',
    client: 'Acme Ltd',
    createdYmd: '2026-01-01',
    updatedYmd: '2026-01-01',
  })
  const p = parseProjectBrief(md)
  assert.equal(p.frontmatter.id, 'proj_abc')
  assert.equal(p.frontmatter.title, 'Alpha')
  assert.equal(p.frontmatter.client, 'Acme Ltd')
})

test('combineComposerSourcesForBriefExtraction includes brief body so £ in template is extracted', () => {
  let md = buildProjectBriefFromTemplate({
    id: 'x',
    title: 'T',
    owner: 'O',
    client: 'C',
    createdYmd: '2026-01-01',
    updatedYmd: '2026-01-01',
  })
  md = updateProjectBriefSection(
    md,
    'budget',
    'Board signed off £9,999 fixed fee including VAT discussion.'
  )
  const corpus = combineComposerSourcesForBriefExtraction({
    briefMarkdown: md,
    projectNotes: '',
    desiredOutcome: '',
  })
  const r = extractBriefSectionsFromNotes(corpus)
  assert.ok(r.sections.budget?.includes('9,999') || r.sections.budget?.includes('999'))
})

test('applyComposerSourceNotesToBrief appends verbatim composer block', () => {
  const md = buildProjectBriefFromTemplate({
    id: 'x',
    title: 'T',
    owner: 'O',
    client: 'C',
    createdYmd: '2026-01-01',
    updatedYmd: '2026-01-01',
  })
  const next = applyComposerSourceNotesToBrief(
    md,
    'Line one.\nWho: internal team.\nBudget £500.'
  )
  const p = parseProjectBrief(next)
  assert.ok(p.sections.composerSourceNotes?.includes('Line one.'))
  assert.ok(p.sections.composerSourceNotes?.includes('> Who: internal team.'))
})

test('updateProjectBriefSection replaces one section only', () => {
  let md = DEFAULT_PROJECT_BRIEF_MARKDOWN
  md = updateProjectBriefSection(md, 'customer', 'The finance team at Acme.')
  const p = parseProjectBrief(md)
  assert.ok(p.sections.customer?.includes('finance team'))
  assert.ok((p.sections.outcome?.length ?? 0) > 5)
})

test('default template is mostly missing for readiness', () => {
  const a = analyseProjectBrief(DEFAULT_PROJECT_BRIEF_MARKDOWN)
  assert.ok(a.missing.length > 5)
  const r = getBriefReadiness(a)
  assert.equal(r.level, 'not_ready')
})

test('filled required sections can reach ready', () => {
  let md = buildProjectBriefFromTemplate({
    id: 'x',
    title: 'T',
    owner: 'O',
    client: 'C',
    createdYmd: '2026-01-01',
    updatedYmd: '2026-01-01',
  })
  const fill = (section: Parameters<typeof updateProjectBriefSection>[1], text: string) => {
    md = updateProjectBriefSection(md, section, text)
  }
  fill('customer', 'Retail customers using our mobile app across the UK.')
  fill(
    'outcome',
    'Increase checkout conversion by 15% measured via analytics funnel by Q4.'
  )
  fill('deliverable', 'A redesigned checkout flow with Apple Pay and saved cards.')
  fill(
    'businessContext',
    'Cart abandonment spiked after the last platform migration; we need measurable recovery.'
  )
  fill(
    'successCriteria',
    'Conversion rate ≥ baseline + 15%; zero P1 defects in checkout for two release cycles.'
  )
  fill('budget', '£120,000 fixed fee approved by board; no additional scope without change control.')
  fill('timescale', 'Discovery ends 31 March; launch target 30 September.')
  fill(
    'constraints',
    'Must stay on current payment provider; two engineers max; no new third-party analytics.'
  )
  fill('inScope', 'Checkout UI, payment integration, analytics events, accessibility to WCAG AA.')
  fill(
    'outOfScope',
    'Loyalty programme, back-office reporting, and non-UK payment methods are excluded.'
  )

  const a = analyseProjectBrief(md)
  const r = getBriefReadiness(a)
  assert.equal(r.level, 'ready')
  assert.equal(getNextGuidedSectionId(a), null)
  assert.equal(getNextBriefQuestion(a), null)
})
