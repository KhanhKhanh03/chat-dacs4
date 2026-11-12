import { RouterProvider } from 'react-router-dom';
import { ConfigProvider, App as AntApp } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { router } from './routes';
import { AuthProvider } from './contexts/AuthContext'; // Import

function App() {
  return (
    <ConfigProvider locale={viVN} theme={{ token: { colorPrimary: '#90EE90' } }}>
      <AntApp className="h-full">
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </AntApp>
    </ConfigProvider>
  );
}
export default App;