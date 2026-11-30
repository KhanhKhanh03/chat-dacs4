import { useState, useEffect, useMemo } from 'react';
import { 
  Table, Card, Tag, message, Avatar, Space, Tooltip, Button, 
  Select, DatePicker, Empty 
} from 'antd';
import { 
  HistoryOutlined, ReloadOutlined, InfoCircleOutlined, SearchOutlined 
} from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import dayjs from 'dayjs';

const { Option } = Select;
const { RangePicker } = DatePicker;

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
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);

  // States cho bộ lọc
  const [selectedDept, setSelectedDept] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [filterAction, setFilterAction] = useState('all');
  const [dateRange, setDateRange] = useState(null);
  
  // State điều khiển việc hiển thị kết quả
  const [searchTriggered, setSearchTriggered] = useState(false);

  // Lấy dữ liệu
  const fetchData = async () => {
    setLoading(true);
    try {
      const [logRes, userRes, deptRes] = await Promise.all([
        axiosClient.get('/admin/logs'),
        axiosClient.get('/admin/users'),
        axiosClient.get('/admin/departments')
      ]);
      setLogs(logRes.data);
      setUsers(userRes.data);
      setDepartments(deptRes.data);
    } catch (err) {
      message.error(err.response?.data?.message || 'Error loading data');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ⭐ SỬA: Hàm lấy ảnh qua API giải mã (nhận userId thay vì url)
  const getImageUrl = (userId, type = 'avatar') => {
    if (!userId) return null;
    return `http://localhost:5000/api/users/${userId}/image/${type}?t=${new Date().getTime()}`;
  };

  // Lấy danh sách các Action duy nhất để làm bộ lọc
  const uniqueActions = useMemo(() => {
    return [...new Set(logs.map(log => log.action))];
  }, [logs]);

  // Lọc danh sách User theo Phòng ban
  const filteredUsers = useMemo(() => {
    return users.filter(u => !selectedDept || u.department?._id === selectedDept);
  }, [users, selectedDept]);

  // Hàm Xử lý Tìm kiếm
  const handleSearch = () => {
    if (!selectedUser) {
      message.warning('Please select an employee to view logs!');
      return;
    }
    setSearchTriggered(true);
  };

  // Lọc Logs
  const filteredLogs = useMemo(() => {
    if (!searchTriggered || !selectedUser) return [];

    return logs.filter(log => {
      const matchUser = log.userId?._id === selectedUser;
      const matchAction = filterAction === 'all' || log.action === filterAction;
      
      let matchDate = true;
      if (dateRange && dateRange[0] && dateRange[1]) {
        const logDate = dayjs(log.createdAt);
        matchDate = logDate.isAfter(dateRange[0].startOf('day')) && logDate.isBefore(dateRange[1].endOf('day'));
      }
      
      return matchUser && matchAction && matchDate;
    });
  }, [searchTriggered, selectedUser, filterAction, dateRange, logs]);

  // Cấu hình cột cho Bảng
  const columns = [
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">User</span>,
      key: 'user',
      render: (_, r) => (
        <div className="flex items-center gap-3">
          {r.userId?.avatar && r.userId.avatar !== 'none' ? (
            // ⭐ SỬA: Gọi getImageUrl với userId
            <Avatar src={getImageUrl(r.userId._id, 'avatar')} size="small" />
          ) : (
            <Avatar size="small" className="bg-gray-300 text-black font-bold">
              {r.userId?.fullName?.charAt(0) || 'S'}
            </Avatar>
          )}
          <div>
            <div className="font-bold text-black">{r.userId?.fullName || 'System'}</div>
            <div className="text-[11px] text-gray-500 font-semibold">
              {r.userId?.role ? `Role: ${r.userId.role.toUpperCase()}` : 'Automatic'}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Action</span>,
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
      title: <span className="font-black text-gray-500 uppercase text-xs">Target ID</span>,
      dataIndex: 'target',
      key: 'target',
      render: (target) => (
        <span className="text-xs text-gray-600 font-mono bg-gray-100 px-2 py-1 rounded">
          {target ? target.substring(0, 12) + '...' : 'N/A'}
        </span>
      )
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Details</span>,
      dataIndex: 'details',
      key: 'details',
      render: (details) => {
        if (!details || Object.keys(details).length === 0) return <span className="text-gray-400 italic">None</span>;
        const jsonString = JSON.stringify(details, null, 2);
        return (
          <Tooltip title={<pre className="text-xs m-0">{jsonString}</pre>} color="#000" placement="topLeft">
            <Tag color="default" className="cursor-pointer flex items-center gap-1 w-fit m-0">
              <InfoCircleOutlined /> View Details
            </Tag>
          </Tooltip>
        );
      }
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Time</span>,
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
      
      {/* Header & Bộ Lọc */}
      <div className="mb-6 bg-white p-4 rounded-xl border-b border-gray-100">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h2 className="text-xl font-black text-black flex items-center gap-2">
              <HistoryOutlined className="text-brand-mint" /> Activity Logs
            </h2>
            <p className="text-gray-500 text-sm mt-1">Select filters and press "Enter Search" to view history.</p>
          </div>
          <Button 
            icon={<ReloadOutlined />} 
            onClick={fetchData} 
            loading={loading}
            className="border-2 border-gray-300 font-bold rounded-xl"
          >
            Refresh
          </Button>
        </div>

        <div className="flex flex-wrap items-end gap-4">
          {/* 1. Select Department */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Department</label>
            <Select 
              placeholder="Select Dept" 
              style={{ width: 180 }} 
              onChange={(val) => { 
                setSelectedDept(val); 
                setSelectedUser(null); 
                setSearchTriggered(false); 
              }} 
              allowClear
            >
              {departments.map(d => <Option key={d._id} value={d._id}>{d.name}</Option>)}
            </Select>
          </div>

          {/* 2. Select User */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Employee</label>
            <Select 
              showSearch 
              placeholder="Select User" 
              style={{ width: 200 }} 
              onChange={(val) => { 
                setSelectedUser(val); 
                setSearchTriggered(false); 
              }} 
              value={selectedUser} 
              optionFilterProp="children"
            >
              {filteredUsers.map(u => <Option key={u._id} value={u._id}>{u.fullName}</Option>)}
            </Select>
          </div>

          {/* 3. Select Action */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Action</label>
            <Select 
              value={filterAction} 
              onChange={(val) => {
                setFilterAction(val);
                setSearchTriggered(false);
              }} 
              style={{ width: 160 }} 
              disabled={!selectedUser}
            >
              <Option value="all">All Actions</Option>
              {uniqueActions.map(a => <Option key={a} value={a}>{a.replace(/_/g, ' ')}</Option>)}
            </Select>
          </div>

          {/* 4. Date Range */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Time Range</label>
            <RangePicker 
              onChange={(val) => {
                setDateRange(val);
                setSearchTriggered(false);
              }} 
            />
          </div>

          {/* 5. Search Button */}
          <Button 
            type="primary" 
            icon={<SearchOutlined />} 
            onClick={handleSearch} 
            className="bg-black text-brand-mint h-8 font-bold border-none"
          >
            Enter Search
          </Button>
        </div>
      </div>

      {/* Bảng Logs */}
      {!searchTriggered ? (
        <Empty 
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={<span className="text-gray-400">Select filters and press "Enter Search"</span>} 
          className="py-20" 
        />
      ) : (
        <Table 
          columns={columns} 
          dataSource={filteredLogs} 
          rowKey="_id" 
          loading={loading}
          pagination={{ pageSize: 20, showSizeChanger: false }}
          className="border border-gray-100 rounded-xl overflow-hidden"
        />
      )}
    </Card>
  );
}