import { sendMessage } from '@/actions/contact';
import { ActionForm, Submit } from './forms';
export function ContactForm({ topic = 'general', placeholder }: { topic?: string; placeholder?: string }) {
  return (
    <ActionForm action={sendMessage} className="panel grid max-w-xl gap-3" hideOnSuccess>
      <label className="field"><span className="label">Name</span><input className="input" name="name" required maxLength={100} autoComplete="name" /></label>
      <label className="field"><span className="label">Email</span><input className="input" name="email" type="email" required autoComplete="email" /></label>
      <label className="field"><span className="label">Topic</span><select className="input" name="topic" defaultValue={topic}><option value="general">General</option><option value="copyright">Copyright notice</option><option value="privacy">Privacy request</option><option value="account">My account</option></select></label>
      <label className="field"><span className="label">Message</span><textarea className="input" name="message" required minLength={10} maxLength={4000} placeholder={placeholder} /></label>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" />
      <div><Submit>Send message</Submit></div>
    </ActionForm>
  );
}
