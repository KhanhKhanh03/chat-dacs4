import { useMemo, useState, useEffect } from 'react';
import bgOffice from '../assets/office.jpg';
import { useNavigate } from 'react-router-dom';
import {
  Search, ChevronRight, CalendarDays, Megaphone,
  Plus, ArrowUpRight, Clock3, MapPin, Video, MessageCircle,
  FolderOpen, CheckSquare, Bell
} from 'lucide-react';
import dayjs from 'dayjs';
import { useAuth } from '../contexts/AuthContext';
import { useChat } from '../contexts/ChatContext';
import { eventApi } from '../api/eventApi';
import { announcementApi } from '../api/announcementApi';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { conversations, totalUnread } = useChat();
  
  
  const [events, setEvents] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  // ================= FETCH DATA =================
  useEffect(() => {
    const fetchData = async () => {
      try {
        // 1. Fetch Events (tháng hiện tại)
        const currentMonth = dayjs().month() + 1;
        const currentYear = dayjs().year();
        const eventRes = await eventApi.getAll(currentMonth, currentYear);
        setEvents(eventRes.data.events || []);

        // 2. Fetch Announcements
        const annRes = await announcementApi.getAll();
        setAnnouncements(annRes.data || []);
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchData();
    }
  }, [user]);

  // ================= FORMAT DATA CHO UI =================
  
  // 1. Format Events (Lấy 3 event gần nhất)
  // 1. Format Events — chỉ lấy event từ hôm nay trở đi, sort theo thời gian tăng dần
const formattedEvents = useMemo(() => {
  const now = dayjs();
  return [...events]
    .filter(e => dayjs(e.start).isAfter(now.startOf('day')))   // bỏ event đã qua
    .sort((a, b) => new Date(a.start) - new Date(b.start))     // gần nhất lên đầu
    .slice(0, 3)
    .map(e => {
      const d = dayjs(e.start);
      const end = e.end ? dayjs(e.end) : null;
      let timeText = d.format('h:mm A');
      if (end) timeText += ` – ${end.format('h:mm A')}`;

      return {
        id: e._id,
        day: d.format('DD'),
        month: d.format('MMM').toUpperCase(),
        title: e.title,
        time: timeText,
        location: e.location || (e.onlineLink ? 'Online' : 'Not specified'),
        type: e.onlineLink ? 'Online' : 'Meeting'
      };
    });
}, [events]);

  // 2. Format Conversations (Lấy 3 chat gần nhất)
  // 2. Format Conversations — bỏ chat trống, sort theo tin nhắn mới nhất
const formattedConversations = useMemo(() => {
  const colors = [
    'bg-violet-100 text-violet-700',
    'bg-emerald-100 text-emerald-700',
    'bg-amber-100 text-amber-700',
    'bg-blue-100 text-blue-700',
    'bg-rose-100 text-rose-700'
  ];
  
  return [...conversations]
    .filter(c => c.lastMessage?.createdAt)                        // bỏ conversation chưa có tin nhắn
    .sort((a, b) =>
      new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt)
    )                                                              // mới nhất lên đầu
    .slice(0, 3)
    .map((c, i) => {
      const name = c.type === 'group' ? c.name : (c.otherUser?.fullName || 'User');
      const initials = name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
      const lastMsgTime = dayjs(c.lastMessage.createdAt).format('h:mm A');
      let msgContent = c.lastMessage.content || 'No messages yet';
      if (c.lastMessage.type === 'file') msgContent = '[File]';
      
      return {
        id: c._id,
        name,
        message: msgContent,
        time: lastMsgTime,
        unread: c.unreadCount || 0,
        initials,
        color: colors[i % colors.length]
      };
    });
}, [conversations]);
  // 3. Thông báo mới nhất
  const latestAnnouncement = announcements.length > 0 ? announcements[0] : null;

  // ================= THỐNG KÊ =================
  const stats = {
  totalAnnouncements: announcements.length,
  unreadAnnouncements: announcements.filter(a => !a.readBy?.includes(user?._id)).length,
  // Chỉ đếm event chưa diễn ra (từ bây giờ trở đi)
  upcomingMeetings: events.filter(e => dayjs(e.start).isAfter(dayjs())).length,
  unreadMessages: totalUnread
};

  const todayFormatted = dayjs().format('dddd, MMMM DD, YYYY').toUpperCase();

  const goTo = (path) => navigate(path);

  return (
    <div className="w-full bg-[#F3F4F6] font-sans text-[#172019] min-h-full">
      <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-7 sm:py-8 xl:px-10">
        
        {/* WELCOME */}
        <section className="relative mb-6 overflow-hidden rounded-[22px] bg-[#101812] px-6 py-6 text-white shadow-sm sm:px-8 sm:py-7">
          <div className="pointer-events-none absolute -right-12 -top-28 h-72 w-72 rounded-full border-[34px] border-[#a3f36b]/[0.07]" />
          <div className="pointer-events-none absolute right-28 top-[-90px] h-56 w-56 rounded-full bg-[#a3f36b]/10 blur-[70px]" />
          <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#a3f36b]/20 bg-[#a3f36b]/10 px-3 py-1.5 text-[10px] font-semibold tracking-wide text-[#b9ee9b]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#a3f36b]" /> {todayFormatted}
              </div>
              <h2 className="text-[25px] font-bold tracking-tight sm:text-[30px]">
                Good afternoon, {user?.fullName || 'User'} <span>👋</span>
              </h2>
              <p className="mt-2 max-w-xl text-xs leading-6 text-white/55 sm:text-sm">
                Here’s what’s happening across your workspace today. Let’s make it a productive one.
              </p>
            </div>
            <button onClick={() => goTo('/chat')} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-[#a3e477] px-5 text-xs font-bold text-[#182414] transition hover:-translate-y-0.5 hover:bg-[#91d765] sm:self-center">
              Open Messages <ArrowUpRight size={16} />
            </button>
          </div>
        </section>

        {/* SUMMARY */}
        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="Total Announcements" value={String(stats.totalAnnouncements).padStart(2, '0')} detail="Across the company" icon={Megaphone} accent="green" onClick={() => goTo('/announcements')} />
          <SummaryCard label="Unread Announcements" value={String(stats.unreadAnnouncements).padStart(2, '0')} detail="Needs your attention" icon={Bell} accent="orange" onClick={() => goTo('/announcements')} />
          <SummaryCard label="Upcoming meetings" value={String(stats.upcomingMeetings).padStart(2, '0')} detail="Events this month" icon={CalendarDays} accent="blue" onClick={() => goTo('/calendar')} />
          <SummaryCard label="Unread messages" value={String(stats.unreadMessages).padStart(2, '0')} detail="Across conversations" icon={MessageCircle} accent="purple" onClick={() => goTo('/chat')} />
        </section>

        {/* CONTENT GRID */}
        <section className="grid grid-cols-1 gap-5 2xl:grid-cols-[1.25fr_0.85fr]">
          <div className="space-y-5">
            
            {/* ANNOUNCEMENT */}
            <div className="rounded-[20px] border border-[#e9ede8] bg-white p-5 shadow-[0_3px_15px_rgba(20,35,25,0.025)] sm:p-6">
              <SectionHeading eyebrow="STAY INFORMED" title="Latest announcement" action="View all" onAction={() => goTo('/announcements')} />
              {latestAnnouncement ? (
                <button onClick={() => goTo('/announcements')} className="mt-5 flex w-full flex-col gap-4 rounded-2xl border border-[#e8f0e3] bg-[#f8fbf6] p-4 text-left transition hover:border-[#c8dfb9] hover:bg-[#f4f9f0] sm:flex-row sm:items-center sm:p-5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#e7f4df] text-[#659448]">
                    <Megaphone size={22} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#e5f3dc] px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-[#557d3e]">{latestAnnouncement.type || 'Company update'}</span>
                      <span className="text-[10px] text-gray-400">{dayjs(latestAnnouncement.createdAt).format('MMM DD, YYYY')}</span>
                    </div>
                    <h3 className="text-sm font-bold text-[#26332a] sm:text-[15px]">{latestAnnouncement.title}</h3>
                    <p className="mt-1.5 text-xs leading-5 text-gray-500 line-clamp-2">{latestAnnouncement.summary}</p>
                  </div>
                  <ChevronRight size={19} className="hidden shrink-0 text-gray-400 sm:block" />
                </button>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-400">
                  No recent announcements.
                </div>
              )}
            </div>

            {/* QUICK ACTIONS (Thay thế cho phần Tasks) */}
            <div className="rounded-[20px] border border-[#e9ede8] bg-white p-5 shadow-[0_3px_15px_rgba(20,35,25,0.025)] sm:p-6">
              <SectionHeading eyebrow="SHORTCUTS" title="Quick actions" action="Workspace" onAction={() => {}} />
              <div className="mt-5 grid grid-cols-2 gap-4">
                <button onClick={() => goTo('/chat')} className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-gray-100 bg-[#f8faf7] p-6 transition hover:border-[#c8dfb9] hover:bg-[#f0f7eb] group">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#4a7a32] shadow-sm group-hover:scale-110 transition-transform"><MessageCircle size={24}/></div>
                  <span className="text-xs font-bold text-[#303b33]">Go to Chat</span>
                </button>
                <button onClick={() => goTo('/calendar')} className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-gray-100 bg-[#f8faf7] p-6 transition hover:border-[#c8dfb9] hover:bg-[#f0f7eb] group">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#4a7a32] shadow-sm group-hover:scale-110 transition-transform"><CalendarDays size={24}/></div>
                  <span className="text-xs font-bold text-[#303b33]">View Calendar</span>
                </button>
                <button onClick={() => goTo('/documents')} className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-gray-100 bg-[#f8faf7] p-6 transition hover:border-[#c8dfb9] hover:bg-[#f0f7eb] group">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#4a7a32] shadow-sm group-hover:scale-110 transition-transform"><FolderOpen size={24}/></div>
                  <span className="text-xs font-bold text-[#303b33]">Documents</span>
                </button>
                <button onClick={() => goTo('/announcements')} className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-gray-100 bg-[#f8faf7] p-6 transition hover:border-[#c8dfb9] hover:bg-[#f0f7eb] group">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#4a7a32] shadow-sm group-hover:scale-110 transition-transform"><Megaphone size={24}/></div>
                  <span className="text-xs font-bold text-[#303b33]">Announcements</span>
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-5">
            {/* EVENTS */}
            <div className="rounded-[20px] border border-[#e9ede8] bg-white p-5 shadow-[0_3px_15px_rgba(20,35,25,0.025)] sm:p-6">
              <SectionHeading eyebrow="SAVE THE DATE" title="Upcoming events" action="Calendar" onAction={() => goTo('/calendar')} />
              <div className="mt-4 space-y-2">
                {formattedEvents.map((event) => (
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
                {formattedEvents.length === 0 && <p className="py-6 text-center text-xs text-gray-400">No events this month.</p>}
              </div>
              <button onClick={() => goTo('/calendar')} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#e8eee4] py-2.5 text-[11px] font-bold text-[#668f4b] transition hover:bg-[#f7fbf4]"><Plus size={14} /> View full calendar</button>
            </div>

            {/* MESSAGES */}
            <div className="rounded-[20px] border border-[#e9ede8] bg-white p-5 shadow-[0_3px_15px_rgba(20,35,25,0.025)] sm:p-6">
              <SectionHeading eyebrow="KEEP IN TOUCH" title="Recent messages" action="Open chat" onAction={() => goTo('/chat')} />
              <div className="mt-4 space-y-1">
                {formattedConversations.map((item) => (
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
                {formattedConversations.length === 0 && <p className="py-6 text-center text-xs text-gray-400">No recent messages.</p>}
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