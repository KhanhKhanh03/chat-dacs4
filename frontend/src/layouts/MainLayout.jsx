import { useState, useEffect, useRef, useCallback } from 'react';
import { Layout, Menu, Avatar, Dropdown, Badge, Input, Tooltip, Switch, Button, Spin, message } from 'antd';
import {
  MessageOutlined, ProjectOutlined, SettingOutlined, UserOutlined,
  SearchOutlined, BellOutlined, LogoutOutlined, DownOutlined, PlusOutlined,
  MoonOutlined, SunOutlined, DashboardOutlined, CalendarOutlined, FolderOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useChat } from '../contexts/ChatContext';
import { useSocket } from '../contexts/SocketContext';
import chatApi from '../api/chatApi';
import logoKoQo from '../assets/logo-koqo.png';
import CreateGroupModal from '../components/chat/CreateGroupModal';

const { Header, Sider, Content } = Layout;

const API_BASE_URL = 'http://localhost:5000';

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { totalUnread, fetchConversations, openDirectChat } = useChat();
  const { isUserOnline } = useSocket();

  // ==================== THEME ====================
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved === 'dark';
    return user?.theme === 'dark';
  });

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

  useEffect(() => {
    if (user?.theme && !localStorage.getItem('theme')) {
      setIsDarkMode(user.theme === 'dark');
    }
  }, [user]);

  const handleToggleTheme = async (checked) => {
    setIsDarkMode(checked);
    try {
      await chatApi.updateTheme?.(checked ? 'dark' : 'light');
    } catch (err) {
      console.warn('Không thể lưu theme vào DB:', err);
    }
  };

  // ==================== CREATE GROUP ====================
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);

  const handleGroupCreated = (conversation) => {
    setIsCreateGroupOpen(false);
    fetchConversations?.();
    navigate('/chat');
  };

  // ==================== GLOBAL SEARCH ====================
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchTimeoutRef = useRef(null);
  const searchBoxRef = useRef(null);

  // Debounce search
  useEffect(() => {
    if (!searchKeyword.trim()) {
      setSearchResults([]);
      setSearchOpen(false);
      return;
    }

    clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(async () => {
      setSearching(true);
      setSearchOpen(true);
      try {
        const res = await chatApi.searchUsers(searchKeyword.trim());
        const users = res?.data?.users || res?.data || [];
        // Loại bỏ chính mình
        setSearchResults(users.filter((u) => u._id !== user?._id));
      } catch (err) {
        console.error('Lỗi tìm user:', err);
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);

    return () => clearTimeout(searchTimeoutRef.current);
  }, [searchKeyword, user]);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Click vào 1 kết quả → mở/tạo chat 1-1 + navigate sang trang chat
  const handleSelectSearchUser = useCallback(
    async (u) => {
      try {
        await openDirectChat(u._id);
        setSearchKeyword('');
        setSearchResults([]);
        setSearchOpen(false);
        navigate('/chat');
      } catch (err) {
        console.error('Lỗi mở chat:', err);
        message.error('Không thể mở cuộc trò chuyện');
      }
    },
    [openDirectChat, navigate]
  );

  // ==================== LOGOUT ====================
  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // ==================== HELPERS ====================
  // Hàm lấy URL ảnh qua API giải mã (dùng cho user)
  const getImageUrl = (id, type = 'avatar') => {
    if (!id) return null;
    return `${API_BASE_URL}/api/users/${id}/image/${type}?t=${new Date().getTime()}`;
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
          <div className="w-96 relative" ref={searchBoxRef}>
            <Input
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              onFocus={() => searchKeyword.trim() && setSearchOpen(true)}
              placeholder="Tìm đồng nghiệp (mọi phòng ban)..."
              prefix={<SearchOutlined className="text-gray-500 font-bold" />}
              allowClear
              className={`rounded-xl py-2 px-4 border-2 ${
                isDarkMode
                  ? 'bg-gray-800 border-gray-700 text-white'
                  : 'bg-brand-gray border-gray-200 hover:border-black focus:border-black'
              } transition-colors`}
            />

            {/* Dropdown kết quả */}
            {searchOpen && searchKeyword.trim() && (
              <div
                className={`absolute top-full left-0 right-0 mt-2 rounded-xl shadow-lg border overflow-hidden z-50 ${
                  isDarkMode
                    ? 'bg-gray-900 border-gray-700'
                    : 'bg-white border-gray-200'
                }`}
              >
                {searching ? (
                  <div className="flex items-center justify-center py-3">
                    <Spin size="small" />
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-gray-400 text-center">
                    Không tìm thấy đồng nghiệp nào
                  </div>
                ) : (
                  <div className="max-h-80 overflow-y-auto custom-scrollbar">
                    {searchResults.map((u) => (
                      <div
                        key={u._id}
                        onClick={() => handleSelectSearchUser(u)}
                        className={`flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors ${
                          isDarkMode ? 'hover:bg-gray-800' : 'hover:bg-brand-gray'
                        }`}
                      >
                        {/* Avatar qua API giải mã, fallback chữ cái đầu */}
                        <div className="relative flex-shrink-0">
                          {u.avatar && u.avatar !== 'none' ? (
                            <img
                              src={getImageUrl(u._id, 'avatar')}
                              alt={u.fullName}
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                e.currentTarget.nextSibling.style.display = 'flex';
                              }}
                              className="w-9 h-9 rounded-full object-cover border border-black bg-white"
                            />
                          ) : null}
                          <div
                            className="w-9 h-9 rounded-full bg-brand-mint flex items-center justify-center font-bold text-xs border border-black"
                            style={{
                              display: u.avatar && u.avatar !== 'none' ? 'none' : 'flex',
                            }}
                          >
                            {u.fullName?.charAt(0)?.toUpperCase() || '?'}
                          </div>
                          {(u.isOnline || isUserOnline(u._id)) && (
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-green-500 border-2 border-white" />
                          )}
                        </div>

                        {/* Tên + Phòng ban */}
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm font-bold leading-tight truncate ${
                              isDarkMode ? 'text-gray-100' : 'text-black'
                            }`}
                          >
                            {u.fullName}
                          </p>
                          <p className="text-xs text-gray-500 leading-tight truncate mt-0.5">
                            {u.department?.name || 'Chưa có phòng ban'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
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
                <Avatar
                  src={getImageUrl(user?._id, 'avatar')}
                  className="border-2 border-black"
                >
                  {user?.fullName?.charAt(0) || 'U'}
                </Avatar>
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