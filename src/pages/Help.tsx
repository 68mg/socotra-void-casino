import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Send } from 'lucide-react';
import { useStore } from '../hooks/useStore';
import { patch } from '../services/actions';
import { uid } from '../services/store';
import { toast } from '../components/Toast';
import { ago } from '../utils/format';

const FAQ = [
  ['Is this gambling?', 'When you play with deposited Gold, yes: you stake EarthMC in-game Gold and every game has a house edge, so over time you will lose more than you win. It never involves real money — Gold can’t be bought or sold for cash here, and trading EarthMC Gold for real money breaks EarthMC’s rules. Practice mode is always free. 18+ only.'],
  ['How do I deposit Gold?', 'Open the Wallet page, log in, link your Minecraft account and verify it with a tiny payment. Then choose an amount: we show you a /pay command with a unique amount (a few Gold above what you asked for) to type in EarthMC chat. Your Gold appears within about a minute, and all of it is added to your balance.'],
  ['How do I withdraw?', 'Request a withdrawal on the Wallet page. The Gold leaves your balance straight away and a staff member sends it to your Minecraft account with /pay, usually within 24 hours. You can cancel until staff start the payout.'],
  ['My deposit hasn’t arrived', 'Make sure you paid the exact amount shown, in one payment, from the linked account, before the timer ran out. If it still doesn’t appear, it goes to staff review automatically, or open a support ticket below with the time you paid.'],
  ['Is this an official EarthMC site?', 'No. It’s an unofficial community project. It only reads public data from the official EarthMC API and never asks for your Minecraft or Microsoft password.'],
  ['Do I get free Gold?', 'No. Everyone starts with 0 Gold; Gold only comes from your deposits. Practice mode lets you play every game with nothing at stake.'],
  ['Are the games fair?', 'Every game publishes its rules, probabilities and return-to-player. Outcomes come from the browser’s cryptographically secure random generator (or the server when the online backend is used). Ranks, cosmetics and staff can’t change odds.'],
  ['What happens if I leave mid-round?', 'Instant games always settle their result. Cash-out games (Mines, Tower, Block Drop, Higher or Lower, Elytra Crash) cash out automatically if you have progress; card hands in progress are forfeited.'],
  ['How do ranks work?', 'You earn 10 XP per round no matter the bet, plus bonus XP for new games and achievements. Ranks run from Coal to Ender Legend.'],
];

export default function Help() {
  const tickets = useStore((s) => s.admin.tickets);
  const me = useStore((s) => s.profile.username);
  const [form, setForm] = useState({ subject: '', body: '' });
  const [reportForm, setReportForm] = useState({ target: '', reason: '' });
  const submit = () => {
    if (form.subject.trim().length < 3 || form.body.trim().length < 10) return toast('Please add a subject and a few details.', 'error');
    patch((s) => ({ ...s, admin: { ...s.admin, tickets: [{ id: uid(), ts: Date.now(), from: me, subject: form.subject.slice(0, 120), body: form.body.slice(0, 2000), status: 'open' as const }, ...s.admin.tickets] } }));
    setForm({ subject: '', body: '' });
    toast('Ticket submitted. Staff will reply here.', 'success');
  };
  const report = () => {
    if (reportForm.target.trim().length < 3 || reportForm.reason.trim().length < 5) return toast('Enter the player name and a reason.', 'error');
    patch((s) => ({ ...s, admin: { ...s.admin, reports: [{ id: uid(), ts: Date.now(), reporter: me, target: reportForm.target.slice(0, 16), reason: reportForm.reason.slice(0, 500), status: 'open' as const }, ...s.admin.reports] } }));
    setReportForm({ target: '', reason: '' });
    toast('Report sent to moderators.', 'success');
  };
  const mine = tickets.filter((t) => t.from === me);
  return (
    <div className="space-y-6 max-w-4xl">
      <h1 className="text-2xl font-extrabold">Help Center</h1>
      <section className="panel p-5"><h2 className="font-bold mb-3">Frequently asked questions</h2>
        <div className="space-y-2">{FAQ.map(([q, a]) => <details key={q} className="panel-2 p-3"><summary className="font-semibold cursor-pointer">{q}</summary><p className="text-sm text-muted mt-2">{a}</p></details>)}</div>
        <p className="text-sm text-muted mt-3">Every game has a “Rules & odds” button. See also <Link to="/responsible-play" className="underline">Responsible Play</Link>.</p>
      </section>
      <div className="grid md:grid-cols-2 gap-4">
        <section className="panel p-5 space-y-3"><h2 className="font-bold">Contact support</h2>
          <input className="input" placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} aria-label="Subject" />
          <textarea className="input" rows={4} placeholder="How can we help?" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} aria-label="Message" />
          <button className="btn-void" onClick={submit}><Send className="w-4 h-4" /> Submit ticket</button>
        </section>
        <section className="panel p-5 space-y-3"><h2 className="font-bold">Report a player</h2>
          <input className="input" placeholder="Username" value={reportForm.target} onChange={(e) => setReportForm({ ...reportForm, target: e.target.value })} aria-label="Reported username" />
          <textarea className="input" rows={4} placeholder="What happened?" value={reportForm.reason} onChange={(e) => setReportForm({ ...reportForm, reason: e.target.value })} aria-label="Reason" />
          <button className="btn-ghost" onClick={report}>Send report</button>
        </section>
      </div>
      <section className="panel p-5"><h2 className="font-bold mb-3">My tickets</h2>
        {mine.length ? mine.map((t) => <div key={t.id} className="panel-2 p-3 mb-2"><div className="flex justify-between"><b>{t.subject}</b><span className="chip bg-white/10">{t.status}</span></div><p className="text-sm text-muted">{t.body}</p>{t.reply && <p className="text-sm mt-2 text-emerald">Staff: {t.reply}</p>}<div className="text-xs text-muted">{ago(t.ts)}</div></div>) : <p className="text-sm text-muted">No tickets yet.</p>}
      </section>
    </div>
  );
}
