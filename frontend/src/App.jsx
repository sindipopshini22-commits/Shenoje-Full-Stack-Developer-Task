import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Outlet, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

async function api(path, userId, options = {}) {
  const headers = { 'X-User-Id': String(userId), ...(options.headers || {}) };
  if (options.body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`/api${path}`, { ...options, headers });
  let data;
  try { data = await response.json(); } catch { throw { status: 400, message: 'Përgjigja e serverit nuk ishte JSON i vlefshëm.' }; }
  if (!response.ok) throw { status: response.status, ...data };
  return data;
}

const formatDate = (value, withTime = false) => value ? new Intl.DateTimeFormat('sq-AL', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(new Date(value)) : '';
const duration = (seconds) => `${Math.round(seconds / 60)} min`;

function Layout({ userId, setUserId, users, counts }) {
  const nav = [['/', 'Shënimet e mia', counts.own], ['/shared', 'Të ndara me mua', counts.shared], ['/trash', 'Koshi', counts.trash]];
  return (
    <main className="mx-auto max-w-6xl p-6">
      <div className="flex h-[600px] overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-300">
        <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-slate-50 md:flex">
          <div className="px-5 pt-5 pb-4 text-base font-semibold">Shënime Takimesh</div>
          <nav className="space-y-0.5 px-3 text-sm">
            {nav.map(([path, label, count]) => <NavLink key={path} to={path} end={path === '/'} className={({ isActive }) => `flex items-center justify-between rounded-md px-2.5 py-1.5 text-sm ${isActive ? 'bg-brand-50 font-medium text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`}><span>{label}</span><span className="text-xs">{count ?? '—'}</span></NavLink>)}
          </nav>
          <div className="mt-auto border-t border-slate-200 p-3">
            <label className="mb-1 block text-xs text-slate-500" htmlFor="user-picker">Përdoruesi</label>
            <select id="user-picker" value={userId} onChange={(event) => setUserId(Number(event.target.value))} className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"><option value="" disabled>Zgjidh përdoruesin</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="border-b border-slate-200 bg-slate-50 p-3 md:hidden">
            <div className="mb-3 font-semibold">Shënime Takimesh</div>
            <nav className="grid grid-cols-3 gap-1 text-xs">{nav.map(([path, label, count]) => <NavLink key={path} to={path} end={path === '/'} className={({ isActive }) => `flex flex-col items-center justify-between rounded-md px-2 py-2 ${isActive ? 'bg-brand-50 font-medium text-brand-700' : 'text-slate-600'}`}><span className="text-center">{label}</span><span>{count ?? '—'}</span></NavLink>)}</nav>
            <label className="mt-3 block text-xs text-slate-500" htmlFor="mobile-user-picker">Përdoruesi</label>
            <select id="mobile-user-picker" value={userId} onChange={(event) => setUserId(Number(event.target.value))} className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm">{users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select>
          </div>
          <Outlet />
        </div>
      </div>
    </main>
  );
}

function PageHeader({ title, action }) { return <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-6 py-4"><h1 className="mr-auto text-lg font-semibold">{title}</h1>{action}</header>; }
function Loading({ label = 'Po ngarkohen shënimet…' }) { return <div className="space-y-3 rounded-xl p-6" role="status"><span className="sr-only">{label}</span><div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" /><div className="h-4 w-1/2 animate-pulse rounded bg-slate-200" /><div className="h-4 w-3/4 animate-pulse rounded bg-slate-200" /></div>; }
function Empty({ title, text }) { return <div className="grid h-44 place-items-center p-4 text-center"><div><p className="font-medium">{title}</p>{text && <p className="mt-1 text-sm text-slate-500">{text}</p>}</div></div>; }
function ErrorState({ error, retry }) { return <div className="absolute right-4 bottom-4 left-4 flex items-start gap-3 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg"><span className="mt-0.5 size-2 shrink-0 rounded-full bg-red-400" /><div className="mr-auto"><p className="font-medium">Diçka shkoi keq</p><p className="text-slate-300">{error?.message || 'Ndodhi një gabim i papritur.'}</p></div>{retry ? <button onClick={retry} className="text-slate-400 hover:text-white">Provo përsëri</button> : null}</div>; }

function plainPreview(value = '') {
  return value.replace(/```[^]*?```/g, ' ').replace(/`([^`]+)`/g, '$1').replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/^#{1,6}\s+/gm, '').replace(/[*_>|~-]/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function NoteCard({ note, shared = false }) {
  return <NavLink to={`/notes/${note.id}`} className="cursor-pointer rounded-lg border border-slate-200 p-4 hover:border-brand-500 hover:shadow-sm"><div className="flex items-start justify-between gap-2"><h3 className="font-medium">{note.title}</h3>{note.shareCount > 0 && <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">E ndarë me {note.shareCount}</span>}</div>{shared && <p className="mt-1 text-xs font-medium text-brand-700">Ndarë nga {note.ownerName}</p>}<p className="mt-1 text-xs text-slate-500">{formatDate(note.meeting_at)} · {duration(note.duration_sec)}</p>{note.preview && <p className="mt-3 line-clamp-2 text-sm text-slate-600">{plainPreview(note.preview)}</p>}</NavLink>;
}

function ListView({ type, userId }) {
  const [items, setItems] = useState(null); const [error, setError] = useState(null); const [search, setSearch] = useState('');
  useEffect(() => { let active = true; setItems(null); setError(null); api(type === 'shared' ? '/notes/shared' : '/notes', userId).then((data) => active && setItems(data.notes)).catch((e) => active && setError(e)); return () => { active = false; }; }, [type, userId]);
  const title = type === 'shared' ? 'Të ndara me mua' : 'Shënimet e mia';
  const visible = (items || []).filter((note) => note.title.toLowerCase().includes(search.toLowerCase()));
  return <><PageHeader title={title} action={<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Kërko sipas titullit…" className="w-64 rounded-lg border border-slate-200 px-3 py-1.5 text-sm placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none" />} />{error ? <ErrorState error={error} /> : !items ? <Loading /> : visible.length === 0 ? <Empty title={items.length ? 'Nuk u gjet asnjë shënim' : 'Nuk keni shënime'} text={items.length ? 'Provoni një kërkim tjetër.' : 'Shënimet shfaqen këtu.'} /> : <div className="grid flex-1 auto-rows-min gap-3 overflow-auto p-6 sm:grid-cols-2 xl:grid-cols-3">{visible.map((note) => <NoteCard key={note.id} note={note} shared={type === 'shared'} />)}</div>}</>;
}

function Markdown({ body }) { return <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: (props) => <a {...props} target="_blank" rel="noreferrer" /> }}>{body}</ReactMarkdown>; }

function NotePage({ userId }) {
  const { id } = useParams(); const navigate = useNavigate();
  const [note, setNote] = useState(null); const [title, setTitle] = useState(''); const [body, setBody] = useState('');
  const [tab, setTab] = useState('write'); const [error, setError] = useState(null); const [fieldErrors, setFieldErrors] = useState({}); const [message, setMessage] = useState(null); const [saving, setSaving] = useState(false);
  useEffect(() => { let active = true; setNote(null); setError(null); api(`/notes/${id}`, userId).then((data) => { if (!active) return; setNote(data.note); setTitle(data.note.title); setBody(data.note.body); }).catch((e) => active && setError(e)); return () => { active = false; }; }, [id, userId]);
  const dirty = Boolean(note?.isOwner && (title !== note.title || body !== note.body));
  useEffect(() => { if (!dirty) return; const handler = (event) => { event.preventDefault(); event.returnValue = ''; }; window.addEventListener('beforeunload', handler); return () => window.removeEventListener('beforeunload', handler); }, [dirty]);
  const leaveTo = (path) => { if (!dirty || window.confirm('Keni ndryshime të paruajtura. Do të largoheni pa i ruajtur?')) navigate(path); };
  const save = async () => { setSaving(true); setFieldErrors({}); setMessage(null); try { const data = await api(`/notes/${id}`, userId, { method: 'PATCH', body: JSON.stringify({ title, body }) }); setNote((current) => ({ ...current, ...data.note, isOwner: true })); setTitle(data.note.title); setBody(data.note.body); setMessage('Shënimi u ruajt me sukses.'); } catch (e) { setFieldErrors(e.errors || {}); setMessage(e.message); } finally { setSaving(false); } };
  const trash = async () => { if (dirty && !window.confirm('Keni ndryshime të paruajtura. Të hidhet shënimi në kosh pa i ruajtur?')) return; try { await api(`/notes/${id}`, userId, { method: 'DELETE' }); window.dispatchEvent(new Event('shenime-refresh-counts')); navigate('/'); } catch (e) { setMessage(e.message); } };
  if (error) return <ErrorState error={error} retry={() => navigate('/')} />;
  if (!note) return <Loading label="Po ngarkohet shënimi…" />;
  return <><header className="flex items-center gap-3 border-b border-slate-200 px-5 py-3 text-sm"><button onClick={() => leaveTo(note.isOwner ? '/' : '/shared')} className="text-slate-500 hover:text-slate-800">← {note.isOwner ? 'Shënimet e mia' : 'Të ndara me mua'}</button>{note.isOwner && <div className="ml-auto flex gap-2"><button onClick={trash} className="rounded-lg px-3 py-1.5 text-red-600 hover:bg-red-50">Hidhe në kosh</button><button onClick={save} disabled={saving} className="rounded-lg bg-brand-600 px-3 py-1.5 font-medium text-white hover:bg-brand-700 disabled:opacity-50">{saving ? 'Po ruhet…' : 'Ruaj'}</button></div>}</header>{message && <div className="mx-5 mt-4 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white">{message}</div>} {!note.isOwner && <div className="m-5 mb-0 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200">Ndarë nga <b className="font-medium">{note.owner_name}</b> · Vetëm për lexim</div>}<div className="space-y-3 p-5">{note.isOwner ? <><input value={title} onChange={(event) => setTitle(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-lg font-semibold focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none" />{fieldErrors.title && <p className="text-xs text-red-600">{fieldErrors.title}</p>}<p className="text-xs text-slate-500">{formatDate(note.meeting_at, true)} · {duration(note.duration_sec)} · Ndryshuar {formatDate(note.updated_at, true)}</p><div className="flex border-b border-slate-200 text-xs"><button onClick={() => setTab('write')} className={`border-b-2 px-3 py-2 ${tab === 'write' ? 'border-brand-600 font-medium text-brand-700' : 'border-transparent text-slate-500'}`}>Shkruaj</button><button onClick={() => setTab('preview')} className={`border-b-2 px-3 py-2 ${tab === 'preview' ? 'border-brand-600 font-medium text-brand-700' : 'border-transparent text-slate-500'}`}>Parapamje</button></div>{tab === 'write' ? <textarea value={body} onChange={(event) => setBody(event.target.value)} className="h-40 w-full resize-none rounded-lg border border-slate-200 p-3 font-mono text-sm focus:border-brand-500 focus:outline-none" /> : <article className="h-40 overflow-auto rounded-lg border border-slate-200 p-3 text-sm text-slate-700"><Markdown body={body} /></article>}{fieldErrors.body && <p className="text-xs text-red-600">{fieldErrors.body}</p>}</> : <><h1 className="text-lg font-semibold">{note.title}</h1><p className="text-xs text-slate-500">{formatDate(note.meeting_at, true)} · {duration(note.duration_sec)}</p><article className="prose max-w-none text-sm text-slate-700"><Markdown body={note.body} /></article></>}</div></>;
}

function TrashView({ userId }) {
  const [items, setItems] = useState(null); const [error, setError] = useState(null); const [confirmId, setConfirmId] = useState(null); const [busy, setBusy] = useState(null);
  const load = () => { setItems(null); setError(null); api('/trash', userId).then((data) => setItems(data.notes)).catch(setError); }; useEffect(load, [userId]);
  const restore = async (id) => { setBusy(id); try { await api(`/trash/${id}/restore`, userId, { method: 'POST' }); await load(); setConfirmId(null); window.dispatchEvent(new Event('shenime-refresh-counts')); } catch (e) { setError(e); } finally { setBusy(null); } };
  const remove = async (id) => { setBusy(id); try { await api(`/trash/${id}`, userId, { method: 'DELETE' }); await load(); setConfirmId(null); window.dispatchEvent(new Event('shenime-refresh-counts')); } catch (e) { setError(e); } finally { setBusy(null); } };
  return <><PageHeader title="Koshi" /><div className="border-b border-slate-200 px-6 py-3 text-sm text-slate-500">Shënimet në kosh nuk shihen nga askush, as nga ata me të cilët i keni ndarë.</div>{error ? <ErrorState error={error} retry={load} /> : !items ? <Loading /> : items.length === 0 ? <Empty title="Koshi është bosh" text="Shënimet që hidhni në kosh shfaqen këtu." /> : <ul className="divide-y divide-slate-100 text-sm">{items.map((note) => <li key={note.id} className={`flex flex-wrap items-center gap-3 px-6 py-3 ${confirmId === note.id ? 'bg-red-50/50' : ''}`}><div className="mr-auto"><p className="font-medium">{note.title}</p><p className="text-xs text-slate-500">Hedhur në kosh më {formatDate(note.trashedAt)}</p></div><button disabled={busy === note.id} onClick={() => restore(note.id)} className="rounded-md border border-slate-200 px-3 py-1 hover:bg-slate-50">Rikthe</button><button disabled={busy === note.id} onClick={() => confirmId === note.id ? remove(note.id) : setConfirmId(note.id)} className={`rounded-md px-3 py-1 ${confirmId === note.id ? 'bg-red-600 font-medium text-white' : 'text-red-600 hover:bg-red-50'}`}>{confirmId === note.id ? 'Konfirmo fshirjen' : 'Fshi përgjithmonë'}</button></li>)}</ul>}</>;
}

export default function App() {
  const [users, setUsers] = useState([]); const [userId, setUserId] = useState(() => Number(localStorage.getItem('shenime-user')) || 1); const [counts, setCounts] = useState({});
  useEffect(() => { fetch('/api/users').then((response) => response.json()).then(setUsers).catch(() => setUsers([])); }, []);
  useEffect(() => { localStorage.setItem('shenime-user', String(userId)); let active = true; const refresh = () => Promise.all([api('/notes', userId), api('/notes/shared', userId), api('/trash', userId)]).then(([own, shared, trash]) => active && setCounts({ own: own.notes.length, shared: shared.notes.length, trash: trash.notes.length })).catch(() => active && setCounts({})); refresh(); window.addEventListener('shenime-refresh-counts', refresh); return () => { active = false; window.removeEventListener('shenime-refresh-counts', refresh); }; }, [userId]);
  return <BrowserRouter><Routes><Route path="/" element={<Layout userId={userId} setUserId={setUserId} users={users} counts={counts} />}><Route index element={<ListView type="own" userId={userId} />} /><Route path="shared" element={<ListView type="shared" userId={userId} />} /><Route path="trash" element={<TrashView userId={userId} />} /><Route path="notes/:id" element={<NotePage userId={userId} />} /><Route path="*" element={<Empty title="Faqja nuk u gjet" text="Kontrolloni adresën dhe provoni përsëri." />} /></Route></Routes></BrowserRouter>;
}
