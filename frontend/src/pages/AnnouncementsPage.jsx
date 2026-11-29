import { useMemo, useState, useEffect } from 'react';
import { 
  Card, Button, Input, Tag, Modal, Select, DatePicker, Empty, 
  message, Spin, Form, Switch, Avatar, Popconfirm
} from 'antd';
import { 
  Search, Plus, CalendarDays, UserRound, Users, Megaphone, 
  AlertTriangle, CheckCircle2, EyeOff, Pin, X, 
  Filter, Building2, Clock3, Inbox, Check, Trash2,
  ShieldAlert, FileText as FileTextIcon
} from 'lucide-react';
import dayjs from 'dayjs';
import { announcementApi } from '../api/announcementApi';
import { useAuth } from '../contexts/AuthContext';

const { TextArea } = Input;

const TYPE_CONFIG = {
  important: { label: 'Important', color: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500', icon: AlertTriangle, accent: '#059669' },
  urgent: { label: 'Urgent', color: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500', icon: AlertTriangle, accent: '#dc2626' },
  event: { label: 'Event', color: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-500', icon: CalendarDays, accent: '#2563eb' },
  general: { label: 'General', color: 'bg-gray-100 text-gray-700 border-gray-200', dot: 'bg-gray-400', icon: Megaphone, accent: '#6b7280' },
};

const DEPARTMENTS = ['All Departments', 'IT', 'HR', 'Design', 'Marketing', 'Finance'];

export default function CompanyAnnouncementPage() {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // States cho Bộ lọc
  const [searchText, setSearchText] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState(null);

  // States cho Modal
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [receiptsData, setReceiptsData] = useState(null);
  const [isReceiptsOpen, setIsReceiptsOpen] = useState(false);
  
  const [form] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();

  const fetchAnnouncements = async () => {
    try {
      setLoading(true);
      const res = await announcementApi.getAll();
      setAnnouncements(res.data);
    } catch (error) {
      messageApi.error('Failed to load announcements');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAnnouncements(); }, []);

  // Logic Lọc
  const filteredAnnouncements = useMemo(() => {
    return announcements.filter(item => {
      const matchesSearch = item.title.toLowerCase().includes(searchText.toLowerCase()) || 
                            item.summary.toLowerCase().includes(searchText.toLowerCase());
      const isRead = item.readBy?.includes(user?._id);
      const matchesRead = activeFilter === 'all' || (activeFilter === 'unread' && !isRead) || (activeFilter === 'read' && isRead);
      
      const matchesDept = departmentFilter === 'all' || item.department === departmentFilter || item.department === 'All Departments';
      const matchesType = typeFilter === 'all' || item.type === typeFilter;
      const matchesDate = !dateFilter || dayjs(item.createdAt).isSame(dateFilter, 'day');

      return matchesSearch && matchesRead && matchesDept && matchesType && matchesDate;
    }).sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [announcements, searchText, activeFilter, departmentFilter, typeFilter, dateFilter, user]);

  // Thống kê
  const stats = {
    total: announcements.length,
    unread: announcements.filter(a => !a.readBy?.includes(user?._id)).length,
    important: announcements.filter(a => a.type === 'important' || a.type === 'urgent').length,
    events: announcements.filter(a => a.type === 'event').length,
  };

  const openAnnouncement = async (item) => {
    setSelectedAnnouncement(item);
    const isRead = item.readBy?.includes(user?._id);
    if (!isRead) {
      try {
        await announcementApi.markAsRead(item._id);
        setAnnouncements(prev => prev.map(a => a._id === item._id ? { ...a, readBy: [...(a.readBy || []), user._id] } : a));
      } catch (err) {}
    }
  };

  const handleCreate = async (values) => {
  try {
    const data = { 
      ...values, 
      department: values.department || 'All Departments'
    };
    await announcementApi.create(data);
    messageApi.success('Announcement created successfully!');
    setIsCreateOpen(false);
    form.resetFields();
    fetchAnnouncements();
  } catch (error) {
    messageApi.error('Error creating announcement');
  }
};

  const handleViewReceipts = async (id) => {
    try {
      const res = await announcementApi.getReceipts(id);
      setReceiptsData(res.data.readBy);
      setIsReceiptsOpen(true);
    } catch (error) {
      messageApi.error('Failed to load read receipts');
    }
  };

  const handleDelete = async (id) => {
    try {
      await announcementApi.delete(id);
      messageApi.success('Announcement deleted successfully!');
      setAnnouncements(prev => prev.filter(item => item._id !== id));
    } catch (error) {
      messageApi.error('Failed to delete announcement');
    }
  };

  if (loading) return <div className="h-full flex items-center justify-center"><Spin size="large" /></div>;

  return (
    <div className="h-full min-h-0 w-full overflow-hidden bg-[#F5F7F6] text-[#202923]">
      {contextHolder}
      <div className="h-full overflow-y-auto custom-scrollbar">
        <div className="mx-auto w-full max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-7">
          
          {/* Header */}
          <section className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-[26px] sm:text-[30px] font-bold text-[#1F2D25] tracking-[-0.03em]">Company Announcements</h1>
              <p className="text-[14px] text-[#748078] mt-1">Stay informed about company updates, notices and upcoming events.</p>
            </div>
            
            {(user?.role === 'admin' || user?.role === 'manager') && (
              <Button 
                onClick={() => setIsCreateOpen(true)} 
                className="h-10 px-5 rounded-lg bg-[#285C43] text-white border-none font-semibold shadow-none hover:bg-[#204A36] hover:text-white flex items-center gap-2"
              >
                <Plus size={18} /> Create Announcement
              </Button>
            )}
          </section>

          {/* Stats Cards */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card bordered={false} className="rounded-xl shadow-[0_1px_3px_rgba(20,40,28,0.05)] border border-[#E4EAE6]">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-[#EEF3F0] text-[#527260] rounded-lg"><Inbox size={21}/></div>
                <div>
                  <p className="text-[11px] font-semibold text-[#7A877F] uppercase tracking-[0.08em]">Total</p>
                  <h3 className="text-[26px] leading-tight font-bold text-[#24332A]">{stats.total}</h3>
                </div>
              </div>
            </Card>
            <Card bordered={false} className="rounded-xl shadow-[0_1px_3px_rgba(20,40,28,0.05)] border border-[#E4EAE6]">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-[#EAF3ED] text-[#397451] rounded-lg"><Megaphone size={21}/></div>
                <div>
                  <p className="text-[11px] font-semibold text-[#7A877F] uppercase tracking-[0.08em]">Unread</p>
                  <h3 className="text-[26px] leading-tight font-bold text-[#24332A]">{stats.unread}</h3>
                </div>
              </div>
            </Card>
            <Card bordered={false} className="rounded-xl shadow-[0_1px_3px_rgba(20,40,28,0.05)] border border-[#E4EAE6]">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-[#F9EEEE] text-[#B65B5B] rounded-lg"><AlertTriangle size={21}/></div>
                <div>
                  <p className="text-[11px] font-semibold text-[#7A877F] uppercase tracking-[0.08em]">Important</p>
                  <h3 className="text-[26px] leading-tight font-bold text-[#24332A]">{stats.important}</h3>
                </div>
              </div>
            </Card>
            <Card bordered={false} className="rounded-xl shadow-[0_1px_3px_rgba(20,40,28,0.05)] border border-[#E4EAE6]">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-[#F1EFF7] text-[#74658D] rounded-lg"><CalendarDays size={21}/></div>
                <div>
                  <p className="text-[11px] font-semibold text-[#7A877F] uppercase tracking-[0.08em]">Events</p>
                  <h3 className="text-[26px] leading-tight font-bold text-[#24332A]">{stats.events}</h3>
                </div>
              </div>
            </Card>
          </section>

          {/* Main Content */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            
            {/* Left Column: List */}
            <div className="xl:col-span-8">
              <Card bordered={false} className="rounded-xl shadow-[0_1px_3px_rgba(20,40,28,0.05)] border border-[#E4EAE6]" styles={{ body: { padding: 0 } }}>
                
                <div className="p-4 sm:p-5 border-b border-[#E9EEEA] flex flex-col sm:flex-row justify-between gap-4">
                  <Input 
                    placeholder="Search announcements..." 
                    prefix={<Search size={16} className="text-gray-400"/>} 
                    value={searchText} onChange={e => setSearchText(e.target.value)}
                    className="h-10 rounded-lg max-w-md"
                  />
                  <div className="flex gap-2">
                    {['all', 'unread', 'read'].map(f => (
                      <button 
                        key={f} onClick={() => setActiveFilter(f)} 
                        className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors ${activeFilter === f ? 'bg-[#285C43] text-white' : 'bg-[#F1F4F2] text-[#68756D] hover:bg-[#E8EEEA]'}`}
                      >
                        {f.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-gray-100">
                  {filteredAnnouncements.map(item => {
                    const isRead = item.readBy?.includes(user?._id);
                    const config = TYPE_CONFIG[item.type];
                    const Icon = config.icon;
                    return (
                      <div 
                        key={item._id} 
                        onClick={() => openAnnouncement(item)} 
                        className={`group flex gap-4 p-4 sm:p-5 cursor-pointer transition-colors hover:bg-[#F7FAF8] border-l-[3px] ${!isRead ? 'bg-[#F5F9F6] border-l-[#4C8964]' : 'bg-white border-l-transparent'}`} 
                      >
                        <div className={`h-11 w-11 shrink-0 flex items-center justify-center rounded-lg border ${config.color}`} >
                          <Icon size={22}/>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className={`text-[15px] truncate ${!isRead ? 'font-semibold text-[#25342B]' : 'font-medium text-[#46534B]'}`} >
                              {item.title}
                            </h3>
                            {item.pinned && <Pin size={14} className="text-green-600 fill-current" />}
                          </div>
                          <p className="text-[13px] text-[#78837C] line-clamp-2 leading-[1.6]">{item.summary}</p>
                          
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mt-3">
                            <Tag className={`m-0 border ${config.color} font-semibold rounded-md text-[11px]`}>{config.label}</Tag>
                            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#87928A]"><Building2 size={13}/> {item.department}</span>
                            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#87928A]"><Clock3 size={13}/> {dayjs(item.createdAt).format('MMM DD, YYYY')}</span>
                          </div>
                        </div>

                        <div className="flex flex-col items-end justify-between">
                          {!isRead ? (
                            <div className="w-2 h-2 rounded-full bg-[#4C8964] mt-1.5 shrink-0"></div>
                          ) : (
                            <div></div>
                          )}

                          {(user?.role === 'admin' || user?.role === 'manager') && (
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                              <Popconfirm
                                title="Delete Announcement"
                                description="Are you sure you want to delete this?"
                                onConfirm={(e) => { e.stopPropagation(); handleDelete(item._id); }}
                                onCancel={(e) => e.stopPropagation()}
                                okText="Yes, Delete"
                                cancelText="No"
                                okButtonProps={{ danger: true }}
                              >
                                <button
                                  onClick={(e) => e.stopPropagation()}
                                  className="p-2 mt-2 text-[#9AA59D] hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                  title="Delete Announcement"
                                >
                                  <Trash2 size={18} />
                                </button>
                              </Popconfirm>
                            </div>
                          )}
                        </div>
                        
                      </div>
                    );
                  })}
                  {filteredAnnouncements.length === 0 && (
                    <Empty className="py-20" description={<span className="text-gray-500 font-medium">No announcements match your search.</span>} />
                  )}
                </div>
              </Card>
            </div>

            {/* Right Column: Filters & Stats */}
            <div className="xl:col-span-4 space-y-6">
              
              <Card bordered={false} className="rounded-xl shadow-[0_1px_3px_rgba(20,40,28,0.05)] border border-[#E4EAE6]" title={<div className="flex items-center gap-2 text-[#2B3A31] font-semibold"><Filter size={17}/> Advanced Filters</div>}>
                <div className="space-y-4">
                  <div>
                    <label className="text-[11px] font-semibold text-[#748078] uppercase tracking-wide mb-1.5 block">Department</label>
                    <Select 
                      value={departmentFilter} onChange={setDepartmentFilter} className="w-full" size="large"
                      options={[{value:'all', label:'All Departments'}, ...DEPARTMENTS.filter(d=>d!=='All Departments').map(d => ({value:d, label:d}))]}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#748078] uppercase tracking-wide mb-1.5 block">Type</label>
                    <Select 
                      value={typeFilter} onChange={setTypeFilter} className="w-full" size="large"
                      options={[{value:'all', label:'All Types'}, ...Object.keys(TYPE_CONFIG).map(k => ({value:k, label:TYPE_CONFIG[k].label}))]}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#748078] uppercase tracking-wide mb-1.5 block">Date</label>
                    <DatePicker value={dateFilter} onChange={setDateFilter} className="w-full h-[40px] rounded-lg" format="DD/MM/YYYY"/>
                  </div>
                  <Button onClick={() => {setDepartmentFilter('all'); setTypeFilter('all'); setDateFilter(null);}} block className="h-10 mt-2 font-semibold text-[#59675E] border-[#D9E2DC] rounded-lg hover:border-[#668B73] hover:text-[#285C43]">Reset Filters</Button>
                </div>
              </Card>

              <Card bordered={false} className="rounded-xl shadow-[0_1px_3px_rgba(20,40,28,0.05)] border border-[#E4EAE6] bg-white" title={<span className="text-[#2B3A31] font-semibold">Read Progress</span>}>
                <div className="text-center mb-6">
                  <div className="inline-flex items-center justify-center w-24 h-24 rounded-full border-[5px] border-[#DDEBE1] bg-[#F5F9F6] mb-3">
                    <span className="text-2xl font-bold text-[#285C43]">
                      {stats.total ? Math.round(((stats.total - stats.unread) / stats.total) * 100) : 0}%
                    </span>
                  </div>
                  <p className="text-[13px] text-[#7A877F]">You have read {stats.total - stats.unread} out of {stats.total} announcements.</p>
                </div>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between items-center"><span className="flex items-center gap-2"><CheckCircle2 size={16} className="text-[#4C8964]"/> Read</span> <span className="font-bold">{stats.total - stats.unread}</span></div>
                  <div className="flex justify-between items-center"><span className="flex items-center gap-2"><EyeOff size={16} className="text-[#B77A43]"/> Unread</span> <span className="font-bold">{stats.unread}</span></div>
                </div>
              </Card>

            </div>
          </div>
        </div>
      </div>

      {/* ==================== MODAL XEM CHI TIẾT (REDESIGN) ==================== */}
      <Modal 
        open={!!selectedAnnouncement} 
        onCancel={() => setSelectedAnnouncement(null)} 
        footer={null} 
        width={720}
        closeIcon={<X size={20} className="text-gray-500 hover:text-gray-800"/>}
        className="rounded-2xl overflow-hidden"
        styles={{ body: { padding: 0 } }}
      >
        {selectedAnnouncement && (() => {
          const cfg = TYPE_CONFIG[selectedAnnouncement.type];
          const TypeIcon = cfg.icon;
          const isUrgent = selectedAnnouncement.type === 'urgent';
          const isImportant = selectedAnnouncement.type === 'important';

          return (
            <div>
              {/* Header banner */}
              <div 
                className="relative px-8 pt-8 pb-6"
                style={{ 
                  background: `linear-gradient(135deg, ${cfg.accent}10 0%, ${cfg.accent}05 100%)`,
                  borderBottom: `1px solid ${cfg.accent}25`
                }}
              >
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <span 
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider text-white"
                    style={{ backgroundColor: cfg.accent }}
                  >
                    <TypeIcon size={12} /> {cfg.label}
                  </span>
                  {selectedAnnouncement.pinned && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider bg-amber-100 text-amber-700 border border-amber-200">
                      <Pin size={11} className="fill-current" /> Pinned
                    </span>
                  )}
                  {(isUrgent || isImportant) && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider bg-white text-gray-700 border border-gray-200">
                      <ShieldAlert size={11} /> Requires Attention
                    </span>
                  )}
                </div>

                <h2 className="text-[26px] font-bold text-[#1F2D25] leading-tight tracking-[-0.02em]">
                  {selectedAnnouncement.title}
                </h2>

                {/* Author + date */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4">
                  <div className="flex items-center gap-2">
                    <Avatar 
                      size={28} 
                      src={selectedAnnouncement.author?.avatar !== 'none' ? selectedAnnouncement.author?.avatar : null}
                      className="bg-[#285C43] text-white font-semibold text-xs"
                    >
                      {selectedAnnouncement.author?.fullName?.charAt(0) || 'A'}
                    </Avatar>
                    <div className="leading-tight">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Posted by</p>
                      <p className="text-[13px] font-semibold text-[#24332A]">
                        {selectedAnnouncement.author?.fullName || 'Administrator'}
                      </p>
                    </div>
                  </div>
                  <div className="leading-tight">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Posted at</p>
                    <p className="text-[13px] font-semibold text-[#24332A]">
                      {dayjs(selectedAnnouncement.createdAt).format('MMM DD, YYYY · HH:mm')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Meta info grid */}
              <div className="grid grid-cols-3 gap-px bg-[#E9EEEA] mx-8 my-6 rounded-lg overflow-hidden border border-[#E9EEEA]">
                <div className="bg-white px-4 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5">Department</p>
                  <p className="text-[13px] font-semibold text-[#24332A] flex items-center gap-1.5">
                    <Building2 size={13} className="text-gray-400"/> {selectedAnnouncement.department}
                  </p>
                </div>
                <div className="bg-white px-4 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5">Priority</p>
                  <p className="text-[13px] font-semibold" style={{ color: cfg.accent }}>
                    {cfg.label}
                  </p>
                </div>
                <div className="bg-white px-4 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5">Read by</p>
                  <p className="text-[13px] font-semibold text-[#24332A] flex items-center gap-1.5">
                    <Users size={13} className="text-gray-400"/> {selectedAnnouncement.readBy?.length || 0} people
                  </p>
                </div>
              </div>

              {/* Summary */}
              <div className="px-8 mb-5">
                <div 
                  className="rounded-lg px-5 py-4 border-l-[3px]"
                  style={{ 
                    backgroundColor: `${cfg.accent}08`, 
                    borderLeftColor: cfg.accent 
                  }}
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">Summary</p>
                  <p className="text-[14px] font-semibold text-[#24332A] leading-relaxed">
                    {selectedAnnouncement.summary}
                  </p>
                </div>
              </div>

              {/* Content */}
              <div className="px-8 mb-6">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-2">Content</p>
                <div className="max-h-[40vh] overflow-y-auto text-[14px] leading-[1.85] text-[#3B4942] whitespace-pre-wrap pr-2">
                  {selectedAnnouncement.content}
                </div>
              </div>

              {/* Footer actions */}
              <div className="px-8 py-4 bg-[#FAFBFA] border-t border-[#E9EEEA] flex justify-between items-center">
                {(user?.role === 'admin' || user?.role === 'manager') ? (
                  <Button 
                    type="dashed" 
                    onClick={() => handleViewReceipts(selectedAnnouncement._id)} 
                    icon={<Users size={16}/>}
                    className="font-semibold"
                  >
                    Read Receipts ({selectedAnnouncement.readBy?.length || 0})
                  </Button>
                ) : <div></div>}
                <Button 
                  onClick={() => setSelectedAnnouncement(null)} 
                  className="bg-[#285C43] text-white h-10 px-6 rounded-lg font-semibold border-none hover:bg-[#204A36] hover:text-white"
                >
                  Close
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* ==================== MODAL TẠO MỚI (BỎ ATTACHMENTS) ==================== */}
      <Modal 
        open={isCreateOpen} 
        onCancel={() => setIsCreateOpen(false)} 
        footer={null} 
        width={750} 
        title={<span className="text-lg font-semibold text-[#24332A]">Create New Announcement</span>}
        className="rounded-2xl"
      >
        <Form form={form} layout="vertical" onFinish={handleCreate} className="mt-5" initialValues={{ type: 'general', department: 'All Departments', pinned: false}}>
          <Form.Item name="title" label={<span className="font-bold">Title</span>} rules={[{ required: true, message: 'Please enter title!' }]}>
            <Input size="large" placeholder="e.g. Update on company policies..." className="rounded-lg" />
          </Form.Item>
          
          <Form.Item name="summary" label={<span className="font-bold">Summary</span>} rules={[{ required: true, message: 'Please enter summary!' }]}>
            <TextArea rows={2} placeholder="Briefly describe the announcement..." className="rounded-lg" />
          </Form.Item>
          
          <Form.Item name="content" label={<span className="font-bold">Content</span>} rules={[{ required: true, message: 'Please enter content!' }]}>
            <TextArea rows={5} placeholder="Full details of the announcement..." className="rounded-lg" />
          </Form.Item>
          
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="department" label={<span className="font-bold">Target Department</span>}>
              <Select size="large" options={DEPARTMENTS.map(d => ({value: d, label: d}))} />
            </Form.Item>
            <Form.Item name="type" label={<span className="font-bold">Announcement Type</span>}>
              <Select size="large" options={Object.keys(TYPE_CONFIG).map(k => ({value: k, label: TYPE_CONFIG[k].label}))} />
            </Form.Item>
          </div>

          <Form.Item name="pinned" valuePropName="checked" className="mb-0 bg-[#F5F8F6] p-4 rounded-lg border border-[#E4EAE6]">
            <div className="flex items-center gap-3">
              <Switch />
              <div>
                <p className="font-bold text-sm text-black">Pin this announcement</p>
                <p className="text-xs text-gray-500">Show this announcement at the top of the list.</p>
              </div>
            </div>
          </Form.Item>

          <div className="flex justify-end gap-3 mt-8">
            <Button size="large" onClick={() => setIsCreateOpen(false)} className="rounded-xl font-bold px-6">Cancel</Button>
            <Button size="large" htmlType="submit" className="bg-[#285C43] text-white border-none font-semibold rounded-lg px-8 hover:bg-[#204A36] hover:text-white">Publish</Button>
          </div>
        </Form>
      </Modal>

      {/* MODAL READ RECEIPTS */}
      <Modal open={isReceiptsOpen} onCancel={() => setIsReceiptsOpen(false)} footer={null} title={<span className="text-lg font-black">Read Receipts</span>} width={450}>
        {receiptsData?.length === 0 ? <Empty description="No one has read this yet." /> : (
          <div className="max-h-[60vh] overflow-y-auto mt-4 space-y-2">
            {receiptsData?.map((u, i) => (
              <div key={i} className="flex items-center gap-3 p-3 bg-[#F7F9F7] rounded-lg border border-[#E8EEEA]">
                <Avatar src={u.avatar !== 'none' ? u.avatar : null} className="bg-[#DCEBE0] text-[#285C43] font-semibold">
                  {u.fullName?.charAt(0)}
                </Avatar>
                <div>
                  <p className="font-bold text-sm text-black">{u.fullName}</p>
                  <p className="text-xs text-gray-500">{u.email}</p>
                </div>
                <Check size={18} className="ml-auto text-green-500"/>
              </div>
            ))}
          </div>
        )}
      </Modal>

    </div>
  );
}