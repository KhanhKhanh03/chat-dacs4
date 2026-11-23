import { useMemo, useState, useEffect } from 'react';
import { Card, Button, Tag, Modal, Input, Select, DatePicker, TimePicker, message, Popconfirm, Spin } from 'antd';
import {
  ChevronLeft, ChevronRight, Plus, CalendarDays, Clock3, MapPin, 
  Users, CalendarCheck, X, Edit, Trash2, Video, Link
} from 'lucide-react';
import dayjs from 'dayjs';
import { eventApi } from '../api/eventApi';
import { useAuth } from '../contexts/AuthContext';
import axiosClient from '../api/axiosClient';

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
  const { user } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(dayjs());
  const [viewMode, setViewMode] = useState('month'); // month | week | day
  const [events, setEvents] = useState([]); // Sự kiện từ DB
  const [taskDeadlines, setTaskDeadlines] = useState([]); // Deadline từ Task
  const [loading, setLoading] = useState(true);
  
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [usersList, setUsersList] = useState([]);

  const [form, setForm] = useState({
    title: '', date: null, time: null, type: 'normal', 
    location: '', onlineLink: '', description: '', participants: []
  });

  const [messageApi, contextHolder] = message.useMessage();

  const year = currentMonth.year();
  const month = currentMonth.month();

  // Fetch dữ liệu
  const fetchCalendarData = async () => {
    try {
      setLoading(true);
      const res = await eventApi.getAll(month + 1, year);
      
      // Map sự kiện từ DB sang format của UI
      const mappedEvents = res.data.events.map(ev => {
        const d = dayjs(ev.start);
        return {
          ...ev,
          id: ev._id,
          day: d.date(),
          month: d.month(),
          year: d.year(),
          time: d.format('HH:mm'),
          isEvent: true
        };
      });

      // Map Task Deadline thành sự kiện loại 'danger'
      const mappedTasks = res.data.tasks.map(t => {
        const d = dayjs(t.deadline);
        return {
          id: `task-${t._id}`,
          title: `[Task] ${t.title}`,
          type: 'danger',
          day: d.date(),
          month: d.month(),
          year: d.year(),
          time: d.format('HH:mm'),
          description: 'Task Deadline',
          isEvent: false
        };
      });

      setEvents(mappedEvents);
      setTaskDeadlines(mappedTasks);
    } catch (error) {
      messageApi.error('Failed to load calendar data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCalendarData(); }, [currentMonth]);

    // Fetch danh sách user để chọn người tham gia
  useEffect(() => {
    // Đổi /admin/users thành /users/basic-list
    axiosClient.get('/users/basic-list') 
      .then(res => setUsersList(res.data))
      .catch((err) => {
        console.error('Không thể tải danh sách nhân viên', err);
      });
  }, []);
  // Gộp sự kiện và deadline
  const allItems = [...events, ...taskDeadlines];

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
    return allItems
      .filter((item) => item.year === year && item.month === month)
      .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  }, [allItems, year, month]);

  const changeMonth = (amount) => setCurrentMonth((prev) => prev.add(amount, 'month'));
  const goToToday = () => setCurrentMonth(today.startOf('month'));
  const getEventsForDay = (day) => monthEvents.filter((item) => item.day === day);

  const openCreateModal = (day = null) => {
    setForm({
      title: '', date: day ? currentMonth.date(day) : currentMonth.date(1),
      time: dayjs('09:00', 'HH:mm'), type: 'normal', location: '', onlineLink: '', description: '', participants: []
    });
    setIsEditMode(false);
    setIsCreateOpen(true);
  };

  const openEditModal = (event) => {
    const d = dayjs(event.start);
    setForm({
      title: event.title,
      date: d,
      time: d,
      type: event.type,
      location: event.location,
      onlineLink: event.onlineLink,
      description: event.description,
      participants: event.participants?.map(p => p._id) || []
    });
    setIsEditMode(true);
    setSelectedEvent(event);
    setIsCreateOpen(true);
  };

  const handleSaveEvent = async () => {
    if (!form.title.trim() || !form.date || !form.time) {
      return messageApi.warning('Please enter event name, date, and time.');
    }

    // Gộp ngày và giờ lại thành chuỗi ISO
    const startDateTime = dayjs(form.date).hour(form.time.hour()).minute(form.time.minute()).second(0);
    
    const payload = {
      title: form.title.trim(),
      start: startDateTime.toISOString(),
      end: startDateTime.add(1, 'hour').toISOString(), // Mặc định 1 tiếng
      type: form.type,
      location: form.location,
      onlineLink: form.onlineLink,
      description: form.description,
      participants: form.participants
    };

    try {
      if (isEditMode) {
        await eventApi.update(selectedEvent.id, payload);
        messageApi.success('Event updated!');
      } else {
        await eventApi.create(payload);
        messageApi.success('Event created!');
      }
      setIsCreateOpen(false);
      fetchCalendarData();
    } catch (error) {
      messageApi.error('Action failed');
    }
  };

  const handleDeleteEvent = async (id) => {
    try {
      await eventApi.delete(id);
      messageApi.success('Event deleted');
      setSelectedEvent(null);
      fetchCalendarData();
    } catch (error) {
      messageApi.error('Delete failed');
    }
  };

  const formatDate = (day) => currentMonth.date(day).format('DD/MM/YYYY');

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-[#F3F4F6] p-4 sm:p-5 lg:p-6">
      {contextHolder}

      {/* ================= HEADER ================= */}
      <section className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#65C765]">
            <CalendarDays size={14} /> Workspace / Schedule
          </div>
          <h1 className="text-xl font-black tracking-tight text-black sm:text-2xl">Company Calendar</h1>
        </div>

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

        <div className="flex gap-2">
          {/* Tabs chuyển đổi chế độ xem */}
          <div className="flex bg-gray-200 p-1 rounded-xl mr-2">
            {['month', 'week', 'day'].map(m => (
              <button 
                key={m} onClick={() => setViewMode(m)}
                className={`px-3 py-1 text-xs font-bold capitalize rounded-lg transition ${viewMode === m ? 'bg-white shadow-sm text-black' : 'text-gray-500'}`}
              >{m}</button>
            ))}
          </div>

          <Button onClick={() => openCreateModal()} className="flex h-10 items-center gap-2 rounded-xl border-none bg-black px-5 text-sm font-bold text-[#90EE90] shadow-sm hover:!bg-gray-800 hover:!text-[#90EE90]">
            <Plus size={16} /> Create Event
          </Button>
        </div>
      </section>

      {/* ================= LỊCH ================= */}
      {loading ? <div className="flex-1 flex justify-center items-center"><Spin size="large" /></div> : (
        <Card bordered={false} className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl shadow-sm" styles={{ body: { height: '100%', padding: 0, display: 'flex', flexDirection: 'column' } }}>
          
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-3 sm:p-4">
            <div>
              <h2 className="text-lg font-black text-black sm:text-xl">{currentMonth.format('MMMM YYYY')}</h2>
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={goToToday} className="h-8 rounded-lg border-gray-200 px-3 text-xs font-bold text-gray-600 hover:!border-black hover:!text-black">Today</Button>
              <Button onClick={() => changeMonth(-1)} icon={<ChevronLeft size={16} />} className="flex h-8 w-8 items-center justify-center rounded-lg border-gray-200 p-0" />
              <Button onClick={() => changeMonth(1)} icon={<ChevronRight size={16} />} className="flex h-8 w-8 items-center justify-center rounded-lg border-gray-200 p-0" />
            </div>
          </div>

          <div className="hidden shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-gray-100 px-4 py-2 sm:flex">
            {Object.entries(TYPE_CONFIG).map(([key, config]) => (
              <div key={key} className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${config.dot}`} />
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">{config.label}</span>
              </div>
            ))}
          </div>

          {/* CHẾ ĐỘ XEM THÁNG */}
          {viewMode === 'month' && (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="grid shrink-0 grid-cols-7 border-b border-gray-100 bg-[#FAFBFA]">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, index) => (
                  <div key={day} className={`py-2 text-center text-[10px] font-black uppercase tracking-wider ${index >= 5 ? 'text-[#65C765]' : 'text-gray-400'}`}>{day}</div>
                ))}
              </div>

              <div className="grid flex-1 grid-cols-7 min-h-0" style={{ gridTemplateRows: `repeat(${numWeeks}, minmax(0, 1fr))` }}>
                {filledCells.map((day, index) => {
                  if (!day) return <div key={`empty-${index}`} className="border-b border-r border-gray-100 bg-gray-50/50" />;
                  const dayEvents = getEventsForDay(day);
                  const isToday = today.date() === day && today.month() === month && today.year() === year;

                  return (
                    <div key={day} className={`group relative flex min-h-0 flex-col border-b border-r border-gray-100 p-1 transition-colors hover:bg-[#F8FFF8] ${isToday ? 'bg-[#90EE90]/10' : 'bg-white'}`}>
                      <div className="mb-1 flex shrink-0 items-center justify-between px-0.5">
                        <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${isToday ? 'bg-black text-[#90EE90]' : 'text-gray-600 group-hover:bg-[#90EE90]/30'}`}>{day}</span>
                        <button onClick={() => openCreateModal(day)} className="flex h-5 w-5 items-center justify-center rounded text-gray-300 opacity-0 transition hover:bg-[#90EE90]/30 hover:text-black group-hover:opacity-100"><Plus size={12} /></button>
                      </div>
                      <div className="flex-1 overflow-y-auto space-y-0.5 scrollbar-hide px-0.5">
                        {dayEvents.map((event) => {
                          const config = TYPE_CONFIG[event.type] || TYPE_CONFIG.normal;
                          return (
                            <button key={event.id} onClick={() => setSelectedEvent(event)} className={`block w-full truncate rounded px-1 py-0.5 text-left text-[9px] font-bold transition hover:brightness-95 ${config.event}`}>
                              <span className="hidden sm:inline">{event.time} </span>{event.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* CHẾ ĐỘ XEM TUẦN / NGÀY (Dạng danh sách) */}
          {viewMode !== 'month' && (
            <div className="flex-1 overflow-y-auto p-4">
              <h3 className="font-bold text-lg mb-4">Upcoming Events ({viewMode === 'week' ? 'This Week' : 'Today'})</h3>
              <div className="space-y-3">
                {monthEvents.map(ev => (
                  <div key={ev.id} onClick={() => setSelectedEvent(ev)} className="p-4 border border-gray-200 rounded-xl hover:bg-gray-50 cursor-pointer flex justify-between items-center bg-white">
                     <div>
                       <div className="font-bold text-black">{ev.title}</div>
                       <div className="text-xs text-gray-500 mt-1">{formatDate(ev.day)} • {ev.time}</div>
                     </div>
                     <Tag className={TYPE_CONFIG[ev.type].tag}>{TYPE_CONFIG[ev.type].label}</Tag>
                  </div>
                ))}
                {monthEvents.length === 0 && <p className="text-gray-500">No events in this period.</p>}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* MODAL CHI TIẾT */}
      <Modal open={!!selectedEvent && !isCreateOpen} onCancel={() => setSelectedEvent(null)} footer={null} centered width={440} closeIcon={<X size={17} />} title={null}>
        {selectedEvent && (
          <div className="pt-4">
            <div className="mb-4 flex items-center gap-2">
              <span className={`rounded-lg px-3 py-1.5 text-xs font-bold ${TYPE_CONFIG[selectedEvent.type]?.tag}`}>{TYPE_CONFIG[selectedEvent.type]?.label}</span>
              <span className="text-xs text-gray-400">{formatDate(selectedEvent.day)}</span>
            </div>
            <h2 className="text-xl font-black text-black">{selectedEvent.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-500">{selectedEvent.description || 'No description.'}</p>
            
            <div className="mt-5 space-y-3 rounded-xl bg-gray-50 p-4">
              <div className="flex items-center gap-3 text-sm text-gray-600"><Clock3 size={17} className="text-[#65C765]" /> {selectedEvent.time}</div>
              <div className="flex items-center gap-3 text-sm text-gray-600"><MapPin size={17} className="text-[#65C765]" /> {selectedEvent.location || 'Not specified'}</div>
              {selectedEvent.onlineLink && (
                <div className="flex items-center gap-3 text-sm text-blue-600">
                  <Video size={17} /> <a href={selectedEvent.onlineLink} target="_blank" rel="noreferrer" className="hover:underline">Join Online Meeting</a>
                </div>
              )}
            </div>

            <div className="flex gap-2 mt-5">
              {/* Chỉ hiện Sửa/Xóa nếu là Admin hoặc người tạo */}
              {(user?.role === 'admin' || selectedEvent.createdBy === user?._id) && selectedEvent.isEvent && (
                <>
                  <Button block onClick={() => openEditModal(selectedEvent)} icon={<Edit size={16}/>} className="h-10 rounded-xl border-gray-300 font-bold">Edit</Button>
                  <Popconfirm title="Delete this event?" onConfirm={() => handleDeleteEvent(selectedEvent.id)} okButtonProps={{danger:true}}>
                    <Button block danger icon={<Trash2 size={16}/>} className="h-10 rounded-xl font-bold">Delete</Button>
                  </Popconfirm>
                </>
              )}
              <Button block onClick={() => setSelectedEvent(null)} className="h-10 rounded-xl border-none bg-black font-bold text-[#90EE90]">Close</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL TẠO / SỬA */}
      <Modal
        open={isCreateOpen}
        onCancel={() => setIsCreateOpen(false)}
        onOk={handleSaveEvent}
        centered
        title={<div className="flex items-center gap-2 text-lg font-black text-black"><div className="rounded-lg bg-[#90EE90]/30 p-2"><CalendarDays size={18} /></div>{isEditMode ? 'Edit Event' : 'Create New Event'}</div>}
        okText={isEditMode ? 'Save Changes' : 'Create Event'}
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
            <Select value={form.type} onChange={(type) => setForm({ ...form, type })} className="w-full h-10" options={[{ value: 'important', label: 'Important' }, { value: 'normal', label: 'Normal' }, { value: 'danger', label: 'Deadline' }]} />
          </div>
          <div>
            <label className="mb-2 block text-xs font-bold text-gray-600">Location</label>
            <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Meeting room / Address..." className="h-10 rounded-xl" />
          </div>
          <div>
            <label className="mb-2 block text-xs font-bold text-gray-600">Online Link (Google Meet / Zoom)</label>
            <Input value={form.onlineLink} onChange={(e) => setForm({ ...form, onlineLink: e.target.value })} placeholder="https://meet.google.com/..." className="h-10 rounded-xl" prefix={<Link size={14} className="text-gray-400"/>} />
          </div>
          <div>
            <label className="mb-2 block text-xs font-bold text-gray-600">Participants</label>
            <Select
              mode="multiple"
              placeholder="Select participants..."
              className="w-full"
              value={form.participants}
              onChange={(participants) => setForm({ ...form, participants })}
              optionFilterProp="label"
              options={usersList.map(u => ({ value: u._id, label: u.fullName }))}
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-bold text-gray-600">Description</label>
            <Input.TextArea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Event details..." rows={3} className="rounded-xl" />
          </div>
        </div>
      </Modal>
    </div>
  );
}