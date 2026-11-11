import { useState } from 'react';
import { Layout, Menu, Avatar, Dropdown, Badge, Input, Tooltip, Switch, Button } from 'antd';
import { 
  MessageOutlined, ProjectOutlined, SettingOutlined, UserOutlined, 
  SearchOutlined, BellOutlined, LogoutOutlined, DownOutlined, PlusOutlined, MoonOutlined, SunOutlined,
  DashboardOutlined, CalendarOutlined, FolderOutlined
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { mockCurrentUser } from '../mocks/data';
// Đảm bảo file ảnh này có trong thư mục assets
import logoKoQo from '../assets/logo-koqo.png'; 

const { Header, Sider, Content } = Layout;

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isDarkMode, setIsDarkMode] = useState(false);

  // Menu Sidebar (Đã dịch sang tiếng Anh)
  const menuItems = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
  { key: '/chat', icon: <MessageOutlined />, label: 'Internal Chat' },
  { key: '/tasks', icon: <ProjectOutlined />, label: 'Task Management' },
  { key: '/calendar', icon: <CalendarOutlined />, label: 'Company Calendar' },
  { key: '/documents', icon: <FolderOutlined />, label: 'Documents' },
  { key: '/announcements', icon: <BellOutlined />, label: 'Announcements' },
  { type: 'divider' }, // Dấu gạch ngang phân cách
  { key: '/profile', icon: <UserOutlined />, label: 'My Profile' },
  { key: '/admin/settings', icon: <SettingOutlined />, label: 'Admin Settings' },
];

  // Menu Dropdown Avatar
  const userMenuItems = [
    { key: 'profile', icon: <UserOutlined />, label: 'My Profile', onClick: () => navigate('/profile') },
    { type: 'divider' },
    { key: 'logout', icon: <LogoutOutlined />, label: 'Log Out', danger: true, onClick: () => console.log('Logout') },
  ];

  // Dropdown thông báo
  const notificationItems = [
    { key: '1', label: <span>Quynh added you to <b>Project Chat</b></span> },
    { key: '2', label: <span>You have 3 unread messages from <b>Nam</b></span> },
  ];

  return (
    <Layout style={{ height: '100vh', overflow: 'hidden' }}>
      
      {/* ================= SIDEBAR (CỘT TRÁI) ================= */}
      <Sider 
        width={260} 
        theme={isDarkMode ? "dark" : "light"} 
        style={{ 
          borderRight: `1px solid ${isDarkMode ? '#303030' : '#e5e7eb'}`,
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Logo & Company Name */}
        <div 
          className={`h-16 flex items-center px-4 border-b ${isDarkMode ? 'border-gray-700' : 'border-gray-200'} flex-shrink-0 cursor-pointer gap-3`} 
          onClick={() => navigate('/chat')}
        >
          {/* Logo được bo góc (rounded-xl), có viền trắng/đen để nổi bật */}
          <div className="w-9 h-9 rounded-xl overflow-hidden border-2 border-black bg-white flex-shrink-0">
            <img src={logoKoQo} alt="KoQo Logo" className="w-full h-full object-cover" /> 
          </div>
          {/* Tên công ty */}
          <span className={`text-xl font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-black'}`}>
            KoQo<span className="text-green-500">-Tech</span>
          </span>
        </div>

        {/* Nút Tạo Nhóm Mới */}
        <div className="p-4 flex-shrink-0">
          <Button 
            icon={<PlusOutlined />} 
            className="w-full rounded-xl h-10 font-bold border-2 border-black bg-brand-mint text-brand-black hover:bg-gray-800 hover:text-brand-mint transition-all shadow-sm"
          >
            New Group
          </Button>
        </div>

        {/* Menu Điều hướng */}
        <div className="flex-1 overflow-y-auto">
          <Menu
            mode="inline"
            theme={isDarkMode ? "dark" : "light"}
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
        <Header style={{ 
          background: isDarkMode ? '#141414' : '#ffffff', 
          padding: '0 24px', 
          borderBottom: `1px solid ${isDarkMode ? '#303030' : '#e5e7eb'}`, 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          height: 64,
          flexShrink: 0 // Không cho Topbar bị co lại
        }}>
          
          {/* Ô Tìm kiếm toàn cục */}
          <div className="w-96">
            <Input 
              placeholder="Search colleagues, groups..." 
              prefix={<SearchOutlined className="text-gray-500 font-bold" />} 
              className={`rounded-xl py-2 px-4 border-2 ${isDarkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-brand-gray border-gray-200 hover:border-black focus:border-black'} transition-colors`}
            />
          </div>

          {/* Icons & Avatar */}
          <div className="flex items-center gap-6">
            
            {/* Trạng thái Online */}
            <div className="flex items-center gap-2 text-sm font-medium text-gray-500">
              <Badge status="success" />
              <span className="hidden md:block">Online</span>
            </div>

            {/* Dark Mode Switch */}
            <Tooltip title="Toggle Theme">
              <Switch 
                checked={isDarkMode} 
                onChange={setIsDarkMode} 
                checkedChildren={<MoonOutlined />} 
                unCheckedChildren={<SunOutlined />} 
                className={isDarkMode ? '' : 'bg-gray-300'}
              />
            </Tooltip>

            {/* Chuông thông báo */}
            <Dropdown menu={{ items: notificationItems }} trigger={['click']} placement="bottomRight" arrow>
              <Badge count={3} size="small" color="#000000">
                <BellOutlined className={`text-xl cursor-pointer hover:text-black transition ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`} />
              </Badge>
            </Dropdown>

            {/* Avatar Dropdown */}
            <Dropdown menu={{ items: userMenuItems }} trigger={['click']} placement="bottomRight" arrow>
              <div className="flex items-center gap-2 cursor-pointer hover:bg-gray-100 py-1 px-2 rounded-lg transition">
                <Avatar 
                  src={mockCurrentUser.avatar} 
                  className="border-2 border-black" 
                />
                <span className={`text-sm font-bold hidden md:block ${isDarkMode ? 'text-gray-200' : 'text-black'}`}>
                  {mockCurrentUser.fullName}
                </span>
                <DownOutlined className="text-xs text-gray-500" />
              </div>
            </Dropdown>
          </div>
        </Header>

        {/* Nội dung các trang */}
        <Content style={{ 
          background: isDarkMode ? '#000000' : '#F3F4F6', // Màu nền Light Gray
          overflow: 'hidden', // Ẩn thanh cuộn của Layout tổng
          height: 'calc(100vh - 64px)' 
        }}>
          {/* Cuộn bên trong khu vực nội dung (Outlet) để không bị lộ thanh cuộn */}
          <div className="h-full overflow-y-auto custom-scrollbar">
            <Outlet />
          </div>
        </Content>

      </Layout>
    </Layout>
  );
}