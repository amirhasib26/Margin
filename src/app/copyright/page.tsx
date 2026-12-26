import type { Metadata } from 'next';
import { Legal } from '@/components/legal';
import { ContactForm } from '@/components/contact-form';
export const metadata: Metadata = { title: 'Copyright and takedowns', description: 'How to report copyrighted material on MARGIN.' };
export default function Copyright() {
  return (
    <Legal title="Copyright and takedowns" intro="Being easy to find online doesn’t make material free to redistribute.">
      <h2>What you may upload</h2>
      <ul><li>Notes, summaries and solutions you wrote yourself.</li><li>Material whose author or licence clearly allows sharing, with credit.</li></ul>
      <p>Don’t upload scanned textbooks, publisher slides, paid course material or another student’s work without permission. Lecturers’ slides and question papers may belong to them or their institution.</p>
      <h2>Reporting infringement</h2>
      <p>Signed-in users can use Report on any note. Rights holders without an account can use the form below. Include:</p>
      <ul><li>The work you own and where it can be checked.</li><li>The MARGIN link to each item.</li><li>A statement that you believe in good faith the use is not authorised.</li><li>A statement that your notice is accurate and you are the owner or act for them, with your full name.</li></ul>
      <h2>What happens next</h2>
      <p>A moderator reviews the notice, hides the material while checking if needed, and removes it if the claim holds. The uploader is told the status changed. An uploader who disagrees can send a counter-notice through the contact form, explaining why they have the right to share it. Accounts that repeatedly infringe are suspended.</p>
      <h2>Send a notice</h2>
      <ContactForm topic="copyright" placeholder="Work, MARGIN links, and your two statements" />
    </Legal>
  );
}
