import { useMemo, useState } from 'react';
import bgOffice from '../assets/office.jpg';
import { useNavigate } from 'react-router-dom';
import {
  Search, ChevronRight, CheckSquare, CalendarDays, Megaphone,
  Plus, ArrowUpRight, Clock3, MapPin, CheckCircle2, Video, MessageCircle
} from 'lucide-react';

const tasks = [
  { id: 1, title: 'Complete Q4 product presentation', project: 'Product Launch', due: 'Today, 4:00 PM', priority: 'High', progress: 75, color: '#8BCB68' },
  { id: 2, title: 'Review communication strategy', project: 'Marketing Team', due: 'Tomorrow, 11:00 AM', priority: 'Medium', progress: 45, color: '#E8B65B' },
  { id: 3, title: 'Update project documentation', project: 'Internal System', due: 'Nov 12, 2026', priority: 'Low', progress: 90, color: '#83A9D8' },
];

const events = [
  { id: 1, day: '09', month: 'NOV', title: 'Weekly Team Sync', time: '09:30 AM – 10:00 AM', location: 'Meeting Room A', type: 'Meeting' },
  { id: 2, day: '09', month: 'NOV', title: 'Product Sprint Review', time: '02:00 PM – 03:00 PM', location: 'Google Meet', type: 'Online' },
  { id: 3, day: '11', month: 'NOV', title: 'Design Collaboration', time: '10:00 AM – 11:00 AM', location: 'Creative Hub', type: 'Meeting' },
];

const conversations = [
  { id: 1, name: 'Minh Anh', message: 'I have shared the latest design files.', time: '10:42 AM', unread: 2, initials: 'MA', color: 'bg-violet-100 text-violet-700' },
  { id: 2, name: 'Development Team', message: 'Quang: The new build is ready for testing.', time: '09:18 AM', unread: 1, initials: 'DT', color: 'bg-emerald-100 text-emerald-700' },
  { id: 3, name: 'Hoàng Nam', message: 'Thanks! Let’s discuss this in the meeting.', time: 'Yesterday', unread: 0, initials: 'HN', color: 'bg-amber-100 text-amber-700' },
];

export default function DashboardPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const filteredTasks = useMemo(
    () => tasks.filter((t) => `${t.title} ${t.project}`.toLowerCase().includes(search.toLowerCase())),
    [search]
  );
  
  const filteredMessages = useMemo(
    () => conversations.filter((m) => `${m.name} ${m.message}`.toLowerCase().includes(search.toLowerCase())),
    [search]
  );
  
  const unreadMessages = conversations.reduce((sum, item) => sum + item.unread, 0);

  const goTo = (path) => navigate(path);

  return (
    // Sử dụng w-full và padding để vừa vặn với MainLayout
    <div className="w-full bg-[#F3F4F6] font-sans text-[#172019] min-h-full">
      <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-7 sm:py-8 xl:px-10">
        
        {/* WELCOME */}
        <section className="relative mb-6 overflow-hidden rounded-[22px] bg-[#101812] px-6 py-6 text-white shadow-sm sm:px-8 sm:py-7">
          <div className="pointer-events-none absolute -right-12 -top-28 h-72 w-72 rounded-full border-[34px] border-[#a3f36b]/[0.07]" />
          <div className="pointer-events-none absolute right-28 top-[-90px] h-56 w-56 rounded-full bg-[#a3f36b]/10 blur-[70px]" />
          <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#a3f36b]/20 bg-[#a3f36b]/10 px-3 py-1.5 text-[10px] font-semibold tracking-wide text-[#b9ee9b]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#a3f36b]" /> MONDAY, NOVEMBER 09, 2026
              </div>
              <h2 className="text-[25px] font-bold tracking-tight sm:text-[30px]">
                Good morning, Hương Quỳnh <span>👋</span>
              </h2>
              <p className="mt-2 max-w-xl text-xs leading-6 text-white/55 sm:text-sm">
                Here’s what’s happening across your workspace today. Let’s make it a productive one.
              </p>
            </div>
            <button onClick={() => goTo('/tasks')} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-[#a3e477] px-5 text-xs font-bold text-[#182414] transition hover:-translate-y-0.5 hover:bg-[#91d765] sm:self-center">
              View my tasks <ArrowUpRight size={16} />
            </button>
          </div>
        </section>

        {/* SUMMARY */}
        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="Tasks in progress" value="08" detail="3 tasks due this week" icon={CheckSquare} accent="green" onClick={() => goTo('/tasks')} />
          <SummaryCard label="Due soon" value="03" detail="1 task due today" icon={Clock3} accent="orange" onClick={() => goTo('/tasks')} />
          <SummaryCard label="Upcoming meetings" value="04" detail="Next meeting at 09:30 AM" icon={CalendarDays} accent="blue" onClick={() => goTo('/calendar')} />
          <SummaryCard label="Unread messages" value={String(unreadMessages).padStart(2, '0')} detail="Across your conversations" icon={MessageCircle} accent="purple" onClick={() => goTo('/chat')} />
        </section>

        {/* CONTENT GRID */}
        <section className="grid grid-cols-1 gap-5 2xl:grid-cols-[1.25fr_0.85fr]">
          <div className="space-y-5">
            
            {/* ANNOUNCEMENT */}
            <div className="rounded-[20px] border border-[#e9ede8] bg-white p-5 shadow-[0_3px_15px_rgba(20,35,25,0.025)] sm:p-6">
              <SectionHeading eyebrow="STAY INFORMED" title="Latest announcement" action="View all" onAction={() => goTo('/announcements')} />
              <button onClick={() => goTo('/announcements')} className="mt-5 flex w-full flex-col gap-4 rounded-2xl border border-[#e8f0e3] bg-[#f8fbf6] p-4 text-left transition hover:border-[#c8dfb9] hover:bg-[#f4f9f0] sm:flex-row sm:items-center sm:p-5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#e7f4df] text-[#659448]">
                  <Megaphone size={22} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#e5f3dc] px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-[#557d3e]">Company update</span>
                    <span className="text-[10px] text-gray-400">Nov 08, 2026</span>
                  </div>
                  <h3 className="text-sm font-bold text-[#26332a] sm:text-[15px]">Important: Updated internal communication guidelines</h3>
                  <p className="mt-1.5 text-xs leading-5 text-gray-500">Please review the latest company guidelines for internal communication and information security. The updated policy takes effect this week.</p>
                </div>
                <ChevronRight size={19} className="hidden shrink-0 text-gray-400 sm:block" />
              </button>
            </div>

            {/* TASKS */}
            <div className="rounded-[20px] border border-[#e9ede8] bg-white p-5 shadow-[0_3px_15px_rgba(20,35,25,0.025)] sm:p-6">
              <SectionHeading eyebrow="YOUR WORKLOAD" title="My tasks" action="View all tasks" onAction={() => goTo('/tasks')} />
              <div className="mt-4 divide-y divide-[#f0f2ef]">
                {filteredTasks.map((task) => (
                  <button key={task.id} onClick={() => goTo('/tasks')} className="flex w-full flex-col gap-3 py-4 text-left transition hover:bg-[#fbfcfa] sm:flex-row sm:items-center sm:gap-4">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#f3f7f0] text-[#719c56]"><CheckCircle2 size={16} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-[#303b33]">{task.title}</span>
                        <span className="mt-1 block text-[10px] text-gray-400">{task.project}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-3 pl-11 sm:w-[190px] sm:pl-0">
                      <span className="min-w-0 flex-1">
                        <span className="mb-1 flex items-center justify-between text-[9px] text-gray-400"><span>Progress</span><span>{task.progress}%</span></span>
                        <span className="block h-1.5 overflow-hidden rounded-full bg-gray-100">
                          <span className="block h-full rounded-full" style={{ width: `${task.progress}%`, backgroundColor: task.color }} />
                        </span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-bold ${task.priority === 'High' ? 'bg-red-50 text-red-600' : task.priority === 'Medium' ? 'bg-amber-50 text-amber-700' : 'bg-blue-50 text-blue-600'}`}>{task.priority}</span>
                    </div>
                    <span className="pl-11 text-[10px] font-medium text-gray-400 sm:w-[125px] sm:pl-0 sm:text-right">{task.due}</span>
                  </button>
                ))}
                {filteredTasks.length === 0 && <p className="py-8 text-center text-xs text-gray-400">No tasks match your search.</p>}
              </div>
              <button onClick={() => goTo('/tasks')} className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#668f4b] hover:text-[#3e672b]">Open task manager <ArrowUpRight size={13} /></button>
            </div>
          </div>

          <div className="space-y-5">
            {/* EVENTS */}
            <div className="rounded-[20px] border border-[#e9ede8] bg-white p-5 shadow-[0_3px_15px_rgba(20,35,25,0.025)] sm:p-6">
              <SectionHeading eyebrow="SAVE THE DATE" title="Upcoming events" action="Calendar" onAction={() => goTo('/calendar')} />
              <div className="mt-4 space-y-2">
                {events.map((event) => (
                  <button key={event.id} onClick={() => goTo('/calendar')} className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-[#f8faf7]">
                    <div className="flex h-[54px] w-[50px] shrink-0 flex-col items-center justify-center rounded-xl bg-[#f0f7eb]">
                      <span className="text-[18px] font-extrabold leading-5 text-[#456d32]">{event.day}</span>
                      <span className="mt-0.5 text-[9px] font-bold tracking-wider text-[#7a9a68]">{event.month}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#303b33]">{event.title}</p>
                      <p className="mt-1 flex items-center gap-1 text-[10px] text-gray-400"><Clock3 size={11} /> {event.time}</p>
                      <p className="mt-1 flex items-center gap-1 text-[10px] text-gray-400">{event.type === 'Online' ? <Video size={11} /> : <MapPin size={11} />}{event.location}</p>
                    </div>
                    <ChevronRight size={15} className="shrink-0 text-gray-300" />
                  </button>
                ))}
              </div>
              <button onClick={() => goTo('/calendar')} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#e8eee4] py-2.5 text-[11px] font-bold text-[#668f4b] transition hover:bg-[#f7fbf4]"><Plus size={14} /> View full calendar</button>
            </div>

            {/* MESSAGES */}
            <div className="rounded-[20px] border border-[#e9ede8] bg-white p-5 shadow-[0_3px_15px_rgba(20,35,25,0.025)] sm:p-6">
              <SectionHeading eyebrow="KEEP IN TOUCH" title="Recent messages" action="Open chat" onAction={() => goTo('/chat')} />
              <div className="mt-4 space-y-1">
                {filteredMessages.map((item) => (
                  <button key={item.id} onClick={() => goTo('/chat')} className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-[#f8faf7]">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${item.color}`}>{item.initials}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-bold text-[#303b33]">{item.name}</p>
                        <span className="shrink-0 text-[9px] text-gray-400">{item.time}</span>
                      </div>
                      <p className="truncate text-[10px] text-gray-400">{item.message}</p>
                    </div>
                    {item.unread > 0 && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#91c96d] px-1.5 text-[9px] font-bold text-white">{item.unread}</span>}
                  </button>
                ))}
                {filteredMessages.length === 0 && <p className="py-6 text-center text-xs text-gray-400">No conversations match your search.</p>}
              </div>
              <button onClick={() => goTo('/chat')} className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#668f4b] hover:text-[#3e672b]">Go to messages <ArrowUpRight size={13} /></button>
            </div>
          </div>
        </section>

        <footer className="mt-7 flex flex-col items-center justify-between gap-2 border-t border-[#e6eae5] pt-5 text-[10px] text-gray-400 sm:flex-row">
          <span>© 2026 KoQo-Tech Enterprise. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <button onClick={() => goTo('/settings')} className="hover:text-gray-700">Help center</button>
            <button onClick={() => goTo('/settings')} className="hover:text-gray-700">Privacy</button>
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#82c65b]" />All systems operational</span>
          </div>
        </footer>
      </main>
    </div>
  );
}

function SectionHeading({ eyebrow, title, action, onAction }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div>
        <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.17em] text-[#82a66e]">{eyebrow}</p>
        <h3 className="text-[16px] font-extrabold tracking-tight text-[#26332a]">{title}</h3>
      </div>
      <button onClick={onAction} className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-[#6d964f] transition hover:text-[#355d27]">
        {action} <ChevronRight size={13} />
      </button>
    </div>
  );
}

function SummaryCard({ label, value, detail, icon: Icon, accent, onClick }) {
  const styles = {
    green: 'bg-[#edf7e8] text-[#67984b]',
    orange: 'bg-[#fff5e8] text-[#d2943d]',
    blue: 'bg-[#edf4fc] text-[#6793c4]',
    purple: 'bg-[#f3effc] text-[#9274c7]',
  };
  
  return (
    <button onClick={onClick} className="group rounded-[18px] border border-[#e9ede8] bg-white p-5 text-left shadow-[0_3px_15px_rgba(20,35,25,0.025)] transition duration-200 hover:-translate-y-1 hover:border-[#d7e6ce] hover:shadow-[0_10px_25px_rgba(20,35,25,0.06)]">
      <div className="flex items-start justify-between">
        <span className="text-[11px] font-semibold text-gray-500">{label}</span>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${styles[accent]}`}><Icon size={18} /></span>
      </div>
      <div className="mt-3 flex items-end justify-between">
        <span className="text-[30px] font-extrabold leading-none tracking-[-0.04em] text-[#1d2921]">{value}</span>
        <ArrowUpRight size={16} className="mb-1 text-gray-300 transition group-hover:text-[#6d964f]" />
      </div>
      <p className="mt-2 text-[10px] text-gray-400">{detail}</p>
    </button>
  );
}