import { useQueryClient } from '@tanstack/react-query';
import { CloudOff } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { stamp } from '@/lib/format';
import { shownSince } from '@/lib/offline';
import { m } from '@/paraglide/messages';

/** Says that what is on the screen is the last state kept, and from when. */
export function OfflineBar() {
  const cache = useQueryClient().getQueryCache();
  const since = useSyncExternalStore(
    (notify) => cache.subscribe(notify),
    () => shownSince(cache.getAll()),
  );
  if (since === null) return null;
  return (
    <p
      role="status"
      className="m-0 flex items-center justify-center gap-2 border-warning-border border-b bg-warning-surface px-4 py-2 text-[13px] text-warning-foreground"
    >
      <CloudOff className="size-4 shrink-0" aria-hidden="true" />
      {m.offline_since({ time: stamp(since / 1000) })}
    </p>
  );
}
