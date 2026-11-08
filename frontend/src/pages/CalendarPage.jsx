import { useMemo, useState } from 'react';
import { Card, Button, Tag, Modal, Input, Select, DatePicker, TimePicker, message } from 'antd';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarDays,
  Clock3,
  MapPin,
  Users,
  CalendarCheck,
  X,
  Sparkles,
} from 'lucide-react';
import dayjs from 'dayjs';

const INITIAL_EVENTS = [
  {
    id: 1,
    day: 5,
    title: 'Monthly Company Meeting',
    type: 'important',
    time: '09:00',
    location: 'Meeting Room 01',
    description: 'Monthly review meeting and planning.',
  },
  {
    id: 2,
    day: 12,
    title: 'Team Building',
    type: 'normal',
    time: '14:00',
    location: 'Outdoor Area',
    description: 'Team bonding activities.',
  },
  {
    id: 3,
    day: 20,
    title: 'Workshop UI/UX',
    type: 'normal',
    time: '09:00',
    location: 'Meeting Room 03',
    description: 'Share knowledge and experience about UI/UX Design.',
  },
  {
    id: 4,
    day: 25,
    title: 'Website Project Deadline',
    type: 'danger',
    time: '17:00',
    location: 'Online',
    description: 'Deadline for website project completion and handover.',
  },
];

const TYPE_CONFIG = {
  important: {
    label: 'Important',
    dot: 'bg-[#65C765]',
    event: 'bg-[#90EE90]/30 text-black border-l-2 border-[#65C765]',
    tag: 'bg-[#90EE90]/30 text-green-800',
  },
  normal: {
    label: 'Normal',
    dot: 'bg-blue-500',
    event: 'bg-blue-50 text-blue-700 border-l-2 border-blue-400',
    tag: 'bg-blue-50 text-blue-700',
  },
  danger: {
    label: 'Deadline',
    dot: 'bg-red-500',
    event: 'bg-red-50 text-red-700 border-l-2 border-red-400',
    tag: 'bg-red-50 text-red-600',
  },
};

export default function CalendarPage() {
  const [currentMonth, setCurrentMonth] = useState(dayjs('2026-11-01'));
  const [events, setEvents] = useState(INITIAL_EVENTS);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    date: null,
    time: null,
    type: 'normal',
    location: '',
    description: '',
  });

  const [messageApi, contextHolder] = message.useMessage();

  const year = currentMonth.year();
  const month = currentMonth.month();
  const daysInMonth = currentMonth.daysInMonth();

  const firstDayOffset = (currentMonth.startOf('month').day() + 6) % 7;

  const calendarCells = [
    ...Array(firstDayOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  const numWeeks = Math.ceil((firstDayOffset + daysInMonth) / 7);
  const filledCells = [...calendarCells, ...Array(numWeeks * 7 - calendarCells.length).fill(null)];

  const today = dayjs();

  const monthEvents = useMemo(() => {
    return events
      .filter((event) => event.year === year && event.month === month)
      .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  }, [events, year, month]);

  const changeMonth = (amount) => setCurrentMonth((prev) => prev.add(amount, 'month'));
  const goToToday = () => setCurrentMonth(today.startOf('month'));
  const getEventsForDay = (day) => monthEvents.filter((event) => event.day === day);

  const openCreateModal = (day = null) => {
    setForm({
      title: '',
      date: day ? currentMonth.date(day) : currentMonth.date(1),
      time: dayjs('09:00', 'HH:mm'),
      type: 'normal',
      location: '',
      description: '',
    });
    setIsCreateOpen(true);
  };

  const handleCreateEvent = () => {
    if (!form.title.trim() || !form.date || !form.time) {
      messageApi.warning('Please enter event name, date, and time.');
      return;
    }

    const newEvent = {
      id: Date.now(),
      title: form.title.trim(),
      day: form.date.date(),
      month: form.date.month(),
      year: form.date.year(),
      time: form.time.format('HH:mm'),
      type: form.type,
      location: form.location,
      description: form.description,
    };

    setEvents((prev) => [...prev, newEvent]);
    setCurrentMonth(form.date.startOf('month'));
    setIsCreateOpen(false);
    messageApi.success('Event added to calendar!');
  };

  const formatDate = (day) => currentMonth.date(day).format('DD/MM/YYYY');

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-[#F3F4F6] p-4 sm:p-5 lg:p-6">
      {contextHolder}

      {/* ================= HEADER GỘP CHUNG 1 HÀNG ================= */}
      <section className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-4">
        
        {/* Trái: Tiêu đề */}
        <div>
          <div className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#65C765]">
            <CalendarDays size={14} /> Workspace / Schedule
          </div>
          <h1 className="text-xl font-black tracking-tight text-black sm:text-2xl">Company Calendar</h1>
        </div>

        {/* Giữa: Thẻ thống kê thu gọn */}
        <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-2 shadow-sm sm:gap-5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-gray-600">
            <CalendarCheck size={15} className="text-[#65C765]" />
            <span>{monthEvents.length} Total</span>
          </div>
          <div className="h-4 w-px bg-gray-200"></div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-gray-600">
            <Users size={15} className="text-blue-500" />
            <span>{monthEvents.filter((e) => e.type !== 'danger').length} Meetings</span>
          </div>
          <div className="h-4 w-px bg-gray-200"></div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-gray-600">
            <Clock3 size={15} className="text-red-500" />
            <span>{monthEvents.filter((e) => e.type === 'danger').length} Deadlines</span>
          </div>
        </div>

        {/* Phải: Nút tạo sự kiện */}
        <Button
          onClick={() => openCreateModal()}
          className="flex h-10 items-center gap-2 rounded-xl border-none bg-black px-5 text-sm font-bold text-[#90EE90] shadow-sm hover:!bg-gray-800 hover:!text-[#90EE90]"
        >
          <Plus size={16} /> Create Event
        </Button>
      </section>

      {/* ================= LỊCH (CHIẾM TOÀN BỘ KHÔNG GIAN CÒN LẠI) ================= */}
      <Card
        bordered={false}
        className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl shadow-sm"
        styles={{ body: { height: '100%', padding: 0, display: 'flex', flexDirection: 'column' } }}
      >
        {/* Month Navigation */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-3 sm:p-4">
          <div>
            <h2 className="text-lg font-black text-black sm:text-xl">{currentMonth.format('MMMM YYYY')}</h2>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={goToToday} className="h-8 rounded-lg border-gray-200 px-3 text-xs font-bold text-gray-600 hover:!border-black hover:!text-black">
              Today
            </Button>
            <Button onClick={() => changeMonth(-1)} icon={<ChevronLeft size={16} />} className="flex h-8 w-8 items-center justify-center rounded-lg border-gray-200 p-0" />
            <Button onClick={() => changeMonth(1)} icon={<ChevronRight size={16} />} className="flex h-8 w-8 items-center justify-center rounded-lg border-gray-200 p-0" />
          </div>
        </div>

        {/* Legend */}
        <div className="hidden shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-gray-100 px-4 py-2 sm:flex">
          {Object.entries(TYPE_CONFIG).map(([key, config]) => (
            <div key={key} className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${config.dot}`} />
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">{config.label}</span>
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Header Days */}
          <div className="grid shrink-0 grid-cols-7 border-b border-gray-100 bg-[#FAFBFA]">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, index) => (
              <div key={day} className={`py-2 text-center text-[10px] font-black uppercase tracking-wider ${index >= 5 ? 'text-[#65C765]' : 'text-gray-400'}`}>
                {day}
              </div>
            ))}
          </div>

          {/* Grid Cells */}
          <div 
            className="grid flex-1 grid-cols-7 min-h-0"
            style={{ gridTemplateRows: `repeat(${numWeeks}, minmax(0, 1fr))` }}
          >
            {filledCells.map((day, index) => {
              if (!day) {
                return <div key={`empty-${index}`} className="border-b border-r border-gray-100 bg-gray-50/50" />;
              }

              const dayEvents = getEventsForDay(day);
              const isToday = today.date() === day && today.month() === month && today.year() === year;

              return (
                <div
                  key={day}
                  className={`group relative flex min-h-0 flex-col border-b border-r border-gray-100 p-1 transition-colors hover:bg-[#F8FFF8] ${
                    isToday ? 'bg-[#90EE90]/10' : 'bg-white'
                  }`}
                >
                  <div className="mb-1 flex shrink-0 items-center justify-between px-0.5">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      isToday ? 'bg-black text-[#90EE90]' : 'text-gray-600 group-hover:bg-[#90EE90]/30'
                    }`}>
                      {day}
                    </span>
                    <button
                      onClick={() => openCreateModal(day)}
                      title="Add event"
                      className="flex h-5 w-5 items-center justify-center rounded text-gray-300 opacity-0 transition hover:bg-[#90EE90]/30 hover:text-black group-hover:opacity-100"
                    >
                      <Plus size={12} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-0.5 scrollbar-hide px-0.5">
                    {dayEvents.map((event) => {
                      const config = TYPE_CONFIG[event.type] || TYPE_CONFIG.normal;
                      return (
                        <button
                          key={event.id}
                          onClick={() => setSelectedEvent(event)}
                          title={`${event.time} - ${event.title}`}
                          className={`block w-full truncate rounded px-1 py-0.5 text-left text-[9px] font-bold transition hover:brightness-95 ${config.event}`}
                        >
                          <span className="hidden sm:inline">{event.time} </span>
                          {event.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      

      {/* Event Detail Modal */}
      <Modal open={!!selectedEvent} onCancel={() => setSelectedEvent(null)} footer={null} centered width={440} closeIcon={<X size={17} />} title={null}>
        {selectedEvent && (
          <div className="pt-4">
            <div className="mb-4 flex items-center gap-2">
              <span className={`rounded-lg px-3 py-1.5 text-xs font-bold ${TYPE_CONFIG[selectedEvent.type]?.tag || TYPE_CONFIG.normal.tag}`}>
                {TYPE_CONFIG[selectedEvent.type]?.label || 'Normal'}
              </span>
              <span className="text-xs text-gray-400">{formatDate(selectedEvent.day)}</span>
            </div>
            <h2 className="text-xl font-black text-black">{selectedEvent.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-500">{selectedEvent.description || 'No description for this event.'}</p>
            <div className="mt-5 space-y-3 rounded-xl bg-gray-50 p-4">
              <div className="flex items-center gap-3 text-sm text-gray-600"><Clock3 size={17} className="text-[#65C765]" /> {selectedEvent.time}</div>
              <div className="flex items-center gap-3 text-sm text-gray-600"><MapPin size={17} className="text-[#65C765]" /> {selectedEvent.location || 'Not specified'}</div>
            </div>
            <Button block onClick={() => setSelectedEvent(null)} className="mt-5 h-10 rounded-xl border-none bg-black font-bold text-[#90EE90] hover:!bg-gray-800 hover:!text-[#90EE90]">Close</Button>
          </div>
        )}
      </Modal>

      {/* Create Event Modal */}
      <Modal
        open={isCreateOpen}
        onCancel={() => setIsCreateOpen(false)}
        onOk={handleCreateEvent}
        centered
        title={<div className="flex items-center gap-2 text-lg font-black text-black"><div className="rounded-lg bg-[#90EE90]/30 p-2"><CalendarDays size={18} /></div>Create New Event</div>}
        okText="Create Event"
        cancelText="Cancel"
        okButtonProps={{ className: 'bg-black text-[#90EE90] font-bold border-none' }}
      >
        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-2 block text-xs font-bold text-gray-600">Event Name *</label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Enter event name..." className="h-10 rounded-xl" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-2 block text-xs font-bold text-gray-600">Date *</label>
              <DatePicker value={form.date} onChange={(date) => setForm({ ...form, date })} className="h-10 w-full rounded-xl" format="DD/MM/YYYY" />
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold text-gray-600">Time *</label>
              <TimePicker value={form.time} onChange={(time) => setForm({ ...form, time })} className="h-10 w-full rounded-xl" format="HH:mm" />
            </div>
          </div>
          <div>
            <label className="mb-2 block text-xs font-bold text-gray-600">Event Type</label>
            <Select value={form.type} onChange={(type) => setForm({ ...form, type })} className="w-full" options={[{ value: 'important', label: 'Important' }, { value: 'normal', label: 'Normal' }, { value: 'danger', label: 'Deadline' }]} />
          </div>
          <div>
            <label className="mb-2 block text-xs font-bold text-gray-600">Location</label>
            <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Event location..." className="h-10 rounded-xl" />
          </div>
          <div>
            <label className="mb-2 block text-xs font-bold text-gray-600">Description</label>
            <Input.TextArea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Event description..." rows={3} className="rounded-xl" />
          </div>
        </div>
      </Modal>
    </div>
  );
}