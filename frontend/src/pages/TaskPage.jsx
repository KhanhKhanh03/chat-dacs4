import { useState, useEffect, useMemo } from 'react';
import { DndContext, closestCorners, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Plus, Calendar, FileText, MoreHorizontal, Layers } from 'lucide-react';
import { Modal, Tag, Button, Select, message } from 'antd';
import dayjs from 'dayjs';
import { mockTasks } from '../mocks/data';

const { Option } = Select;

// ==========================================
// 1. COMPONENT: TASK CARD
// ==========================================
const TaskCard = ({ task, onOpenDetail }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task._id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    // Đổi con trỏ nếu task đã Done
    cursor: task.status === 'done' ? 'not-allowed' : 'grab', 
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`bg-white p-4 rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-shadow mb-3 relative group ${
        isDragging ? 'z-50 ring-2 ring-black' : ''
      }`}
    >
      {/* Nút 3 chấm xem chi tiết */}
      <button 
        onClick={(e) => { 
          e.stopPropagation(); 
          onOpenDetail(task); 
        }}
        className="absolute top-3 right-3 p-1 text-gray-400 hover:text-black hover:bg-brand-gray rounded-md opacity-0 group-hover:opacity-100 transition-all z-10"
      >
        <MoreHorizontal className="w-5 h-5" />
      </button>

      {/* Ưu tiên */}
      <div className="mb-2">
        <span className={`text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider ${
            task.priority === 'high' ? 'bg-red-100 text-red-600'
              : task.priority === 'medium' ? 'bg-orange-100 text-orange-600'
              : 'bg-gray-100 text-gray-600'
          }`}>
          {task.priority}
        </span>
      </div>

      {/* Tên Task */}
      <h4 className="font-bold text-sm text-black mb-3 pr-6 leading-snug line-clamp-2">{task.title}</h4>

      {/* Phòng ban & Số files */}
      <div className="flex items-center gap-3 mb-4 text-[11px] font-semibold text-gray-500">
        <div className="flex items-center gap-1 bg-brand-gray px-2 py-1 rounded-md">
          <Layers className="w-3 h-3" />
          <span className="truncate max-w-[80px]">{task.department.name}</span>
        </div>
        <div className="flex items-center gap-1">
          <FileText className="w-3 h-3" />
          <span>{task.filesCount || 0} files</span>
        </div>
      </div>

      {/* Người nhận & Deadline */}
      <div className="flex justify-between items-center mt-auto pt-3 border-t border-gray-100">
        <div className="flex items-center gap-1.5 text-[11px] text-gray-500 font-bold">
          <Calendar className="w-3.5 h-3.5" />
          <span>{dayjs(task.deadline).format('DD MMM')}</span>
        </div>
        <div className="flex items-center gap-1.5 bg-brand-gray pl-1 pr-2 py-1 rounded-full border border-gray-200">
          {task.assignee?.avatar ? (
            <img src={task.assignee.avatar} className="w-5 h-5 rounded-full border border-black" />
          ) : (
            <div className="w-5 h-5 rounded-full bg-black text-brand-mint flex items-center justify-center text-[9px] font-bold">
              {task.assignee?.fullName.charAt(0)}
            </div>
          )}
          <span className="text-[10px] font-bold text-black max-w-[60px] truncate">
            {task.assignee?.fullName.split(' ').pop()}
          </span>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2. COMPONENT: KANBAN COLUMN (Đã fix lỗi thả)
// ==========================================
const KanbanColumn = ({ id, title, tasks, color, onOpenDetail }) => {
  // Đăng ký cả cột là 1 vùng thả (drop zone)
  const { setNodeRef } = useSortable({ id: id, data: { type: 'column' } }); 

  return (
    <div 
      ref={setNodeRef} // Gắn ref vào đây để nhận diện vùng thả
      className="flex flex-col bg-brand-gray/50 rounded-2xl p-4 border border-gray-200 flex-1 min-w-[280px]"
    >
      {/* Header cột */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${color}`}></div>
          <h3 className="font-bold text-black uppercase tracking-wide text-sm">{title}</h3>
        </div>
        <span className="bg-white text-black border border-gray-200 text-xs font-bold px-2 py-0.5 rounded-md shadow-sm">
          {tasks.length}
        </span>
      </div>

      {/* Vùng chứa Task */}
      <div className="flex-1 overflow-y-auto custom-scrollbar min-h-[150px] pr-1">
        <SortableContext items={tasks.map((t) => t._id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard key={task._id} task={task} onOpenDetail={onOpenDetail} />
          ))}
        </SortableContext>
        
        {/* Vùng đệm hiển thị khi cột trống để dễ thả */}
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
  const [sortBy, setSortBy] = useState('newest'); 
  
  const [selectedTask, setSelectedTask] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    setIsClient(true);
    setTasks(mockTasks); 
  }, []);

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

  // Tìm cột hiện tại của 1 item (dựa vào id của task hoặc id của cột)
  const findContainer = (id) => {
    if (columns.some(col => col.id === id)) return id;
    const task = tasks.find(t => t._id === id);
    return task ? task.status : null;
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;
    
    const activeContainer = findContainer(activeId);
    const overContainer = findContainer(overId);

    if (!activeContainer || !overContainer) return;

    // Lấy thông tin task đang kéo
    const activeTask = tasks.find(t => t._id === activeId);
    if (!activeTask) return;

    // 1. CHẶN DI CHUYỂN TỪ CỘT DONE SANG CỘT KHÁC
    if (activeTask.status === 'done' && overContainer !== 'done') {
      message.warning("Completed tasks cannot be moved to other columns.");
      return;
    }

    // 2. XÁC NHẬN KHI KÉO VÀO CỘT DONE
    if (overContainer === 'done' && activeTask.status !== 'done') {
      Modal.confirm({
        title: 'Confirm Completion',
        content: 'Are you sure you want to mark this task as Done? It cannot be moved back.',
        okText: 'Yes, mark as Done',
        cancelText: 'Cancel',
        okButtonProps: { className: 'bg-black text-brand-mint font-bold' },
        onOk: () => {
          setTasks(prev => prev.map(t => t._id === activeId ? { ...t, status: 'done' } : t));
          message.success('Task marked as Done!');
        },
      });
      return; // Đợi người dùng xác nhận
    }

    // 3. XỬ LÝ KÉO THẢ BÌNH THƯỜNG
    if (activeContainer !== overContainer) {
      // Đổi cột
      setTasks(prev => prev.map(t => t._id === activeId ? { ...t, status: overContainer } : t));
    } else {
      // Đổi vị trí trong cùng 1 cột
      const activeIndex = tasks.findIndex(t => t._id === activeId);
      const overIndex = tasks.findIndex(t => t._id === overId);
      if (activeIndex !== overIndex && overIndex !== -1) {
         setTasks(prev => arrayMove(prev, activeIndex, overIndex));
      }
    }
  };

  // Logic Sắp xếp
  const sortedTasks = useMemo(() => {
    let sorted = [...tasks];
    if (sortBy === 'newest') sorted.sort((a, b) => new Date(b.createdAt || b.deadline) - new Date(a.createdAt || a.deadline));
    else if (sortBy === 'oldest') sorted.sort((a, b) => new Date(a.createdAt || a.deadline) - new Date(b.createdAt || b.deadline));
    else if (sortBy === 'dept') sorted.sort((a, b) => a.department.name.localeCompare(b.department.name));
    return sorted;
  }, [tasks, sortBy]);

  const handleOpenDetail = (task) => {
    setSelectedTask(task);
    setIsModalOpen(true);
  };

  if (!isClient) return null;

  return (
    <div className="p-6 h-full flex flex-col bg-white overflow-hidden">
      
      {/* HEADER PAGE */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 flex-shrink-0 gap-4">
        <div>
          <h1 className="text-2xl font-black text-black mb-1">Project Tasks</h1>
          <p className="text-sm text-gray-500 font-medium">Manage team workflow and deadlines.</p>
        </div>
        
        <div className="flex gap-3 w-full md:w-auto">
          <Select defaultValue="newest" onChange={(value) => setSortBy(value)} className="w-40 h-10 font-bold" size="large">
            <Option value="newest">Sort: Newest</Option>
            <Option value="oldest">Sort: Oldest</Option>
            <Option value="dept">Sort: Department</Option>
          </Select>

          <button className="flex items-center gap-2 bg-black text-brand-mint px-5 py-2 rounded-lg font-bold hover:bg-gray-800 transition shadow-md h-10">
            <Plus className="w-5 h-5" /> Add Task
          </button>
        </div>
      </div>

      {/* THANH TIẾN ĐỘ */}
      <div className="mb-6 bg-brand-gray p-4 rounded-xl border border-gray-200 flex-shrink-0">
        <div className="flex justify-between text-sm mb-2 font-bold">
          <span className="text-black">Overall Progress</span>
          <span className="text-black">
            {tasks.length > 0 ? Math.round((tasks.filter(t => t.status === 'done').length / tasks.length) * 100) : 0}%
          </span>
        </div>
        <div className="w-full bg-gray-300 rounded-full h-2.5">
          <div className="bg-brand-mint border border-black h-2.5 rounded-full transition-all duration-500" style={{ width: `${tasks.length > 0 ? (tasks.filter(t => t.status === 'done').length / tasks.length) * 100 : 0}%` }}></div>
        </div>
      </div>

      {/* BẢNG KANBAN */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden custom-scrollbar">
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
          <div className="flex gap-4 h-full min-w-max pb-4">
            {columns.map((col) => (
              <KanbanColumn
                key={col.id}
                id={col.id}
                title={col.title}
                color={col.color}
                tasks={sortedTasks.filter((task) => task.status === col.id)}
                onOpenDetail={handleOpenDetail}
              />
            ))}
          </div>
        </DndContext>
      </div>

      {/* MODAL CHI TIẾT */}
      <Modal 
        title={<span className="text-lg font-black text-black">Task Details</span>}
        open={isModalOpen} 
        onCancel={() => setIsModalOpen(false)} 
        footer={[<Button key="close" onClick={() => setIsModalOpen(false)} className="font-bold">Close</Button>]}
      >
        {selectedTask && (
          <div className="mt-4 space-y-4">
            <div>
              <Tag color={selectedTask.priority === 'high' ? 'red' : 'orange'} className="font-bold uppercase mb-2">{selectedTask.priority} Priority</Tag>
              <h2 className="text-xl font-bold text-black leading-tight">{selectedTask.title}</h2>
            </div>
            <p className="text-gray-600 text-sm leading-relaxed bg-brand-gray p-3 rounded-lg border border-gray-100">{selectedTask.description || 'No description provided.'}</p>
            <div className="grid grid-cols-2 gap-4 text-sm mt-4">
              <div><span className="text-gray-500 font-bold text-xs uppercase block mb-1">Assignee</span><div className="flex items-center gap-2"><img src={selectedTask.assignee.avatar} className="w-6 h-6 rounded-full border border-black" /><span className="font-bold text-black">{selectedTask.assignee.fullName}</span></div></div>
              <div><span className="text-gray-500 font-bold text-xs uppercase block mb-1">Department</span><span className="font-bold text-black">{selectedTask.department.name}</span></div>
              <div><span className="text-gray-500 font-bold text-xs uppercase block mb-1">Due Date</span><span className="font-bold text-red-600">{dayjs(selectedTask.deadline).format('MMMM D, YYYY')}</span></div>
              <div><span className="text-gray-500 font-bold text-xs uppercase block mb-1">Attachments</span><span className="font-bold text-black">{selectedTask.filesCount || 0} files</span></div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}