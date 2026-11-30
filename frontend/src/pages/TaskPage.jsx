import { useState, useEffect, useMemo, useRef } from 'react';
import { DndContext, closestCorners, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Plus, Calendar, FileText, Layers, Search, Check, Trash2, Edit, Download, Upload, RotateCcw, Clock, X, Send } from 'lucide-react';
import { Modal, Tag, Button, Select, message, Input, DatePicker, Form, Popconfirm, Alert } from 'antd';
import dayjs from 'dayjs';
import axios from 'axios';

const { Option } = Select;
const { TextArea } = Input;

const API = 'http://localhost:5000/api';

const getCurrentUser = () => {
  try {
    const stored = localStorage.getItem('user');
    return stored ? JSON.parse(stored) : null;
  } catch { return null; }
};

const axiosAuth = axios.create({ baseURL: API });
axiosAuth.interceptors.request.use((config) => {
  const user = getCurrentUser();
  if (user?._id) config.headers['x-user-id'] = user._id;
  return config;
});

// ===== TASK CARD =====
const TaskCard = ({ task, onOpenDetail }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task._id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1, cursor: 'pointer' };

  const priorityColor = {
    high: 'bg-red-100 text-red-600',
    medium: 'bg-orange-100 text-orange-600',
    low: 'bg-gray-100 text-gray-600',
    late: 'bg-red-100 text-red-600',
  }[task.priority] || 'bg-gray-100 text-gray-600';

  const assigneeLabel = task.assigneeType === 'user' ? task.assignee?.fullName || 'Unassigned' : task.assignee?.name || 'Unassigned';
  const assigneeInitial = assigneeLabel.charAt(0).toUpperCase();

  const isDoneOnTime = task.status === 'done' && task.doneStatus === 'on_time';
  const isCreatorLateInReview = task.status === 'review' && new Date() > new Date(task.deadline);

  // Hàm lấy URL avatar cho assignee
  const getAssigneeAvatar = (assignee) => {
    if (!assignee) return null;
    // Nếu là user (có employeeId), gọi API giải mã
    if (assignee.employeeId) {
      return `http://localhost:5000/api/users/${assignee._id}/image/avatar`;
    }
    // Nếu là group/department, dùng avatar Base64 trực tiếp (nếu có)
    if (assignee.avatar && assignee.avatar !== 'none') {
      return assignee.avatar;
    }
    return null;
  };

  const avatarUrl = getAssigneeAvatar(task.assignee);

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} onClick={() => onOpenDetail(task)}
      className={`bg-white p-4 rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-shadow mb-3 relative group ${isDragging ? 'z-50 ring-2 ring-black' : ''}`}>
      
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {/* Done đúng hạn -> Hiện DONE, ngược lại hiện Priority */}
        {isDoneOnTime ? (
          <span className="text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider bg-green-100 text-green-700">
            Done
          </span>
        ) : (
          <span className={`text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider ${priorityColor}`}>
            {task.priority}
          </span>
        )}

        {/* Text trạng thái (REVIEW / IN PROGRESS / TODO) — Ẩn nếu Done */}
        {task.status !== 'done' && (
          <span className="text-[10px] font-bold text-gray-400 uppercase">{task.status.replace('_', ' ')}</span>
        )}

        {/* Tags Late */}
        {task.status === 'done' ? (
          <>
            {task.assigneeLateAtCompletion && (
              <span className="text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider bg-red-100 text-red-600">
                Late (Assignee)
              </span>
            )}
            {task.creatorLateAtCompletion && (
              <span className="text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider bg-purple-100 text-purple-700">
                Creator Late
              </span>
            )}
          </>
        ) : (
          <>
            {isCreatorLateInReview && (
               <span className="text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider bg-purple-100 text-purple-700">
                 Late (Creator)
               </span>
            )}
            {task.assigneeLateAtSubmission && (
               <span className="text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider bg-red-100 text-red-600">
                 Late (Assignee)
               </span>
            )}
          </>
        )}
      </div>

      <h4 className="font-bold text-sm text-black mb-3 leading-snug line-clamp-2">{task.title}</h4>
      <div className="flex items-center gap-3 mb-2 text-[11px] font-semibold text-gray-500">
        <div className="flex items-center gap-1 bg-brand-gray px-2 py-1 rounded-md">
          <Layers className="w-3 h-3" /><span className="truncate max-w-[80px]">{assigneeLabel}</span>
        </div>
        <div className="flex items-center gap-1"><FileText className="w-3 h-3" /><span>{task.filesCount || 0} files</span></div>
      </div>
      
      {task.status === 'review' && task.submittedAt && (
        <div className="flex items-center gap-1 text-[10px] font-bold text-gray-400 mb-2">
          <Clock className="w-3 h-3" /><span>Submitted: {dayjs(task.submittedAt).format('DD MMM HH:mm')}</span>
        </div>
      )}
      
      <div className="flex justify-between items-center mt-auto pt-3 border-t border-gray-100">
        <div className="flex items-center gap-1.5 text-[11px] text-gray-500 font-bold">
          <Calendar className="w-3.5 h-3.5" /><span>{dayjs(task.deadline).format('DD MMM')}</span>
        </div>
        {/* AVATAR THẬT CỦA USER */}
        <div className="flex items-center gap-1.5 bg-brand-gray pl-1 pr-2 py-1 rounded-full border border-gray-200">
          {avatarUrl ? (
            <img 
              src={avatarUrl} 
              alt={assigneeInitial} 
              onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
              className="w-5 h-5 rounded-full object-cover border border-gray-300" 
            />
          ) : null}
          <div className={`w-5 h-5 rounded-full bg-black text-brand-mint flex items-center justify-center text-[9px] font-bold ${avatarUrl ? 'hidden' : 'flex'}`}>
            {assigneeInitial}
          </div>
          <span className="text-[10px] font-bold text-black max-w-[60px] truncate">{assigneeLabel.split(' ').pop()}</span>
        </div>
      </div>
    </div>
  );
};

// ===== KANBAN COLUMN =====
const KanbanColumn = ({ id, title, tasks, color, onOpenDetail, filter, onFilterChange }) => {
  const { setNodeRef } = useSortable({ id, data: { type: 'column' } });
  return (
    <div ref={setNodeRef} className="flex flex-col bg-brand-gray/50 rounded-2xl p-4 border border-gray-200 flex-1 min-w-[280px]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${color}`}></div>
          <h3 className="font-bold text-black uppercase tracking-wide text-sm">{title}</h3>
        </div>
        <span className="bg-white text-black border border-gray-200 text-xs font-bold px-2 py-0.5 rounded-md shadow-sm">{tasks.length}</span>
      </div>
      <Select size="small" value={filter} onChange={onFilterChange} className="mb-3 w-full text-xs"
        options={[
          { value: 'priority', label: 'Priority (late → low)' },
          { value: 'newest', label: 'Newest first' },
          { value: 'oldest', label: 'Oldest first' },
        ]}
      />
      <div className="flex-1 overflow-y-auto custom-scrollbar min-h-[150px] pr-1">
        <SortableContext items={tasks.map((t) => t._id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => <TaskCard key={task._id} task={task} onOpenDetail={onOpenDetail} />)}
        </SortableContext>
        {tasks.length === 0 && (
          <div className="h-full w-full border-2 border-dashed border-gray-300 rounded-xl flex items-center justify-center text-gray-400 text-sm font-bold min-h-[100px]">Drop here</div>
        )}
      </div>
    </div>
  );
};

// ===== MAIN PAGE =====
export default function TaskPage() {
  const [tasks, setTasks] = useState([]);
  const [isClient, setIsClient] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [globalSort, setGlobalSort] = useState('newest');
  const [columnFilters, setColumnFilters] = useState({ todo: 'priority', in_progress: 'priority', review: 'priority', done: 'priority' });

  const [selectedTask, setSelectedTask] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const [rejectDeadline, setRejectDeadline] = useState(null);
  const [assigneeOptions, setAssigneeOptions] = useState({ users: [], groups: [], departments: [] });

  // File chờ gửi
  const [pendingFiles, setPendingFiles] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [form] = Form.useForm();
  const [editForm] = Form.useForm();
  const fileInputRef = useRef(null);

  const currentUser = getCurrentUser();
  const currentUserId = currentUser?._id;
  const currentUserRole = currentUser?.role;

  // ===== FETCH =====
  useEffect(() => {
    setIsClient(true);
    fetchTasks();
    fetchAssigneeOptions();
  }, []);

  const fetchTasks = async () => {
    try {
      const res = await axiosAuth.get('/tasks');
      setTasks(res.data);
    } catch (err) { message.error(err.response?.data?.message || 'Failed to load tasks'); }
  };

  const fetchAssigneeOptions = async () => {
    try {
      const res = await axiosAuth.get('/tasks/assignees/options');
      setAssigneeOptions(res.data);
    } catch (err) { console.error(err); }
  };

  // ===== DND =====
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
    if (oldIndex !== newIndex && newIndex !== -1) setTasks((prev) => arrayMove(prev, oldIndex, newIndex));
  };

  // ===== SEARCH + SORT =====
  const filteredSorted = useMemo(() => {
    let list = [...tasks];
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      list = list.filter((t) =>
        (t.title || '').toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q) ||
        (t.createdBy?.fullName || '').toLowerCase().includes(q) || (t.createdBy?.employeeId || '').toLowerCase().includes(q) ||
        (t.assignee?.fullName || '').toLowerCase().includes(q) || (t.assignee?.name || '').toLowerCase().includes(q)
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
    
    if (f === 'priority') {
      list = [...list].sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
    } else if (f === 'newest') {
      if (colId === 'done') {
        list = [...list].sort((a, b) => new Date(b.completedAt || 0) - new Date(a.completedAt || 0));
      } else {
        list = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      }
    } else if (f === 'oldest') {
      if (colId === 'done') {
        list = [...list].sort((a, b) => new Date(a.completedAt || 0) - new Date(b.completedAt || 0));
      } else {
        list = [...list].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      }
    }
    return list;
  };

  // ===== PROGRESS =====
  const progress = useMemo(() => {
    if (!currentUserId) return 0;
    const myAssignedTasks = tasks.filter((t) => {
      if (t.assigneeType === 'user') {
        const assigneeId = t.assignee?._id || t.assignee;
        return assigneeId === currentUserId;
      }
      const creatorId = t.createdBy?._id || t.createdBy;
      return creatorId !== currentUserId;
    });
    if (!myAssignedTasks.length) return 0;
    const weights = { todo: 0.25, in_progress: 0.5, review: 0.75, done: 1 };
    const sum = myAssignedTasks.reduce((acc, t) => acc + (weights[t.status] || 0), 0);
    return Math.round((sum / myAssignedTasks.length) * 100);
  }, [tasks, currentUserId]);

  // ===== CREATE =====
  const openCreate = () => { form.resetFields(); setIsCreateOpen(true); };

  const handleCreate = async (values) => {
    try {
      const { title, description, assigneeType, assigneeId, deadline } = values;
      await axiosAuth.post('/tasks', { title, description, assigneeType, assigneeId, deadline: deadline.toISOString() });
      message.success('Task created!');
      setIsCreateOpen(false);
      fetchTasks();
    } catch (err) { message.error(err.response?.data?.message || 'Create failed'); }
  };

  const getAssigneeSelectOptions = (type) => {
    if (type === 'user') return assigneeOptions.users.map((u) => ({ value: u._id, label: `${u.fullName} (${u.employeeId}) — ${u.role}` }));
    if (type === 'group') return assigneeOptions.groups.map((g) => ({ value: g._id, label: g.name }));
    if (type === 'department') return assigneeOptions.departments.map((d) => ({ value: d._id, label: d.department?.name || d.name }));
    return [];
  };

  // ===== EDIT =====
  const openEdit = (task) => {
    editForm.setFieldsValue({ title: task.title, description: task.description, deadline: dayjs(task.deadline) });
    setSelectedTask(task);
    setIsEditOpen(true);
  };

  const handleEdit = async (values) => {
    try {
      await axiosAuth.put(`/tasks/${selectedTask._id}`, {
        title: values.title, description: values.description, deadline: values.deadline.toISOString(),
      });
      message.success('Task updated!');
      setIsEditOpen(false);
      fetchTasks();
    } catch (err) { message.error(err.response?.data?.message || 'Update failed'); }
  };

  // ===== ACCEPT =====
  const handleAccept = async (task) => {
    try {
      await axiosAuth.patch(`/tasks/${task._id}/accept`);
      message.success('Task accepted — moved to In Progress');
      setIsDetailOpen(false);
      fetchTasks();
    } catch (err) { message.error(err.response?.data?.message || 'Failed to accept task'); }
  };

  // ===== UPLOAD — CHỌN FILE (CHƯA GỬI) =====
  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFilesSelected = (e) => {
    const files = e.target.files;
    if (!files?.length) return;
    const newFiles = Array.from(files).filter(
      (f) => !pendingFiles.some((p) => p.name === f.name && p.size === f.size)
    );
    if (!newFiles.length) {
      message.warning('These files are already in the pending list');
    } else {
      setPendingFiles((prev) => [...prev, ...newFiles]);
    }
    e.target.value = '';
  };

  const handleRemovePendingFile = (index) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // ===== GỬI FILE → UPLOAD + CHUYỂN REVIEW =====
  const handleSubmitFiles = async () => {
    if (!selectedTask || pendingFiles.length === 0) return;
    setIsSubmitting(true);
    const fd = new FormData();
    pendingFiles.forEach((f) => fd.append('files', f));
    try {
      await axiosAuth.post(`/tasks/${selectedTask._id}/upload`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      message.success('Files submitted — task moved to Review');
      setPendingFiles([]);
      setIsDetailOpen(false);
      fetchTasks();
    } catch (err) {
      message.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ===== DELETE ATTACHMENT =====
  const handleDeleteAttachment = async (doc) => {
    if (!selectedTask) return;
    try {
      await axiosAuth.delete(`/tasks/${selectedTask._id}/attachments/${doc._id}`);
      message.success('Attachment deleted');
      const res = await axiosAuth.get('/tasks');
      const updated = res.data.find((t) => t._id === selectedTask._id);
      if (updated) setSelectedTask(updated);
      fetchTasks();
    } catch (err) { message.error(err.response?.data?.message || 'Delete attachment failed'); }
  };

  // ===== APPROVE =====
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
        } catch (err) { message.error(err.response?.data?.message || 'Approve failed'); }
      },
    });
  };

  // ===== REJECT =====
  const openReject = (task) => {
    setSelectedTask(task);
    setRejectDeadline(null);
    setIsRejectOpen(true);
  };

  const handleReject = async (extendDeadline) => {
    if (!selectedTask) return;
    if (extendDeadline && !rejectDeadline) {
      message.warning('Please choose a new deadline or choose "No extension"');
      return;
    }
    try {
      const body = extendDeadline ? { newDeadline: rejectDeadline.toISOString() } : {};
      await axiosAuth.patch(`/tasks/${selectedTask._id}/reject`, body);
      message.success(extendDeadline ? 'Task rejected — deadline extended, moved to In Progress' : 'Task rejected — moved to In Progress');
      setIsRejectOpen(false);
      setIsDetailOpen(false);
      fetchTasks();
    } catch (err) { message.error(err.response?.data?.message || 'Reject failed'); }
  };

  // ===== DELETE TASK =====
  const handleDelete = async (task) => {
    try {
      await axiosAuth.delete(`/tasks/${task._id}`);
      message.success('Task deleted');
      setIsDetailOpen(false);
      fetchTasks();
    } catch (err) { message.error(err.response?.data?.message || 'Delete failed'); }
  };

  // ===== DOWNLOAD =====
  const handleDownload = async (doc) => {
    try {
      const res = await axiosAuth.get(`/tasks/documents/${doc._id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', doc.name);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) { message.error('Download failed'); }
  };

  // ===== PHÂN QUYỀN =====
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
  const canDelete = (task) => {
    if (task.creatorLateApproval) return false;
    return isAdmin || (isCreator(task) && ['todo', 'in_progress', 'review'].includes(task.status));
  };
  const canAccept = (task) => task.status === 'todo' && isAssigneeAny(task);
  const canUpload = (task) => task.status === 'in_progress' && isAssigneeAny(task);
  const canApprove = (task) => task.status === 'review' && (isAdmin || isCreator(task));
  const canReject = (task) => task.status === 'review' && (isAdmin || isCreator(task));
  const canDeleteAttachment = (task) => {
    if (['review', 'done'].includes(task.status)) return false;
    return isAdmin || isCreator(task) || isAssigneeAny(task);
  };

  const handleOpenDetail = (task) => {
    setSelectedTask(task);
    setPendingFiles([]);
    setIsDetailOpen(true);
  };

  const handleCloseDetail = () => {
    setIsDetailOpen(false);
    setPendingFiles([]);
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
          <Input placeholder="Search by title, creator, assignee..." prefix={<Search className="w-4 h-4 text-gray-400" />}
            value={searchText} onChange={(e) => setSearchText(e.target.value)} className="w-full md:w-64 rounded-lg h-10" allowClear />
          <Select value={globalSort} onChange={setGlobalSort} className="w-40 h-10 font-bold" size="large">
            <Option value="newest">Sort: Newest</Option>
            <Option value="oldest">Sort: Oldest</Option>
          </Select>
          <button onClick={openCreate} className="flex items-center gap-2 bg-black text-brand-mint px-5 py-2 rounded-lg font-bold hover:bg-gray-800 transition shadow-md h-10">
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
          <div className="bg-brand-mint border border-black h-2.5 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* KANBAN */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden custom-scrollbar">
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
          <div className="flex gap-4 h-full min-w-max pb-4">
            {columns.map((col) => (
              <KanbanColumn key={col.id} id={col.id} title={col.title} color={col.color}
                tasks={tasksByColumn(col.id)} onOpenDetail={handleOpenDetail}
                filter={columnFilters[col.id]} onFilterChange={(v) => setColumnFilters((prev) => ({ ...prev, [col.id]: v }))} />
            ))}
          </div>
        </DndContext>
      </div>

      {/* ===== MODAL: CREATE ===== */}
      <Modal title={<span className="text-lg font-black text-black">Create New Task</span>} open={isCreateOpen}
        onCancel={() => setIsCreateOpen(false)} onOk={() => form.submit()} okText="Create Task" cancelText="Cancel" width={640}
        okButtonProps={{ className: 'bg-black text-brand-mint font-bold h-10 border-none' }} cancelButtonProps={{ className: 'h-10 font-bold' }}>
        <Form form={form} layout="vertical" onFinish={handleCreate} className="mt-4">
          <Form.Item name="title" label={<span className="font-bold">Title *</span>} rules={[{ required: true, message: 'Please enter task title!' }]}>
            <Input className="h-10 rounded-lg" placeholder="e.g. Build login page" />
          </Form.Item>
          <Form.Item name="description" label={<span className="font-bold">Description</span>}>
            <TextArea rows={3} className="rounded-lg" placeholder="Task details..." />
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="assigneeType" label={<span className="font-bold">Assign To Type *</span>} rules={[{ required: true, message: 'Please choose type!' }]} initialValue="user">
              <Select className="h-10">
                <Option value="user">Individual User</Option>
                <Option value="group">Project Group</Option>
                {currentUserRole !== 'employee' && <Option value="department">Department (Company)</Option>}
              </Select>
            </Form.Item>
            <Form.Item noStyle shouldUpdate={(prev, cur) => prev.assigneeType !== cur.assigneeType}>
              {({ getFieldValue }) => {
                const type = getFieldValue('assigneeType') || 'user';
                return (
                  <Form.Item name="assigneeId" label={<span className="font-bold">Assignee *</span>} rules={[{ required: true, message: 'Please choose assignee!' }]}>
                    <Select className="h-10" showSearch optionFilterProp="label" placeholder="Select..." options={getAssigneeSelectOptions(type)} />
                  </Form.Item>
                );
              }}
            </Form.Item>
          </div>
          <Form.Item name="deadline" label={<span className="font-bold">Deadline * (must be in the future)</span>}
            rules={[
              { required: true, message: 'Please choose deadline!' },
              { validator: (_, value) => value && value.isAfter(dayjs()) ? Promise.resolve() : Promise.reject(new Error('Deadline must be in the future')) },
            ]}>
            <DatePicker showTime className="w-full h-10 rounded-lg" disabledDate={(d) => d && d < dayjs().startOf('day')} />
          </Form.Item>
        </Form>
      </Modal>

      {/* ===== MODAL: EDIT ===== */}
      <Modal title={<span className="text-lg font-black text-black">Edit Task</span>} open={isEditOpen}
        onCancel={() => setIsEditOpen(false)} onOk={() => editForm.submit()} okText="Save Changes" cancelText="Cancel" width={640}
        okButtonProps={{ className: 'bg-black text-brand-mint font-bold h-10 border-none' }} cancelButtonProps={{ className: 'h-10 font-bold' }}>
        <Form form={editForm} layout="vertical" onFinish={handleEdit} className="mt-4">
          <Form.Item name="title" label={<span className="font-bold">Title *</span>} rules={[{ required: true, message: 'Please enter task title!' }]}>
            <Input className="h-10 rounded-lg" />
          </Form.Item>
          <Form.Item name="description" label={<span className="font-bold">Description</span>}>
            <TextArea rows={3} className="rounded-lg" />
          </Form.Item>
          <Form.Item name="deadline" label={<span className="font-bold">Deadline *</span>}
            rules={[
              { required: true, message: 'Please choose deadline!' },
              { validator: (_, value) => value && value.isAfter(dayjs()) ? Promise.resolve() : Promise.reject(new Error('Deadline must be in the future')) },
            ]}>
            <DatePicker showTime className="w-full h-10 rounded-lg" />
          </Form.Item>
        </Form>
      </Modal>

      {/* ===== MODAL: DETAIL ===== */}
      <Modal title={<span className="text-lg font-black text-black">Task Details</span>} open={isDetailOpen}
        onCancel={handleCloseDetail} footer={[<Button key="close" onClick={handleCloseDetail} className="font-bold">Close</Button>]} width={680}>
        {selectedTask && (
          <div className="mt-4 space-y-4">
            
            {/* HIỂN THỊ NHÃN ĐỒNG BỘ VỚI TASK CARD */}
            <div className="flex flex-wrap gap-2 mb-2">
              {selectedTask.status === 'done' && selectedTask.doneStatus === 'on_time' ? (
                <span className="text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider bg-green-100 text-green-700">
                  Done
                </span>
              ) : (
                <span className={`text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider ${
                  selectedTask.priority === 'high' || selectedTask.priority === 'late' ? 'bg-red-100 text-red-600' : 
                  selectedTask.priority === 'medium' ? 'bg-orange-100 text-orange-600' : 
                  'bg-gray-100 text-gray-600'
                }`}>
                  {selectedTask.priority} Priority
                </span>
              )}

              {selectedTask.status !== 'done' && (
                <span className="text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider bg-blue-100 text-blue-700">
                  {selectedTask.status.replace('_', ' ')}
                </span>
              )}

              {selectedTask.status === 'done' ? (
                <>
                  {selectedTask.assigneeLateAtCompletion && (
                    <span className="text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider bg-red-100 text-red-600">
                      Late (Assignee)
                    </span>
                  )}
                  {selectedTask.creatorLateAtCompletion && (
                    <span className="text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider bg-purple-100 text-purple-700">
                      Creator Late
                    </span>
                  )}
                </>
              ) : (
                <>
                  {selectedTask.status === 'review' && new Date() > new Date(selectedTask.deadline) && (
                    <span className="text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider bg-purple-100 text-purple-700">
                      Late (Creator)
                    </span>
                  )}
                  {selectedTask.assigneeLateAtSubmission && (
                    <span className="text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider bg-red-100 text-red-600">
                      Late (Assignee)
                    </span>
                  )}
                </>
              )}
            </div>

            <h2 className="text-xl font-bold text-black leading-tight">{selectedTask.title}</h2>

            <p className="text-gray-600 text-sm leading-relaxed bg-brand-gray p-3 rounded-lg border border-gray-100">
              {selectedTask.description || 'No description provided.'}
            </p>
            <div className="grid grid-cols-2 gap-4 text-sm mt-4">
              <div>
                <span className="text-gray-500 font-bold text-xs uppercase block mb-1">Assignee</span>
                <span className="font-bold text-black">
                  {selectedTask.assigneeType === 'user' ? selectedTask.assignee?.fullName || '—' : selectedTask.assignee?.name || '—'}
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
                <span className="font-bold text-red-600">{dayjs(selectedTask.deadline).format('MMMM D, YYYY HH:mm')}</span>
              </div>
              {selectedTask.submittedAt && (
                <div>
                  <span className="text-gray-500 font-bold text-xs uppercase block mb-1">Submitted At</span>
                  <span className="font-bold text-black">{dayjs(selectedTask.submittedAt).format('MMMM D, YYYY HH:mm')}</span>
                </div>
              )}
              {selectedTask.completedAt && (
                <div>
                  <span className="text-gray-500 font-bold text-xs uppercase block mb-1">Completed At</span>
                  <span className="font-bold text-black">{dayjs(selectedTask.completedAt).format('MMMM D, YYYY HH:mm')}</span>
                </div>
              )}
            </div>

            {/* Thông báo late — hiển thị đầy đủ */}
            {selectedTask.status === 'review' && selectedTask.creatorLateApproval && (
              <Alert type="warning" showIcon message="Creator approved late — assignee is not responsible for the delay." />
            )}
            {selectedTask.status === 'done' && selectedTask.assigneeLateAtCompletion && selectedTask.creatorLateAtCompletion && (
              <Alert type="error" showIcon message="Both assignee and creator were late." />
            )}
            {selectedTask.status === 'done' && selectedTask.assigneeLateAtCompletion && !selectedTask.creatorLateAtCompletion && (
              <Alert type="error" showIcon message="Assignee submitted late." />
            )}
            {selectedTask.status === 'done' && selectedTask.creatorLateAtCompletion && !selectedTask.assigneeLateAtCompletion && (
              <Alert type="warning" showIcon message="Creator approved late — assignee submitted on time." />
            )}

            {/* ATTACHMENTS ĐÃ LƯU */}
            {selectedTask.attachments?.length > 0 && (
              <div>
                <span className="text-gray-500 font-bold text-xs uppercase block mb-2">Attachments ({selectedTask.attachments.length})</span>
                <div className="space-y-2">
                  {selectedTask.attachments.map((doc) => (
                    <div key={doc._id} className="flex items-center justify-between bg-brand-gray p-2 rounded-lg border border-gray-200">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-gray-500 flex-shrink-0" />
                        <span className="text-sm font-bold text-black truncate">{doc.name}</span>
                        <span className="text-xs text-gray-500 flex-shrink-0">{doc.size ? `(${(doc.size / 1024).toFixed(1)} KB)` : ''}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="small" icon={<Download className="w-4 h-4" />} onClick={() => handleDownload(doc)} className="font-bold">Download</Button>
                        {canDeleteAttachment(selectedTask) && (
                          <Popconfirm title="Delete this attachment?" onConfirm={() => handleDeleteAttachment(doc)} okText="Delete" cancelText="Cancel"
                            okButtonProps={{ danger: true }} cancelButtonProps={{ className: 'font-bold' }}>
                            <Button size="small" danger icon={<X className="w-4 h-4" />} className="font-bold">Delete</Button>
                          </Popconfirm>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* FILE CHỜ GỬI */}
            {canUpload(selectedTask) && (
              <div>
                <span className="text-gray-500 font-bold text-xs uppercase block mb-2">
                  Files to Submit ({pendingFiles.length})
                </span>
                {pendingFiles.length > 0 ? (
                  <div className="space-y-2 mb-3">
                    {pendingFiles.map((f, idx) => (
                      <div key={`${f.name}-${idx}`} className="flex items-center justify-between bg-blue-50 p-2 rounded-lg border border-blue-200">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-blue-500 flex-shrink-0" />
                          <span className="text-sm font-bold text-black truncate">{f.name}</span>
                          <span className="text-xs text-gray-500 flex-shrink-0">({(f.size / 1024).toFixed(1)} KB)</span>
                        </div>
                        <Button size="small" danger icon={<X className="w-4 h-4" />} onClick={() => handleRemovePendingFile(idx)} className="font-bold">Remove</Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 italic mb-3">No files selected yet. Click "Choose Files" to add.</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFilesSelected} />
                  <Button icon={<Upload className="w-4 h-4" />} onClick={handleUploadClick} className="font-bold">
                    Choose Files
                  </Button>
                  <Button type="primary" icon={<Send className="w-4 h-4" />} onClick={handleSubmitFiles}
                    disabled={pendingFiles.length === 0 || isSubmitting} loading={isSubmitting}
                    className="bg-blue-600 text-white font-bold border-none">
                    {isSubmitting ? 'Submitting...' : 'Submit Files'}
                  </Button>
                </div>
              </div>
            )}

            {/* ACTION BUTTONS */}
            <div className="flex flex-wrap gap-2 pt-4 border-t border-gray-200">
              {canAccept(selectedTask) && (
                <Button type="primary" icon={<Check className="w-4 h-4" />} onClick={() => handleAccept(selectedTask)}
                  className="bg-black text-brand-mint font-bold border-none">Accept Task</Button>
              )}
              {canReject(selectedTask) && (
                <Button type="primary" icon={<RotateCcw className="w-4 h-4" />} onClick={() => openReject(selectedTask)}
                  className="bg-orange-600 text-white font-bold border-none">Reject & Move Back</Button>
              )}
              {canApprove(selectedTask) && (
                <Button type="primary" icon={<Check className="w-4 h-4" />} onClick={() => handleApprove(selectedTask)}
                  className="bg-green-600 text-white font-bold border-none">Approve & Mark Done</Button>
              )}
              {canEdit(selectedTask) && (
                <Button icon={<Edit className="w-4 h-4" />} onClick={() => { setIsDetailOpen(false); openEdit(selectedTask); }} className="font-bold">Edit</Button>
              )}
              {canDelete(selectedTask) && (
                <Popconfirm title="Delete this task?" description={isAdmin ? 'All attached files will also be deleted.' : 'The task will be deleted, but files remain in documents.'}
                  onConfirm={() => handleDelete(selectedTask)} okText="Delete" cancelText="Cancel"
                  okButtonProps={{ danger: true, className: 'font-bold' }} cancelButtonProps={{ className: 'font-bold' }}>
                  <Button danger icon={<Trash2 className="w-4 h-4" />} className="font-bold">Delete</Button>
                </Popconfirm>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ===== MODAL: REJECT ===== */}
      <Modal title={<span className="text-lg font-black text-black">Reject Task</span>} open={isRejectOpen}
        onCancel={() => setIsRejectOpen(false)} footer={null} width={520}>
        <div className="mt-4 space-y-4">
          <Alert type="warning" showIcon
            message="This task will be moved back to In Progress."
            description="You can optionally extend the deadline for the assignee. If you don't extend and you are late, the system will mark 'Creator Late Approval' instead of blaming the assignee." />
          <div>
            <label className="font-bold text-sm block mb-2">Extend deadline? (optional)</label>
            <DatePicker showTime className="w-full h-10 rounded-lg" value={rejectDeadline} onChange={setRejectDeadline}
              disabledDate={(d) => d && d < dayjs().startOf('day')} placeholder="Choose new deadline or leave empty" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={() => setIsRejectOpen(false)} className="font-bold">Cancel</Button>
            <Button onClick={() => handleReject(false)} className="font-bold">No Extension</Button>
            <Button type="primary" onClick={() => handleReject(true)} className="bg-orange-600 text-white font-bold border-none"
              disabled={!rejectDeadline}>
              Extend & Reject
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}