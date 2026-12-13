import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

import { Button } from './Button'

interface DialogProps {
  title: string
  children: ReactNode
  onClose: () => void
  description?: string
  isBusy?: boolean
}

export function Dialog({
  title,
  children,
  onClose,
  description,
  isBusy = false,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current

    if (!dialog) {
      return
    }

    const previousFocus = document.activeElement

    dialog.showModal()

    return () => {
      if (dialog.open) {
        dialog.close()
      }

      if (
        previousFocus instanceof HTMLElement &&
        previousFocus.isConnected
      ) {
        previousFocus.focus()
      }
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault()

        if (!isBusy) {
          onClose()
        }
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-foreground shadow-xl backdrop:bg-black/50"
    >
      <div className="p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2
              id={titleId}
              className="text-xl font-bold tracking-tight"
            >
              {title}
            </h2>

            {description && (
              <p
                id={descriptionId}
                className="mt-2 text-sm text-muted"
              >
                {description}
              </p>
            )}
          </div>

          <Button
            variant="ghost"
            size="sm"
            aria-label="Close dialog"
            disabled={isBusy}
            onClick={onClose}
          >
            <X className="size-5" aria-hidden="true" />
          </Button>
        </div>

        {children}
      </div>
    </dialog>
  )
}
