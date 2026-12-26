import type { Metadata } from 'next';
import Link from 'next/link';
import { Legal } from '@/components/legal';
export const metadata: Metadata = { title: 'About', description: 'What MARGIN is for.' };
export default function About() {
  return (
    <Legal title="About MARGIN" intro="Good notes travel.">
      <p>Every class has someone whose notes make a hard topic clear. Usually those notes stay in one bag or one group chat. MARGIN gives them a proper shelf, labelled by institution, course and semester, so the next student can find them.</p>
      <p>We start with university and college students in Bangladesh, in English and Bangla, and are built to welcome students elsewhere.</p>
      <h2>What we care about</h2>
      <ul><li>Honest numbers. Counts, ratings and rankings come from real activity.</li><li>Authors stay in control of who sees and downloads their work.</li><li>Respect for copyright. Share what you wrote or are allowed to share.</li></ul>
      <p><Link href="/explore">Explore notes</Link> or <Link href="/upload">share yours</Link>.</p>
    </Legal>
  );
}
