import { useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Info } from 'lucide-react';

type Kind = 'success' | 'error' | 'info';
interface T { id: number; text: string; kind: Kind }
let items: T[] = [];
let n = 0;
const ls = new Set<() => void>();
const emit = () => ls.forEach((l) => l());

export function toast(text: string, kind: Kind = 'info') {
  const id = ++n;
  items = [...items, { id, text, kind }].slice(-4);
  emit();
  setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    emit();
  }, 3800);
}

export function Toaster() {
  const list = useSyncExternalStore((l) => (ls.add(l), () => ls.delete(l)), () => items);
  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-[min(92vw,360px)]" role="status" aria-live="polite">
      <AnimatePresence>
        {list.map((t) => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 40 }}
            className={`panel flex items-start gap-2 p-3 text-sm shadow-xl ${t.kind === 'error' ? 'border-red-500/40' : t.kind === 'success' ? 'border-emerald/40' : 'border-void/30'}`}>
            {t.kind === 'error' ? <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" /> : t.kind === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald shrink-0 mt-0.5" /> : <Info className="w-4 h-4 text-void shrink-0 mt-0.5" />}
            <span>{t.text}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
