import {ArrowLeft} from 'lucide-react';
import {Badge, Button, Card, PageContainer, PageHeader} from '../components';

export interface NotFoundPageProps {
  attemptedPath: string;
  onNavigate: (to: string) => void;
}

export function NotFoundPage({attemptedPath, onNavigate}: NotFoundPageProps) {
  return (
    <PageContainer width="narrow" className="space-y-8">
      <PageHeader
        title="Page not found"
        description="No view is registered for this path in UNSTUCK."
      />

      <Card padding="lg" className="space-y-5">
        <div className="flex items-center gap-2.5">
          <Badge tone="neutral">404</Badge>
          <span className="font-mono text-xs text-ink-muted">
            {attemptedPath}
          </span>
        </div>

        <p className="text-sm leading-relaxed text-ink-secondary">
          Return to the dashboard to continue managing your tasks and
          deliverables.
        </p>

        <div className="pt-1">
          <Button
            variant="primary"
            onClick={() => onNavigate('/')}
            leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
          >
            Back to Home
          </Button>
        </div>
      </Card>
    </PageContainer>
  );
}
