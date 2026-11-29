import { clsx } from 'clsx';
import { HeartHandshake } from 'lucide-react';

/** Marca do Instituto Elo, com opção de contraste para fundos escuros. */
export function Logo({ grande = false, inverso = false }: { grande?: boolean; inverso?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={clsx(
          'flex shrink-0 items-center justify-center text-white',
          inverso ? 'bg-white/10' : 'bg-primary',
          grande ? 'size-[54px] rounded-xl' : 'size-6 rounded-md',
        )}
        aria-hidden
      >
        <HeartHandshake className={grande ? 'size-7' : 'size-3.5'} strokeWidth={2.2} />
      </span>
      <div className="leading-none">
        <p className={clsx('font-bold tracking-tight', inverso ? 'text-white' : 'text-brand', grande ? 'text-[36px] leading-[40px]' : 'text-[18px] leading-6')}>
          Instituto Elo
        </p>
        <p className={clsx(inverso ? 'text-white/65' : 'text-muted', grande ? 'mt-0.5 text-[16px]' : 'text-[11px]')}>Gestão de Comunidade</p>
      </div>
    </div>
  );
}
