import { useState, useEffect, useMemo } from 'react';
import { 
  Card, Select, List, Avatar, message, Tag, Empty, Spin 
} from 'antd';
import { 
  UserOutlined, TeamOutlined, FileTextOutlined, MessageOutlined 
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const API_URL = 'http://localhost:5000/api/admin';

export default function MessageMonitorTab() {
  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [messages, setMessages] = useState([]);
  const [selectedTarget, setSelectedTarget] = useState(null);
  const [loading, setLoading] = useState(false);

  // Load danh sách Users và Groups để làm bộ lọc
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [uRes, gRes, mRes] = await Promise.all([
          axios.get(`${API_URL}/users`),
          axios.get(`${API_URL}/conversations`),
          axios.get(`${API_URL}/messages`)
        ]);
        setUsers(uRes.data);
        setGroups(gRes.data);
        setMessages(mRes.data);
      } catch (err) {
        message.error('Error loading monitoring data');
      }
    };
    fetchData();
  }, []);

  // Lọc tin nhắn dựa trên đối tượng được chọn (User hoặc Group)
  const filteredMessages = useMemo(() => {
    if (!selectedTarget) return [];
    setLoading(true);

    // selectedTarget có dạng: "user_id" hoặc "group_id"
    const [type, id] = selectedTarget.split('_');

    const result = messages.filter(msg => {
      if (type === 'user') {
        // Nếu chọn User: Tìm tin nhắn mà người đó gửi, HOẶC tin nhắn 1-1 mà người khác gửi cho họ
        return (
          msg.senderId?._id === id || 
          (msg.conversationId?.type === 'private' && msg.conversationId?.members?.includes(id))
        );
      } else {
        // Nếu chọn Group: Tìm tin nhắn thuộc conversation đó
        return msg.conversationId?._id === id;
      }
    });

    // Sắp xếp thời gian tăng dần (cũ đến mới)
    const sorted = result.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    setLoading(false);
    return sorted;
  }, [selectedTarget, messages]);

  // Render giao diện tin nhắn
  const renderMessageItem = (item) => {
    const isFile = item.type !== 'text';
    const senderName = item.senderId?.fullName || 'Unknown';
    const isGroup = item.conversationId?.type === 'group';
    
    // Xác định người nhận / nhóm nhận
    let targetName = '';
    if (isGroup) {
      targetName = item.conversationId?.name;
    } else {
      targetName = 'Chat 1-1';
    }

    return (
      <List.Item className="hover:bg-gray-50 transition px-4 py-3 border-b border-gray-100">
        <div className="flex w-full gap-4">
          {/* Avatar người gửi */}
          <Avatar 
            size="large" 
            src={item.senderId?.avatar !== 'none' ? item.senderId?.avatar : null} 
            className="bg-brand-mint text-black font-bold flex-shrink-0"
          >
            {senderName.charAt(0)}
          </Avatar>

          {/* Nội dung tin nhắn */}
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
              Gửi đến: <span className="font-semibold text-black">{targetName}</span>
            </div>

            {/* Nội dung Text hoặc File */}
            <div className={`p-3 rounded-xl border text-sm w-fit max-w-full ${
              isFile ? 'bg-blue-50 border-blue-200' : 'bg-gray-100 border-gray-200'
            }`}>
              {isFile ? (
                <div className="flex items-center gap-2">
                  <FileTextOutlined className="text-blue-500 text-lg" />
                  <div>
                    <div className="font-bold text-blue-700">{item.fileName}</div>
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
      
      {/* Header & Bộ Lọc */}
      <div className="mb-6 bg-white p-2 rounded-xl border-b border-gray-100 flex-shrink-0">
        <h2 className="text-xl font-black text-black mb-3 flex items-center gap-2">
          <MessageOutlined className="text-brand-mint" /> Giám Sát Tin Nhắn
        </h2>
        <p className="text-gray-500 text-sm mb-4">
          Select an employee or a chat group to view the complete conversation history (including both text and documents).
        </p>

        <Select 
          showSearch 
          placeholder="Type name or Employee ID to search..."
          style={{ width: '100%', maxWidth: 500 }}
          size="large"
          onChange={(value) => setSelectedTarget(value)}
          optionFilterProp="children"
          allowClear
        >
          <Select.OptGroup label="Employee (View 1-on-1 messages)">
            {users.map(u => (
              <Select.Option key={u._id} value={`user_${u._id}`}>
                {u.fullName} ({u.employeeId})
              </Select.Option>
            ))}
          </Select.OptGroup>
          
          <Select.OptGroup label="Chat Groups (View Group History)">
            {groups.map(g => (
              <Select.Option key={g._id} value={`group_${g._id}`}>
                {g.name}
              </Select.Option>
            ))}
          </Select.OptGroup>
        </Select>
      </div>

      {/* Vùng Hiển Thị Tin Nhắn */}
      <div className="flex-1 overflow-y-auto custom-scrollbar bg-gray-50 rounded-xl border border-gray-200 p-4">
        {loading ? (
          <div className="flex justify-center items-center h-full">
            <Spin size="large" />
          </div>
        ) : !selectedTarget ? (
          <Empty 
            image={Empty.PRESENTED_IMAGE_SIMPLE} 
            description={<span className="text-gray-400">Please select an object to view messages</span>} 
            className="mt-20"
          />
        ) : filteredMessages.length === 0 ? (
          <Empty 
            image={Empty.PRESENTED_IMAGE_SIMPLE} 
            description={<span className="text-gray-400">No messages found.</span>} 
            className="mt-20"
          />
        ) : (
          <List
            dataSource={filteredMessages}
            renderItem={renderMessageItem}
            split={false}
          />
        )}
      </div>
    </Card>
  );
}