import { createBrowserRouter, Navigate } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import ProtectedRoute from './ProtectedRoute';

import LoginPage from '../pages/LoginPage';
import ChatPage from '../pages/ChatPage';
import TaskPage from '../pages/TaskPage';
import ProfilePage from '../pages/ProfilePage';
import AdminSettingsPage from '../pages/AdminSettingsPage';
import DashboardPage from '../pages/DashboardPage';
import AnnouncementsPage from '../pages/AnnouncementsPage';
import CalendarPage from '../pages/CalendarPage';
import DocumentPage from '../pages/DocumentPage';

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    // Tất cả các route con bên trong đều được bảo vệ
    element: <ProtectedRoute />,
    children: [
      {
        path: '/',
        element: <MainLayout />,
        children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          { path: 'dashboard', element: <DashboardPage /> },
          { path: 'chat', element: <ChatPage /> },
          { path: 'tasks', element: <TaskPage /> },
          { path: 'calendar', element: <CalendarPage /> },
          { path: 'documents', element: <DocumentPage /> },
          { path: 'announcements', element: <AnnouncementsPage /> },

          // Trang cá nhân của chính mình
          { path: 'profile', element: <ProfilePage /> },

          // Xem profile người khác (khi click avatar trong chat)
          { path: 'profile/:userId', element: <ProfilePage /> },

          // Chỉ Admin mới vào được trang này
          {
            path: 'admin/settings',
            element: <ProtectedRoute allowedRoles={['admin']} />,
            children: [{ index: true, element: <AdminSettingsPage /> }],
          },
        ],
      },
    ],
  },
]);