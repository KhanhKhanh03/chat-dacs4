import { useState, useEffect } from 'react';
import { 
  Table, Button, Input, Card, Modal, Form, message, Select, 
  Space, Tooltip, Popconfirm 
} from 'antd';
import { 
  PlusOutlined, EditOutlined, UserSwitchOutlined, TeamOutlined, 
  DeleteOutlined, FileExcelOutlined, SearchOutlined 
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';
import * as XLSX from 'xlsx';

const { Option } = Select;
const API_URL = 'http://localhost:5000/api/admin';

export default function DepartmentManagementTab() {
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [form] = Form.useForm();

  // State cho tìm kiếm
  const [searchText, setSearchText] = useState('');

  // Fetch data
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [dRes, uRes] = await Promise.all([
        axios.get(`${API_URL}/departments`),
        axios.get(`${API_URL}/users`)
      ]);
      setDepartments(dRes.data);
      setUsers(uRes.data);
    } catch (err) {
      message.error('Error loading data from server');
    }
  };

  // Open Modal
  const handleOpenModal = (dept = null) => {
    setEditingDept(dept);
    if (dept) {
      form.setFieldsValue({
        ...dept,
        managerId: dept.manager?._id,
      });
    } else {
      form.resetFields();
    }
    setIsModalVisible(true);
  };

  // Save
  const handleSave = async (values) => {
    try {
      const config = { headers: { 'x-user-id': '6af488c31c02dfd960c13655' } };

      // Đảm bảo managerId rỗng được gửi là null (không bắt buộc manager)
      const payload = {
        ...values,
        managerId: values.managerId || null,
      };

      if (editingDept) {
        await axios.put(`${API_URL}/departments/${editingDept._id}`, payload, config);
        message.success('Department updated successfully!');
      } else {
        await axios.post(`${API_URL}/departments`, payload, config);
        message.success('Department created successfully!');
      }
      setIsModalVisible(false);
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'An error occurred!');
    }
  };

  // Delete
  const handleDelete = async (id) => {
    try {
      const config = { headers: { 'x-user-id': '6af488c31c02dfd960c13655' } };
      await axios.delete(`${API_URL}/departments/${id}`, config);
      message.success('Department deleted successfully!');
      fetchData();
    } catch (err) {
      message.error('Error deleting department');
    }
  };

  // Export Excel
  const exportToExcel = () => {
    const dataToExport = filteredDepartments.map(d => ({
      'Department Name': d.name,
      'Code': d.code,
      'Manager': d.manager?.fullName || 'Vacant',
      'Total Employees': users.filter(u => u.department?._id === d._id).length,
      'Created At': dayjs(d.createdAt).format('DD/MM/YYYY HH:mm'),
      'Description': d.description || 'No description'
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Departments");
    XLSX.writeFile(wb, `Department_List_${dayjs().format('DD-MM-YYYY')}.xlsx`);
  };

  // LOGIC: Lọc User được chọn làm Manager
  const getEligibleManagers = () => {
    if (!editingDept) return users.filter(u => u.role === 'admin' || u.role === 'manager' || !u.department);
    return users.filter(u => u.role === 'admin' || u.department?._id === editingDept._id);
  };

  // === BỘ LỌC TÌM KIẾM ===
  const filteredDepartments = departments.filter(d => 
    d.name.toLowerCase().includes(searchText.toLowerCase()) || 
    d.code.toLowerCase().includes(searchText.toLowerCase())
  );

  // Table Columns
  const columns = [
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Department Name</span>,
      dataIndex: 'name',
      key: 'name',
      render: (text) => <span className="font-bold text-black">{text}</span>
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Code</span>,
      dataIndex: 'code',
      key: 'code',
      render: (text) => <span className="font-semibold text-gray-600 bg-gray-100 px-2 py-1 rounded">{text}</span>
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Manager</span>,
      key: 'manager',
      render: (_, r) => (
        r.manager ? (
          <span className="flex items-center gap-2 font-bold text-green-700">
            <UserSwitchOutlined /> {r.manager.fullName}
          </span>
        ) : (
          <span className="text-gray-400 italic">Vacant</span>
        )
      )
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Employees</span>,
      key: 'memberCount',
      render: (_, r) => (
        <span className="font-bold text-black flex items-center gap-1">
          <TeamOutlined className="text-gray-400"/> {users.filter(u => u.department?._id === r._id).length}
        </span>
      )
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Created At</span>,
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date) => <span className="text-gray-600 font-medium">{dayjs(date).format('DD/MM/YYYY HH:mm')}</span>
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Actions</span>,
      key: 'action',
      render: (_, r) => (
        <Space>
          <Button 
            type="text" 
            icon={<EditOutlined className="text-black" />} 
            onClick={() => handleOpenModal(r)} 
            title="Edit"
          />
          
          <Popconfirm
            title="Delete this department?"
            description="All employees will be removed from this department."
            onConfirm={() => handleDelete(r._id)}
            okText="Delete"
            cancelText="Cancel"
            okButtonProps={{ danger: true, className: 'font-bold' }}
            cancelButtonProps={{ className: 'font-bold' }}
          >
            <Button 
              type="text" 
              icon={<DeleteOutlined className="text-red-500" />} 
              title="Delete"
            />
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-gray-200">
      
      {/* Header & Search */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-6">
        <div>
          <h2 className="text-xl font-black text-black">Department List</h2>
          <p className="text-gray-500 text-sm mt-1">Manage organizational structure and assign managers.</p>
        </div>
        
        <div className="flex flex-wrap gap-3 w-full xl:w-auto">
          {/* Thanh tìm kiếm */}
          <Input 
            placeholder="Search by department name or code..." 
            prefix={<SearchOutlined className="text-gray-400" />} 
            value={searchText} 
            onChange={e => setSearchText(e.target.value)} 
            className="w-full md:w-64 rounded-xl h-10" 
            allowClear
          />

          <Button 
            icon={<FileExcelOutlined />} 
            onClick={exportToExcel} 
            className="flex-1 md:flex-none border-2 border-green-600 text-green-700 font-bold rounded-xl h-10 hover:bg-green-50"
          >
            Export Excel
          </Button>
          
          <Button 
            type="primary" 
            icon={<PlusOutlined />} 
            onClick={() => handleOpenModal()} 
            className="flex-1 md:flex-none bg-black text-brand-mint font-bold rounded-xl h-10 px-5 hover:bg-gray-800 border-none"
          >
            Create Department
          </Button>
        </div>
      </div>

      {/* Table */}
      <Table 
        columns={columns} 
        dataSource={filteredDepartments} 
        rowKey="_id" 
        pagination={{ pageSize: 20, showSizeChanger: false }}
        className="border border-gray-100 rounded-xl overflow-hidden"
      />

      {/* Create/Edit Modal */}
      <Modal
        title={<span className="text-xl font-black text-black">{editingDept ? 'Edit Department' : 'Create New Department'}</span>}
        open={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        onOk={() => form.submit()}
        okText={editingDept ? 'Save Changes' : 'Create Department'}
        cancelText="Cancel"
        width={600}
        okButtonProps={{ className: 'bg-black text-brand-mint font-bold h-10 border-none' }}
        cancelButtonProps={{ className: 'h-10 font-bold' }}
      >
        <Form form={form} layout="vertical" onFinish={handleSave} className="mt-4">
          
          <div className="grid grid-cols-2 gap-4">
            <Form.Item 
              name="name" 
              label={<span className="font-bold">Department Name *</span>} 
              rules={[{ required: true, message: 'Please enter department name!' }]}
            >
              <Input className="h-10 rounded-lg" placeholder="e.g. IT Department" />
            </Form.Item>

            <Form.Item 
              name="code" 
              label={<span className="font-bold">Department Code *</span>} 
              rules={[{ required: true, message: 'Please enter department code!' }]}
            >
              <Input className="h-10 rounded-lg" placeholder="e.g. IT, HR" />
            </Form.Item>
          </div>

          {/* Manager: KHÔNG bắt buộc - không có rules required */}
          <Form.Item 
            name="managerId" 
            label={<span className="font-bold">Manager (Optional)</span>}
          >
            <Select 
              className="h-10"
              allowClear 
              placeholder="Select a manager from this department or Admin (optional)..."
              showSearch 
              optionFilterProp="children"
            >
              {getEligibleManagers().map(u => (
                <Option key={u._id} value={u._id}>
                  {u.fullName} ({u.employeeId}) - {u.role.toUpperCase()}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item 
            name="description" 
            label={<span className="font-bold">Description (Optional)</span>}
          >
            <Input.TextArea rows={3} className="rounded-lg" placeholder="Department functions and duties..." />
          </Form.Item>

          {editingDept && (
            <Form.Item label={<span className="font-bold text-gray-400">Created At (Readonly)</span>}>
              <Input 
                disabled 
                className="bg-gray-100 text-gray-500 rounded-lg h-10" 
                value={dayjs(editingDept.createdAt).format('DD/MM/YYYY HH:mm:ss')} 
              />
            </Form.Item>
          )}

        </Form>
      </Modal>
    </Card>
  );
}