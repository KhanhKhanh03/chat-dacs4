import { useState, useEffect, useMemo } from 'react';
import { 
  Table, Button, Input, Card, Modal, Form, message, Select, 
  Avatar, Tag, Space, Tooltip, Popconfirm, Upload 
} from 'antd';
import { 
  EditOutlined, CrownOutlined, DeleteOutlined, FileExcelOutlined, 
  PlusOutlined, UploadOutlined, DeleteFilled, SearchOutlined 
} from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import dayjs from 'dayjs';
import * as XLSX from 'xlsx';

const { Option } = Select;

export default function GroupChatManagementTab() {
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [form] = Form.useForm();

  // States for filters
  const [filterType, setFilterType] = useState('all');
  const [searchText, setSearchText] = useState('');

  // Theo dõi sự thay đổi của Form
  const formType = Form.useWatch('type', form);
  const selectedDeptId = Form.useWatch('departmentId', form);
  const selectedMembers = Form.useWatch('members', form);

  // Fetch data
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [gRes, uRes, dRes] = await Promise.all([
        axiosClient.get('/admin/conversations'),
        axiosClient.get('/admin/users'),
        axiosClient.get('/admin/departments')
      ]);
      setGroups(gRes.data);
      setUsers(uRes.data);
      setDepartments(dRes.data);
    } catch (err) {
      message.error(err.response?.data?.message || 'Error loading data from server');
    }
  };

  // Tự động điền tên nhóm khi chọn Department
  useEffect(() => {
    if (formType === 'company' && selectedDeptId && !editingGroup) {
      const dept = departments.find(d => d._id === selectedDeptId);
      if (dept) {
        form.setFieldsValue({ name: dept.name });
      }
    }
  }, [selectedDeptId, formType, departments, editingGroup, form]);

  // Kiểm tra ảnh
  const beforeUpload = (file) => {
    const isJpgOrPng = file.type === 'image/jpeg' || file.type === 'image/png';
    if (!isJpgOrPng) message.error('You can only upload JPG/PNG file!');
    const isLt2M = file.size / 1024 / 1024 < 2;
    if (!isLt2M) message.error('Image must smaller than 2MB!');
    return isJpgOrPng && isLt2M ? false : Upload.LIST_IGNORE;
  };

  const handleOpenModal = (group = null) => {
    setEditingGroup(group);
    form.resetFields();
    
    if (group) {
      // Lấy danh sách ID thành viên từ mảng subdocument
      const memberIds = group.members?.map(m => m.user?._id || m.user) || [];
      form.setFieldsValue({
        name: group.name,
        type: group.type,
        departmentId: group.department?._id,
        createdBy: group.createdBy?._id,
        members: memberIds,
        avatar: group.avatar,
      });
    } else {
      form.setFieldsValue({ type: 'group', avatar: 'none', members: [] });
    }
    setIsModalVisible(true);
  };

  // Lọc Department chưa có group company
  const availableDepartments = useMemo(() => {
    const existingCompanyNames = groups.filter(g => g.type === 'company').map(g => g.name);
    return departments.filter(d => !existingCompanyNames.includes(d.name));
  }, [departments, groups]);

  // Danh sách user được chọn làm Owner (chỉ từ members)
  const getAvailableOwners = () => {
    if (!selectedMembers || selectedMembers.length === 0) return [];
    return users.filter(u => selectedMembers.includes(u._id));
  };

  const handleSave = async (values) => {
    try {
      if (values.type === 'group') {
        const isDuplicate = groups.some(g => g.type === 'company' && g.name.trim().toLowerCase() === values.name.trim().toLowerCase());
        if (isDuplicate) {
          return message.error('Group name already exists as a Company group. Please choose another name!');
        }
        if (!values.members || values.members.length < 2) {
          return message.error('A project group must have at least 2 members!');
        }
      }

      const formData = new FormData();
      
      if (values.type === 'company' && !editingGroup) {
        formData.append('type', 'company');
        formData.append('departmentId', values.departmentId);
        formData.append('name', values.name);
      } else if (values.type === 'group') {
        formData.append('type', 'group');
        formData.append('name', values.name);
        formData.append('createdBy', values.createdBy);
        formData.append('members', JSON.stringify(values.members));
      } else if (values.type === 'company' && editingGroup) {
        formData.append('type', 'company');
      }

      if (values.avatar && values.avatar.fileList && values.avatar.fileList.length > 0) {
        const file = values.avatar.fileList[0].originFileObj;
        if (file) formData.append('avatar', file);
      } else if (values.avatar === 'none') {
        formData.append('avatar', 'none');
      }

      const config = { headers: { 'Content-Type': 'multipart/form-data' } };

      if (editingGroup) {
        await axiosClient.put(`/admin/conversations/${editingGroup._id}`, formData, config);
        message.success('Group chat updated successfully!');
      } else {
        await axiosClient.post('/admin/conversations', formData, config);
        message.success('Group chat created successfully!');
      }
      setIsModalVisible(false);
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'An error occurred while saving!');
    }
  };

  const handleDelete = async (id) => {
    try {
      await axiosClient.delete(`/admin/conversations/${id}`);
      message.success('Group chat deleted successfully!');
      fetchData();
    } catch (err) {
      message.error('Error deleting group chat');
    }
  };

  const exportToExcel = () => {
    const dataToExport = filteredGroups.map(g => ({
      'Group Name': g.name || 'Unnamed Group',
      'Type': g.type.toUpperCase(),
      'Owner': getOwnerName(g),
      'Member Count': getGroupMembers(g).length,
      'Members List': getGroupMembers(g).map(m => m.fullName).join(', '),
      'Created At': dayjs(g.createdAt).format('DD/MM/YYYY')
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Groups");
    XLSX.writeFile(wb, `Group_Chat_List_${dayjs().format('DD-MM-YYYY')}.xlsx`);
  };

  // === CÁC HÀM XỬ LÝ LOGIC HIỂN THỊ ===

  const getOwnerName = (group) => {
    if (group.type === 'group') {
      return group.createdBy?.fullName || 'None';
    }
    if (group.department?.manager) {
      return group.department.manager.fullName;
    }
    return 'None';
  };

  // Hàm lấy danh sách members đúng chuẩn (hỗ trợ cả subdocument)
  const getGroupMembers = (group) => {
    if (!group.members) return [];
    // Nếu members là mảng subdocument [{user: {...}}] thì trích xuất user
    // Nếu là mảng object user bình thường thì giữ nguyên
    return group.members.map(m => m.user || m); 
  };

  const getMemberCount = (group) => {
    return getGroupMembers(group).length;
  };

  // ⭐ HÀM LẤY ẢNH QUA API GIẢI MÃ (Dùng cho User)
  const getImageUrl = (userId, type = 'avatar') => {
    if (!userId) return null;
    return `http://localhost:5000/api/users/${userId}/image/${type}?t=${new Date().getTime()}`;
  };

  // === BỘ LỌC KẾT HỢP: TYPE + SEARCH ===
  const filteredGroups = useMemo(() => {
    return groups.filter(g => {
      const matchType = filterType === 'all' || g.type === filterType;
      
      // Tìm theo tên nhóm hoặc tên thành viên
      const searchLower = searchText.toLowerCase();
      const matchName = g.name?.toLowerCase().includes(searchLower);
      const members = getGroupMembers(g);
      const matchMember = members.some(m => m.fullName?.toLowerCase().includes(searchLower));

      return matchType && (searchText === '' || matchName || matchMember);
    });
  }, [groups, filterType, searchText]);

  const columns = [
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Group Name</span>,
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <div className="flex items-center gap-3">
          {record.avatar && record.avatar !== 'none' ? (
            // ⭐ Ảnh group có thể là Base64 hoặc URL, dùng trực tiếp
            <Avatar src={record.avatar} shape="square" size="large" className="border-2 border-black" />
          ) : (
            <Avatar shape="square" size="large" className="bg-brand-mint text-black font-bold border-2 border-black">
              {text ? text.charAt(0) : 'G'}
            </Avatar>
          )}
          <div>
            <div className="font-bold text-black">{text || 'Unnamed Group'}</div>
            <div className="text-[11px] text-gray-400 font-semibold">
              ID: {record._id.substring(0, 8)}...
            </div>
          </div>
        </div>
      )
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Type</span>,
      dataIndex: 'type',
      key: 'type',
      render: (type) => (
        <Tag color={type === 'company' ? 'red' : 'blue'} className="font-bold uppercase border-none px-3 py-1">
          {type}
        </Tag>
      )
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Owner</span>,
      key: 'owner',
      render: (_, r) => {
        const ownerName = getOwnerName(r);
        return (
          <Tag color={ownerName !== 'None' ? 'gold' : 'default'} className="font-bold border-none px-3 py-1 flex items-center gap-1 w-fit">
            <CrownOutlined /> {ownerName}
          </Tag>
        );
      }
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Members</span>,
      key: 'members',
      render: (_, r) => {
        const members = getGroupMembers(r);
        const count = getMemberCount(r);
        return (
          <div className="flex items-center gap-2">
            <Avatar.Group maxCount={3} size="small">
              {members.map(m => (
                <Tooltip key={m._id} title={m.fullName}>
                  {/* ⭐ SỬA: Dùng getImageUrl(m._id) cho avatar user */}
                  <Avatar src={getImageUrl(m._id, 'avatar')} className="bg-gray-300 text-black">
                    {m.fullName?.charAt(0)}
                  </Avatar>
                </Tooltip>
              ))}
            </Avatar.Group>
            <span className="text-xs font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
              {count} members
            </span>
          </div>
        );
      }
    },
    {
      title: <span className="font-black text-gray-500 uppercase text-xs">Actions</span>,
      key: 'action',
      render: (_, r) => (
        <Space>
          <Button type="text" icon={<EditOutlined className="text-black" />} onClick={() => handleOpenModal(r)} title="Edit group" />
          <Popconfirm
            title="Delete this group chat?"
            description="All messages in this group will be permanently deleted."
            onConfirm={() => handleDelete(r._id)}
            okText="Delete"
            cancelText="Cancel"
            okButtonProps={{ danger: true, className: 'font-bold' }}
            cancelButtonProps={{ className: 'font-bold' }}
          >
            <Button type="text" icon={<DeleteOutlined className="text-red-500" />} title="Delete group" />
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <Card bordered={false} className="shadow-sm rounded-2xl border-2 border-gray-200">
      
      {/* HEADER & FILTERS */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-6">
        <div>
          <h2 className="text-xl font-black text-black">Group Chat Management</h2>
          <p className="text-gray-500 text-sm mt-1">Manage internal chat groups and company departments.</p>
        </div>
        
        <div className="flex flex-wrap gap-3 w-full xl:w-auto">
          {/* Thanh tìm kiếm */}
          <Input 
            placeholder="Search by group name or member name..." 
            prefix={<SearchOutlined className="text-gray-400" />} 
            value={searchText} 
            onChange={e => setSearchText(e.target.value)} 
            className="w-full md:w-64 rounded-xl h-10" 
            allowClear
          />

          {/* Bộ lọc Type */}
          <Select value={filterType} onChange={setFilterType} className="w-full md:w-32 h-10 font-bold">
            <Option value="all">All Types</Option>
            <Option value="group">Group</Option>
            <Option value="company">Company</Option>
          </Select>

          <Button icon={<FileExcelOutlined />} onClick={exportToExcel} className="flex-1 md:flex-none border-2 border-green-600 text-green-700 font-bold rounded-xl h-10 hover:bg-green-50">
            Export Excel
          </Button>
          
          <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()} className="flex-1 md:flex-none bg-black text-brand-mint font-bold rounded-xl h-10 px-5 hover:bg-gray-800 border-none">
            Create Group
          </Button>
        </div>
      </div>

      <Table columns={columns} dataSource={filteredGroups} rowKey="_id" pagination={{ pageSize: 20, showSizeChanger: false }} className="border border-gray-100 rounded-xl overflow-hidden" />

      <Modal
        title={<span className="text-xl font-black text-black">{editingGroup ? 'Edit Group Chat' : 'Create New Group Chat'}</span>}
        open={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        onOk={() => form.submit()}
        okText={editingGroup ? 'Save Changes' : 'Create Group'}
        cancelText="Cancel"
        width={600}
        okButtonProps={{ className: 'bg-black text-brand-mint font-bold h-10 border-none' }}
        cancelButtonProps={{ className: 'h-10 font-bold' }}
      >
        <Form form={form} layout="vertical" onFinish={handleSave} className="mt-4">
          
          {!editingGroup && (
            <Form.Item name="type" label={<span className="font-bold">Group Type *</span>} rules={[{ required: true }]}>
              <Select className="h-10">
                <Option value="group">Project Group</Option>
                <Option value="company">Company (Department Group)</Option>
              </Select>
            </Form.Item>
          )}

          {formType === 'company' && !editingGroup && (
            <Form.Item name="departmentId" label={<span className="font-bold">Select Department *</span>} rules={[{ required: true, message: 'Please select a department!' }]}>
              <Select className="h-10" placeholder="Select department to auto-add members...">
                {availableDepartments.map(d => (
                  <Option key={d._id} value={d._id}>{d.name}</Option>
                ))}
              </Select>
            </Form.Item>
          )}

          {(formType === 'group' || editingGroup?.type === 'group') && (
            <>
              <Form.Item name="name" label={<span className="font-bold">Group Name *</span>} rules={[{ required: true, message: 'Please enter group name!' }]}>
                <Input className="h-10 rounded-lg" placeholder="Enter group name..." />
              </Form.Item>

              <Form.Item 
                name="members" 
                label={<span className="font-bold">Group Members (Min 2) *</span>} 
                rules={[
                  { required: true, message: 'Group must have at least 2 members!' },
                  { type: 'array', min: 2, message: 'Group must have at least 2 members!' }
                ]}
              >
                <Select 
                  mode="multiple" 
                  className="w-full min-h-[40px]" 
                  showSearch 
                  optionFilterProp="children" 
                  placeholder="Type to search and add members..." 
                  maxTagCount="responsive" 
                  onChange={() => form.setFieldsValue({ createdBy: null })}
                >
                  {users.map(u => <Option key={u._id} value={u._id}>{u.fullName} ({u.employeeId})</Option>)}
                </Select>
              </Form.Item>

              <Form.Item 
                name="createdBy" 
                label={<span className="font-bold">Group Owner *</span>} 
                rules={[{ required: true, message: 'Please select a group owner!' }]}
              >
                <Select 
                  className="h-10" 
                  showSearch 
                  optionFilterProp="children" 
                  placeholder="Select an owner from the selected members..." 
                  disabled={!selectedMembers || selectedMembers.length === 0}
                >
                  {getAvailableOwners().map(u => <Option key={u._id} value={u._id}>{u.fullName} ({u.employeeId})</Option>)}
                </Select>
              </Form.Item>
            </>
          )}

          {formType === 'company' && editingGroup && (
            <>
              <Form.Item label={<span className="font-bold">Group Name (Readonly)</span>}>
                <Input disabled className="bg-gray-100 text-gray-500 rounded-lg h-10" value={editingGroup.name} />
              </Form.Item>
              
              <Form.Item label={<span className="font-bold">Owner (Readonly)</span>}>
                <Input disabled className="bg-gray-100 text-gray-500 rounded-lg h-10" value={getOwnerName(editingGroup)} />
              </Form.Item>

              <Form.Item label={<span className="font-bold">Members (Readonly)</span>}>
                <Input disabled className="bg-gray-100 text-gray-500 rounded-lg h-10" value={`${getMemberCount(editingGroup)} members`} />
              </Form.Item>
            </>
          )}

          <Form.Item name="avatar" label={<span className="font-bold">Group Avatar (Optional, Max 2MB)</span>}>
            <Upload beforeUpload={beforeUpload} maxCount={1} listType="picture">
              <Button icon={<UploadOutlined />}>Select Group Avatar</Button>
            </Upload>
          </Form.Item>

          {editingGroup && (
            <div className="flex gap-4 mb-4 bg-gray-50 p-4 rounded-xl border border-gray-100 items-center">
              <div className="flex flex-col items-center">
                <span className="text-xs font-bold text-gray-500 mb-2">Current Avatar</span>
                {editingGroup.avatar && editingGroup.avatar !== 'none' ? (
                  <div className="relative">
                    {/* ⭐ SỬA: Group avatar dùng trực tiếp Base64 hoặc URL */}
                    <Avatar src={editingGroup.avatar} size={64} shape="square" />
                    <Button danger size="small" type="primary" shape="circle" icon={<DeleteFilled />} className="absolute -top-2 -right-2" onClick={() => { form.setFieldValue('avatar', 'none'); setEditingGroup({...editingGroup, avatar: 'none'}); }} />
                  </div>
                ) : <span className="text-gray-400 italic text-sm">None</span>}
              </div>
            </div>
          )}

          {editingGroup && (
            <Form.Item label={<span className="font-bold text-gray-400">Created At (Readonly)</span>}>
              <Input disabled className="bg-gray-100 text-gray-500 rounded-lg h-10" value={dayjs(editingGroup.createdAt).format('DD/MM/YYYY HH:mm:ss')} />
            </Form.Item>
          )}

        </Form>
      </Modal>
    </Card>
  );
}