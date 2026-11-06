import { createBrowserRouter, Navigate } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';

// Import các trang (đảm bảo bạn đã tạo các file này trong thư mục pages)
import ChatPage from '../pages/ChatPage';
import TaskPage from '../pages/TaskPage';
import ProfilePage from '../pages/ProfilePage';
import AdminSettingsPage from '../pages/AdminSettingsPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />, 
    children: [
      // 1. Khi vào trang chủ (/), tự động chuyển hướng sang /chat
      { 
        index: true, 
        element: <Navigate to="/chat" replace /> 
      },
      
      // 2. Trang 3: Trò chuyện nội bộ
      { 
        path: 'chat', 
        element: <ChatPage /> 
      },
      
      // 3. Trang 4: Quản lý công việc
      { 
        path: 'tasks', 
        element: <TaskPage /> 
      },
      
      // 4. Trang 7: Hồ sơ cá nhân
      { 
        path: 'profile', 
        element: <ProfilePage /> 
      },
      
      // 5. Trang 8: Quản trị hệ thống (Chỉ Admin mới được vào)
      // Tạm thời chưa chặn quyền, khi nào nối Backend sẽ bọc bằng <RoleRoute allowedRoles={['admin']}>
      { 
        path: 'admin/settings', 
        element: <AdminSettingsPage /> 
      },

      // 6. Bắt các đường dẫn không tồn tại (404) -> Đá về trang chat
      { 
        path: '*', 
        element: <Navigate to="/chat" replace /> 
      }
    ],
  },
]);