import Link from 'next/link';
import { Logo } from './logo';

export function Footer() {
  const social = [
    ['Facebook', process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK], ['LinkedIn', process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN],
    ['X', process.env.NEXT_PUBLIC_SOCIAL_X], ['GitHub', process.env.NEXT_PUBLIC_SOCIAL_GITHUB],
  ].filter((s): s is [string, string] => Boolean(s[1]));
  const cols: [string, [string, string][]][] = [
    ['Library', [['/explore', 'Explore notes'], ['/subjects', 'Subjects'], ['/institutions', 'Institutions'], ['/community', 'Community'], ['/upload', 'Share your notes']]],
    ['MARGIN', [['/about', 'About'], ['/contact', 'Contact']]],
    ['Policies', [['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/copyright', 'Copyright and takedowns']]],
  ];
  return (
    <footer className="rule-top mt-16 bg-surface">
      <div className="wrap grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div><Logo /><p className="muted mt-3">Good notes travel.</p></div>
        {cols.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2 className="!font-sans !text-sm !font-bold !tracking-normal">{title}</h2>
            <ul className="mt-2 grid gap-1">{links.map(([h, l]) => <li key={h}><Link href={h} className="muted inline-block py-1 text-sm no-underline hover:underline">{l}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
      <div className="wrap rule-top flex flex-wrap justify-between gap-3 py-5 text-sm muted">
        <p>© {new Date().getFullYear()} MARGIN. Notes remain the property of their authors and rights holders.</p>
        {social.length > 0 && <ul className="flex gap-4">{social.map(([l, h]) => <li key={l}><a href={h} rel="noopener noreferrer" target="_blank">{l}</a></li>)}</ul>}
      </div>
    </footer>
  );
}
