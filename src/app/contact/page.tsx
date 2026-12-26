import type { Metadata } from 'next';
import { Legal } from '@/components/legal';
import { ContactForm } from '@/components/contact-form';
export const metadata: Metadata = { title: 'Contact', description: 'Get in touch with the MARGIN team.' };
export default function Contact() {
  return <Legal title="Contact" intro="Questions, missing institutions, account problems or rights notices."><ContactForm /></Legal>;
}
