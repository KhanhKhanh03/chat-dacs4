// src/mocks/data.js

// ==========================================
// 1. THÔNG TIN USER ĐANG ĐĂNG NHẬP
// ==========================================
export const mockCurrentUser = {
  _id: "u1",
  employeeId: "NV-8892",
  fullName: "Huỳnh Nguyên Khánh",
  email: "khanhhn.24it@vku.udn.vn",
  avatar: "https://i.pravatar.cc/150?u=u1",
  department: { _id: "d1", name: "Khối Công Nghệ" },
  role: "admin",
  status: "active",
  phone: "0123456789",
  dob: "15/08/2002",
  gender: "Male",
  level: "Senior Developer",
  bio: "Passionate Fullstack Developer with 3 years of experience building scalable web applications. Specialized in ReactJS and Node.js.",
  skills: ["ReactJS", "Node.js", "MongoDB", "Tailwind"],
  joinDate: "01/10/2023",
  projectsDone: 12,
  tenure: "3 Years"
};

// ==========================================
// 2. DANH SÁCH NHÂN VIÊN (Cho Admin & Chat)
// ==========================================
export const mockUsers = [
  mockCurrentUser,
  { 
    _id: "u2", 
    employeeId: "NV-8893",
    fullName: "Nguyễn Châu Hương Quỳnh", 
    email: "quynhnch.24it@vku.udn.vn", 
    avatar: "https://i.pravatar.cc/150?u=u2", 
    department: { _id: "d1", name: "Khối Công Nghệ" }, 
    role: "employee", 
    status: "active",
    phone: "0123456789",
    dob: "20/10/2002",
    gender: "Female",
    level: "Frontend Developer",
    bio: "Sáng tạo, tỉ mỉ và luôn hướng tới trải nghiệm người dùng tốt nhất. Có kinh nghiệm làm việc với React và Figma.",
    skills: ["ReactJS", "Figma", "UI/UX", "Tailwind"],
    joinDate: "01/10/2023",
    projectsDone: 8,
    tenure: "2 Years"
  },
  { 
    _id: "u3", 
    employeeId: "NV-8894",
    fullName: "Lê Hoàng Nam", 
    email: "namlh@cyberkey.vn", 
    avatar: "https://i.pravatar.cc/150?u=u3", 
    department: { _id: "d2", name: "Ban Giám Đốc" }, 
    role: "manager", 
    status: "unactive",
    phone: "0912345678",
    dob: "01/01/1990",
    gender: "Male",
    level: "Technical Director",
    bio: "Định hướng chiến lược và phát triển đội ngũ. Hơn 10 năm kinh nghiệm trong ngành công nghệ phần mềm.",
    skills: ["Leadership", "System Architecture", "Node.js"],
    joinDate: "15/05/2018",
    projectsDone: 45,
    tenure: "6 Years"
  },
  { 
    _id: "u4", 
    employeeId: "NV-8895",
    fullName: "Trần Minh Tuấn", 
    email: "tuantm@cyberkey.vn", 
    avatar: "", // Cố tình để trống để test UI hiển thị chữ cái
    department: { _id: "d3", name: "Khối Kinh Doanh" }, 
    role: "employee", 
    status: "locked", 
    phone: "0987654321",
    dob: "12/12/1995",
    gender: "Male",
    level: "Sales Executive",
    bio: "Chuyên viên kinh doanh năng động.",
    skills: ["Negotiation", "CRM"],
    joinDate: "01/01/2024",
    projectsDone: 5,
    tenure: "1 Year"
  }
];

// ==========================================
// 3. DANH SÁCH CUỘC TRÒ CHUYỆN
// ==========================================
export const mockConversations = [
  {
    _id: "c1",
    type: "private", 
    members: [mockCurrentUser, mockUsers[1]], 
    lastMessage: { content: "Mai họp nhóm lúc 9h nhé", senderName: "Quỳnh", createdAt: "2026-11-06T10:30:00Z" },
    unreadCount: 2,
    updatedAt: "2026-11-06T10:30:00Z"
  },
  {
    _id: "c2",
    type: "group", 
    name: "Dự án Chat Nội Bộ",
    department: null, // Nếu có department thì là nhóm phòng ban, null là nhóm dự án
    members: [mockCurrentUser, mockUsers[1], mockUsers[2]],
    lastMessage: { content: "Đã push code lên nhánh mới", senderName: "Khánh", createdAt: "2026-11-06T09:15:00Z" },
    unreadCount: 0,
    updatedAt: "2026-11-06T09:15:00Z"
  },
  {
    _id: "c3",
    type: "private",
    members: [mockCurrentUser, mockUsers[2]], 
    lastMessage: { content: "Tài liệu thiết kế mình gửi rồi nhé", senderName: "Nam", createdAt: "2026-11-05T15:00:00Z" },
    unreadCount: 0,
    updatedAt: "2026-11-05T15:00:00Z"
  }
];

// ==========================================
// 4. DANH SÁCH TIN NHẮN
// ==========================================
export const mockMessages = [
  // Tin nhắn c1
  { _id: "m1", conversationId: "c1", sender: mockUsers[1], content: "Chào Khánh, phần giao diện Chat làm tới đâu rồi?", type: "text", createdAt: "2026-11-06T10:00:00Z", isRead: true },
  { _id: "m2", conversationId: "c1", sender: mockCurrentUser, content: "Mình đang dựng layout, tí nữa xong phần danh sách chat.", type: "text", createdAt: "2026-11-06T10:05:00Z", isRead: true },
  { _id: "m3", conversationId: "c1", sender: mockUsers[1], content: "Ok, nhớ check kỹ phần responsive trên điện thoại nữa nha.", type: "text", createdAt: "2026-11-06T10:10:00Z", isRead: true },
  { _id: "m4", conversationId: "c1", sender: mockCurrentUser, content: "Yên tâm, mình dùng Tailwind nên lo phần đó rồi.", type: "text", createdAt: "2026-11-06T10:15:00Z", isRead: true },
  { _id: "m5", conversationId: "c1", sender: mockUsers[1], content: "Mai họp nhóm lúc 9h nhé", type: "text", createdAt: "2026-11-06T10:30:00Z", isRead: false },
  
  // Tin nhắn c2
  { _id: "m6", conversationId: "c2", sender: mockUsers[2], content: "Mọi người xem qua bản thiết kế mới chưa?", type: "text", createdAt: "2026-11-06T08:00:00Z", isRead: true },
  { _id: "m7", conversationId: "c2", sender: mockUsers[1], content: "Mình xem rồi, màu sắc ổn áp đấy.", type: "text", createdAt: "2026-11-06T08:10:00Z", isRead: true },
  { _id: "m8", conversationId: "c2", sender: mockCurrentUser, content: "Đã push code lên nhánh mới", type: "text", createdAt: "2026-11-06T09:15:00Z", isRead: true }
];

// ==========================================
// 5. DANH SÁCH CÔNG VIỆC (TASKS)
// ==========================================
export const mockTasks = [
  { 
    _id: "t1", 
    title: "Thiết kế giao diện trang Login", 
    description: "Làm form đăng nhập, quên mật khẩu", 
    status: "todo", 
    priority: "high", 
    assignee: mockUsers[1], 
    department: { name: "IT" }, 
    deadline: "2026-11-10T00:00:00Z",
    createdAt: "2026-11-01T00:00:00Z",
    filesCount: 2
  },
  { 
    _id: "t2", 
    title: "Code API đăng nhập JWT", 
    description: "Xử lý authentication backend", 
    status: "in_progress", 
    priority: "high", 
    assignee: mockCurrentUser, 
    department: { name: "IT" }, 
    deadline: "2026-11-12T00:00:00Z",
    createdAt: "2026-11-02T00:00:00Z",
    filesCount: 0
  },
  { 
    _id: "t3", 
    title: "Cài đặt Socket.IO", 
    description: "Xử lý real-time cho chat", 
    status: "review", 
    priority: "medium", 
    assignee: mockCurrentUser, 
    department: { name: "IT" }, 
    deadline: "2026-11-15T00:00:00Z",
    createdAt: "2026-11-03T00:00:00Z",
    filesCount: 1
  },
  { 
    _id: "t4", 
    title: "Viết báo cáo tuần 1", 
    description: "Báo cáo tiến độ cho giảng viên", 
    status: "done", 
    priority: "low", 
    assignee: mockUsers[0], 
    department: { name: "IT" }, 
    deadline: "2026-11-05T00:00:00Z",
    createdAt: "2026-11-01T00:00:00Z",
    filesCount: 3
  },
  { 
    _id: "t5", 
    title: "Thiết kế Database MongoDB", 
    description: "Vẽ sơ đồ quan hệ các bảng", 
    status: "todo", 
    priority: "medium", 
    assignee: mockUsers[2], 
    department: { name: "IT" }, 
    deadline: "2026-11-11T00:00:00Z",
    createdAt: "2026-11-04T00:00:00Z",
    filesCount: 1
  }
];