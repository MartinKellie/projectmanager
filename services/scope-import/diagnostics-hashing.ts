function hashStringFNV1a(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function buildWorkstreamHash(workstreams: string[]): string {
  return hashStringFNV1a(workstreams.map((title) => title.trim().toLowerCase()).join('|'))
}

export function buildTaskHash(workstreams: Array<{ title: string; tasks: string[] }>): string {
  const serialised = workstreams
    .map((workstream) => `${workstream.title.trim().toLowerCase()}::${workstream.tasks.join('|').toLowerCase()}`)
    .join('||')
  return hashStringFNV1a(serialised)
}
