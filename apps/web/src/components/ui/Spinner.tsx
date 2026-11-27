export function Spinner({ size = 20 }: { size?: number }) {
  return <span className="s-spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function FullPageSpinner({ label }: { label: string }) {
  return (
    <div className="s-fullpage" role="status" aria-live="polite">
      <Spinner size={28} />
      <span>{label}</span>
    </div>
  );
}

export function SkeletonRows({ rows = 6, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} aria-hidden="true">
          {Array.from({ length: cols }).map((__, c) => (
            <td key={c}><span className="s-skel" /></td>
          ))}
        </tr>
      ))}
    </>
  );
}
