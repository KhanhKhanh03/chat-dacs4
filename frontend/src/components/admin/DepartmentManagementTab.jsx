import { useState, useEffect } from 'react';
import { 
  Table, Button, Input, Card, Modal, Form, message, Select, 
  Space, Tooltip, Popconfirm 
} from 'antd';
import { 
  PlusOutlined, EditOutlined, UserSwitchOutlined, TeamOutlined, 
  DeleteOutlined, FileExcelOutlined 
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

  // Fetch dữ liệu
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
      message.error('Lỗi tải dữ liệu từ Server');
    }
  };

  // Mở Modal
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

  // Lưu thông tin
  const handleSave = async (values) => {
    try {
      if (editingDept) {
        await axios.put(`${API_URL}/departments/${editingDept._id}`, values);
        message.success('Cập nhật phòng ban thành công!');
      } else {
        await axios.post(`${API_URL}/departments`, values);
        message.success('Tạo phòng ban thành công!');
      }
      setIsModalVisible(false);
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Có lỗi xảy ra!');
    }
  };

  // Xóa phòng ban
  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API_URL}/departments/${id}`);
      message.success('Xóa phòng ban thành công!');
      fetchData();
    } catch (err) {
      message.error('Lỗi khi xóa phòng ban');
    }
  };

  // Xuất file Excel
  const exportToExcel = () => {
    const dataToExport = departments.map(d => ({
      'Tên Phòng Ban': d.name,
      'Mã Code': d.code,
      'Trưởng Phòng': d.manager?.fullName || 'Chưa có',
      'Số Nhân Viên': users.filter(u => u.department?._id === d._id).length,
      'Ngày Tạo': dayjs(d.createdAt).format('DD/MM/YYYY HH:mm'),
      'Mô Tả': d.description || 'Không có'
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Departments");
    XLSX.writeFile(wb, `Danh_Sach_Phong_Ban_${dayjs().format('DD-MM-YYYY')}.xlsx`);
  };

  // Cấu hình cột cho Bảng
  const columns = [
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Tên Phòng Ban</span>,
      dataIndex: 'name',
      key: 'name',
      render: (text) => <span className="font-bold text-black">{text}</span>
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Mã Code</span>,
      dataIndex: 'code',
      key: 'code',
      render: (text) => <span className="font-semibold text-gray-600 bg-gray-100 px-2 py-1 rounded">{text}</span>
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Trưởng Phòng</span>,
      key: 'manager',
      render: (_, r) => (
        r.manager ? (
          <span className="flex items-center gap-2 font-bold text-green-700">
            <UserSwitchOutlined /> {r.manager.fullName}
          </span>
        ) : (
          <span className="text-gray-400 italic">Chưa bổ nhiệm</span>
        )
      )
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Số Nhân Viên</span>,
      key: 'memberCount',
      render: (_, r) => (
        <span className="font-bold text-black flex items-center gap-1">
          <TeamOutlined className="text-gray-400"/> {users.filter(u => u.department?._id === r._id).length}
        </span>
      )
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Ngày Tạo</span>,
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date) => <span className="text-gray-600 font-medium">{dayjs(date).format('DD/MM/YYYY HH:mm')}</span>
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Mô Tả</span>,
      dataIndex: 'description',
      key: 'description',
      render: (text) => (
        <Tooltip title={text}>
          <span className="text-gray-500 line-clamp-1">{text || 'Không có mô tả'}</span>
        </Tooltip>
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
            title="Chỉnh sửa"
          />
          
          <Popconfirm
            title="Xóa phòng ban này?"
            description="Toàn bộ nhân viên sẽ bị gỡ khỏi phòng ban."
            onConfirm={() => handleDelete(r._id)}
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true, className: 'font-bold' }}
            cancelButtonProps={{ className: 'font-bold' }}
          >
            <Button 
              type="text" 
              icon={<DeleteOutlined className="text-red-500" />} 
              title="Xóa"
            />
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-gray-200">
      
      {/* Header của Tab */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h2 className="text-xl font-black text-black">Danh sách Phòng Ban</h2>
          <p className="text-gray-500 text-sm mt-1">Quản lý cơ cấu tổ chức và bổ nhiệm trưởng phòng.</p>
        </div>
        
        <div className="flex gap-3 w-full md:w-auto">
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
            Tạo Phòng Ban
          </Button>
        </div>
      </div>

      {/* Bảng Dữ liệu */}
      <Table 
        columns={columns} 
        dataSource={departments} 
        rowKey="_id" 
        pagination={{ pageSize: 8 }} 
        className="border border-gray-100 rounded-xl overflow-hidden"
      />

      {/* Modal Thêm/Sửa Phòng Ban */}
      <Modal
        title={<span className="text-xl font-black text-black">{editingDept ? 'Chỉnh sửa Phòng Ban' : 'Tạo Phòng Ban Mới'}</span>}
        open={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        onOk={() => form.submit()}
        okText={editingDept ? 'Lưu thay đổi' : 'Tạo phòng ban'}
        cancelText="Hủy"
        width={600}
        okButtonProps={{ className: 'bg-black text-brand-mint font-bold h-10 border-none' }}
        cancelButtonProps={{ className: 'h-10 font-bold' }}
      >
        <Form form={form} layout="vertical" onFinish={handleSave} className="mt-4">
          
          <div className="grid grid-cols-2 gap-4">
            <Form.Item 
              name="name" 
              label={<span className="font-bold">Tên Phòng Ban *</span>} 
              rules={[{ required: true, message: 'Vui lòng nhập tên phòng ban!' }]}
            >
              <Input className="h-10 rounded-lg" placeholder="VD: Khối Công Nghệ" />
            </Form.Item>

            <Form.Item 
              name="code" 
              label={<span className="font-bold">Mã Code *</span>} 
              rules={[{ required: true, message: 'Vui lòng nhập mã code!' }]}
            >
              <Input className="h-10 rounded-lg" placeholder="VD: IT, HR, SALES" />
            </Form.Item>
          </div>

          {/* Chọn Trưởng Phòng (Có thanh tìm kiếm) */}
          <Form.Item 
            name="managerId" 
            label={<span className="font-bold">Trưởng Phòng (Tùy chọn)</span>}
          >
            <Select 
              className="h-10"
              allowClear 
              placeholder="Tìm và chọn nhân viên làm trưởng phòng..."
              showSearch 
              optionFilterProp="children"
            >
              {users.map(u => (
                <Option key={u._id} value={u._id}>
                  {u.fullName} ({u.employeeId}) - {u.department?.name}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item 
            name="description" 
            label={<span className="font-bold">Mô Tả (Tùy chọn)</span>}
          >
            <Input.TextArea rows={3} className="rounded-lg" placeholder="Chức năng, nhiệm vụ của phòng ban..." />
          </Form.Item>

          {/* Ngày tạo (Chỉ hiển thị, không cho sửa) */}
          {editingDept && (
            <Form.Item label={<span className="font-bold text-gray-400">Ngày tạo (Không thể sửa)</span>}>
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