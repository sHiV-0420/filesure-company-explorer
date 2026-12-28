import { AlertCircle, CheckCircle2, X } from 'lucide-react'

export interface ToastMessage { id: number; text: string; kind: 'success' | 'error' }

export function Toast({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss: () => void }) {
  if (!toast) return null
  const Icon = toast.kind === 'success' ? CheckCircle2 : AlertCircle
  return <div className={`toast toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}><Icon size={17} /><span>{toast.text}</span><button onClick={onDismiss} aria-label="Dismiss notification"><X size={15} /></button></div>
}
