import { CheckCircle2, AlertTriangle, XCircle, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PipelineNode {
  label: string;
  sublabel?: string;
  state: 'idle' | 'active' | 'pass' | 'warn' | 'fail';
}

export function ProtocolPipeline({ nodes }: { nodes: PipelineNode[] }) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
      {nodes.map((node, i) => {
        const toneMap = {
          idle: 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
          active: 'border-[var(--info-border)] bg-[var(--info-soft)] text-[var(--info-text)] ring-1 ring-[var(--info-border)]',
          pass: 'border-[var(--verified-border)] bg-[var(--mint-wash)] text-[var(--verified-text)]',
          warn: 'border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber-text)]',
          fail: 'border-[var(--clay-border)] bg-[var(--clay-soft)] text-[var(--clay-text)]',
        }[node.state];

        return (
          <div
            key={node.label}
            className={cn(
              'relative flex flex-col justify-between rounded-2xl border p-3.5 transition-colors',
              toneMap
            )}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono text-[10px] font-bold opacity-75">
                0{i + 1}
              </span>
              {node.state === 'pass' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : node.state === 'warn' ? (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              ) : node.state === 'fail' ? (
                <XCircle className="h-4 w-4 shrink-0" />
              ) : (
                <Circle
                  className={cn(
                    'h-3.5 w-3.5 shrink-0',
                    node.state === 'active' ? 'fill-current' : 'opacity-40'
                  )}
                />
              )}
            </div>
            <div className="mt-2.5">
              <p className="text-xs font-bold leading-tight">{node.label}</p>
              {node.sublabel && (
                <p className="mt-0.5 text-[11px] opacity-85 truncate">
                  {node.sublabel}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
