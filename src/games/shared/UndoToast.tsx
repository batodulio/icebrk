import type { Undo } from './useUndo'

export default function UndoToast({ undo }: { undo: Undo }) {
  return (
    <div className="undo-slot" role="status">
      {undo.message && (
        <p className="undo-toast">
          {undo.message}
          <button type="button" onClick={undo.undo}>Undo</button>
        </p>
      )}
    </div>
  )
}
