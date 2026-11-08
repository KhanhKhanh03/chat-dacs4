import { createBrowserRouter, Navigate } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';

import ChatPage from '../pages/ChatPage';
import TaskPage from '../pages/TaskPage';
import ProfilePage from '../pages/ProfilePage';
import AdminSettingsPage from '../pages/AdminSettingsPage';
import LoginPage from '../pages/LoginPage'; // Đảm bảo đã tạo file này
import DashboardPage from '../pages/DashboardPage';
import AnnouncementsPage from '../pages/AnnouncementsPage';
import CalendarPage from '../pages/CalendarPage';
import DocumentPage from '../pages/DocumentPage';

export const router = createBrowserRouter([
  // 1. TRANG LOGIN (Nằm ngoài MainLayout, không có Sidebar)
  {
    path: '/login',
    element: <LoginPage />,
  },
  
  // 2. CÁC TRANG CHÍNH (Nằm trong MainLayout, có Sidebar)
  {
    path: '/',
    element: <MainLayout />, 
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> }, // Vào trang chủ tự chuyển sang Dashboard
      
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'chat', element: <ChatPage /> },
      { path: 'tasks', element: <TaskPage /> },
      { path: 'calendar', element: <CalendarPage /> },
      { path: 'documents', element: <DocumentPage /> },
      { path: 'announcements', element: <AnnouncementsPage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: 'admin/settings', element: <AdminSettingsPage /> },
      
      // Bắt các đường dẫn không tồn tại (Luôn để cuối cùng)
      { path: '*', element: <Navigate to="/dashboard" replace /> },
    ],
  },
]);