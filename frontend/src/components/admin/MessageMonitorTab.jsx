import { useState, useEffect, useMemo } from 'react';
import { 
  Card, Select, List, Avatar, message, Tag, Empty, Spin, 
  DatePicker, Button, Space 
} from 'antd';
import { 
  UserOutlined, TeamOutlined, FileTextOutlined, MessageOutlined, SearchOutlined 
} from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;
const { Option } = Select;

export default function MessageMonitorTab() {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [messages, setMessages] = useState([]);
  
  const [selectedDept, setSelectedDept] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [dateRange, setDateRange] = useState(null);
  const [searchTriggered, setSearchTriggered] = useState(false);

  // ⭐ HÀM LẤY ẢNH QUA API GIẢI MÃ
  const getImageUrl = (userId, type = 'avatar') => {
    if (!userId) return null;
    return `http://localhost:5000/api/users/${userId}/image/${type}`;
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [uRes, dRes, mRes] = await Promise.all([
          axiosClient.get('/admin/users'),
          axiosClient.get('/admin/departments'),
          axiosClient.get('/admin/messages')
        ]);
        setUsers(uRes.data);
        setDepartments(dRes.data);
        setMessages(mRes.data);
      } catch (err) {
        message.error(err.response?.data?.message || 'Error loading monitoring data');
      }
    };
    fetchData();
  }, []);

  const filteredUsers = users.filter(u => !selectedDept || u.department?._id === selectedDept);

  const handleSearch = () => {
    if (!selectedUser) {
      message.warning('Please select an employee to view messages!');
      return;
    }
    setSearchTriggered(true);
  };

  const filteredMessages = useMemo(() => {
    if (!searchTriggered || !selectedUser) return [];

    let result = messages.filter(msg => {
      const isSender = msg.senderId?._id === selectedUser;
      
      let isReceiver = false;
      if (msg.conversationId && msg.conversationId.members) {
        isReceiver = msg.conversationId.members.some(m => {
          const memberId = m.user?._id || m.user;
          return memberId === selectedUser;
        });
      }

      return isSender || isReceiver;
    });

    if (dateRange && dateRange[0] && dateRange[1]) {
      result = result.filter(msg => {
        const msgDate = dayjs(msg.createdAt);
        return msgDate.isAfter(dateRange[0].startOf('day')) && msgDate.isBefore(dateRange[1].endOf('day'));
      });
    }

    return result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [searchTriggered, selectedUser, dateRange, messages]);

  const renderMessageItem = (item) => {
    const isFile = item.type !== 'text';
    const senderName = item.senderId?.fullName || 'Unknown';
    const isGroup = item.conversationId?.type === 'group';
    let targetName = isGroup ? item.conversationId?.name : 'Direct Message';

    // Lấy avatar qua API giải mã
    const avatarUrl = getImageUrl(item.senderId?._id, 'avatar');

    return (
      <List.Item className="hover:bg-gray-50 transition px-4 py-3 border-b border-gray-100">
        <div className="flex w-full gap-4">
          {/* SỬ DỤNG CUSTOM AVATAR ĐỂ XỬ LÝ LỖI ẢNH */}
          <div className="relative flex-shrink-0 w-10 h-10">
            {avatarUrl ? (
              <img 
                src={avatarUrl}
                alt={senderName}
                onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                className="w-full h-full rounded-full object-cover border-2 border-black bg-white"
              />
            ) : null}
            
            <div 
              className={`w-full h-full rounded-full bg-brand-mint border-2 border-black flex items-center justify-center text-black font-bold text-sm ${avatarUrl ? 'hidden' : 'flex'}`}
            >
              {senderName.charAt(0).toUpperCase()}
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex justify-between items-start mb-1">
              <div>
                <span className="font-bold text-black text-sm">{senderName}</span>
                <span className="text-xs text-gray-400 ml-2">({item.senderId?.employeeId})</span>
              </div>
              <span className="text-[11px] text-gray-400 font-semibold whitespace-nowrap ml-2">
                {dayjs(item.createdAt).format('HH:mm - DD/MM/YYYY')}
              </span>
            </div>

            <div className="text-[11px] text-gray-500 mb-2 flex items-center gap-1">
              {isGroup ? <TeamOutlined /> : <UserOutlined />}
              Sent to: <span className="font-semibold text-black">{targetName}</span>
            </div>

            <div className={`p-3 rounded-xl border text-sm w-fit max-w-full ${
              isFile ? 'bg-blue-50 border-blue-200' : 'bg-gray-100 border-gray-200'
            }`}>
              {isFile ? (
                <div className="flex items-center gap-2">
                  <FileTextOutlined className="text-blue-500 text-lg" />
                  <div>
                    <div className="font-bold text-blue-700">{item.fileName || 'Attachment'}</div>
                    <div className="text-[10px] text-gray-500 italic">Attachment</div>
                  </div>
                </div>
              ) : (
                <span className="text-black font-medium whitespace-pre-wrap">{item.content}</span>
              )}
            </div>
          </div>
        </div>
      </List.Item>
    );
  };

  return (
    <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-gray-200 flex flex-col h-[80vh]">
      
      <div className="mb-6 bg-white p-4 rounded-xl border-b border-gray-100 flex-shrink-0">
        <h2 className="text-xl font-black text-black mb-4 flex items-center gap-2">
          <MessageOutlined className="text-brand-mint" /> Message Monitoring
        </h2>
        
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Department</label>
            <Select 
              placeholder="Select Department" 
              style={{ width: 200 }} 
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

          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Employee</label>
            <Select 
              showSearch 
              placeholder="Select Employee"
              style={{ width: 250 }} 
              onChange={(val) => { 
                setSelectedUser(val); 
                setSearchTriggered(false); 
              }}
              value={selectedUser}
              optionFilterProp="children"
            >
              {filteredUsers.map(u => <Option key={u._id} value={u._id}>{u.fullName} ({u.employeeId})</Option>)}
            </Select>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Time Range</label>
            <RangePicker 
              onChange={(val) => {
                setDateRange(val);
                setSearchTriggered(false);
              }}
            />
          </div>
          
          <Button 
            type="primary" 
            icon={<SearchOutlined />} 
            onClick={handleSearch}
            className="bg-black text-white font-bold h-8"
          >
            Search
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar bg-white border border-gray-100 rounded-xl">
        {!searchTriggered ? (
          <div className="flex items-center justify-center h-full text-gray-400">
            Select an employee and click Search to view messages.
          </div>
        ) : filteredMessages.length === 0 ? (
          <Empty description="No messages found" className="mt-10" />
        ) : (
          <List 
            dataSource={filteredMessages} 
            renderItem={renderMessageItem}
            className="p-0"
          />
        )}
      </div>
    </Card>
  );
}