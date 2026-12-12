import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg py-16 px-4">
      <EmptyState
        icon={<ShieldAlert className="h-6 w-6" />}
        title="Page not found"
        description="The page or payment reference you requested does not exist or may have moved."
        action={
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-full bg-[var(--verified)] px-6 text-xs font-bold text-white hover:bg-[var(--verified-hover)]"
          >
            Return home
          </Link>
        }
      />
    </div>
  );
}
