import { AlertTriangle, Loader2 } from 'lucide-react';
import { useStore } from '../state/store';

/** Shown on Dashboard and Feed when GitHub fails to load. */
export function ErrorBanner() {
  const { state, retryGithub } = useStore();
  if (!state.githubFailed) return null;
  return (
    <div role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-[14px] border border-warn-line bg-warn-bg p-4 text-warn">
      <AlertTriangle size={20} aria-hidden className="shrink-0 text-[var(--w-icon)]" />
      <p className="flex-1 min-w-60 text-sm">
        <strong>GitHub could not be loaded.</strong> Showing Slack, Jira and Email. PR reviews may be missing from your feed. Last good sync {state.githubLastSync}.
      </p>
      <button
        type="button" onClick={retryGithub} disabled={state.githubRetrying}
        className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-[var(--w-btn)] px-4 text-sm font-semibold text-black cursor-pointer disabled:opacity-70"
      >
        {state.githubRetrying && <Loader2 size={16} className="wr-spin" aria-hidden />}
        {state.githubRetrying ? 'Retrying…' : 'Retry'}
      </button>
    </div>
  );
}
