import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/ui';

export function ForbiddenPage() {
  return (
    <div className="s-page">
      <EmptyState as="h1" title="You don’t have access to this page" action={<Link to="/dashboard" className="s-btn s-btn--primary">Back to dashboard</Link>}>
        If you need it for your work, ask an administrator to add the right role to your account.
      </EmptyState>
    </div>
  );
}
