'use client'

interface ScopeImportUploadProps {
  extracting: boolean
  saving: boolean
  extractionNote: string | null
  onPickFile: (file: File | null) => void
}

export function ScopeImportUpload({
  extracting,
  saving,
  extractionNote,
  onPickFile,
}: ScopeImportUploadProps) {
  return (
    <div>
      <label className="text-sm font-medium block mb-2">Scope file (.md or .txt)</label>
      <input
        type="file"
        accept=".md,.txt,text/markdown,.markdown"
        className="text-sm text-white/80 file:mr-2 file:rounded file:border-0 file:bg-white/10 file:px-2 file:py-1"
        disabled={extracting || saving}
        onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
      />
      {extracting ? <p className="text-xs text-white/50 mt-2">Extracting fields…</p> : null}
      {extractionNote ? (
        <p className="text-xs text-amber-200/90 mt-2">{extractionNote}</p>
      ) : null}
    </div>
  )
}
