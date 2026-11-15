import { useMemo, useState, useEffect } from 'react';
import { Card, Button, Input, Tag, Modal, Select, DatePicker, Empty, message, Upload, TimePicker, Spin } from 'antd';
import { Bell, Search, Plus, CalendarDays, UserRound, Users, Megaphone, AlertTriangle, CheckCircle2, EyeOff, Pin, X, ArrowRight, FileText, Filter, Building2, Clock3, UploadCloud } from 'lucide-react';
import dayjs from 'dayjs';
import { announcementApi } from '../api/announcementApi';
import { useAuth } from '../contexts/AuthContext'; // Lấy thông tin user để check quyền

const TYPE_CONFIG = {
  important: { label: 'Important', color: 'bg-[#90EE90]/30 text-green-800', dot: 'bg-green-500', icon: AlertTriangle },
  urgent: { label: 'Urgent', color: 'bg-red-50 text-red-600', dot: 'bg-red-500', icon: AlertTriangle },
  event: { label: 'Event', color: 'bg-blue-50 text-blue-700', dot: 'bg-blue-500', icon: CalendarDays },
  general: { label: 'General', color: 'bg-gray-100 text-gray-600', dot: 'bg-gray-400', icon: Megaphone },
};

const DEPARTMENTS = ['All Departments', 'IT', 'HR', 'Design', 'Marketing', 'Finance'];

export default function CompanyAnnouncementPage() {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [searchText, setSearchText] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [fileList, setFileList] = useState([]);
  const [receiptsData, setReceiptsData] = useState(null); // Lưu dữ liệu người đã xem
  const [isReceiptsOpen, setIsReceiptsOpen] = useState(false);

  const [form, setForm] = useState({
    title: '', summary: '', content: '', department: 'All Departments', type: 'general', date: dayjs(), pinned: false,
  });

  const [messageApi, contextHolder] = message.useMessage();

  // Gọi API lấy dữ liệu khi load trang
  const fetchAnnouncements = async () => {
    try {
      setLoading(true);
      const res = await announcementApi.getAll();
      setAnnouncements(res.data);
    } catch (error) {
      messageApi.error('Không thể tải danh sách thông báo');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAnnouncements(); }, []);

  // Lọc dữ liệu
  const filteredAnnouncements = useMemo(() => {
    return announcements.filter(item => {
      const matchesSearch = item.title.toLowerCase().includes(searchText.toLowerCase()) || item.summary.toLowerCase().includes(searchText.toLowerCase());
      const isRead = item.readBy?.includes(user?._id);
      const matchesRead = activeFilter === 'all' || (activeFilter === 'unread' && !isRead) || (activeFilter === 'read' && isRead);
      return matchesSearch && matchesRead;
    });
  }, [announcements, searchText, activeFilter, user]);

  const openAnnouncement = async (item) => {
    setSelectedAnnouncement(item);
    const isRead = item.readBy?.includes(user?._id);
    if (!isRead) {
      try {
        await announcementApi.markAsRead(item._id);
        // Cập nhật lại state cục bộ
        setAnnouncements(prev => prev.map(a => a._id === item._id ? { ...a, readBy: [...(a.readBy || []), user._id] } : a));
      } catch (err) {}
    }
  };

  const handleCreate = async () => {
    if (!form.title || !form.summary || !form.content) return messageApi.warning('Vui lòng nhập đủ thông tin');
    try {
      const data = { ...form, attachments: fileList.map(f => f.originFileObj), scheduledAt: form.date.toISOString() };
      await announcementApi.create(data);
      messageApi.success('Tạo thông báo thành công!');
      setIsCreateOpen(false);
      fetchAnnouncements(); // Load lại list
    } catch (error) {
      messageApi.error('Lỗi khi tạo thông báo');
    }
  };

  const handleViewReceipts = async (id) => {
    try {
      const res = await announcementApi.getReceipts(id);
      setReceiptsData(res.data.readBy);
      setIsReceiptsOpen(true);
    } catch (error) {
      messageApi.error('Không thể tải lượt xem');
    }
  };

  if (loading) return <div className="h-full flex items-center justify-center"><Spin size="large" /></div>;

  return (
    <div className="h-full min-h-0 w-full overflow-hidden bg-[#F5F7F5]">
      {contextHolder}
      <div className="h-full overflow-y-auto">
        <div className="mx-auto w-full max-w-[1500px] space-y-5 p-4 sm:p-5 lg:p-6">
          
          <section className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl font-black text-black">Company Announcements</h1>
            
            {/* CHỈ ADMIN VÀ MANAGER MỚI THẤY NÚT TẠO */}
            {(user?.role === 'admin' || user?.role === 'manager') && (
              <Button onClick={() => setIsCreateOpen(true)} className="h-11 rounded-xl bg-black font-bold text-[#90EE90] border-none">
                <Plus size={17} /> Create Announcement
              </Button>
            )}
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-8">
              <Card bordered={false} className="rounded-2xl shadow-sm" bodyStyle={{ padding: 0 }}>
                <div className="p-4 border-b border-gray-100">
                  <Input 
                    placeholder="Search announcements..." 
                    prefix={<Search size={16} className="text-gray-400"/>} 
                    value={searchText} onChange={e => setSearchText(e.target.value)}
                    className="h-10 rounded-xl"
                  />
                  <div className="mt-4 flex gap-2">
                    {['all', 'unread', 'read'].map(f => (
                      <button key={f} onClick={() => setActiveFilter(f)} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${activeFilter === f ? 'bg-black text-[#90EE90]' : 'bg-gray-100 text-gray-600'}`}>
                        {f.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-gray-100">
                  {filteredAnnouncements.map(item => {
                    const isRead = item.readBy?.includes(user?._id);
                    const config = TYPE_CONFIG[item.type];
                    return (
                      <div key={item._id} onClick={() => openAnnouncement(item)} className={`flex gap-4 p-4 cursor-pointer hover:bg-gray-50 ${!isRead ? 'bg-[#F8FFF8]' : 'bg-white'}`}>
                        <div className={`h-12 w-12 flex items-center justify-center rounded-xl ${config.color}`}><config.icon size={20}/></div>
                        <div className="flex-1">
                          <h3 className={`text-sm ${!isRead ? 'font-black text-black' : 'font-semibold text-gray-700'}`}>
                            {item.title} {item.pinned && <Pin size={12} className="inline text-green-600 ml-1" />}
                          </h3>
                          <p className="text-xs text-gray-500 line-clamp-2 mt-1">{item.summary}</p>
                          <div className="flex gap-3 mt-2 text-[10px] text-gray-400">
                            <span>{item.department}</span>
                            <span>{dayjs(item.createdAt).format('DD/MM/YYYY')}</span>
                          </div>
                        </div>
                        {!isRead && <div className="w-2 h-2 rounded-full bg-green-500 mt-2"></div>}
                      </div>
                    );
                  })}
                  {filteredAnnouncements.length === 0 && <Empty className="py-10" description="No announcements found." />}
                </div>
              </Card>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL XEM CHI TIẾT */}
      <Modal open={!!selectedAnnouncement} onCancel={() => setSelectedAnnouncement(null)} footer={null} width={650}>
        {selectedAnnouncement && (
          <div className="pt-2">
            <h2 className="text-xl font-black text-black">{selectedAnnouncement.title}</h2>
            <p className="text-sm text-gray-500 mt-2">{selectedAnnouncement.summary}</p>
            
            {/* Files đính kèm */}
            {selectedAnnouncement.attachments?.length > 0 && (
              <div className="mt-4 bg-gray-50 p-3 rounded-xl">
                <p className="text-xs font-bold mb-2">Attachments:</p>
                {selectedAnnouncement.attachments.map((f, i) => (
                  <a key={i} href={`http://localhost:5000${f.url}`} target="_blank" className="flex items-center gap-2 text-sm text-blue-600 hover:underline mb-1">
                    <FileText size={14}/> {f.name} ({f.size})
                  </a>
                ))}
              </div>
            )}

            <div className="mt-4 max-h-[40vh] overflow-y-auto text-sm leading-relaxed text-gray-700 whitespace-pre-wrap">
              {selectedAnnouncement.content}
            </div>

            <div className="mt-6 pt-4 border-t flex justify-between items-center">
              {/* NÚT XEM LƯỢT XEM DÀNH CHO ADMIN/MANAGER */}
              {(user?.role === 'admin' || user?.role === 'manager') && (
                <Button type="dashed" onClick={() => handleViewReceipts(selectedAnnouncement._id)} icon={<Users size={16}/>}>
                  View Read Receipts ({selectedAnnouncement.readBy?.length || 0})
                </Button>
              )}
              <Button onClick={() => setSelectedAnnouncement(null)} className="bg-black text-white">Close</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL TẠO MỚI */}
      <Modal open={isCreateOpen} onCancel={() => setIsCreateOpen(false)} onOk={handleCreate} width={600} title="Create Announcement">
        <div className="space-y-4 mt-4">
          <Input placeholder="Title" value={form.title} onChange={e => setForm({...form, title: e.target.value})} />
          <Input.TextArea placeholder="Summary" rows={2} value={form.summary} onChange={e => setForm({...form, summary: e.target.value})} />
          <Input.TextArea placeholder="Content" rows={5} value={form.content} onChange={e => setForm({...form, content: e.target.value})} />
          
          <div className="grid grid-cols-2 gap-4">
            <Select value={form.department} onChange={val => setForm({...form, department: val})} options={DEPARTMENTS.map(d => ({value: d, label: d}))} />
            <Select value={form.type} onChange={val => setForm({...form, type: val})} options={Object.keys(TYPE_CONFIG).map(k => ({value: k, label: k.toUpperCase()}))} />
          </div>

          <div>
            <label className="text-xs font-bold mb-1 block">Schedule Publish Time</label>
            <DatePicker showTime value={form.date} onChange={val => setForm({...form, date: val})} className="w-full"/>
          </div>

          <Upload.Dragger 
            multiple 
            beforeUpload={() => false} // Không tự động upload
            onChange={({ fileList }) => setFileList(fileList)}
            className="bg-gray-50"
          >
            <p className="text-sm text-gray-500"><UploadCloud className="inline mr-2"/>Click or drag files to attach</p>
          </Upload.Dragger>

          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.pinned} onChange={e => setForm({...form, pinned: e.target.checked})} />
            <span className="text-sm font-bold">Pin this announcement</span>
          </label>
        </div>
      </Modal>

      {/* MODAL READ RECEIPTS */}
      <Modal open={isReceiptsOpen} onCancel={() => setIsReceiptsOpen(false)} footer={null} title="Read Receipts">
        {receiptsData?.length === 0 ? <p>No one has read this yet.</p> : (
          <div className="max-h-60 overflow-y-auto">
            {receiptsData?.map((u, i) => (
              <div key={i} className="flex items-center gap-3 p-2 border-b">
                <UserRound size={16}/> <span className="font-semibold">{u.fullName}</span> ({u.email})
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}