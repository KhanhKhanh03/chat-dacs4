
import { useMemo, useState } from 'react';
import {
  Card,
  Button,
  Input,
  Tag,
  Modal,
  Select,
  DatePicker,
  Empty,
  message,
} from 'antd';

import {
  Bell,
  Search,
  Plus,
  CalendarDays,
  Clock3,
  UserRound,
  Users,
  Megaphone,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Pin,
  X,
  ArrowRight,
  FileText,
  Send,
  Filter,
  Building2,
  Sparkles,
} from 'lucide-react';

import dayjs from 'dayjs';

const INITIAL_ANNOUNCEMENTS = [
  {
    id: 1,
    title: 'Nâng cấp bảo mật danh tính Zero-Trust',
    summary:
      'Hệ thống yêu cầu toàn bộ nhân viên cập nhật xác thực đa yếu tố MFA trước thời hạn quy định.',
    content:
      'Kính gửi toàn thể nhân viên,\n\nNhằm nâng cao tính bảo mật cho hệ thống nội bộ, công ty sẽ triển khai nâng cấp hệ thống xác thực theo mô hình Zero-Trust.\n\nToàn bộ nhân viên cần hoàn tất việc cập nhật xác thực đa yếu tố (MFA) trước 20:00 ngày 13/11/2026.\n\nCác bước thực hiện:\n1. Đăng nhập vào tài khoản công ty.\n2. Truy cập mục Security Settings.\n3. Kích hoạt xác thực đa yếu tố MFA.\n4. Kiểm tra lại thông tin đăng nhập.\n\nNếu gặp khó khăn trong quá trình thực hiện, vui lòng liên hệ bộ phận IT để được hỗ trợ.\n\nTrân trọng.',
    department: 'All Departments',
    type: 'important',
    author: 'Admin',
    date: '2026-11-08',
    pinned: true,
    read: false,
  },
  {
    id: 2,
    title: 'Workshop: UI/UX Design',
    summary:
      'Mời các thành viên tham gia buổi workshop chia sẻ kiến thức và kinh nghiệm về thiết kế giao diện.',
    content:
      'Chào các bạn,\n\nPhòng Design tổ chức workshop với chủ đề UI/UX Design.\n\nNội dung chương trình:\n- Nguyên tắc thiết kế giao diện hiện đại.\n- Quy trình nghiên cứu trải nghiệm người dùng.\n- Thực hành xây dựng Design System.\n\nThời gian: 14:00 ngày 12/11/2026.\nĐịa điểm: Phòng họp tầng 3.\n\nRất mong mọi người tham gia đầy đủ!',
    department: 'Design',
    type: 'event',
    author: 'Khánh Nguyễn',
    date: '2026-11-07',
    pinned: false,
    read: false,
  },
  {
    id: 3,
    title: 'Cập nhật quy định làm việc tháng 11',
    summary:
      'Một số điều chỉnh về thời gian làm việc và quy trình đăng ký nghỉ phép.',
    content:
      'Kính gửi toàn thể nhân viên,\n\nPhòng Nhân sự xin thông báo một số cập nhật về quy định làm việc trong tháng 11.\n\n1. Nhân viên cần cập nhật lịch làm việc trên hệ thống.\n2. Các yêu cầu nghỉ phép cần được gửi trước ít nhất một ngày làm việc.\n3. Trường hợp làm việc ngoài giờ cần có xác nhận từ quản lý trực tiếp.\n\nMọi thắc mắc vui lòng liên hệ phòng Nhân sự.',
    department: 'HR',
    type: 'general',
    author: 'Phòng Nhân sự',
    date: '2026-11-06',
    pinned: false,
    read: true,
  },
  {
    id: 4,
    title: 'Thông báo deadline dự án Website',
    summary:
      'Các nhóm dự án cần hoàn thành và bàn giao sản phẩm đúng thời hạn.',
    content:
      'Thông báo đến các thành viên tham gia dự án Website:\n\nDeadline bàn giao sản phẩm là 17:00 ngày 25/11/2026.\n\nCác nhóm cần:\n- Hoàn thành các chức năng theo yêu cầu.\n- Kiểm tra và sửa lỗi trước khi bàn giao.\n- Cập nhật tài liệu kỹ thuật.\n- Gửi báo cáo tiến độ cho quản lý dự án.\n\nĐề nghị các thành viên chủ động sắp xếp công việc.',
    department: 'IT',
    type: 'urgent',
    author: 'Project Manager',
    date: '2026-11-05',
    pinned: false,
    read: true,
  },
  {
    id: 5,
    title: 'Chúc mừng sinh nhật nhân viên tháng 11',
    summary:
      'Cùng gửi những lời chúc tốt đẹp đến các thành viên có sinh nhật trong tháng này.',
    content:
      'KoQo-Tech xin gửi lời chúc mừng sinh nhật đến tất cả các thành viên có sinh nhật trong tháng 11.\n\nChúc các bạn luôn mạnh khỏe, hạnh phúc, nhiều năng lượng và đạt được những thành công mới trong công việc cũng như cuộc sống.\n\nCảm ơn các bạn đã đồng hành cùng KoQo-Tech!',
    department: 'All Departments',
    type: 'general',
    author: 'Admin',
    date: '2026-11-02',
    pinned: false,
    read: true,
  },
];

const TYPE_CONFIG = {
  important: {
    label: 'Important',
    color: 'bg-[#90EE90]/30 text-green-800',
    dot: 'bg-green-500',
    icon: AlertTriangle,
  },
  urgent: {
    label: 'Urgent',
    color: 'bg-red-50 text-red-600',
    dot: 'bg-red-500',
    icon: AlertTriangle,
  },
  event: {
    label: 'Event',
    color: 'bg-blue-50 text-blue-700',
    dot: 'bg-blue-500',
    icon: CalendarDays,
  },
  general: {
    label: 'General',
    color: 'bg-gray-100 text-gray-600',
    dot: 'bg-gray-400',
    icon: Megaphone,
  },
};

const DEPARTMENTS = [
  'All Departments',
  'IT',
  'HR',
  'Design',
  'Marketing',
  'Finance',
];

const formatDate = (date) => {
  return dayjs(date).format('DD/MM/YYYY');
};

export default function CompanyAnnouncementPage() {
  const [announcements, setAnnouncements] = useState(
    INITIAL_ANNOUNCEMENTS
  );

  const [searchText, setSearchText] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState(null);

  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const [form, setForm] = useState({
    title: '',
    summary: '',
    content: '',
    department: 'All Departments',
    type: 'general',
    date: dayjs(),
    pinned: false,
  });

  const [messageApi, contextHolder] = message.useMessage();

  const unreadCount = announcements.filter((item) => !item.read).length;
  const readCount = announcements.filter((item) => item.read).length;
  const importantCount = announcements.filter(
    (item) => item.type === 'important' || item.type === 'urgent'
  ).length;

  const filteredAnnouncements = useMemo(() => {
    return announcements
      .filter((item) => {
        const matchesSearch =
          item.title.toLowerCase().includes(searchText.toLowerCase()) ||
          item.summary.toLowerCase().includes(searchText.toLowerCase());

        const matchesRead =
          activeFilter === 'all' ||
          (activeFilter === 'unread' && !item.read) ||
          (activeFilter === 'read' && item.read);

        const matchesDepartment =
          departmentFilter === 'all' ||
          item.department === departmentFilter ||
          item.department === 'All Departments';

        const matchesType =
          typeFilter === 'all' || item.type === typeFilter;

        const matchesDate =
          !dateFilter ||
          dayjs(item.date).isSame(dateFilter, 'day');

        return (
          matchesSearch &&
          matchesRead &&
          matchesDepartment &&
          matchesType &&
          matchesDate
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) {
          return a.pinned ? -1 : 1;
        }

        return new Date(b.date) - new Date(a.date);
      });
  }, [
    announcements,
    searchText,
    activeFilter,
    departmentFilter,
    typeFilter,
    dateFilter,
  ]);

  const markAsRead = (id) => {
    setAnnouncements((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, read: true } : item
      )
    );

    setSelectedAnnouncement((previous) =>
      previous?.id === id ? { ...previous, read: true } : previous
    );
  };

  const openAnnouncement = (announcement) => {
    setSelectedAnnouncement(announcement);
    markAsRead(announcement.id);
  };

  const resetFilters = () => {
    setSearchText('');
    setActiveFilter('all');
    setDepartmentFilter('all');
    setTypeFilter('all');
    setDateFilter(null);
  };

  const openCreateModal = () => {
    setForm({
      title: '',
      summary: '',
      content: '',
      department: 'All Departments',
      type: 'general',
      date: dayjs(),
      pinned: false,
    });

    setIsCreateOpen(true);
  };

  const handleCreateAnnouncement = () => {
    if (
      !form.title.trim() ||
      !form.summary.trim() ||
      !form.content.trim()
    ) {
      messageApi.warning('Vui lòng nhập đầy đủ tiêu đề, tóm tắt và nội dung.');
      return;
    }

    const newAnnouncement = {
      id: Date.now(),
      title: form.title.trim(),
      summary: form.summary.trim(),
      content: form.content.trim(),
      department: form.department,
      type: form.type,
      author: 'You',
      date: form.date.format('YYYY-MM-DD'),
      pinned: form.pinned,
      read: true,
    };

    setAnnouncements((previous) => [
      newAnnouncement,
      ...previous,
    ]);

    setIsCreateOpen(false);
    resetFilters();

    messageApi.success('Tạo thông báo thành công!');
  };

  const handleDeleteFilter = () => {
    setDepartmentFilter('all');
    setTypeFilter('all');
    setDateFilter(null);
  };

  return (
    <div className="h-full min-h-0 w-full overflow-hidden bg-[#F5F7F5]">
      {contextHolder}

      <div className="h-full overflow-y-auto">
        <div className="mx-auto w-full max-w-[1500px] space-y-5 p-4 sm:p-5 lg:p-6">

          {/* Page Heading */}
          <section className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-black tracking-tight text-black sm:text-3xl">
                Company Announcements
              </h1>
            </div>

            <Button
              onClick={openCreateModal}
              className="flex h-11 items-center gap-2 rounded-xl border-none bg-black px-5 font-bold text-[#90EE90] shadow-sm hover:!bg-gray-800 hover:!text-[#90EE90]"
            >
              <Plus size={17} />
              Create Announcement
            </Button>
          </section>

          
          {/* Main Content */}
          <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">

            {/* Announcement List */}
            <div className="min-w-0 xl:col-span-8">
              <Card
                bordered={false}
                className="rounded-2xl shadow-sm"
                styles={{ body: { padding: 0 } }}
              >
                {/* List Header */}
                <div className="border-b border-gray-100 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-black text-black">
                        Announcement List
                      </h2>
                      <p className="mt-1 text-xs text-gray-400">
                        Các thông báo mới nhất từ công ty
                      </p>
                    </div>

                    <Tag className="m-0 rounded-full border-none bg-[#90EE90]/30 px-3 py-1 font-bold text-green-800">
                      {filteredAnnouncements.length} results
                    </Tag>
                  </div>

                  {/* Search */}
                  <div className="mt-4">
                    <Input
                      value={searchText}
                      onChange={(event) => setSearchText(event.target.value)}
                      placeholder="Search announcements by title..."
                      prefix={
                        <Search size={16} className="text-gray-400" />
                      }
                      allowClear
                      className="h-10 rounded-xl"
                    />
                  </div>

                  {/* Read Filter Tabs */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {[
                      { key: 'all', label: 'All', count: announcements.length },
                      { key: 'unread', label: 'Unread', count: unreadCount },
                      { key: 'read', label: 'Read', count: readCount },
                    ].map((filter) => (
                      <button
                        key={filter.key}
                        onClick={() => setActiveFilter(filter.key)}
                        className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
                          activeFilter === filter.key
                            ? 'bg-black text-[#90EE90]'
                            : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                        }`}
                      >
                        {filter.label}
                        <span className="ml-1.5 opacity-70">
                          {filter.count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Announcement Items */}
                <div className="divide-y divide-gray-100">
                  {filteredAnnouncements.length > 0 ? (
                    filteredAnnouncements.map((item) => {
                      const config = TYPE_CONFIG[item.type];
                      const TypeIcon = config.icon;

                      return (
                        <button
                          key={item.id}
                          onClick={() => openAnnouncement(item)}
                          className={`group flex w-full gap-3 p-4 text-left transition hover:bg-[#F8FFF8] sm:gap-4 sm:p-5 ${
                            !item.read ? 'bg-[#F8FFF8]/70' : 'bg-white'
                          }`}
                        >
                          <div className="relative shrink-0">
                            <div className={`flex h-11 w-11 items-center justify-center rounded-xl sm:h-12 sm:w-12 ${config.color}`}>
                              <TypeIcon size={21} />
                            </div>

                            {!item.read && (
                              <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-[#65C765]" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className={`text-sm text-black ${
                                item.read ? 'font-semibold' : 'font-black'
                              }`}>
                                {item.title}
                              </h3>

                              {item.pinned && (
                                <Pin
                                  size={13}
                                  className="shrink-0 text-[#65C765]"
                                />
                              )}
                            </div>

                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-500">
                              {item.summary}
                            </p>

                            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                              <span className={`rounded-md px-2 py-1 text-[10px] font-bold ${config.color}`}>
                                {config.label}
                              </span>

                              <span className="flex items-center gap-1 text-[10px] text-gray-400">
                                <Building2 size={12} />
                                {item.department}
                              </span>

                              <span className="flex items-center gap-1 text-[10px] text-gray-400">
                                <CalendarDays size={12} />
                                {formatDate(item.date)}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-col items-end justify-between">
                            <span className={`rounded-full px-2 py-1 text-[9px] font-bold ${
                              item.read
                                ? 'bg-gray-100 text-gray-400'
                                : 'bg-[#90EE90]/30 text-green-800'
                            }`}>
                              {item.read ? 'Read' : 'New'}
                            </span>

                            <ArrowRight
                              size={16}
                              className="text-gray-300 transition group-hover:translate-x-1 group-hover:text-green-600"
                            />
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <div className="py-14">
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description={
                          <span className="text-xs text-gray-400">
                            Không tìm thấy thông báo phù hợp.
                          </span>
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="border-t border-gray-100 bg-gray-50/50 px-4 py-3 sm:px-5">
                  <span className="text-xs text-gray-400">
                    Showing {filteredAnnouncements.length} of {announcements.length} announcements
                  </span>
                </div>
              </Card>
            </div>

            {/* Right Sidebar - Filters */}
            <div className="space-y-5 xl:col-span-4">

              {/* Filter Panel */}
              <Card
                bordered={false}
                className="rounded-2xl shadow-sm"
                styles={{ body: { padding: 18 } }}
              >
                <div className="mb-5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Filter size={17} className="text-[#65C765]" />
                    <h3 className="font-black text-black">
                      Advanced Filters
                    </h3>
                  </div>

                  <button
                    onClick={resetFilters}
                    className="text-xs font-bold text-gray-400 hover:text-black"
                  >
                    Reset
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="mb-2 block text-xs font-bold text-gray-500">
                      Department
                    </label>

                    <Select
                      value={departmentFilter}
                      onChange={setDepartmentFilter}
                      className="w-full"
                      options={[
                        { value: 'all', label: 'All Departments' },
                        ...DEPARTMENTS.map((department) => ({
                          value: department,
                          label: department,
                        })),
                      ]}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold text-gray-500">
                      Announcement Type
                    </label>

                    <Select
                      value={typeFilter}
                      onChange={setTypeFilter}
                      className="w-full"
                      options={[
                        { value: 'all', label: 'All Types' },
                        { value: 'important', label: 'Important' },
                        { value: 'urgent', label: 'Urgent' },
                        { value: 'event', label: 'Event' },
                        { value: 'general', label: 'General' },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold text-gray-500">
                      Published Date
                    </label>

                    <DatePicker
                      value={dateFilter}
                      onChange={setDateFilter}
                      className="h-9 w-full rounded-lg"
                      format="DD/MM/YYYY"
                      placeholder="Select a date"
                      allowClear
                    />
                  </div>

                  <Button
                    block
                    onClick={handleDeleteFilter}
                    className="h-9 rounded-lg border-gray-200 text-xs font-bold text-gray-600 hover:!border-[#90EE90] hover:!text-black"
                  >
                    Clear advanced filters
                  </Button>
                </div>
              </Card>

             

              {/* Quick Summary */}
              <Card
                bordered={false}
                className="rounded-2xl shadow-sm"
                styles={{ body: { padding: 18 } }}
              >
                <h3 className="mb-4 font-black text-black">
                  Announcement Overview
                </h3>

                <div className="space-y-4">
                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-semibold text-gray-500">
                        Read progress
                      </span>
                      <span className="font-black text-black">
                        {announcements.length
                          ? Math.round((readCount / announcements.length) * 100)
                          : 0}%
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-[#90EE90] transition-all"
                        style={{
                          width: `${
                            announcements.length
                              ? (readCount / announcements.length) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-gray-100 pt-3">
                    <span className="flex items-center gap-2 text-xs text-gray-500">
                      <CheckCircle2 size={15} className="text-green-500" />
                      Read
                    </span>
                    <span className="text-sm font-black text-black">
                      {readCount}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs text-gray-500">
                      <EyeOff size={15} className="text-orange-500" />
                      Unread
                    </span>
                    <span className="text-sm font-black text-black">
                      {unreadCount}
                    </span>
                  </div>
                </div>
              </Card>
            </div>
          </section>
        </div>
      </div>

      {/* Announcement Detail Modal */}
      <Modal
        open={!!selectedAnnouncement}
        onCancel={() => setSelectedAnnouncement(null)}
        footer={null}
        centered
        width={620}
        closeIcon={<X size={17} />}
        title={null}
      >
        {selectedAnnouncement && (() => {
          const item = selectedAnnouncement;
          const config = TYPE_CONFIG[item.type];

          return (
            <div className="pt-4">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <Tag className={`m-0 border-none px-3 py-1 font-bold ${config.color}`}>
                  {config.label}
                </Tag>

                {item.pinned && (
                  <Tag className="m-0 border-none bg-[#90EE90]/30 px-3 py-1 font-bold text-green-800">
                    <Pin size={11} className="mr-1 inline" />
                    Pinned
                  </Tag>
                )}

                <span className="text-xs text-gray-400">
                  {formatDate(item.date)}
                </span>
              </div>

              <h2 className="text-xl font-black leading-snug text-black sm:text-2xl">
                {item.title}
              </h2>

              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-b border-gray-100 pb-4 text-xs text-gray-500">
                <span className="flex items-center gap-2">
                  <UserRound size={14} className="text-[#65C765]" />
                  {item.author}
                </span>

                <span className="flex items-center gap-2">
                  <Building2 size={14} className="text-[#65C765]" />
                  {item.department}
                </span>

                <span className="flex items-center gap-2">
                  <CalendarDays size={14} className="text-[#65C765]" />
                  {formatDate(item.date)}
                </span>
              </div>

              <div className="mt-5 rounded-xl bg-[#F5F7F5] p-4">
                <p className="text-sm font-bold text-black">
                  {item.summary}
                </p>
              </div>

              <div className="mt-5 max-h-[40vh] overflow-y-auto whitespace-pre-line text-sm leading-7 text-gray-600">
                {item.content}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-4">
                <span className="flex items-center gap-2 text-xs font-semibold text-green-700">
                  <CheckCircle2 size={15} />
                  Marked as read
                </span>

                <Button
                  onClick={() => setSelectedAnnouncement(null)}
                  className="h-10 rounded-xl border-none bg-black px-5 font-bold text-[#90EE90] hover:!bg-gray-800 hover:!text-[#90EE90]"
                >
                  Close
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Create Announcement Modal */}
      <Modal
        open={isCreateOpen}
        onCancel={() => setIsCreateOpen(false)}
        onOk={handleCreateAnnouncement}
        centered
        width={600}
        title={
          <div className="flex items-center gap-2 text-lg font-black text-black">
            <div className="rounded-lg bg-[#90EE90]/30 p-2">
              <Megaphone size={18} />
            </div>
            Create Announcement
          </div>
        }
        okText="Publish Announcement"
        cancelText="Cancel"
        okButtonProps={{
          className: 'bg-black text-[#90EE90] font-bold border-none',
        }}
      >
        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-2 block text-xs font-bold text-gray-600">
              Announcement Title *
            </label>

            <Input
              value={form.title}
              onChange={(event) =>
                setForm({ ...form, title: event.target.value })
              }
              placeholder="Nhập tiêu đề thông báo..."
              className="h-10 rounded-xl"
              maxLength={120}
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold text-gray-600">
              Short Description *
            </label>

            <Input.TextArea
              value={form.summary}
              onChange={(event) =>
                setForm({ ...form, summary: event.target.value })
              }
              placeholder="Tóm tắt nội dung thông báo..."
              rows={2}
              className="rounded-xl"
              maxLength={250}
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold text-gray-600">
              Announcement Content *
            </label>

            <Input.TextArea
              value={form.content}
              onChange={(event) =>
                setForm({ ...form, content: event.target.value })
              }
              placeholder="Nhập nội dung thông báo chi tiết..."
              rows={6}
              className="rounded-xl"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-xs font-bold text-gray-600">
                Target Department
              </label>

              <Select
                value={form.department}
                onChange={(department) =>
                  setForm({ ...form, department })
                }
                className="w-full"
                options={DEPARTMENTS.map((department) => ({
                  value: department,
                  label: department,
                }))}
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-bold text-gray-600">
                Announcement Type
              </label>

              <Select
                value={form.type}
                onChange={(type) => setForm({ ...form, type })}
                className="w-full"
                options={[
                  { value: 'general', label: 'General' },
                  { value: 'event', label: 'Event' },
                  { value: 'important', label: 'Important' },
                  { value: 'urgent', label: 'Urgent' },
                ]}
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold text-gray-600">
              Publish Date
            </label>

            <DatePicker
              value={form.date}
              onChange={(date) => {
                if (date) setForm({ ...form, date });
              }}
              className="h-10 w-full rounded-xl"
              format="DD/MM/YYYY"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3">
            <input
              type="checkbox"
              checked={form.pinned}
              onChange={(event) =>
                setForm({ ...form, pinned: event.target.checked })
              }
              className="h-4 w-4 accent-green-600"
            />

            <div>
              <p className="text-xs font-bold text-black">
                Pin this announcement
              </p>
              <p className="mt-1 text-[10px] text-gray-400">
                Ưu tiên hiển thị thông báo ở đầu danh sách.
              </p>
            </div>
          </label>
        </div>
      </Modal>
    </div>
  );
}
