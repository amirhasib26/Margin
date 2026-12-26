import { Empty } from '@/components/ui';
export default function NotFound() {
  return <div className="wrap section"><h1 className="sr-only">Page not found</h1><Empty title="This page isn’t here" href="/explore" action="Explore notes">The link may be wrong, or the note was removed or made private.</Empty></div>;
}
