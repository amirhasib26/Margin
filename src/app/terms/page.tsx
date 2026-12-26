import type { Metadata } from 'next';
import Link from 'next/link';
import { Legal } from '@/components/legal';
export const metadata: Metadata = { title: 'Terms', description: 'The rules for using MARGIN.' };
export default function Terms() {
  return (
    <Legal title="Terms of use" intro="Plain rules for a shared library.">
      <h2>Your content</h2><p>You keep ownership of what you upload. You give MARGIN permission to store it and show it to the audience you choose, and to let readers download it if you allow downloads. You confirm you have the right to share it.</p>
      <h2>Acceptable use</h2><ul><li>No infringing, unlawful, abusive or misleading content.</li><li>No leaked exam papers or other material that helps cheat.</li><li>No spam, automated scraping or attempts to bypass access controls.</li></ul>
      <h2>Moderation</h2><p>We may hide or remove content and suspend accounts that break these rules. A note with several independent reports is hidden until reviewed.</p>
      <h2>Accuracy</h2><p>Notes are written by students and may contain mistakes. Check important points against your course material. The service is provided as it is, without warranties.</p>
      <h2>Copyright</h2><p>See <Link href="/copyright">copyright and takedowns</Link>.</p>
    </Legal>
  );
}
