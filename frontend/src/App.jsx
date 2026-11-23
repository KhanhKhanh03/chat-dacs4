import { RouterProvider } from 'react-router-dom';
import { ConfigProvider, App as AntApp } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { router } from './routes';
import { AuthProvider } from './contexts/AuthContext';
import { SocketProvider } from './contexts/SocketContext';
import { ChatProvider } from './contexts/ChatContext';

function App() {
  return (
    <ConfigProvider locale={viVN} theme={{ token: { colorPrimary: '#90EE90' } }}>
      <AntApp className="h-full">
        {/*
          Thứ tự Provider (quan trọng):
          1. AuthProvider  — cung cấp user, token
          2. SocketProvider — phụ thuộc Auth (cần token)
          3. ChatProvider  — phụ thuộc Auth + Socket
          4. RouterProvider — render các route
        */}
        <AuthProvider>
          <SocketProvider>
            <ChatProvider>
              <RouterProvider router={router} />
            </ChatProvider>
          </SocketProvider>
        </AuthProvider>
      </AntApp>
    </ConfigProvider>
  );
}

export default App;