import { RouterProvider } from 'react-router-dom';
import { ConfigProvider, App as AntApp } from 'antd';
import enUS from 'antd/locale/en_US'; // Chuyển sang tiếng Anh
import { router } from './routes';

const theme = {
  token: {
    colorPrimary: '#90EE90', // Mint green
    colorText: '#000000',
    fontFamily: "'Inter', sans-serif",
    borderRadius: 8,
  },
  components: {
    Button: {
      colorPrimary: '#90EE90',
      colorPrimaryHover: '#7cd67c',
      colorTextLightSolid: '#000000', // Chữ đen trên nền xanh
    },
    Menu: {
      itemSelectedBg: '#90EE90',
      itemSelectedColor: '#000000',
    },
  },
};

function App() {
  return (
    <ConfigProvider locale={enUS} theme={theme}>
      <AntApp className="h-full">
        <RouterProvider router={router} />
      </AntApp>
    </ConfigProvider>
  );
}
export default App;