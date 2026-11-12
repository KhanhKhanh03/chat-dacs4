import { useState, useEffect, useMemo } from 'react';
import { Table, Card, Tag, message, Avatar, Space, Tooltip, Button, Select } from 'antd';
import { 
  HistoryOutlined, ReloadOutlined, InfoCircleOutlined, UserOutlined 
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Option } = Select;
const API_URL = 'http://localhost:5000/api/admin';

// Cấu hình màu sắc cho từng loại Hành Động
const ACTION_COLORS = {
  LOGIN: 'blue',
  LOGOUT: 'default',
  CREATE_USER: 'green',
  UPDATE_USER: 'orange',
  LOCK_USER: 'red',
  UNLOCK_USER: 'cyan',
  DELETE_USER: 'magenta',
  CREATE_DEPARTMENT: 'purple',
  UPDATE_DEPARTMENT: 'geekblue',
  DELETE_DEPARTMENT: 'volcano',
  UPDATE_GROUP: 'gold',
  DELETE_GROUP: 'brown',
  DEFAULT: 'default'
};

export default function ActivityLogTab() {
  const [logs, setLogs] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // State cho bộ lọc
  const [selectedUser, setSelectedUser] = useState(null);
  const [filterAction, setFilterAction] = useState('all');

  // Lấy dữ liệu
  const fetchData = async () => {
    setLoading(true);
    try {
      const [logRes, userRes] = await Promise.all([
        axios.get(`${API_URL}/logs`),
        axios.get(`${API_URL}/users`)
      ]);
      setLogs(logRes.data);
      setUsers(userRes.data);
    } catch (err) {
      message.error('Lỗi tải dữ liệu');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Lấy danh sách các Action duy nhất để làm bộ lọc
  const uniqueActions = useMemo(() => {
    return [...new Set(logs.map(log => log.action))];
  }, [logs]);

  // Lọc danh sách
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      // Nếu chưa chọn user, không hiển thị gì cả
      if (!selectedUser) return false;

      // Lọc theo User (Dựa vào ID)
      const matchUser = log.userId?._id === selectedUser;
      
      // Lọc theo Action
      const matchAction = filterAction === 'all' || log.action === filterAction;

      return matchUser && matchAction;
    });
  }, [logs, selectedUser, filterAction]);

  // Cấu hình cột cho Bảng
  const columns = [
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Người Thực Hiện</span>,
      key: 'user',
      render: (_, r) => (
        <div className="flex items-center gap-3">
          {r.userId?.avatar && r.userId.avatar !== 'none' ? (
            <Avatar src={r.userId.avatar} size="small" />
          ) : (
            <Avatar size="small" className="bg-gray-300 text-black font-bold">
              {r.userId?.fullName?.charAt(0) || 'S'}
            </Avatar>
          )}
          <div>
            <div className="font-bold text-black">{r.userId?.fullName || 'Hệ Thống'}</div>
            <div className="text-[11px] text-gray-500 font-semibold">
              {r.userId?.role ? `Quyền: ${r.userId.role.toUpperCase()}` : 'Tự động'}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Hành Động</span>,
      dataIndex: 'action',
      key: 'action',
      render: (action) => {
        const color = ACTION_COLORS[action] || ACTION_COLORS.DEFAULT;
        return (
          <Tag color={color} className="font-bold uppercase px-3 py-1 border-none">
            {action.replace(/_/g, ' ')}
          </Tag>
        );
      }
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Đối Tượng Tác Động</span>,
      dataIndex: 'target',
      key: 'target',
      render: (target) => (
        <span className="text-xs text-gray-600 font-mono bg-gray-100 px-2 py-1 rounded">
          {target ? target.substring(0, 12) + '...' : 'N/A'}
        </span>
      )
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Chi Tiết</span>,
      dataIndex: 'details',
      key: 'details',
      render: (details) => {
        if (!details || Object.keys(details).length === 0) return <span className="text-gray-400 italic">Không có</span>;
        const jsonString = JSON.stringify(details, null, 2);
        return (
          <Tooltip title={<pre className="text-xs m-0">{jsonString}</pre>} color="#000" placement="topLeft">
            <Tag color="default" className="cursor-pointer flex items-center gap-1 w-fit m-0">
              <InfoCircleOutlined /> Xem chi tiết
            </Tag>
          </Tooltip>
        );
      }
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Thời Gian</span>,
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date) => (
        <div>
          <div className="font-bold text-black">{dayjs(date).format('HH:mm:ss')}</div>
          <div className="text-[11px] text-gray-500">{dayjs(date).format('DD/MM/YYYY')}</div>
        </div>
      )
    }
  ];

  return (
    <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-gray-200">
      
      {/* Header */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-6">
        <div>
          <h2 className="text-xl font-black text-black flex items-center gap-2">
            <HistoryOutlined className="text-brand-mint" /> Lịch Sử Hoạt Động
          </h2>
          <p className="text-gray-500 text-sm mt-1">Vui lòng chọn một nhân viên để xem lịch sử thao tác của họ.</p>
        </div>

        <div className="flex flex-wrap gap-3 w-full xl:w-auto">
          {/* CHỌN USER */}
          <Select 
            showSearch
            placeholder="Tìm tên hoặc Mã NV để chọn..."
            value={selectedUser}
            onChange={setSelectedUser}
            optionFilterProp="children"
            className="w-full md:w-64 h-10 font-bold"
            allowClear
          >
            {users.map(u => (
              <Option key={u._id} value={u._id}>
                {u.fullName} ({u.employeeId})
              </Option>
            ))}
          </Select>

          {/* LỌC ACTION */}
          <Select 
            value={filterAction} 
            onChange={setFilterAction} 
            className="w-full md:w-48 h-10 font-bold"
            disabled={!selectedUser} // Chỉ cho lọc action khi đã chọn user
          >
            <Option value="all">Tất cả hành động</Option>
            {uniqueActions.map(action => (
              <Option key={action} value={action}>{action.replace(/_/g, ' ')}</Option>
            ))}
          </Select>
          
          <Button 
            icon={<ReloadOutlined />} 
            onClick={fetchData} 
            loading={loading}
            className="h-10 border-2 border-gray-300 font-bold rounded-xl"
          >
            Làm mới
          </Button>
        </div>
      </div>

      {/* Nếu chưa chọn user thì hiển thị thông báo */}
      {!selectedUser ? (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400">
          <UserOutlined className="text-5xl mb-4 opacity-50" />
          <p className="font-semibold text-lg">Chưa chọn nhân viên</p>
          <p className="text-sm">Hãy chọn một nhân viên ở góc trên bên phải để xem lịch sử hoạt động.</p>
        </div>
      ) : (
        <Table 
          columns={columns} 
          dataSource={filteredLogs} 
          rowKey="_id" 
          loading={loading}
          pagination={{ pageSize: 10 }} 
          className="border border-gray-100 rounded-xl overflow-hidden"
        />
      )}
    </Card>
  );
}