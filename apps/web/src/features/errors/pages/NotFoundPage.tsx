import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/ui';

export function NotFoundPage() {
  return (
    <div className="s-page">
      <EmptyState as="h1" title="Page not found" action={<Link to="/dashboard" className="s-btn s-btn--primary">Back to dashboard</Link>}>
        The link may be old or mistyped.
      </EmptyState>
    </div>
  );
}
