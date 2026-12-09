// Tiny toast bus: toast("Saved") anywhere, <Toaster /> shows it.
export type Toast = { id: number; title: string; description?: string; error?: boolean };

const listeners = new Set<(t: Toast) => void>();
let nextId = 1;

export function toast(title: string, description?: string, error = false) {
  const t = { id: nextId++, title, description, error };
  listeners.forEach((l) => l(t));
}
toast.error = (title: string, description?: string) => toast(title, description, true);

export function onToast(listener: (t: Toast) => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
