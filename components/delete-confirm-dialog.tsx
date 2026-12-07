"use client"

import * as React from "react"
import { useState } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface DeleteConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: React.ReactNode
  onConfirm: () => Promise<void>
}

/** Confirmation dialog for a delete that stays open and shows the error when the delete fails. */
export function DeleteConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
}: DeleteConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        {/* Content unmounts when the dialog closes, so each opening starts without an error. */}
        <DeleteConfirmBody
          title={title}
          description={description}
          onConfirm={onConfirm}
          onDeleted={() => onOpenChange(false)}
        />
      </AlertDialogContent>
    </AlertDialog>
  )
}

function DeleteConfirmBody({
  title,
  description,
  onConfirm,
  onDeleted,
}: Omit<DeleteConfirmDialogProps, "open" | "onOpenChange"> & { onDeleted: () => void }) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleConfirm = async (e: React.MouseEvent) => {
    // AlertDialogAction closes the dialog on click; keep it open until the delete succeeds.
    e.preventDefault()
    setDeleting(true)
    setError(null)
    try {
      await onConfirm()
      onDeleted()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
      </AlertDialogHeader>
      {error && (
        <p role="alert" className="text-sm text-red-500">
          {error}
        </p>
      )}
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction onClick={handleConfirm} disabled={deleting}>
          {deleting ? "Deleting..." : "Delete"}
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  )
}
