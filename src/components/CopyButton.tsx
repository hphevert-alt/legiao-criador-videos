import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  fullWidth?: boolean;
}

async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below handles restricted iframe/browser clipboard permissions.
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function CopyButton({
  text,
  label = 'Copiar',
  copiedLabel = 'Copiado!',
  className = '',
  variant = 'secondary',
  fullWidth = false,
}: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle');

  const handleCopy = async () => {
    const ok = await copyTextSafely(text);
    setState(ok ? 'copied' : 'error');
    window.setTimeout(() => setState('idle'), 2000);
  };

  const base =
    'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98]';

  const variants = {
    primary:
      'bg-amber-500 text-[#0B0C0E] hover:bg-amber-400',
    secondary:
      'bg-[#1E222A] text-[#F4F4F6] border border-white/10 hover:bg-[#262B35]',
    ghost:
      'bg-transparent text-[#A8AEB8] hover:text-[#F4F4F6] hover:bg-white/5',
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`${base} ${variants[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      aria-live="polite"
    >
      {state === 'copied' ? (
        <>
          <Check className="w-4 h-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>{copiedLabel}</span>
        </>
      ) : state === 'error' ? (
        <>
          <Copy className="w-4 h-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>Falha ao copiar</span>
        </>
      ) : (
        <>
          <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
