import { useState, useEffect } from 'react';
import { Layout, Menu, Avatar, Dropdown, Badge, Input, Tooltip, Switch, Button } from 'antd';
import {
  MessageOutlined, ProjectOutlined, SettingOutlined, UserOutlined,
  SearchOutlined, BellOutlined, LogoutOutlined, DownOutlined, PlusOutlined,
  MoonOutlined, SunOutlined, DashboardOutlined, CalendarOutlined, FolderOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useChat } from '../contexts/ChatContext';
import chatApi from '../api/chatApi';
import logoKoQo from '../assets/logo-koqo.png';
import CreateGroupModal from '../components/chat/CreateGroupModal';

const { Header, Sider, Content } = Layout;

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { totalUnread, createGroup, fetchConversations } = useChat();

  // ==================== THEME ====================
  // Đọc theme từ localStorage trước, fallback user.theme, mặc định light
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved === 'dark';
    return user?.theme === 'dark';
  });

  // Áp dụng theme vào document + lưu localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  // Đồng bộ theme từ user khi login (nếu localStorage chưa có)
  useEffect(() => {
    if (user?.theme && !localStorage.getItem('theme')) {
      setIsDarkMode(user.theme === 'dark');
    }
  }, [user]);

  // Toggle theme + lưu vào DB (theo yêu cầu: logout/login vẫn giữ)
  const handleToggleTheme = async (checked) => {
    setIsDarkMode(checked);
    try {
      // Endpoint PUT /auth/theme — lưu theme vào DB
      await chatApi.updateTheme?.(checked ? 'dark' : 'light');
    } catch (err) {
      // Không chặn UX nếu API lỗi — localStorage vẫn giữ
      console.warn('Không thể lưu theme vào DB:', err);
    }
  };

  // ==================== CREATE GROUP ====================
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);

  const handleGroupCreated = (conversation) => {
    setIsCreateGroupOpen(false);
    // Refresh danh sách chat để nhóm mới xuất hiện
    fetchConversations?.();
    // Chuyển sang trang chat
    navigate('/chat');
  };

  // ==================== LOGOUT ====================
  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // ==================== MENU ====================
  const menuItems = [
    { key: '/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
    { key: '/chat', icon: <MessageOutlined />, label: 'Internal Chat' },
    { key: '/tasks', icon: <ProjectOutlined />, label: 'Task Management' },
    { key: '/calendar', icon: <CalendarOutlined />, label: 'Company Calendar' },
    { key: '/documents', icon: <FolderOutlined />, label: 'Documents' },
    { key: '/announcements', icon: <BellOutlined />, label: 'Announcements' },
    { type: 'divider' },
    { key: '/profile', icon: <UserOutlined />, label: 'My Profile' },
    ...(user?.role === 'admin'
      ? [{ key: '/admin/settings', icon: <SettingOutlined />, label: 'Admin Settings' }]
      : []),
  ];

  // Menu Dropdown Avatar
  const userMenuItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: 'My Profile',
      onClick: () => navigate('/profile'),
    },
    {
      key: 'theme',
      icon: isDarkMode ? <SunOutlined /> : <MoonOutlined />,
      label: isDarkMode ? 'Chế độ sáng' : 'Chế độ tối',
      onClick: () => handleToggleTheme(!isDarkMode),
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Log Out',
      danger: true,
      onClick: handleLogout,
    },
  ];

  // ==================== RENDER ====================
  return (
    <Layout style={{ height: '100vh', overflow: 'hidden' }}>
      {/* ================= SIDEBAR ================= */}
      <Sider
        width={260}
        theme={isDarkMode ? 'dark' : 'light'}
        style={{
          borderRight: `1px solid ${isDarkMode ? '#303030' : '#e5e7eb'}`,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Logo & Company Name */}
        <div
          className={`h-16 flex items-center px-4 border-b ${
            isDarkMode ? 'border-gray-700' : 'border-gray-200'
          } flex-shrink-0 cursor-pointer gap-3`}
          onClick={() => navigate('/dashboard')}
        >
          <div className="w-9 h-9 rounded-xl overflow-hidden border-2 border-black bg-white flex-shrink-0">
            <img src={logoKoQo} alt="KoQo Logo" className="w-full h-full object-cover" />
          </div>
          <span
            className={`text-xl font-black tracking-tight ${
              isDarkMode ? 'text-white' : 'text-black'
            }`}
          >
            KoQo<span className="text-green-500">-Tech</span>
          </span>
        </div>

        {/* Nút Tạo Nhóm Mới */}
        <div className="p-4 flex-shrink-0">
          <Button
            icon={<PlusOutlined />}
            onClick={() => setIsCreateGroupOpen(true)}
            className="w-full rounded-xl h-10 font-bold border-2 border-black bg-brand-mint text-brand-black hover:bg-gray-800 hover:text-brand-mint transition-all shadow-sm"
          >
            New Group
          </Button>
        </div>

        {/* Menu Điều hướng */}
        <div className="flex-1 overflow-y-auto">
          <Menu
            mode="inline"
            theme={isDarkMode ? 'dark' : 'light'}
            selectedKeys={[location.pathname]}
            items={menuItems}
            onClick={({ key }) => navigate(key)}
            style={{ borderRight: 0, fontWeight: 600, padding: '0 8px' }}
          />
        </div>
      </Sider>

      {/* ================= KHU VỰC CHÍNH ================= */}
      <Layout>
        {/* Top Bar */}
        <Header
          style={{
            background: isDarkMode ? '#141414' : '#ffffff',
            padding: '0 24px',
            borderBottom: `1px solid ${isDarkMode ? '#303030' : '#e5e7eb'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: 64,
            flexShrink: 0,
          }}
        >
          {/* Ô Tìm kiếm toàn cục */}
          <div className="w-96">
            <Input
              placeholder="Search colleagues, groups..."
              prefix={<SearchOutlined className="text-gray-500 font-bold" />}
              className={`rounded-xl py-2 px-4 border-2 ${
                isDarkMode
                  ? 'bg-gray-800 border-gray-700 text-white'
                  : 'bg-brand-gray border-gray-200 hover:border-black focus:border-black'
              } transition-colors`}
            />
          </div>

          {/* Icons & Avatar */}
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-500">
              <Badge status="success" />
              <span className="hidden md:block">Online</span>
            </div>

            <Tooltip title="Toggle Theme">
              <Switch
                checked={isDarkMode}
                onChange={handleToggleTheme}
                checkedChildren={<MoonOutlined />}
                unCheckedChildren={<SunOutlined />}
                className={isDarkMode ? '' : 'bg-gray-300'}
              />
            </Tooltip>

            {/* Chuông thông báo — badge tổng tin chưa đọc */}
            <Tooltip title="Tin nhắn chưa đọc">
              <Badge count={totalUnread} size="small" color="#000000" offset={[-2, 2]}>
                <BellOutlined
                  className={`text-xl cursor-pointer hover:text-black transition ${
                    isDarkMode ? 'text-gray-300' : 'text-gray-600'
                  }`}
                  onClick={() => navigate('/chat')}
                />
              </Badge>
            </Tooltip>

            {/* Avatar Dropdown */}
            <Dropdown
              menu={{ items: userMenuItems }}
              trigger={['click']}
              placement="bottomRight"
              arrow
            >
              <div className="flex items-center gap-2 cursor-pointer hover:bg-gray-100 py-1 px-2 rounded-lg transition">
                {user?.avatar && user.avatar !== 'none' ? (
                  <Avatar src={user.avatar} className="border-2 border-black" />
                ) : (
                  <Avatar className="bg-brand-mint text-black border-2 border-black font-bold">
                    {user?.fullName?.charAt(0) || 'U'}
                  </Avatar>
                )}
                <span
                  className={`text-sm font-bold hidden md:block ${
                    isDarkMode ? 'text-gray-200' : 'text-black'
                  }`}
                >
                  {user?.fullName || 'User'}
                </span>
                <DownOutlined className="text-xs text-gray-500" />
              </div>
            </Dropdown>
          </div>
        </Header>

        {/* Nội dung các trang */}
        <Content
          style={{
            background: isDarkMode ? '#000000' : '#F3F4F6',
            overflow: 'hidden',
            height: 'calc(100vh - 64px)',
          }}
        >
          <div className="h-full overflow-y-auto custom-scrollbar">
            <Outlet />
          </div>
        </Content>
      </Layout>

      {/* ================= MODAL TẠO NHÓM ================= */}
      <CreateGroupModal
        open={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        onCreated={handleGroupCreated}
      />
    </Layout>
  );
}