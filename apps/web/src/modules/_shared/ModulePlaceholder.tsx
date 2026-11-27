import { MODULE_LABELS, type AppModuleCode } from '@cogent/shared';
import { EmptyState } from '@/components/ui';

/** Shown until the module's screens are moved in (HRMS phase 2, Finance phase 3, TMS phase 4). */
export function ModulePlaceholder({ module, phase }: { module: AppModuleCode; phase: number }) {
  const name = module.toUpperCase();
  return (
    <div className="s-page">
      <div className="s-pagehead"><h1>{MODULE_LABELS[module]}</h1></div>
      <EmptyState title={`Coming in phase ${phase}`}>
        The {name} screens move into the suite in phase {phase}. Until then, keep using the current {name} app.
        Your suite access for this module is already set up.
      </EmptyState>
    </div>
  );
}
