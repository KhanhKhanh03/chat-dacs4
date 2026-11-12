import { useState, useEffect } from 'react';
import { 
  Table, Button, Input, Card, Modal, Form, message, Select, 
  Avatar, Tag, Space, Tooltip, Popconfirm 
} from 'antd';
import { 
  EditOutlined, CrownOutlined, UsergroupAddOutlined, 
  DeleteOutlined, FileExcelOutlined 
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';
import * as XLSX from 'xlsx';

const { Option } = Select;
const API_URL = 'http://localhost:5000/api/admin';

export default function GroupChatManagementTab() {
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [form] = Form.useForm();

  // Fetch dữ liệu
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [gRes, uRes] = await Promise.all([
        axios.get(`${API_URL}/conversations`),
        axios.get(`${API_URL}/users`)
      ]);
      setGroups(gRes.data);
      setUsers(uRes.data);
    } catch (err) {
      message.error('Lỗi tải dữ liệu từ Server');
    }
  };

  // Mở Modal chỉnh sửa
  const handleOpenModal = (group) => {
    setEditingGroup(group);
    form.setFieldsValue({
      name: group.name,
      createdBy: group.createdBy?._id,
      members: group.members.map(m => m._id), // Chỉ lấy mảng ID
    });
    setIsModalVisible(true);
  };

  // Lưu thay đổi
  const handleSave = async (values) => {
    try {
      await axios.put(`${API_URL}/conversations/${editingGroup._id}`, values);
      message.success('Cập nhật nhóm chat thành công!');
      setIsModalVisible(false);
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Có lỗi xảy ra khi lưu!');
    }
  };

  // Xóa nhóm chat
  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API_URL}/conversations/${id}`);
      message.success('Xóa nhóm chat thành công!');
      fetchData();
    } catch (err) {
      message.error('Lỗi khi xóa nhóm chat');
    }
  };

  // Xuất file Excel
  const exportToExcel = () => {
    const dataToExport = groups.map(g => ({
      'Tên Nhóm': g.name || 'Chưa đặt tên',
      'Trưởng Nhóm (Owner)': g.createdBy?.fullName || 'N/A',
      'Số Lượng Thành Viên': g.members.length,
      'Danh Sách Thành Viên': g.members.map(m => m.fullName).join(', '),
      'Ngày Tạo': dayjs(g.createdAt).format('DD/MM/YYYY')
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Groups");
    XLSX.writeFile(wb, `Danh_Sach_Nhom_Chat_${dayjs().format('DD-MM-YYYY')}.xlsx`);
  };

  // Cấu hình cột
  const columns = [
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Tên Nhóm</span>,
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <div className="flex items-center gap-3">
          <Avatar shape="square" size="large" className="bg-brand-mint text-black font-bold border-2 border-black">
            {text ? text.charAt(0) : 'G'}
          </Avatar>
          <div>
            <div className="font-bold text-black">{text || 'Nhóm chưa có tên'}</div>
            <div className="text-[11px] text-gray-400 font-semibold">
              ID: {record._id.substring(0, 8)}...
            </div>
          </div>
        </div>
      )
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Người Tạo (Owner)</span>,
      key: 'owner',
      render: (_, r) => (
        <Tag color="gold" className="font-bold border-none px-3 py-1 flex items-center gap-1 w-fit">
          <CrownOutlined /> {r.createdBy?.fullName || 'N/A'}
        </Tag>
      )
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Thành Viên</span>,
      key: 'members',
      render: (_, r) => (
        <div className="flex items-center gap-2">
          <Avatar.Group maxCount={3} size="small">
            {r.members.map(m => (
              <Tooltip key={m._id} title={m.fullName}>
                <Avatar src={m.avatar !== 'none' ? m.avatar : null} className="bg-gray-300 text-black">
                  {m.fullName?.charAt(0)}
                </Avatar>
              </Tooltip>
            ))}
          </Avatar.Group>
          <span className="text-xs font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
            {r.members.length} người
          </span>
        </div>
      )
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Hành Động</span>,
      key: 'action',
      render: (_, r) => (
        <Space>
          <Button 
            type="text" 
            icon={<EditOutlined className="text-black" />} 
            onClick={() => handleOpenModal(r)} 
            title="Chỉnh sửa nhóm"
          />
          
          <Popconfirm
            title="Giải tán nhóm chat này?"
            description="Toàn bộ tin nhắn trong nhóm sẽ bị xóa vĩnh viễn."
            onConfirm={() => handleDelete(r._id)}
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true, className: 'font-bold' }}
            cancelButtonProps={{ className: 'font-bold' }}
          >
            <Button 
              type="text" 
              icon={<DeleteOutlined className="text-red-500" />} 
              title="Xóa nhóm" 
            />
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-gray-200">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h2 className="text-xl font-black text-black">Quản lý Nhóm Chat</h2>
          <p className="text-gray-500 text-sm mt-1">Xem và quản lý các nhóm chat nội bộ trong hệ thống.</p>
        </div>
        
        <Button 
          icon={<FileExcelOutlined />} 
          onClick={exportToExcel} 
          className="border-2 border-green-600 text-green-700 font-bold rounded-xl h-10 hover:bg-green-50"
        >
          Export Excel
        </Button>
      </div>

      {/* Bảng dữ liệu */}
      <Table 
        columns={columns} 
        dataSource={groups} 
        rowKey="_id" 
        pagination={{ pageSize: 8 }} 
        className="border border-gray-100 rounded-xl overflow-hidden"
      />

      {/* Modal Chỉnh sửa nhóm */}
      <Modal
        title={<span className="text-xl font-black text-black">Chỉnh sửa Nhóm Chat</span>}
        open={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        onOk={() => form.submit()}
        okText="Lưu thay đổi"
        cancelText="Hủy"
        width={600}
        okButtonProps={{ className: 'bg-black text-brand-mint font-bold h-10 border-none' }}
        cancelButtonProps={{ className: 'h-10 font-bold' }}
      >
        <Form form={form} layout="vertical" onFinish={handleSave} className="mt-4">
          
          <Form.Item 
            name="name" 
            label={<span className="font-bold">Tên Nhóm Chat *</span>} 
            rules={[{ required: true, message: 'Vui lòng nhập tên nhóm!' }]}
          >
            <Input className="h-10 rounded-lg" placeholder="Nhập tên nhóm..." />
          </Form.Item>

          <Form.Item 
            name="createdBy" 
            label={<span className="font-bold">Trưởng Nhóm (Owner) *</span>} 
            rules={[{ required: true, message: 'Vui lòng chọn trưởng nhóm!' }]}
          >
            <Select 
              className="h-10"
              showSearch 
              optionFilterProp="children"
              placeholder="Tìm kiếm người tạo nhóm..."
            >
              {users.map(u => (
                <Option key={u._id} value={u._id}>{u.fullName} ({u.employeeId})</Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item 
            name="members" 
            label={<span className="font-bold">Thành Viên Nhóm *</span>} 
            rules={[{ required: true, message: 'Nhóm phải có ít nhất 1 thành viên!' }]}
          >
            <Select 
              mode="multiple" // Cho phép chọn nhiều
              className="w-full min-h-[40px]"
              showSearch 
              optionFilterProp="children"
              placeholder="Tìm và thêm thành viên vào nhóm..."
              maxTagCount="responsive"
            >
              {users.map(u => (
                <Option key={u._id} value={u._id}>
                  {u.fullName} ({u.employeeId})
                </Option>
              ))}
            </Select>
          </Form.Item>

        </Form>
      </Modal>
    </Card>
  );
}