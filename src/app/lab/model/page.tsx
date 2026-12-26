import { notFound } from 'next/navigation';
import dynamic from 'next/dynamic';

const LabModelView = dynamic(
  () => import('./LabModelView').then((m) => m.LabModelView),
  { ssr: false }
);

/** Asset lab for writing manifests. Development only: not part of the public exhibit. */
export default function LabModelPage() {
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_ENABLE_LAB !== '1') notFound();
  return <LabModelView />;
}
