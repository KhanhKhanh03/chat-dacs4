import { useState, useEffect } from 'react';
import { 
  Table, Button, Input, Select, Card, Modal, Form, message, 
  Avatar, Tag, DatePicker, Space, Badge, Popconfirm 
} from 'antd';
import { 
  PlusOutlined, SearchOutlined, EditOutlined, LockOutlined, UnlockOutlined, 
  DeleteOutlined, FileExcelOutlined 
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';
import * as XLSX from 'xlsx'; // Thư viện xuất Excel

const { Option } = Select;
const API_URL = 'http://localhost:5000/api/admin';

export default function UserManagementTab() {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form] = Form.useForm();
  
  // States cho bộ lọc
  const [searchText, setSearchText] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Fetch dữ liệu
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [uRes, dRes] = await Promise.all([
        axios.get(`${API_URL}/users`),
        axios.get(`${API_URL}/departments`)
      ]);
      setUsers(uRes.data);
      setDepartments(dRes.data);
    } catch (err) {
      message.error('Error loading data from the server');
    }
  };

  // Xử lý mở Modal
  const handleOpenModal = (user = null) => {
    setEditingUser(user);
    if (user) {
      form.setFieldsValue({
        ...user,
        departmentId: user.department?._id,
        dob: user.dob ? dayjs(user.dob) : null,
      });
    } else {
      form.resetFields();
    }
    setIsModalVisible(true);
  };

  // Xử lý Lưu (Tạo mới hoặc Cập nhật)
  const handleSave = async (values) => {
    try {
      const payload = { ...values };
      if (payload.dob) payload.dob = payload.dob.toISOString();

      if (editingUser) {
        await axios.put(`${API_URL}/users/${editingUser._id}`, payload);
        message.success('Update user information successfully!');
      } else {
        await axios.post(`${API_URL}/users`, payload);
        message.success('Create account successfully!');
      }
      setIsModalVisible(false);
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Error occurred!');
    }
  };

  // Khóa / Mở khóa tài khoản
  const toggleStatus = async (id) => {
    try {
      await axios.patch(`${API_URL}/users/${id}/lock`);
      message.success('Update user status successfully!');
      fetchData();
    } catch (err) {
      message.error('Error occurred while updating user status');
    }
  };

  // Xử lý Xóa User
  const handleDeleteUser = async (id) => {
    try {
      await axios.delete(`${API_URL}/users/${id}`);
      message.success('Delete user successfully!');
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Error occurred while deleting user');
    }
  };

  // Xuất file Excel
  const exportToExcel = () => {
    // Chuẩn bị dữ liệu (sử dụng danh sách đã được lọc để Admin xuất đúng dữ liệu đang xem)
    const dataToExport = filteredUsers.map(u => ({
      'Mã Nhân Viên': u.employeeId,
      'Họ và Tên': u.fullName,
      'Email': u.email,
      'Số Điện Thoại': u.phone || 'N/A',
      'Phòng Ban': u.department?.name || 'N/A',
      'Chức Danh': u.level || 'N/A',
      'Quyền Hạn': u.role.toUpperCase(),
      'Trạng Thái': u.status === 'active' ? 'Active' : 'Locked'
    }));

    // Tạo worksheet và workbook
    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Users");

    // Tải file xuống
    XLSX.writeFile(wb, `Danh_Sach_Nhan_Vien_${dayjs().format('DD-MM-YYYY')}.xlsx`);
  };

  // Logic kiểm tra xem phòng ban đã có Manager chưa
  const checkManagerExists = (deptId, currentUserId = null) => {
    return users.some(u => 
      u.department?._id === deptId && 
      u.role === 'manager' && 
      u._id !== currentUserId
    );
  };

  // Cấu hình cột cho Bảng
  const columns = [
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Employee</span>,
      key: 'user',
      render: (_, r) => (
        <div className="flex items-center gap-3">
          {r.avatar && r.avatar !== 'none' ? (
            <Avatar src={r.avatar} size="large" className="border-2 border-black" />
          ) : (
            <Avatar size="large" className="bg-brand-mint text-black font-bold border-2 border-black">
              {r.fullName?.charAt(0)}
            </Avatar>
          )}
          <div>
            <div className="font-bold text-black">{r.fullName}</div>
            <div className="text-xs text-gray-500 font-semibold">{r.employeeId}</div>
          </div>
        </div>
      ),
    },
    { title: <span className="font-black text-gray-500 uppercase text-xs">Email</span>, dataIndex: 'email', key: 'email' },
    { title: <span className="font-black text-gray-500 uppercase text-xs">Phone</span>, dataIndex: 'phone', key: 'phone', render: (t) => t || 'N/A' },
    { title: <span className="font-black text-gray-500 uppercase text-xs">Department</span>, dataIndex: ['department', 'name'], key: 'dept', render: (t) => <span className="font-bold text-black">{t}</span> },
    { 
      title: <span className="font-black text-gray-500 uppercase text-xs">Position</span>, 
      dataIndex: 'role', 
      key: 'role', 
      render: (role) => (
        <Tag color={role === 'admin' ? 'red' : role === 'manager' ? 'orange' : 'blue'} className="font-bold uppercase border-none px-3 py-1">
          {role}
        </Tag>
      ) 
    },
    { 
      title: <span className="font-black text-gray-500 uppercase text-xs">Status</span>, 
      dataIndex: 'status', 
      key: 'status', 
      render: (s) => <Badge status={s === 'active' ? 'success' : 'error'} text={<span className="font-bold">{s === 'active' ? 'Active' : 'Locked'}</span>} /> 
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Actions</span>,
      key: 'action',
      render: (_, r) => (
        <Space>
          <Button type="text" icon={<EditOutlined className="text-black" />} onClick={() => handleOpenModal(r)} title="Sửa thông tin" />
          <Button 
            type="text" 
            icon={r.status === 'active' ? <LockOutlined className="text-red-500" /> : <UnlockOutlined className="text-green-600" />} 
            onClick={() => toggleStatus(r._id)} 
            title={r.status === 'active' ? 'Khóa' : 'Mở khóa'}
          />
          
          <Popconfirm
            title="Xóa người dùng này?"
            description="Hành động này không thể hoàn tác."
            onConfirm={() => handleDeleteUser(r._id)}
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true, className: 'font-bold' }}
            cancelButtonProps={{ className: 'font-bold' }}
          >
            <Button type="text" icon={<DeleteOutlined className="text-red-500" />} title="Xóa" />
          </Popconfirm>
        </Space>
      )
    }
  ];

  // Lọc dữ liệu
  const filteredUsers = users.filter(u => {
    const matchSearch = u.fullName?.toLowerCase().includes(searchText.toLowerCase()) || u.employeeId?.toLowerCase().includes(searchText.toLowerCase());
    const matchDept = filterDept === 'all' || u.department?._id === filterDept;
    const matchStatus = filterStatus === 'all' || u.status === filterStatus;
    return matchSearch && matchDept && matchStatus;
  });

  return (
    <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-gray-200">
      
      {/* Thanh Công cụ */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
        <div className="flex flex-wrap gap-3 w-full lg:w-auto">
          <Input 
            placeholder="Tìm tên hoặc Mã NV..." 
            prefix={<SearchOutlined className="text-gray-400" />} 
            value={searchText} 
            onChange={e => setSearchText(e.target.value)} 
            className="w-full md:w-64 rounded-xl h-10" 
            allowClear
          />
          <Select 
            value={filterDept} 
            onChange={setFilterDept} 
            className="w-full md:w-44 h-10 font-bold"
          >
            <Option value="all">All departments</Option>
            {departments.map(d => <Option key={d._id} value={d._id}>{d.name}</Option>)}
          </Select>
          <Select 
            value={filterStatus} 
            onChange={setFilterStatus} 
            className="w-full md:w-36 h-10 font-bold"
          >
            <Option value="all">All statuses</Option>
            <Option value="active">Active</Option>
            <Option value="locked">Locked</Option>
          </Select>
        </div>

        <div className="flex gap-3 w-full lg:w-auto">
          <Button 
            icon={<FileExcelOutlined />} 
            onClick={exportToExcel}
            className="flex-1 lg:flex-none border-2 border-green-600 text-green-700 font-bold rounded-xl h-10 hover:bg-green-50 transition-colors"
          >
            Export Excel
          </Button>
          <Button 
            type="primary" 
            icon={<PlusOutlined />} 
            onClick={() => handleOpenModal()} 
            className="flex-1 lg:flex-none bg-black text-brand-mint font-bold rounded-xl h-10 px-5 hover:bg-gray-800 border-none"
          >
            Create Account
          </Button>
        </div>
      </div>

      {/* Bảng Dữ liệu */}
      <Table 
        columns={columns} 
        dataSource={filteredUsers} 
        rowKey="_id" 
        pagination={{ pageSize: 8 }} 
        className="border border-gray-100 rounded-xl overflow-hidden"
      />

      {/* Modal Thêm/Sửa User */}
      <Modal
        title={<span className="text-xl font-black text-black">{editingUser ? 'Chỉnh sửa thông tin User' : 'Tạo tài khoản mới'}</span>}
        open={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        onOk={() => form.submit()}
        okText={editingUser ? 'Save Changes' : 'Create Account'}
        cancelText="Cancel"
        width={800}
        okButtonProps={{ className: 'bg-black text-brand-mint font-bold h-10 border-none' }}
        cancelButtonProps={{ className: 'h-10 font-bold' }}
      >
        <Form form={form} layout="vertical" onFinish={handleSave} className="mt-4">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
            {/* Cột 1: Thông tin đăng nhập & Cơ bản */}
            <div>
              <Form.Item name="employeeId" label={<span className="font-bold">Employee ID *</span>} rules={[{ required: true, message: 'Vui lòng nhập mã NV!' }]}>
                <Input className="h-10 rounded-lg" disabled={!!editingUser} />
              </Form.Item>
              
              <Form.Item name="fullName" label={<span className="font-bold">Full name *</span>} rules={[{ required: true, message: 'Vui lòng nhập họ tên!' }]}>
                <Input className="h-10 rounded-lg" />
              </Form.Item>

              <Form.Item name="email" label={<span className="font-bold">Email *</span>} rules={[{ required: true, type: 'email', message: 'Email không hợp lệ!' }]}>
                <Input className="h-10 rounded-lg" />
              </Form.Item>

              <Form.Item 
                name="password" 
                label={
                  <span className="font-bold">
                    {editingUser ? 'Đặt lại mật khẩu (Bỏ trống nếu giữ nguyên)' : 'Mật khẩu *'}
                  </span>
                } 
                rules={[{ required: !editingUser, message: 'Vui lòng nhập mật khẩu!' }]}
              >
                <Input.Password 
                  autoComplete="new-password"
                  placeholder={editingUser ? "Nhập mật khẩu mới nếu muốn thay đổi..." : ""} 
                  className="h-10 rounded-lg" 
                />
              </Form.Item>

              <Form.Item name="phone" label={<span className="font-bold">Phone *</span>} rules={[{ required: true, message: 'Vui lòng nhập SĐT!' }]}>
                <Input className="h-10 rounded-lg" />
              </Form.Item>

              <Form.Item name="dob" label={<span className="font-bold">Date of Birth *</span>} rules={[{ required: true, message: 'Vui lòng chọn ngày sinh!' }]}>
                <DatePicker format="DD/MM/YYYY" className="w-full h-10 rounded-lg" />
              </Form.Item>
            </div>

            {/* Cột 2: Thông tin Công việc & Phân quyền */}
            <div>
              <Form.Item name="gender" label={<span className="font-bold">Gender *</span>} rules={[{ required: true, message: 'Vui lòng chọn giới tính!' }]}>
                <Select className="h-10">
                  <Option value="Male">Male</Option>
                  <Option value="Female">Female</Option>
                  <Option value="Other">Other</Option>
                </Select>
              </Form.Item>

              <Form.Item name="address" label={<span className="font-bold">Address *</span>} rules={[{ required: true, message: 'Vui lòng nhập địa chỉ!' }]}>
                <Input className="h-10 rounded-lg" />
              </Form.Item>

              <Form.Item name="level" label={<span className="font-bold">Position / Level *</span>} rules={[{ required: true, message: 'Vui lòng nhập chức danh!' }]}>
                <Input className="h-10 rounded-lg" placeholder="VD: Senior Developer" />
              </Form.Item>

              <Form.Item name="departmentId" label={<span className="font-bold">Department *</span>} rules={[{ required: true, message: 'Vui lòng chọn phòng ban!' }]}>
                <Select onChange={() => form.setFieldsValue({ role: 'employee' })} className="h-10">
                  {departments.map(d => <Option key={d._id} value={d._id}>{d.name}</Option>)}
                </Select>
              </Form.Item>

              {/* LOGIC MANAGER */}
              <Form.Item noStyle shouldUpdate={(prev, cur) => prev.departmentId !== cur.departmentId || prev.role !== cur.role}>
                {() => {
                  const selectedDept = form.getFieldValue('departmentId');
                  const hasManager = checkManagerExists(selectedDept, editingUser?._id);
                  return (
                    <Form.Item name="role" label={<span className="font-bold">Decentralization *</span>} rules={[{ required: true, message: 'Vui lòng chọn quyền!' }]}>
                      <Select className="h-10">
                        <Option value="employee">Employee</Option>
                        <Option value="admin">Admin</Option>
                        {!hasManager && <Option value="manager">Manager (Department is currently vacant)</Option>}
                      </Select>
                    </Form.Item>
                  );
                }}
              </Form.Item>

              {/* Ảnh đại diện & Ảnh bìa */}
              <Form.Item name="avatar" label={<span className="font-bold">Avatar URL (Optional)</span>}>
                <Input className="h-10 rounded-lg" placeholder="Leave blank for default 'none'" />
              </Form.Item>

              <Form.Item name="coverImage" label={<span className="font-bold">Cover Image URL (Optional)</span>}>
                <Input className="h-10 rounded-lg" placeholder="Leave blank for default 'none'" />
              </Form.Item>
            </div>
          </div>

          <Form.Item name="bio" label={<span className="font-bold">Introduce yourself (Optional)</span>}>
            <Input.TextArea rows={3} className="rounded-lg" placeholder="Viết vài dòng giới thiệu..." />
          </Form.Item>

        </Form>
      </Modal>
    </Card>
  );
}