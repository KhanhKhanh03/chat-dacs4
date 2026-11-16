import { useState, useEffect, useMemo } from 'react';
import { DndContext, closestCorners, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Plus, Calendar, FileText, Layers, Search, Check, Trash2, Edit, Download, ArrowRight } from 'lucide-react';
import { Modal, Tag, Button, Select, message, Input, DatePicker, Form, Popconfirm } from 'antd';
import dayjs from 'dayjs';
import axios from 'axios';

const { Option } = Select;
const { TextArea } = Input;

const API = 'http://localhost:5000/api';

// ==========================================
// LẤY USER HIỆN TẠI TỪ LOCALSTORAGE
// ==========================================
const getCurrentUser = () => {
  try {
    const stored = localStorage.getItem('user');
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
};

const axiosAuth = axios.create({ baseURL: API });
axiosAuth.interceptors.request.use((config) => {
  const user = getCurrentUser();
  if (user?._id) config.headers['x-user-id'] = user._id;
  return config;
});

// ==========================================
// 1. COMPONENT: TASK CARD
// ==========================================
const TaskCard = ({ task, onOpenDetail }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task._id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    cursor: 'pointer',
  };

  const priorityColor = {
    high: 'bg-red-100 text-red-600',
    medium: 'bg-orange-100 text-orange-600',
    low: 'bg-gray-100 text-gray-600',
    late: 'bg-purple-100 text-purple-700',
  }[task.priority] || 'bg-gray-100 text-gray-600';

  const assigneeLabel =
    task.assigneeType === 'user'
      ? task.assignee?.fullName || 'Unassigned'
      : task.assignee?.name || 'Unassigned';

  const assigneeInitial = assigneeLabel.charAt(0).toUpperCase();

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onOpenDetail(task)}
      className={`bg-white p-4 rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-shadow mb-3 relative group ${isDragging ? 'z-50 ring-2 ring-black' : ''}`}
    >
      <div className="mb-2 flex items-center gap-2">
        <span className={`text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider ${priorityColor}`}>
          {task.priority}
        </span>
        <span className="text-[10px] font-bold text-gray-400 uppercase">
          {task.status.replace('_', ' ')}
        </span>
      </div>

      <h4 className="font-bold text-sm text-black mb-3 leading-snug line-clamp-2">{task.title}</h4>

      <div className="flex items-center gap-3 mb-4 text-[11px] font-semibold text-gray-500">
        <div className="flex items-center gap-1 bg-brand-gray px-2 py-1 rounded-md">
          <Layers className="w-3 h-3" />
          <span className="truncate max-w-[80px]">{assigneeLabel}</span>
        </div>
        <div className="flex items-center gap-1">
          <FileText className="w-3 h-3" />
          <span>{task.filesCount || 0} files</span>
        </div>
      </div>

      <div className="flex justify-between items-center mt-auto pt-3 border-t border-gray-100">
        <div className="flex items-center gap-1.5 text-[11px] text-gray-500 font-bold">
          <Calendar className="w-3.5 h-3.5" />
          <span>{dayjs(task.deadline).format('DD MMM')}</span>
        </div>
        <div className="flex items-center gap-1.5 bg-brand-gray pl-1 pr-2 py-1 rounded-full border border-gray-200">
          <div className="w-5 h-5 rounded-full bg-black text-brand-mint flex items-center justify-center text-[9px] font-bold">
            {assigneeInitial}
          </div>
          <span className="text-[10px] font-bold text-black max-w-[60px] truncate">
            {assigneeLabel.split(' ').pop()}
          </span>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2. COMPONENT: KANBAN COLUMN
// ==========================================
const KanbanColumn = ({ id, title, tasks, color, onOpenDetail, filter, onFilterChange }) => {
  const { setNodeRef } = useSortable({ id, data: { type: 'column' } });

  return (
    <div
      ref={setNodeRef}
      className="flex flex-col bg-brand-gray/50 rounded-2xl p-4 border border-gray-200 flex-1 min-w-[280px]"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${color}`}></div>
          <h3 className="font-bold text-black uppercase tracking-wide text-sm">{title}</h3>
        </div>
        <span className="bg-white text-black border border-gray-200 text-xs font-bold px-2 py-0.5 rounded-md shadow-sm">
          {tasks.length}
        </span>
      </div>

      <Select
        size="small"
        value={filter}
        onChange={onFilterChange}
        className="mb-3 w-full text-xs"
        options={[
          { value: 'priority', label: 'Priority (late → low)' },
          { value: 'newest', label: 'Newest first' },
          { value: 'oldest', label: 'Oldest first' },
        ]}
      />

      <div className="flex-1 overflow-y-auto custom-scrollbar min-h-[150px] pr-1">
        <SortableContext items={tasks.map((t) => t._id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard key={task._id} task={task} onOpenDetail={onOpenDetail} />
          ))}
        </SortableContext>

        {tasks.length === 0 && (
          <div className="h-full w-full border-2 border-dashed border-gray-300 rounded-xl flex items-center justify-center text-gray-400 text-sm font-bold min-h-[100px]">
            Drop here
          </div>
        )}
      </div>
    </div>
  );
};

// ==========================================
// 3. MAIN PAGE: TASK PAGE
// ==========================================
export default function TaskPage() {
  const [tasks, setTasks] = useState([]);
  const [isClient, setIsClient] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [globalSort, setGlobalSort] = useState('newest');
  const [columnFilters, setColumnFilters] = useState({
    todo: 'priority',
    in_progress: 'priority',
    review: 'priority',
    done: 'priority',
  });

  const [selectedTask, setSelectedTask] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [assigneeOptions, setAssigneeOptions] = useState({ users: [], groups: [], departments: [] });

  const [form] = Form.useForm();
  const [editForm] = Form.useForm();

  const currentUser = getCurrentUser();
  const currentUserId = currentUser?._id;
  const currentUserRole = currentUser?.role;

  // ============ FETCH DATA ============
  useEffect(() => {
    setIsClient(true);
    fetchTasks();
    fetchAssigneeOptions();
  }, []);

  const fetchTasks = async () => {
    try {
      const res = await axiosAuth.get('/tasks');
      setTasks(res.data);
    } catch (err) {
      message.error(err.response?.data?.message || 'Failed to load tasks');
    }
  };

  const fetchAssigneeOptions = async () => {
    try {
      const res = await axiosAuth.get('/tasks/assignees/options');
      setAssigneeOptions(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  // ============ DND SENSORS ============
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const columns = [
    { id: 'todo', title: 'To Do', color: 'bg-gray-400' },
    { id: 'in_progress', title: 'In Progress', color: 'bg-blue-500' },
    { id: 'review', title: 'Review', color: 'bg-orange-400' },
    { id: 'done', title: 'Done', color: 'bg-green-500' },
  ];

  const findContainer = (id) => {
    if (columns.some((c) => c.id === id)) return id;
    const task = tasks.find((t) => t._id === id);
    return task ? task.status : null;
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over) return;
    const activeContainer = findContainer(active.id);
    const overContainer = findContainer(over.id);
    if (!activeContainer || !overContainer) return;
    if (activeContainer !== overContainer) {
      message.info('Use the action buttons inside the task to move it through the workflow.');
      return;
    }
    const oldIndex = tasks.findIndex((t) => t._id === active.id);
    const newIndex = tasks.findIndex((t) => t._id === over.id);
    if (oldIndex !== newIndex && newIndex !== -1) {
      setTasks((prev) => arrayMove(prev, oldIndex, newIndex));
    }
  };

  // ============ SEARCH + SORT + FILTER ============
  const filteredSorted = useMemo(() => {
    let list = [...tasks];
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      list = list.filter(
        (t) =>
          (t.title || '').toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q) ||
          (t.createdBy?.fullName || '').toLowerCase().includes(q) ||
          (t.createdBy?.employeeId || '').toLowerCase().includes(q) ||
          (t.assignee?.fullName || '').toLowerCase().includes(q) ||
          (t.assignee?.name || '').toLowerCase().includes(q)
      );
    }
    if (globalSort === 'newest') list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else if (globalSort === 'oldest') list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    return list;
  }, [tasks, searchText, globalSort]);

  const tasksByColumn = (colId) => {
    let list = filteredSorted.filter((t) => t.status === colId);
    const f = columnFilters[colId];
    const priorityRank = { late: 0, high: 1, medium: 2, low: 3 };
    if (f === 'priority') list = [...list].sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
    else if (f === 'newest') list = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else if (f === 'oldest') list = [...list].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    return list;
  };

  // ============ PROGRESS (Chỉ tính task user được giao) ============
  const progress = useMemo(() => {
    if (!currentUserId) return 0;

    const myAssignedTasks = tasks.filter((t) => {
      if (t.assigneeType === 'user') {
        const assigneeId = t.assignee?._id || t.assignee;
        return assigneeId === currentUserId;
      }
      // Với group/department: Nếu user không phải creator thì coi như task được giao cho nhóm mình
      const creatorId = t.createdBy?._id || t.createdBy;
      return creatorId !== currentUserId; 
    });

    if (!myAssignedTasks.length) return 0;
    const weights = { todo: 0.25, in_progress: 0.5, review: 0.75, done: 1 };
    const sum = myAssignedTasks.reduce((acc, t) => acc + (weights[t.status] || 0), 0);
    return Math.round((sum / myAssignedTasks.length) * 100);
  }, [tasks, currentUserId]);

  // ============ CREATE ============
  const openCreate = () => {
    form.resetFields();
    setIsCreateOpen(true);
  };

  const handleCreate = async (values) => {
    try {
      const { title, description, assigneeType, assigneeId, deadline } = values;
      await axiosAuth.post('/tasks', {
        title,
        description,
        assigneeType,
        assigneeId,
        deadline: deadline.toISOString(),
      });
      message.success('Task created!');
      setIsCreateOpen(false);
      fetchTasks();
    } catch (err) {
      message.error(err.response?.data?.message || 'Create failed');
    }
  };

  // Lấy options cho Select assignee (Đã được backend lọc sẵn)
  const getAssigneeSelectOptions = (type) => {
    if (type === 'user') {
      return assigneeOptions.users.map((u) => ({
        value: u._id,
        label: `${u.fullName} (${u.employeeId}) — ${u.role}`,
      }));
    }
    if (type === 'group') {
      return assigneeOptions.groups.map((g) => ({ value: g._id, label: g.name }));
    }
    if (type === 'department') {
      return assigneeOptions.departments.map((d) => ({
        value: d._id,
        label: d.department?.name || d.name,
      }));
    }
    return [];
  };

  // ============ EDIT ============
  const openEdit = (task) => {
    editForm.setFieldsValue({
      title: task.title,
      description: task.description,
      deadline: dayjs(task.deadline),
    });
    setSelectedTask(task);
    setIsEditOpen(true);
  };

  const handleEdit = async (values) => {
    try {
      await axiosAuth.put(`/tasks/${selectedTask._id}`, {
        title: values.title,
        description: values.description,
        deadline: values.deadline.toISOString(),
      });
      message.success('Task updated!');
      setIsEditOpen(false);
      fetchTasks();
    } catch (err) {
      message.error(err.response?.data?.message || 'Update failed');
    }
  };

  // ============ ACCEPT (assignee) ============
  const handleAccept = async (task) => {
    try {
      await axiosAuth.patch(`/tasks/${task._id}/accept`);
      message.success('Task accepted — moved to In Progress');
      setIsDetailOpen(false);
      fetchTasks();
    } catch (err) {
      message.error(err.response?.data?.message || 'Failed to accept task');
    }
  };

  // ============ MOVE TO REVIEW (assignee) ============
  const handleMoveToReview = async (task) => {
    try {
      await axiosAuth.patch(`/tasks/${task._id}/review`);
      message.success('Task moved to Review');
      setIsDetailOpen(false);
      fetchTasks();
    } catch (err) {
      message.error(err.response?.data?.message || 'Failed to move to Review');
    }
  };

  // ============ APPROVE (creator) ============
  const handleApprove = (task) => {
    Modal.confirm({
      title: 'Approve completion?',
      content: 'Are you sure this task is done? This cannot be undone.',
      okText: 'Yes, mark as Done',
      cancelText: 'Cancel',
      okButtonProps: { className: 'bg-black text-brand-mint font-bold' },
      onOk: async () => {
        try {
          await axiosAuth.patch(`/tasks/${task._id}/approve`);
          message.success('Task approved — moved to Done');
          setIsDetailOpen(false);
          fetchTasks();
        } catch (err) {
          message.error(err.response?.data?.message || 'Approve failed');
        }
      },
    });
  };

  // ============ DELETE ============
  const handleDelete = async (task) => {
    try {
      await axiosAuth.delete(`/tasks/${task._id}`);
      message.success('Task deleted');
      setIsDetailOpen(false);
      fetchTasks();
    } catch (err) {
      message.error(err.response?.data?.message || 'Delete failed');
    }
  };

  // ============ DOWNLOAD FILE ============
  const handleDownload = async (doc) => {
    try {
      const res = await axiosAuth.get(`/tasks/documents/${doc._id}/download`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', doc.name);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      message.error('Download failed');
    }
  };

  // ============ PHÂN QUYỀN TRÊN UI ============
  const isAdmin = currentUserRole === 'admin';
  const isCreator = (task) => {
    const creatorId = task.createdBy?._id || task.createdBy;
    return creatorId === currentUserId;
  };
  const isAssigneeUser = (task) => {
    if (task.assigneeType !== 'user') return false;
    const assigneeId = task.assignee?._id || task.assignee;
    return assigneeId === currentUserId;
  };
  const isAssigneeAny = (task) => isAssigneeUser(task) || task.assigneeType !== 'user';

  const canEdit = (task) => (isAdmin || isCreator(task)) && task.status === 'todo';
  const canDelete = (task) =>
    isAdmin || (isCreator(task) && ['todo', 'in_progress', 'review'].includes(task.status));
  const canAccept = (task) => task.status === 'todo' && isAssigneeAny(task);
  const canMoveToReview = (task) => task.status === 'in_progress' && isAssigneeAny(task);
  const canApprove = (task) => task.status === 'review' && (isAdmin || isCreator(task));

  const handleOpenDetail = (task) => {
    setSelectedTask(task);
    setIsDetailOpen(true);
  };

  if (!isClient) return null;

  return (
    <div className="p-6 h-full flex flex-col bg-white overflow-hidden">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 flex-shrink-0 gap-4">
        <div>
          <h1 className="text-2xl font-black text-black mb-1">Project Tasks</h1>
          <p className="text-sm text-gray-500 font-medium">Manage team workflow and deadlines.</p>
        </div>

        <div className="flex flex-wrap gap-3 w-full md:w-auto">
          <Input
            placeholder="Search by title, creator, assignee..."
            prefix={<Search className="w-4 h-4 text-gray-400" />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="w-full md:w-64 rounded-lg h-10"
            allowClear
          />

          <Select
            value={globalSort}
            onChange={setGlobalSort}
            className="w-40 h-10 font-bold"
            size="large"
          >
            <Option value="newest">Sort: Newest</Option>
            <Option value="oldest">Sort: Oldest</Option>
          </Select>

          <button
            onClick={openCreate}
            className="flex items-center gap-2 bg-black text-brand-mint px-5 py-2 rounded-lg font-bold hover:bg-gray-800 transition shadow-md h-10"
          >
            <Plus className="w-5 h-5" /> Add Task
          </button>
        </div>
      </div>

      {/* PROGRESS */}
      <div className="mb-6 bg-brand-gray p-4 rounded-xl border border-gray-200 flex-shrink-0">
        <div className="flex justify-between text-sm mb-2 font-bold">
          <span className="text-black">My Assigned Progress</span>
          <span className="text-black">{progress}%</span>
        </div>
        <div className="w-full bg-gray-300 rounded-full h-2.5">
          <div
            className="bg-brand-mint border border-black h-2.5 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* KANBAN */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden custom-scrollbar">
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
          <div className="flex gap-4 h-full min-w-max pb-4">
            {columns.map((col) => (
              <KanbanColumn
                key={col.id}
                id={col.id}
                title={col.title}
                color={col.color}
                tasks={tasksByColumn(col.id)}
                onOpenDetail={handleOpenDetail}
                filter={columnFilters[col.id]}
                onFilterChange={(v) => setColumnFilters((prev) => ({ ...prev, [col.id]: v }))}
              />
            ))}
          </div>
        </DndContext>
      </div>

      {/* ============ MODAL: CREATE ============ */}
      <Modal
        title={<span className="text-lg font-black text-black">Create New Task</span>}
        open={isCreateOpen}
        onCancel={() => setIsCreateOpen(false)}
        onOk={() => form.submit()}
        okText="Create Task"
        cancelText="Cancel"
        width={640}
        okButtonProps={{ className: 'bg-black text-brand-mint font-bold h-10 border-none' }}
        cancelButtonProps={{ className: 'h-10 font-bold' }}
      >
        <Form form={form} layout="vertical" onFinish={handleCreate} className="mt-4">
          <Form.Item
            name="title"
            label={<span className="font-bold">Title *</span>}
            rules={[{ required: true, message: 'Please enter task title!' }]}
          >
            <Input className="h-10 rounded-lg" placeholder="e.g. Build login page" />
          </Form.Item>

          <Form.Item name="description" label={<span className="font-bold">Description</span>}>
            <TextArea rows={3} className="rounded-lg" placeholder="Task details..." />
          </Form.Item>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="assigneeType"
              label={<span className="font-bold">Assign To Type *</span>}
              rules={[{ required: true, message: 'Please choose type!' }]}
              initialValue="user"
            >
              <Select className="h-10">
                <Option value="user">Individual User</Option>
                <Option value="group">Project Group</Option>
                {/* Employee không được giao cho Department */}
                {currentUserRole !== 'employee' && (
                  <Option value="department">Department (Company)</Option>
                )}
              </Select>
            </Form.Item>

            <Form.Item
              noStyle
              shouldUpdate={(prev, cur) => prev.assigneeType !== cur.assigneeType}
            >
              {({ getFieldValue }) => {
                const type = getFieldValue('assigneeType') || 'user';
                return (
                  <Form.Item
                    name="assigneeId"
                    label={<span className="font-bold">Assignee *</span>}
                    rules={[{ required: true, message: 'Please choose assignee!' }]}
                  >
                    <Select
                      className="h-10"
                      showSearch
                      optionFilterProp="label"
                      placeholder="Select..."
                      options={getAssigneeSelectOptions(type)}
                    />
                  </Form.Item>
                );
              }}
            </Form.Item>
          </div>

          <Form.Item
            name="deadline"
            label={<span className="font-bold">Deadline * (must be in the future)</span>}
            rules={[
              { required: true, message: 'Please choose deadline!' },
              {
                validator: (_, value) =>
                  value && value.isAfter(dayjs())
                    ? Promise.resolve()
                    : Promise.reject(new Error('Deadline must be in the future')),
              },
            ]}
          >
            <DatePicker
              showTime
              className="w-full h-10 rounded-lg"
              disabledDate={(d) => d && d < dayjs().startOf('day')}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ============ MODAL: EDIT ============ */}
      <Modal
        title={<span className="text-lg font-black text-black">Edit Task</span>}
        open={isEditOpen}
        onCancel={() => setIsEditOpen(false)}
        onOk={() => editForm.submit()}
        okText="Save Changes"
        cancelText="Cancel"
        width={640}
        okButtonProps={{ className: 'bg-black text-brand-mint font-bold h-10 border-none' }}
        cancelButtonProps={{ className: 'h-10 font-bold' }}
      >
        <Form form={editForm} layout="vertical" onFinish={handleEdit} className="mt-4">
          <Form.Item
            name="title"
            label={<span className="font-bold">Title *</span>}
            rules={[{ required: true, message: 'Please enter task title!' }]}
          >
            <Input className="h-10 rounded-lg" />
          </Form.Item>

          <Form.Item name="description" label={<span className="font-bold">Description</span>}>
            <TextArea rows={3} className="rounded-lg" />
          </Form.Item>

          <Form.Item
            name="deadline"
            label={<span className="font-bold">Deadline *</span>}
            rules={[
              { required: true, message: 'Please choose deadline!' },
              {
                validator: (_, value) =>
                  value && value.isAfter(dayjs())
                    ? Promise.resolve()
                    : Promise.reject(new Error('Deadline must be in the future')),
              },
            ]}
          >
            <DatePicker showTime className="w-full h-10 rounded-lg" />
          </Form.Item>
        </Form>
      </Modal>

      {/* ============ MODAL: DETAIL ============ */}
      <Modal
        title={<span className="text-lg font-black text-black">Task Details</span>}
        open={isDetailOpen}
        onCancel={() => setIsDetailOpen(false)}
        footer={[
          <Button key="close" onClick={() => setIsDetailOpen(false)} className="font-bold">
            Close
          </Button>,
        ]}
        width={680}
      >
        {selectedTask && (
          <div className="mt-4 space-y-4">
            <div>
              <Tag
                color={
                  selectedTask.priority === 'high' || selectedTask.priority === 'late'
                    ? 'red'
                    : selectedTask.priority === 'medium'
                    ? 'orange'
                    : 'default'
                }
                className="font-bold uppercase mb-2"
              >
                {selectedTask.priority} Priority
              </Tag>
              <Tag color="blue" className="font-bold uppercase mb-2 ml-2">
                {selectedTask.status.replace('_', ' ')}
              </Tag>
              <h2 className="text-xl font-bold text-black leading-tight">{selectedTask.title}</h2>
            </div>

            <p className="text-gray-600 text-sm leading-relaxed bg-brand-gray p-3 rounded-lg border border-gray-100">
              {selectedTask.description || 'No description provided.'}
            </p>

            <div className="grid grid-cols-2 gap-4 text-sm mt-4">
              <div>
                <span className="text-gray-500 font-bold text-xs uppercase block mb-1">Assignee</span>
                <span className="font-bold text-black">
                  {selectedTask.assigneeType === 'user'
                    ? selectedTask.assignee?.fullName || '—'
                    : selectedTask.assignee?.name || '—'}
                </span>
                <span className="text-xs text-gray-400 ml-2">({selectedTask.assigneeType})</span>
              </div>
              <div>
                <span className="text-gray-500 font-bold text-xs uppercase block mb-1">Created By</span>
                <span className="font-bold text-black">{selectedTask.createdBy?.fullName || '—'}</span>
              </div>
              <div>
                <span className="text-gray-500 font-bold text-xs uppercase block mb-1">Department</span>
                <span className="font-bold text-black">{selectedTask.department?.name || '—'}</span>
              </div>
              <div>
                <span className="text-gray-500 font-bold text-xs uppercase block mb-1">Due Date</span>
                <span className="font-bold text-red-600">
                  {dayjs(selectedTask.deadline).format('MMMM D, YYYY HH:mm')}
                </span>
              </div>
            </div>

            {/* ATTACHMENTS */}
            {selectedTask.attachments?.length > 0 && (
              <div>
                <span className="text-gray-500 font-bold text-xs uppercase block mb-2">
                  Attachments ({selectedTask.attachments.length})
                </span>
                <div className="space-y-2">
                  {selectedTask.attachments.map((doc) => (
                    <div
                      key={doc._id}
                      className="flex items-center justify-between bg-brand-gray p-2 rounded-lg border border-gray-200"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-gray-500 flex-shrink-0" />
                        <span className="text-sm font-bold text-black truncate">{doc.name}</span>
                        <span className="text-xs text-gray-500 flex-shrink-0">
                          {doc.size ? `(${(doc.size / 1024).toFixed(1)} KB)` : ''}
                        </span>
                      </div>
                      <Button
                        size="small"
                        icon={<Download className="w-4 h-4" />}
                        onClick={() => handleDownload(doc)}
                        className="font-bold"
                      >
                        Download
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ACTION BUTTONS */}
            <div className="flex flex-wrap gap-2 pt-4 border-t border-gray-200">
              {canAccept(selectedTask) && (
                <Button
                  type="primary"
                  icon={<Check className="w-4 h-4" />}
                  onClick={() => handleAccept(selectedTask)}
                  className="bg-black text-brand-mint font-bold border-none"
                >
                  Accept Task
                </Button>
              )}

              {canMoveToReview(selectedTask) && (
                <Button
                  type="primary"
                  icon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => handleMoveToReview(selectedTask)}
                  className="bg-blue-600 text-white font-bold border-none"
                >
                  Mark as Review
                </Button>
              )}

              {canApprove(selectedTask) && (
                <Button
                  type="primary"
                  icon={<Check className="w-4 h-4" />}
                  onClick={() => handleApprove(selectedTask)}
                  className="bg-green-600 text-white font-bold border-none"
                >
                  Approve & Mark Done
                </Button>
              )}

              {canEdit(selectedTask) && (
                <Button
                  icon={<Edit className="w-4 h-4" />}
                  onClick={() => {
                    setIsDetailOpen(false);
                    openEdit(selectedTask);
                  }}
                  className="font-bold"
                >
                  Edit
                </Button>
              )}

              {canDelete(selectedTask) && (
                <Popconfirm
                  title="Delete this task?"
                  description={
                    isAdmin
                      ? 'All attached files will also be deleted.'
                      : 'The task will be deleted, but files remain in documents.'
                  }
                  onConfirm={() => handleDelete(selectedTask)}
                  okText="Delete"
                  cancelText="Cancel"
                  okButtonProps={{ danger: true, className: 'font-bold' }}
                  cancelButtonProps={{ className: 'font-bold' }}
                >
                  <Button danger icon={<Trash2 className="w-4 h-4" />} className="font-bold">
                    Delete
                  </Button>
                </Popconfirm>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}