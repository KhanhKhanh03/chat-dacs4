import { useState } from 'react';
import { Table, Tag, Avatar, Button, Input, Select, Card, Modal, Form, message, Space, Badge } from 'antd';
import { 
  PlusOutlined, SearchOutlined, EditOutlined, LockOutlined, UnlockOutlined, 
  TeamOutlined, UserOutlined, ApartmentOutlined, SafetyCertificateOutlined, 
  FileExcelOutlined 
} from '@ant-design/icons';
import { mockUsers } from '../mocks/data';

const { Option } = Select;

export default function AdminSettingsPage() {
  const [users, setUsers] = useState(mockUsers);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form] = Form.useForm();
  
  // States cho Bộ lọc
  const [searchText, setSearchText] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Lấy danh sách phòng ban duy nhất
  const departments = [...new Set(users.map(u => u.department?.name))].filter(Boolean);

  // Xử lý mở Modal
  const handleOpenModal = (user = null) => {
    setEditingUser(user);
    if (user) {
      form.setFieldsValue(user);
    } else {
      form.resetFields();
    }
    setIsModalVisible(true);
  };

  // Xử lý Lưu
  const handleSaveUser = (values) => {
    if (editingUser) {
      setUsers(users.map(u => u._id === editingUser._id ? { ...u, ...values } : u));
      message.success('User updated successfully!');
    } else {
      const newUser = {
        ...values,
        _id: `u${Date.now()}`,
        avatar: '',
        status: 'active',
        department: { name: values.departmentName }
      };
      setUsers([newUser, ...users]);
      message.success('User created successfully!');
    }
    setIsModalVisible(false);
  };

  // Khóa / Mở khóa
  const toggleStatus = (record) => {
    const newStatus = record.status === 'active' ? 'locked' : 'active';
    setUsers(users.map(u => u._id === record._id ? { ...u, status: newStatus } : u));
    message.info(`Account ${record.fullName} has been ${newStatus === 'active' ? 'unlocked' : 'locked'}.`);
  };

  // Xử lý Xuất Excel (Giả lập)
  const handleExportExcel = () => {
    message.loading('Exporting data to Excel...', 1.5).then(() => {
      message.success('Export successful! File downloaded.');
    });
  };

  // Lọc dữ liệu
  const filteredData = users.filter(user => {
    const matchSearch = user.fullName.toLowerCase().includes(searchText.toLowerCase()) || 
                        user.employeeId.toLowerCase().includes(searchText.toLowerCase());
    const matchDept = filterDept === 'all' || user.department?.name === filterDept;
    const matchStatus = filterStatus === 'all' || user.status === filterStatus;
    return matchSearch && matchDept && matchStatus;
  });

  // Cấu hình cột
  const columns = [
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Employee</span>,
      key: 'user',
      render: (_, record) => (
        <div className="flex items-center gap-3">
          {record.avatar ? (
            <Avatar src={record.avatar} size="large" className="border-2 border-black" />
          ) : (
            <Avatar size="large" className="bg-brand-mint text-black font-bold border-2 border-black">{record.fullName.charAt(0)}</Avatar>
          )}
          <div>
            <div className="font-bold text-black">{record.fullName}</div>
            <div className="text-xs text-gray-500 font-semibold">{record.employeeId}</div>
          </div>
        </div>
      ),
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Department</span>,
      dataIndex: ['department', 'name'],
      key: 'department',
      render: (text) => <span className="text-sm font-bold text-gray-700">{text}</span>
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Role</span>,
      dataIndex: 'role',
      key: 'role',
      render: (role) => {
        let isAdmin = role === 'admin';
        return (
          <Tag className={`px-3 py-1 rounded-md font-black border uppercase text-[11px] ${isAdmin ? 'bg-black text-brand-mint border-black' : 'bg-brand-gray text-black border-gray-300'}`}>
            {role}
          </Tag>
        );
      }
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Status</span>,
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Badge 
          status={status === 'active' ? 'success' : 'error'} 
          text={<span className="text-sm font-bold text-black">{status === 'active' ? 'Active' : 'Locked'}</span>} 
        />
      )
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Actions</span>,
      key: 'action',
      render: (_, record) => (
        <Space size="small">
          <Button 
            type="text" 
            icon={<EditOutlined className="text-black text-lg" />} 
            onClick={() => handleOpenModal(record)}
            className="hover:bg-brand-gray rounded-lg"
          />
          <Button 
            type="text" 
            icon={record.status === 'active' ? <LockOutlined className="text-red-500 text-lg" /> : <UnlockOutlined className="text-green-600 text-lg" />} 
            onClick={() => toggleStatus(record)}
            className="hover:bg-brand-gray rounded-lg"
          />
        </Space>
      )
    }
  ];

  return (
    <div className="p-6 h-full overflow-y-auto bg-brand-gray custom-scrollbar">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-black text-black">System Administration</h1>
          <p className="text-gray-500 mt-1 font-medium">Manage employees, access control, and system settings.</p>
        </div>

        {/* 4 Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-black hover:-translate-y-1 transition-transform">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-brand-mint rounded-xl text-black"><TeamOutlined className="text-2xl" /></div>
              <div>
                <p className="text-gray-500 text-[11px] font-black uppercase tracking-wider">Total Staff</p>
                <h3 className="text-2xl font-black text-black">{users.length}</h3>
              </div>
            </div>
          </Card>
          <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-gray-200 hover:-translate-y-1 transition-transform">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-white border-2 border-black rounded-xl text-black"><UserOutlined className="text-2xl" /></div>
              <div>
                <p className="text-gray-500 text-[11px] font-black uppercase tracking-wider">Active Now</p>
                <h3 className="text-2xl font-black text-black">{users.filter(u => u.status === 'active').length}</h3>
              </div>
            </div>
          </Card>
          <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-gray-200 hover:-translate-y-1 transition-transform">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-brand-gray rounded-xl text-black"><ApartmentOutlined className="text-2xl" /></div>
              <div>
                <p className="text-gray-500 text-[11px] font-black uppercase tracking-wider">Departments</p>
                <h3 className="text-2xl font-black text-black">{departments.length}</h3>
              </div>
            </div>
          </Card>
          <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-gray-200 hover:-translate-y-1 transition-transform">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-black rounded-xl text-brand-mint"><SafetyCertificateOutlined className="text-2xl" /></div>
              <div>
                <p className="text-gray-500 text-[11px] font-black uppercase tracking-wider">Admins</p>
                <h3 className="text-2xl font-black text-black">{users.filter(u => u.role === 'admin').length}</h3>
              </div>
            </div>
          </Card>
        </div>

        {/* Bảng Dữ liệu */}
        <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-gray-200">
          
          {/* Thanh Công cụ (Filters + Actions) */}
          <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-6">
            
            {/* Bộ lọc */}
            <div className="flex flex-wrap gap-3 w-full xl:w-auto">
              <Input 
                placeholder="Search name, ID..." 
                prefix={<SearchOutlined className="text-gray-400 font-bold" />} 
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
                className="w-full md:w-64 rounded-xl py-2 border-2 border-gray-200 hover:border-black focus:border-black font-medium"
                allowClear
              />
              <Select 
                value={filterDept}
                className="w-full md:w-44 h-[40px] font-bold"
                onChange={value => setFilterDept(value)}
              >
                <Option value="all">All Departments</Option>
                {departments.map(dept => (
                  <Option key={dept} value={dept}>{dept}</Option>
                ))}
              </Select>
              <Select 
                value={filterStatus}
                className="w-full md:w-36 h-[40px] font-bold"
                onChange={value => setFilterStatus(value)}
              >
                <Option value="all">All Status</Option>
                <Option value="active">Active</Option>
                <Option value="locked">Locked</Option>
              </Select>
            </div>
            
            {/* Nút Hành động */}
            <div className="flex gap-3 w-full xl:w-auto">
              <Button 
                icon={<FileExcelOutlined />} 
                onClick={handleExportExcel}
                className="flex-1 xl:flex-none border-2 border-green-600 text-green-700 font-bold rounded-xl h-10 px-5 hover:bg-green-50 transition-colors"
              >
                Export Excel
              </Button>
              <Button 
                icon={<PlusOutlined />} 
                onClick={() => handleOpenModal()}
                className="flex-1 xl:flex-none bg-black text-brand-mint border-2 border-black hover:bg-gray-800 rounded-xl h-10 px-5 font-bold shadow-md transition-colors"
              >
                Create Account
              </Button>
            </div>
          </div>

          {/* Bảng */}
          <Table 
            columns={columns} 
            dataSource={filteredData} 
            rowKey="_id" 
            pagination={{ pageSize: 8, showSizeChanger: false }}
            className="border border-gray-200 rounded-xl overflow-hidden"
          />
        </Card>
      </div>

      {/* Modal Thêm/Sửa Nhân Viên */}
      <Modal
        title={<span className="text-xl font-black text-black">{editingUser ? 'Edit Account' : 'Create New Account'}</span>}
        open={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        onOk={() => form.submit()}
        okText={editingUser ? 'Save Changes' : 'Create Account'}
        cancelText="Cancel"
        okButtonProps={{ className: 'bg-black text-brand-mint border-black hover:bg-gray-800 font-bold h-10 rounded-lg' }}
        cancelButtonProps={{ className: 'font-bold h-10 rounded-lg' }}
      >
        <Form 
          form={form} 
          layout="vertical" 
          onFinish={handleSaveUser}
          initialValues={{ role: 'employee', status: 'active', departmentName: departments[0] }}
          className="mt-6"
        >
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="fullName" label={<span className="font-bold">Full Name</span>} rules={[{ required: true, message: 'Please enter name!' }]}>
              <Input placeholder="e.g. John Doe" className="border-2 border-gray-200 hover:border-black focus:border-black rounded-lg h-10" />
            </Form.Item>
            <Form.Item name="employeeId" label={<span className="font-bold">Employee ID</span>} rules={[{ required: true, message: 'Please enter ID!' }]}>
              <Input placeholder="e.g. NV-8892" disabled={!!editingUser} className="border-2 border-gray-200 bg-gray-50 rounded-lg h-10" />
            </Form.Item>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="departmentName" label={<span className="font-bold">Department</span>} rules={[{ required: true }]}>
              <Select className="h-10">
                {departments.map(dept => <Option key={dept} value={dept}>{dept}</Option>)}
                <Option value="IT">IT Department</Option>
                <Option value="HR">HR Department</Option>
                <Option value="Sales">Sales Department</Option>
              </Select>
            </Form.Item>
            <Form.Item name="role" label={<span className="font-bold">Role</span>} rules={[{ required: true }]}>
              <Select className="h-10">
                <Option value="employee">Employee</Option>
                <Option value="manager">Manager</Option>
                <Option value="admin">Admin</Option>
              </Select>
            </Form.Item>
          </div>

          <Form.Item name="email" label={<span className="font-bold">Work Email</span>} rules={[{ type: 'email', required: true }]}>
            <Input placeholder="e.g. employee@koqo.tech" className="border-2 border-gray-200 hover:border-black focus:border-black rounded-lg h-10" />
          </Form.Item>
          
          {!editingUser && (
            <Form.Item name="password" label={<span className="font-bold">Initial Password</span>} rules={[{ required: true, message: 'Please set a password!' }]}>
              <Input.Password placeholder="Enter password" className="border-2 border-gray-200 hover:border-black focus:border-black rounded-lg h-10" />
            </Form.Item>
          )}
        </Form>
      </Modal>

    </div>
  );
}