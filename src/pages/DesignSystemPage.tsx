import {useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  BrandMark,
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  PageContainer,
  Section,
  Select,
  Tabs,
  Textarea,
} from '../components';
import {COLOR_SWATCHES, TYPE_SAMPLES} from '../data';

type SystemView = 'all' | 'foundations' | 'components';
type DemoTab = 'plan' | 'steps' | 'output';

export interface DesignSystemPageProps {
  onNavigate: (to: string) => void;
}

const VIEW_TABS = [
  {value: 'all' as const, label: 'All'},
  {value: 'foundations' as const, label: 'Color & Type'},
  {value: 'components' as const, label: 'UI Components'},
];

const DEMO_TABS = [
  {value: 'plan' as const, label: 'Plan', icon: <Layers className="h-3.5 w-3.5" aria-hidden="true" />},
  {value: 'steps' as const, label: 'Steps', icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />},
  {value: 'output' as const, label: 'Output', icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" />},
];

const SCOPE_OPTIONS = [
  {label: 'Internship email draft', value: 'email'},
  {label: 'Study plan & checklist', value: 'study'},
  {label: 'Report outline', value: 'report'},
] as const;

export function DesignSystemPage({onNavigate}: DesignSystemPageProps) {
  const [view, setView] = useState<SystemView>('all');
  const [demoTab, setDemoTab] = useState<DemoTab>('plan');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [sampleSearch, setSampleSearch] = useState('');
  const [sampleScope, setSampleScope] = useState('email');
  const [sampleNotes, setSampleNotes] = useState('');

  const showFoundations = view === 'all' || view === 'foundations';
  const showComponents = view === 'all' || view === 'components';

  const triggerLoadingPreview = () => {
    setPreviewLoading(true);
    window.setTimeout(() => setPreviewLoading(false), 1200);
  };

  return (
    <PageContainer className="space-y-12">
      <section className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
          <p className="text-sm font-semibold text-violet-200">
            Visual Identity & Design System
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink-on-dark leading-[1.12]">
            From Overwhelmed to Done.
          </h1>
          <p className="max-w-xl text-sm sm:text-base leading-relaxed text-page-muted">
            UNSTUCK uses one midnight indigo atmosphere, readable glass surfaces,
            and restrained violet accents to keep attention on your next action.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              onClick={() => onNavigate('/')}
              rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
            >
              Open Dashboard
            </Button>
            <Button
              variant="secondary"
              onClick={() => setView(view === 'components' ? 'all' : 'components')}
            >
              {view === 'components' ? 'Show Full System' : 'Browse Components'}
            </Button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <Card variant="navy" padding="lg" className="flex h-full flex-col justify-between gap-8">
            <BrandMark tone="light" size="lg" />
            <p className="font-display text-xl font-semibold text-ink-on-dark leading-snug">
              Calm precision for serious execution.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-navy-800 pt-4 text-xs font-mono text-ink-on-dark-muted tabular-nums">
              <span>#080D18</span>
              <span aria-hidden="true">·</span>
              <span>Glass</span>
              <span aria-hidden="true">·</span>
              <span>#5B4FE9</span>
            </div>
          </Card>
        </div>
      </section>

      <div className="flex flex-col gap-4 border-b border-border-subtle pb-5 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          items={VIEW_TABS}
          value={view}
          onChange={setView}
          ariaLabel="Design system sections"
        />
        <p className="text-xs text-page-muted">
          Shared tokens and UI primitives used across UNSTUCK
        </p>
      </div>

      {showFoundations && (
        <div className="space-y-12">
          <Section
            title="Color palette"
            description="A midnight backdrop, readable glass surfaces, and a restrained violet accent system keep the interface cohesive."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {COLOR_SWATCHES.map((swatch) => (
                <Card key={swatch.token} padding="none" className="overflow-hidden">
                  <div
                    className={`h-20 w-full ${swatch.swatchClass} ${
                      swatch.border ? 'border-b border-border-subtle' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <div className="space-y-1 p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-navy-900">
                        {swatch.name}
                      </span>
                      <span className="font-mono text-xs text-ink-muted tabular-nums">
                        {swatch.hex}
                      </span>
                    </div>
                    <p className="text-xs text-ink-secondary">{swatch.usage}</p>
                  </div>
                </Card>
              ))}
            </div>
          </Section>

          <Section title="Typography">
            <Card padding="none" className="divide-y divide-border-subtle">
              {TYPE_SAMPLES.map((item) => (
                <div
                  key={item.role}
                  className="grid gap-3 p-6 sm:grid-cols-12 sm:items-baseline sm:gap-6"
                >
                  <div className="sm:col-span-4 space-y-0.5">
                    <div className="text-sm font-medium text-navy-900">
                      {item.role}
                    </div>
                    <div className="text-xs text-ink-muted">
                      {item.family} · {item.spec}
                    </div>
                  </div>
                  <div className="sm:col-span-8">
                    <p className={item.className}>{item.sample}</p>
                  </div>
                </div>
              ))}
            </Card>
          </Section>
        </div>
      )}

      {showComponents && (
        <div className="space-y-12">
          <Section title="Buttons">
            <Card className="space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary">Primary Violet</Button>
                <Button variant="accent">Violet Accent</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button
                  variant="danger"
                  leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                >
                  Remove
                </Button>
                <Button
                  variant="accent"
                  loading={previewLoading}
                  onClick={triggerLoadingPreview}
                >
                  {previewLoading ? 'Working…' : 'Test Loading'}
                </Button>
              </div>
            </Card>
          </Section>

          <Section title="Badges">
            <Card>
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge tone="neutral">Not started</Badge>
                <Badge tone="navy">Career</Badge>
                <Badge
                  tone="violet"
                  icon={<SlidersHorizontal className="h-3 w-3" aria-hidden="true" />}
                >
                  In progress
                </Badge>
                <Badge
                  tone="success"
                  icon={<CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                >
                  Completed
                </Badge>
                <Badge
                  tone="warning"
                  icon={<Clock className="h-3 w-3" aria-hidden="true" />}
                >
                  Waiting for info
                </Badge>
                <Badge
                  tone="danger"
                  icon={<AlertCircle className="h-3 w-3" aria-hidden="true" />}
                >
                  High priority
                </Badge>
              </div>
            </Card>
          </Section>

          <Section title="Inputs">
            <Card>
              <div className="grid gap-6 md:grid-cols-2">
                <Input
                  label="Search items"
                  placeholder="Find a task or draft..."
                  value={sampleSearch}
                  onChange={(event) => setSampleSearch(event.target.value)}
                  leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
                />
                <Select
                  label="Deliverable format"
                  options={SCOPE_OPTIONS}
                  value={sampleScope}
                  onChange={(event) => setSampleScope(event.target.value)}
                />
                <Textarea
                  label="Context notes"
                  placeholder="Add helpful context..."
                  value={sampleNotes}
                  onChange={(event) => setSampleNotes(event.target.value)}
                />
                <Input
                  label="Validation error example"
                  defaultValue="2026-02-31"
                  error="Please enter a valid calendar date."
                />
              </div>
            </Card>
          </Section>

          <Section title="Cards & navigation">
            <div className="grid gap-5 md:grid-cols-3">
              <Card variant="default">
                <CardHeader>
                  <CardTitle>Default surface</CardTitle>
                  <CardDescription>Translucent glass card with a soft border and restrained blur.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Breadcrumb
                    items={[{label: 'Home', to: '/'}, {label: 'Design System'}]}
                    onNavigate={onNavigate}
                  />
                </CardContent>
                <CardFooter>
                  <span className="text-xs text-ink-muted">Elevation 1</span>
                </CardFooter>
              </Card>

              <Card variant="interactive">
                <CardHeader>
                  <CardTitle>Interactive surface</CardTitle>
                  <CardDescription>Subtle hover emphasis for clickable items.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Tabs
                    items={DEMO_TABS}
                    value={demoTab}
                    onChange={setDemoTab}
                    variant="segmented"
                    ariaLabel="Example segmented tabs"
                  />
                </CardContent>
              </Card>

              <Card variant="navy">
                <CardHeader>
                  <CardTitle className="text-ink-on-dark">Deep navy surface</CardTitle>
                  <CardDescription className="text-ink-on-dark-muted">
                    Reserved for brand anchors and Rescue Mode.
                  </CardDescription>
                </CardHeader>
                <CardFooter className="border-navy-800">
                  <Button
                    variant="accent"
                    size="sm"
                    onClick={() => onNavigate('/rescue')}
                  >
                    Open Rescue Mode
                  </Button>
                </CardFooter>
              </Card>
            </div>
          </Section>
        </div>
      )}
    </PageContainer>
  );
}
