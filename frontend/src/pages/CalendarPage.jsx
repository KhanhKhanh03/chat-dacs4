import { useMemo, useState, useEffect, useRef } from 'react';
import { Card, Button, Tag, Modal, Input, Select, DatePicker, TimePicker, message, Popconfirm, Spin, Avatar } from 'antd';
import {
  ChevronLeft, ChevronRight, Plus, CalendarDays, Clock3, MapPin, 
  Users, CalendarCheck, X, Edit, Trash2, Video, Link, Bell, AlignLeft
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
  const [viewMode, setViewMode] = useState('month'); // Only month | week
  
  const [events, setEvents] = useState([]); 
  const [taskDeadlines, setTaskDeadlines] = useState([]); 
  const [loading, setLoading] = useState(true);
  const [reminder, setReminder] = useState(null);
  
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
  const weekStart = currentMonth.startOf('day').subtract((currentMonth.day() + 6) % 7, 'day');
  const weekDays = Array.from({ length: 7 }, (_, index) => weekStart.add(index, 'day'));

  // ================= FETCH DATA =================
  const fetchCalendarData = async () => {
    try {
      setLoading(true);
      const monthsToFetch = viewMode === 'week'
        ? [...new Map(weekDays.map(date => [
          `${date.year()}-${date.month()}`,
          { month: date.month() + 1, year: date.year() }
        ])).values()]
        : [{ month: month + 1, year }];
      const responses = await Promise.all(
        monthsToFetch.map(({ month: requestedMonth, year: requestedYear }) =>
          eventApi.getAll(requestedMonth, requestedYear)
        )
      );
      const mappedEvents = responses.flatMap(res => res.data.events).map(ev => {
        const d = dayjs(ev.start);
        return {
          ...ev,
          id: ev._id,
          start: d, // Add start for easier filtering
          day: d.date(),
          month: d.month(),
          year: d.year(),
          time: d.format('HH:mm'),
          isEvent: true
        };
      });

      const mappedTasks = responses.flatMap(res => res.data.tasks).map(t => {
        const d = dayjs(t.deadline);
        return {
          id: `task-${t._id}`,
          title: `[Task] ${t.title}`,
          type: 'danger',
          start: d, // Include start for tasks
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

  useEffect(() => { fetchCalendarData(); }, [currentMonth, viewMode]);

    // ================= REMINDER POPUP =================
  const dismissedIds = useRef(new Set()); // Store IDs dismissed with Close
  const snoozedUntil = useRef({}); // Store Snooze expiration times
  const reminderRef = useRef(null);

  // Update ref whenever reminder state changes
  useEffect(() => {
    reminderRef.current = reminder;
  }, [reminder]);

  useEffect(() => {
    const checkUpcomingEvents = () => {
      // Stop scanning while a popup is visible
      if (reminderRef.current) return; 

      const now = dayjs();
      const upcoming = events.find(e => {
        if (!e.start) return false;
        if (dismissedIds.current.has(e.id)) return false; // Ignore dismissed events
        
        const startTime = dayjs(e.start);
        const diffMinutes = startTime.diff(now, 'minute');
        
        // Event starting within the next 120 minutes
        if (diffMinutes > 0 && diffMinutes <= 120) {
          const snoozeTime = snoozedUntil.current[e.id];
          // Do not show again during the 5-minute snooze period
          if (snoozeTime && now.valueOf() < snoozeTime) {
            return false; 
          }
          return true;
        }
        return false;
      });

      if (upcoming) {
        setReminder(upcoming);
      }
    };

    checkUpcomingEvents();
    // Scan every 5 seconds to respond promptly after Snooze expires
    const interval = setInterval(checkUpcomingEvents, 5000);
    return () => clearInterval(interval);
  }, [events]);

  // Fetch user list
  useEffect(() => {
    axiosClient.get('/users/basic-list') 
      .then(res => setUsersList(res.data))
      .catch((err) => console.error(err));
  }, []);

  // ================= HELPERS =================
  const allItems = useMemo(() => [...events, ...taskDeadlines], [events, taskDeadlines]);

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

  const changePeriod = (amount) => setCurrentMonth((prev) =>
    viewMode === 'week' ? prev.add(amount, 'week') : prev.add(amount, 'month')
  );
  const goToToday = () => setCurrentMonth(viewMode === 'week' ? today : today.startOf('month'));
  const getEventsForDay = (day) => monthEvents.filter((item) => item.day === day);

  const openCreateModal = (day = null) => {
    setForm({
      title: '', date: day ? currentMonth.date(day) : (viewMode === 'week' ? currentMonth : currentMonth.date(1)),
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

    const startDateTime = dayjs(form.date).hour(form.time.hour()).minute(form.time.minute()).second(0);
    
    const payload = {
      title: form.title.trim(),
      start: startDateTime.toISOString(),
      end: startDateTime.add(1, 'hour').toISOString(),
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
            
            {/* ================= REMINDER POPUP ================= */}
      {reminder && (
        <div className="fixed bottom-8 right-8 z-[9999] animate-in slide-in-from-bottom-5 fade-in duration-500">
          <div className="relative overflow-hidden rounded-2xl bg-white/90 p-4 shadow-[0_20px_50px_rgba(20,35,25,0.15)] backdrop-blur-md border border-[#e9ede8] w-[340px]">
            <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-[#90EE90]/30 blur-2xl"></div>
            
            <div className="flex items-start gap-4 relative z-10">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#90EE90] text-black shadow-sm">
                <Bell size={24} className="animate-pulse" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#65C765]">Upcoming</span>
                  <span className="flex h-2 w-2 rounded-full bg-red-500 animate-ping"></span>
                </div>
                <h4 className="font-bold text-sm text-black line-clamp-2">{reminder.title}</h4>
                <p className="text-xs text-gray-500 mt-1 flex items-center gap-1 font-semibold">
                  <Clock3 size={13} /> Starts at {dayjs(reminder.start).format('HH:mm')} today
                </p>
                
                {/* REMINDER ACTIONS */}
                <div className="mt-3 flex gap-2">
                  <button 
                    onClick={() => {
                      // Show again after 5 minutes
                      snoozedUntil.current[reminder.id] = dayjs().add(5, 'minute').valueOf();
                      setReminder(null);
                    }}
                    className="text-[10px] font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 px-2.5 py-1.5 rounded-lg transition"
                  >
                    Remind me in 5 minutes
                  </button>
                  <button 
                    onClick={() => {
                      // Dismiss permanently
                      dismissedIds.current.add(reminder.id);
                      setReminder(null);
                    }}
                    className="text-[10px] font-bold bg-[#90EE90]/30 hover:bg-[#90EE90]/50 text-green-800 px-2.5 py-1.5 rounded-lg transition"
                  >
                    Got it
                  </button>
                </div>
              </div>
              
              {/* Quick close button */}
              <button onClick={() => {
                dismissedIds.current.add(reminder.id);
                setReminder(null);
              }} className="text-gray-400 hover:text-black transition" title="Close">
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HEADER */}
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
          {/* Day view removed */}
          <div className="flex bg-gray-200 p-1 rounded-xl mr-2">
            {['month', 'week'].map(m => (
              <button 
                key={m} onClick={() => setViewMode(m)}
                className={`px-4 py-1.5 text-xs font-bold capitalize rounded-lg transition ${viewMode === m ? 'bg-white shadow-sm text-black' : 'text-gray-500'}`}
              >{m}</button>
            ))}
          </div>

          <Button onClick={() => openCreateModal()} className="flex h-10 items-center gap-2 rounded-xl border-none bg-black px-5 text-sm font-bold text-[#90EE90] shadow-sm hover:!bg-gray-800 hover:!text-[#90EE90]">
            <Plus size={16} /> Create Event
          </Button>
        </div>
      </section>

      {/* CALENDAR */}
      {loading ? <div className="flex-1 flex justify-center items-center"><Spin size="large" /></div> : (
        <Card bordered={false} className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl shadow-sm" styles={{ body: { height: '100%', padding: 0, display: 'flex', flexDirection: 'column' } }}>
          
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-3 sm:p-4">
            <div>
              <h2 className="text-lg font-black text-black sm:text-xl">{currentMonth.format('MMMM YYYY')}</h2>
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={goToToday} className="h-8 rounded-lg border-gray-200 px-3 text-xs font-bold text-gray-600 hover:!border-black hover:!text-black">Today</Button>
              <Button onClick={() => changePeriod(-1)} icon={<ChevronLeft size={16} />} className="flex h-8 w-8 items-center justify-center rounded-lg border-gray-200 p-0" />
              <Button onClick={() => changePeriod(1)} icon={<ChevronRight size={16} />} className="flex h-8 w-8 items-center justify-center rounded-lg border-gray-200 p-0" />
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

          {/* MONTH VIEW */}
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

          {/* WEEK VIEW (24 HOURS - TASKS - OVERLAPPING TIME) */}
          {viewMode === 'week' && (() => {
            // Show all 24 hours
            const hours = Array.from({ length: 24 }, (_, i) => i);

            const getEventsForDate = (date) => {
              return allItems.filter(e => dayjs(e.start).isSame(date, 'day'));
            };

            return (
              <div className="flex-1 overflow-y-auto custom-scrollbar p-4 bg-white rounded-b-2xl relative">
                {/* Sticky day header */}
                <div className="grid grid-cols-[60px_repeat(7,1fr)] sticky top-0 z-20 bg-white shadow-sm border-b border-gray-100">
                  <div className="p-2"></div>
                  {weekDays.map(date => {
                    const isToday = date.isSame(dayjs(), 'day');
                    return (
                      <div key={date.toString()} className={`p-2 text-center border-l border-gray-100 flex flex-col items-center justify-center ${isToday ? 'bg-[#90EE90]/10' : ''}`}>
                        <span className="text-[10px] font-bold text-gray-400 uppercase">{date.format('ddd')}</span>
                        <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-black mt-1 ${isToday ? 'bg-black text-[#90EE90]' : 'text-gray-700'}`}>
                          {date.format('DD')}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* 24-hour time grid */}
                <div className="relative mt-1">
                  {hours.map(hour => (
                    <div key={hour} className="grid grid-cols-[60px_repeat(7,1fr)] min-h-[60px]">
                      {/* Hour column (00:00 -> 23:00) */}
                      <div className="text-[10px] font-bold text-gray-400 text-right pr-3 pt-2 border-r border-transparent">
                        {String(hour).padStart(2, '0')}:00
                      </div>
                      
                      {/* Events column for each day */}
                      {weekDays.map(date => {
                        const dayEvents = getEventsForDate(date);
                        const currentHourEvents = dayEvents.filter(e => dayjs(e.start).hour() === hour);

                        return (
                          <div key={date.toString() + hour} className="border-l border-gray-100 border-b border-gray-50 relative group">
                            <div className="absolute top-0 left-0 w-full border-t border-dashed border-gray-100 opacity-50 z-0"></div>
                            
                            {/* Use flex to split space between overlapping events */}
                            <div className="flex h-full w-full absolute top-0 left-0 z-10">
                              {currentHourEvents.map((ev) => {
                                const config = TYPE_CONFIG[ev.type] || TYPE_CONFIG.normal;
                                return (
                                  <div 
                                    key={ev.id} 
                                    onClick={() => setSelectedEvent(ev)}
                                    className={`flex-1 m-0.5 p-1 rounded-md text-[9px] font-bold cursor-pointer shadow-sm hover:shadow-md hover:brightness-95 transition-all truncate border-l-2 ${config.event}`}
                                    title={`${ev.time} - ${ev.title}`}
                                  >
                                    <span className="block font-black">{dayjs(ev.start).format('HH:mm')}</span>
                                    <span className="block truncate">{ev.title}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </Card>
      )}

            {/* DETAILS MODAL */}
      <Modal 
        open={!!selectedEvent && !isCreateOpen} 
        onCancel={() => setSelectedEvent(null)} 
        footer={null} 
        centered 
        width={500} 
        closeIcon={<X size={20} className="text-gray-500 hover:text-black transition" />} 
        title={null}
        styles={{ body: { padding: 0 } }}
        className="overflow-hidden rounded-2xl"
      >
        {selectedEvent && (
          <div className="flex flex-col">
            {/* HEADER: Color based on event type */}
            <div className={`px-6 pt-8 pb-6 relative overflow-hidden ${
              selectedEvent.type === 'important' ? 'bg-gradient-to-r from-green-50 to-[#90EE90]/20' : 
              selectedEvent.type === 'danger' ? 'bg-gradient-to-r from-red-50 to-orange-50' : 
              'bg-gradient-to-r from-blue-50 to-indigo-50'
            }`}>
              <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/40 rounded-full blur-2xl"></div>
              
              <div className="relative z-10 flex items-center gap-2 mb-3">
                <span className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider ${
                  selectedEvent.type === 'important' ? 'bg-[#90EE90] text-green-900' : 
                  selectedEvent.type === 'danger' ? 'bg-red-500 text-white' : 
                  'bg-blue-500 text-white'
                }`}>
                  {TYPE_CONFIG[selectedEvent.type]?.label}
                </span>
                <span className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1">
                  <CalendarDays size={13}/> {dayjs(selectedEvent.start).format('dddd, DD/MM/YYYY')}
                </span>
              </div>
              <h2 className="text-2xl font-black text-gray-900 leading-tight">{selectedEvent.title}</h2>
            </div>

            {/* BODY: Event details */}
            <div className="p-6 bg-white space-y-6">
              
              {/* Time and location grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/50 flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1"><Clock3 size={12}/> Time</span>
                  <span className="font-bold text-sm text-gray-800">
                    {dayjs(selectedEvent.start).format('HH:mm')} - {dayjs(selectedEvent.end).format('HH:mm')}
                  </span>
                </div>
                <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/50 flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1"><MapPin size={12}/> Location</span>
                  <span className="font-bold text-sm text-gray-800 truncate" title={selectedEvent.location || 'Not specified'}>
                    {selectedEvent.location || 'Not specified'}
                  </span>
                </div>
              </div>

              {/* Online link (if available) */}
              {selectedEvent.onlineLink && (
                <a 
                  href={selectedEvent.onlineLink} 
                  target="_blank" 
                  rel="noreferrer" 
                  className="flex items-center justify-between p-4 rounded-xl border-2 border-blue-100 bg-blue-50 hover:bg-blue-100 transition group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-500 text-white rounded-lg group-hover:scale-110 transition-transform"><Video size={18}/></div>
                    <div>
                      <p className="text-sm font-bold text-blue-900">Join online meeting</p>
                      <p className="text-[11px] text-blue-600 font-medium">Click to open Google Meet / Zoom</p>
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-blue-400" />
                </a>
              )}

              {/* Description */}
              <div>
                <h4 className="text-xs font-black text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1"><AlignLeft size={14}/> Event description</h4>
                <div className="p-4 rounded-xl border border-gray-100 bg-gray-50 text-sm text-gray-600 leading-relaxed max-h-[20vh] overflow-y-auto custom-scrollbar whitespace-pre-wrap">
                  {selectedEvent.description || 'No detailed description for this event.'}
                </div>
              </div>

              {/* Participants */}
              {selectedEvent.participants && selectedEvent.participants.length > 0 && (
                <div>
                  <h4 className="text-xs font-black text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-1"><Users size={14}/> Participants ({selectedEvent.participants.length})</h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedEvent.participants.map(p => (
                      <div key={p._id} className="flex items-center gap-2 bg-gray-100 border border-gray-200 pl-1 pr-3 py-1 rounded-full">
                        <Avatar src={p.avatar !== 'none' ? p.avatar : null} size={24} className="bg-[#285C43] text-white font-bold text-[10px]">
                          {p.fullName?.charAt(0)}
                        </Avatar>
                        <span className="text-xs font-bold text-gray-700">{p.fullName}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* FOOTER: Actions */}
            <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
              {(user?.role === 'admin' || selectedEvent.createdBy === user?._id) && selectedEvent.isEvent && (
                <>
                  <Popconfirm title="Delete this event?" onConfirm={() => handleDeleteEvent(selectedEvent.id)} okButtonProps={{danger:true}} okText="Delete" cancelText="Cancel">
                    <Button icon={<Trash2 size={16}/>} className="h-10 rounded-xl font-bold border-red-200 text-red-600 hover:bg-red-50">Delete</Button>
                  </Popconfirm>
                  <Button onClick={() => openEditModal(selectedEvent)} icon={<Edit size={16}/>} className="h-10 rounded-xl font-bold border-gray-300">Edit</Button>
                </>
              )}
              <Button onClick={() => setSelectedEvent(null)} className="h-10 rounded-xl border-none bg-black font-bold text-[#90EE90] hover:bg-gray-800 px-6">Close</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* CREATE / EDIT MODAL */}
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