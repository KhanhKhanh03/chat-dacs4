import { useState, useEffect } from 'react';
import { 
  Table, Button, Input, Select, Card, Modal, Form, message, 
  Avatar, Tag, DatePicker, Space, Badge, Popconfirm, Upload 
} from 'antd';
import { 
  PlusOutlined, SearchOutlined, EditOutlined, LockOutlined, UnlockOutlined, 
  DeleteOutlined, FileExcelOutlined, UploadOutlined, DeleteFilled 
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';
import * as XLSX from 'xlsx';

const { Option } = Select;
const API_URL = 'http://localhost:5000/api/admin';

export default function UserManagementTab() {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form] = Form.useForm();
  
  // States for filters
  const [searchText, setSearchText] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Fetch data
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

  // Hàm kiểm tra định dạng và dung lượng ảnh trước khi upload
  const beforeUpload = (file) => {
    const isJpgOrPng = file.type === 'image/jpeg' || file.type === 'image/png';
    if (!isJpgOrPng) {
      message.error('You can only upload JPG/PNG file!');
    }
    const isLt2M = file.size / 1024 / 1024 < 2;
    if (!isLt2M) {
      message.error('Image must smaller than 2MB!');
    }
    return isJpgOrPng && isLt2M ? false : Upload.LIST_IGNORE;
  };

  // Handle Open Modal
  const handleOpenModal = (user = null) => {
    setEditingUser(user);
    form.resetFields();
    
    if (user) {
      form.setFieldsValue({
        ...user,
        departmentId: user.department?._id,
        dob: user.dob ? dayjs(user.dob) : null,
        avatar: user.avatar,
        coverImage: user.coverImage,
      });
    } else {
      form.setFieldsValue({ avatar: 'none', coverImage: 'none' });
    }
    setIsModalVisible(true);
  };

  // Handle Save
  const handleSave = async (values) => {
    try {
      const formData = new FormData();
      
      // Duyệt qua các trường text và append vào FormData
      Object.keys(values).forEach(key => {
        if (key !== 'avatar' && key !== 'coverImage' && key !== 'dob') {
          if (values[key] !== undefined && values[key] !== null) {
            formData.append(key, values[key]);
          }
        }
      });

      // Format ngày sinh
      if (values.dob) {
        formData.append('dob', values.dob.toISOString());
      }

      // XỬ LÝ ẢNH
      const avatarFileList = values.avatar?.fileList || [];
      if (avatarFileList.length > 0) {
        const file = avatarFileList[0].originFileObj;
        if (file) formData.append('avatar', file);
      } else if (values.avatar === 'none') {
        formData.append('avatar', 'none');
      }

      const coverFileList = values.coverImage?.fileList || [];
      if (coverFileList.length > 0) {
        const file = coverFileList[0].originFileObj;
        if (file) formData.append('coverImage', file);
      } else if (values.coverImage === 'none') {
        formData.append('coverImage', 'none');
      }

      const config = { 
        headers: { 
          'x-user-id': '6af488c31c02dfd960c13655',
          'Content-Type': 'multipart/form-data'
        } 
      };

      if (editingUser) {
        await axios.put(`${API_URL}/users/${editingUser._id}`, formData, config);
        message.success('User information updated successfully!');
      } else {
        await axios.post(`${API_URL}/users`, formData, config);
        message.success('Account created successfully!');
      }
      setIsModalVisible(false);
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'An error occurred!');
    }
  };

  // Lock / Unlock account
  const toggleStatus = async (id) => {
    try {
      const config = { headers: { 'x-user-id': '6af488c31c02dfd960c13655' } };
      await axios.patch(`${API_URL}/users/${id}/lock`, {}, config);
      message.success('User status updated successfully!');
      fetchData();
    } catch (err) {
      message.error('An error occurred while updating user status');
    }
  };

  // Delete User
  const handleDeleteUser = async (id) => {
    try {
      const config = { headers: { 'x-user-id': '6af488c31c02dfd960c13655' } };
      await axios.delete(`${API_URL}/users/${id}`, config);
      message.success('User deleted successfully!');
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'An error occurred while deleting user');
    }
  };

  // Export to Excel
  const exportToExcel = () => {
    const dataToExport = filteredUsers.map(u => ({
      'Employee ID': u.employeeId,
      'Full Name': u.fullName,
      'Email': u.email,
      'Phone': u.phone || 'N/A',
      'Department': u.department?.name || 'N/A',
      'Level': u.level || 'N/A',
      'Role': u.role.toUpperCase(),
      'Status': u.status === 'active' ? 'Active' : 'Locked'
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Users");
    XLSX.writeFile(wb, `Employee_List_${dayjs().format('DD-MM-YYYY')}.xlsx`);
  };

  // Check if department already has a manager
  const checkManagerExists = (deptId, currentUserId = null) => {
    return users.some(u => 
      u.department?._id === deptId && 
      u.role === 'manager' && 
      u._id !== currentUserId
    );
  };

  // Table Columns
  const columns = [
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Employee</span>,
      key: 'user',
      render: (_, r) => (
        <div className="flex items-center gap-3">
          {/* BỎ http://localhost:5000 VÌ ẢNH BASE64 ĐÃ CÓ SẴN PREFIX */}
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
      title: <span className="font-black text-gray-500 uppercase text-xs">Role</span>, 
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
          <Button type="text" icon={<EditOutlined className="text-black" />} onClick={() => handleOpenModal(r)} title="Edit" />
          <Button 
            type="text" 
            icon={r.status === 'active' ? <LockOutlined className="text-red-500" /> : <UnlockOutlined className="text-green-600" />} 
            onClick={() => toggleStatus(r._id)} 
            title={r.status === 'active' ? 'Lock' : 'Unlock'}
          />
          
          <Popconfirm
            title="Delete this user?"
            description="This action cannot be undone."
            onConfirm={() => handleDeleteUser(r._id)}
            okText="Delete"
            cancelText="Cancel"
            okButtonProps={{ danger: true, className: 'font-bold' }}
            cancelButtonProps={{ className: 'font-bold' }}
          >
            <Button type="text" icon={<DeleteOutlined className="text-red-500" />} title="Delete" />
          </Popconfirm>
        </Space>
      )
    }
  ];

  // Filter data
  const filteredUsers = users.filter(u => {
    const matchSearch = u.fullName?.toLowerCase().includes(searchText.toLowerCase()) || u.employeeId?.toLowerCase().includes(searchText.toLowerCase());
    const matchDept = filterDept === 'all' || u.department?._id === filterDept;
    const matchStatus = filterStatus === 'all' || u.status === filterStatus;
    return matchSearch && matchDept && matchStatus;
  });

  return (
    <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-gray-200">
      
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
        <div className="flex flex-wrap gap-3 w-full lg:w-auto">
          <Input 
            placeholder="Search by name or ID..." 
            prefix={<SearchOutlined className="text-gray-400" />} 
            value={searchText} 
            onChange={e => setSearchText(e.target.value)} 
            className="w-full md:w-64 rounded-xl h-10" 
            allowClear
          />
          <Select value={filterDept} onChange={setFilterDept} className="w-full md:w-44 h-10 font-bold">
            <Option value="all">All Departments</Option>
            {departments.map(d => <Option key={d._id} value={d._id}>{d.name}</Option>)}
          </Select>
          <Select value={filterStatus} onChange={setFilterStatus} className="w-full md:w-36 h-10 font-bold">
            <Option value="all">All Statuses</Option>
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

      {/* Data Table */}
      <Table 
        columns={columns} 
        dataSource={filteredUsers} 
        rowKey="_id" 
        pagination={{ pageSize: 20, showSizeChanger: false }}
        className="border border-gray-100 rounded-xl overflow-hidden"
      />

      {/* Create/Edit Modal */}
      <Modal
        title={<span className="text-xl font-black text-black">{editingUser ? 'Edit User Information' : 'Create New Account'}</span>}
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
            {/* Column 1 */}
            <div>
              <Form.Item name="employeeId" label={<span className="font-bold">Employee ID *</span>} rules={[{ required: true, message: 'Please enter Employee ID!' }]}>
                <Input className="h-10 rounded-lg" />
              </Form.Item>
              
              <Form.Item name="fullName" label={<span className="font-bold">Full Name *</span>} rules={[{ required: true, message: 'Please enter full name!' }]}>
                <Input className="h-10 rounded-lg" />
              </Form.Item>

              <Form.Item name="email" label={<span className="font-bold">Email *</span>} rules={[{ required: true, type: 'email', message: 'Invalid email format!' }]}>
                <Input className="h-10 rounded-lg" />
              </Form.Item>

              <Form.Item 
                name="password" 
                label={<span className="font-bold">{editingUser ? 'Reset Password (Leave blank to keep current)' : 'Password *'}</span>} 
                rules={[{ required: !editingUser, message: 'Please enter password!' }]}
              >
                <Input.Password className="h-10 rounded-lg" />
              </Form.Item>

              <Form.Item name="phone" label={<span className="font-bold">Phone *</span>} rules={[{ required: true, message: 'Please enter phone number!' }]}>
                <Input className="h-10 rounded-lg" />
              </Form.Item>

              <Form.Item name="dob" label={<span className="font-bold">Date of Birth *</span>} rules={[{ required: true, message: 'Please select date of birth!' }]}>
                <DatePicker format="DD/MM/YYYY" className="w-full h-10 rounded-lg" />
              </Form.Item>
            </div>

            {/* Column 2 */}
            <div>
              <Form.Item name="gender" label={<span className="font-bold">Gender *</span>} rules={[{ required: true, message: 'Please select gender!' }]}>
                <Select className="h-10">
                  <Option value="Male">Male</Option>
                  <Option value="Female">Female</Option>
                  <Option value="Other">Other</Option>
                </Select>
              </Form.Item>

              <Form.Item name="address" label={<span className="font-bold">Address *</span>} rules={[{ required: true, message: 'Please enter address!' }]}>
                <Input className="h-10 rounded-lg" />
              </Form.Item>

              <Form.Item name="level" label={<span className="font-bold">Position / Level *</span>} rules={[{ required: true, message: 'Please enter position!' }]}>
                <Input className="h-10 rounded-lg" placeholder="e.g. Senior Developer" />
              </Form.Item>

              <Form.Item name="departmentId" label={<span className="font-bold">Department *</span>} rules={[{ required: true, message: 'Please select department!' }]}>
                <Select onChange={() => form.setFieldsValue({ role: 'employee' })} className="h-10">
                  {departments.map(d => <Option key={d._id} value={d._id}>{d.name}</Option>)}
                </Select>
              </Form.Item>

              {/* Manager Logic */}
              <Form.Item noStyle shouldUpdate={(prev, cur) => prev.departmentId !== cur.departmentId || prev.role !== cur.role}>
                {() => {
                  const selectedDept = form.getFieldValue('departmentId');
                  const hasManager = checkManagerExists(selectedDept, editingUser?._id);
                  return (
                    <Form.Item name="role" label={<span className="font-bold">Role *</span>} rules={[{ required: true, message: 'Please select role!' }]}>
                      <Select className="h-10">
                        <Option value="employee">Employee</Option>
                        <Option value="admin">Admin</Option>
                        {!hasManager && <Option value="manager">Manager (Department is currently vacant)</Option>}
                      </Select>
                    </Form.Item>
                  );
                }}
              </Form.Item>
            </div>
          </div>

          {/* UPLOAD IMAGES */}
          <div className="grid grid-cols-2 gap-4 mt-2">
            <Form.Item name="avatar" label={<span className="font-bold">Avatar Image (Optional, Max 2MB)</span>}>
              <Upload 
                beforeUpload={beforeUpload} 
                maxCount={1} 
                listType="picture"
              >
                <Button icon={<UploadOutlined />}>Select Avatar</Button>
              </Upload>
            </Form.Item>

            <Form.Item name="coverImage" label={<span className="font-bold">Cover Image (Optional, Max 2MB)</span>}>
              <Upload 
                beforeUpload={beforeUpload} 
                maxCount={1} 
                listType="picture"
              >
                <Button icon={<UploadOutlined />}>Select Cover Image</Button>
              </Upload>
            </Form.Item>
          </div>

          {/* HIỂN THỊ ẢNH CŨ VÀ NÚT XÓA (BỎ PREFIX localhost) */}
          {editingUser && (
            <div className="flex gap-8 mb-4 bg-gray-50 p-4 rounded-xl border border-gray-100">
              <div className="flex flex-col items-center">
                <span className="text-xs font-bold text-gray-500 mb-2">Current Avatar</span>
                {editingUser.avatar && editingUser.avatar !== 'none' ? (
                  <div className="relative">
                    <Avatar src={editingUser.avatar} size={64} />
                    <Button 
                      danger size="small" type="primary" shape="circle" icon={<DeleteFilled />} 
                      className="absolute -top-2 -right-2"
                      onClick={() => {
                        form.setFieldValue('avatar', 'none');
                        setEditingUser({ ...editingUser, avatar: 'none' });
                      }}
                    />
                  </div>
                ) : <span className="text-gray-400 italic text-sm">None</span>}
              </div>
              
              <div className="flex flex-col items-center">
                <span className="text-xs font-bold text-gray-500 mb-2">Current Cover</span>
                {editingUser.coverImage && editingUser.coverImage !== 'none' ? (
                  <div className="relative">
                    <img src={editingUser.coverImage} className="h-16 w-32 object-cover rounded-lg border" />
                    <Button 
                      danger size="small" type="primary" shape="circle" icon={<DeleteFilled />} 
                      className="absolute -top-2 -right-2"
                      onClick={() => {
                        form.setFieldValue('coverImage', 'none');
                        setEditingUser({ ...editingUser, coverImage: 'none' });
                      }}
                    />
                  </div>
                ) : <span className="text-gray-400 italic text-sm">None</span>}
              </div>
            </div>
          )}

          <Form.Item name="bio" label={<span className="font-bold">Bio (Optional)</span>}>
            <Input.TextArea rows={3} className="rounded-lg" placeholder="Write a few lines about yourself..." />
          </Form.Item>

        </Form>
      </Modal>
    </Card>
  );
}