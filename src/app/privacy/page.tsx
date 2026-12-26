import type { Metadata } from 'next';
import Link from 'next/link';
import { Legal } from '@/components/legal';
export const metadata: Metadata = { title: 'Privacy', description: 'What MARGIN collects and why.' };
export default function Privacy() {
  return (
    <Legal title="Privacy notice" intro="What we collect, why, and what others can see.">
      <h2>What we collect</h2>
      <ul><li>Account: name, email address and a password (stored only as a hash by our authentication provider).</li><li>Profile: whatever you choose to add, such as institution, biography, interests and picture.</li><li>Your content: notes, files, reviews, comments, collections and reports.</li><li>Activity: saves, follows, views and downloads, to show your history and count real usage.</li><li>A one-way hash of your network address, to limit abuse and avoid double-counting downloads.</li></ul>
      <h2>What is public</h2>
      <p>Your profile, public notes, reviews and comments. Your email, saved notes, view and download history and private collections are not shown to other users. Administrators can see content, including private uploads, to enforce the rules and the law.</p>
      <h2>Cookies and storage</h2>
      <p>We use cookies to keep you signed in and your browser’s storage to remember the theme. There is no advertising or third-party tracking.</p>
      <h2>Service providers</h2>
      <p>Data is stored with Supabase and the site is served by our hosting provider, which may process it outside Bangladesh.</p>
      <h2>Your choices</h2>
      <p>You can edit your profile and delete your notes, reviews, comments and collections. To get a copy of your data or close your account, <Link href="/contact">contact us</Link>.</p>
    </Legal>
  );
}
