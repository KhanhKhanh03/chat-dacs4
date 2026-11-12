require('dotenv').config();
const mongoose = require('mongoose');

// ==========================================
// 1. ĐỊNH NGHĨA CÁC SCHEMAS (Mô hình dữ liệu)
// ==========================================
const DepartmentSchema = new mongoose.Schema({
  name: String,
  code: String,
}, { timestamps: true });

const UserSchema = new mongoose.Schema({
  employeeId: String,
  fullName: String,
  email: String,
  password: { type: String, default: '123456' },
  avatar: String,
  phone: String,
  dob: String,
  gender: String,
  address: String,
  level: String,
  role: { type: String, default: 'employee' },
  department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  skills: [String],
  bio: String,
  status: { type: String, default: 'active' },
  tenure: String,
}, { timestamps: true });

const TaskSchema = new mongoose.Schema({
  title: String,
  description: String,
  status: String,
  priority: String,
  assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  filesCount: { type: Number, default: 0 },
  deadline: Date,
}, { timestamps: true });

const ConversationSchema = new mongoose.Schema({
  type: { type: String, enum: ['private', 'group'] },
  name: String,
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
}, { timestamps: true });

const MessageSchema = new mongoose.Schema({
  conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation' },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  content: String,
  type: { type: String, default: 'text' }, // 'text', 'file', 'image'
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
}, { timestamps: true });

const AnnouncementSchema = new mongoose.Schema({
  title: String,
  summary: String,
  content: String,
  type: String, // 'general', 'important', 'urgent', 'event'
  department: String,
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  pinned: Boolean,
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
}, { timestamps: true });

// Khởi tạo Models
const Department = mongoose.model('Department', DepartmentSchema);
const User = mongoose.model('User', UserSchema);
const Task = mongoose.model('Task', TaskSchema);
const Conversation = mongoose.model('Conversation', ConversationSchema);
const Message = mongoose.model('Message', MessageSchema);
const Announcement = mongoose.model('Announcement', AnnouncementSchema);

// ==========================================
// 2. HÀM NẠP DỮ LIỆU CHÍNH
// ==========================================
async function seedData() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Đã kết nối MongoDB Atlas');

    // --- Dọn dẹp dữ liệu cũ ---
    await Promise.all([
      User.deleteMany({}),
      Department.deleteMany({}),
      Task.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
      Announcement.deleteMany({})
    ]);
    console.log('🗑️  Đã dọn dẹp dữ liệu cũ');

    // --- 1. Tạo Phòng Ban ---
    const deptIT = await Department.create({ name: 'Khối Công Nghệ', code: 'IT' });
    const deptHR = await Department.create({ name: 'Phòng Nhân Sự', code: 'HR' });
    const deptDesign = await Department.create({ name: 'Phòng Thiết Kế', code: 'DESIGN' });
    console.log('🏢 Đã tạo Phòng ban');

    // --- 2. Tạo Users ---
    const user1 = await User.create({
      employeeId: 'NV-8892',
      fullName: 'Huỳnh Nguyên Khánh',
      email: 'khanhhn.24it@vku.udn.vn',
      password: await require('bcryptjs').hash("12345678", 10), // Mật khẩu mặc định để test
      avatar: 'https://i.pravatar.cc/150?u=u1',
      phone: '0792425406',
      dob: new Date("2002-08-15"),
      gender: 'Male',
      address: '123 Nguyễn Văn Linh, Đà Nẵng',
      level: 'Senior Developer',
      role: 'admin', // Quyền Admin
      department: deptIT._id,
      skills: ['ReactJS', 'Node.js', 'MongoDB', 'Tailwind'],
      bio: 'Passionate Fullstack Developer with 3 years of experience.',
      tenure: '3 Years',
    });

    const user2 = await User.create({
      employeeId: 'NV-8893',
      fullName: 'Nguyễn Châu Hương Quỳnh',
      email: 'quynhnch.24it@vku.udn.vn',
      password: await require('bcryptjs').hash("12345678", 10),
      avatar: 'https://i.pravatar.cc/150?u=u2',
      phone: '0943337875',
      dob: new Date("2002-08-15"),
      gender: 'Female',
      address: '45 Lê Duẩn, Đà Nẵng',
      level: 'Frontend Developer',
      role: 'employee',
      department: deptIT._id,
      skills: ['ReactJS', 'Figma', 'UI/UX', 'Tailwind'],
      bio: 'Sáng tạo, tỉ mỉ và luôn hướng tới trải nghiệm người dùng tốt nhất.',
      tenure: '2 Years',
    });

    const user3 = await User.create({
      employeeId: 'NV-8894',
      fullName: 'Lê Hoàng Nam',
      email: 'namlh@koqo.tech',
      password: await require('bcryptjs').hash("12345678", 10),
      avatar: 'https://i.pravatar.cc/150?u=u3',
      phone: '0912345678',
      dob: new Date("2002-08-15"),
      gender: 'Male',
      address: '78 Bạch Đằng, Đà Nẵng',
      level: 'Technical Director',
      role: 'manager',
      department: deptHR._id,
      skills: ['Leadership', 'System Architecture', 'Node.js'],
      bio: 'Định hướng chiến lược và phát triển đội ngũ.',
      tenure: '6 Years',
    });
    console.log('👥 Đã tạo Users');

    // --- 3. Tạo Tasks ---
    await Task.create([
      {
        title: 'Thiết kế giao diện trang Login',
        description: 'Làm form đăng nhập, quên mật khẩu',
        status: 'todo',
        priority: 'high',
        assignee: user2._id,
        department: deptIT._id,
        deadline: new Date('2026-11-10'),
        filesCount: 2,
      },
      {
        title: 'Code API đăng nhập JWT',
        description: 'Xử lý authentication backend',
        status: 'in_progress',
        priority: 'high',
        assignee: user1._id,
        department: deptIT._id,
        deadline: new Date('2026-11-12'),
        filesCount: 0,
      },
      {
        title: 'Cài đặt Socket.IO',
        description: 'Xử lý real-time cho chat',
        status: 'review',
        priority: 'medium',
        assignee: user1._id,
        department: deptIT._id,
        deadline: new Date('2026-11-15'),
        filesCount: 1,
      },
      {
        title: 'Viết báo cáo tuần 1',
        description: 'Báo cáo tiến độ cho giảng viên',
        status: 'done',
        priority: 'low',
        assignee: user1._id,
        department: deptIT._id,
        deadline: new Date('2026-11-05'),
        filesCount: 3,
      },
      {
        title: 'Thiết kế Database MongoDB',
        description: 'Vẽ sơ đồ quan hệ các bảng',
        status: 'todo',
        priority: 'medium',
        assignee: user3._id,
        department: deptIT._id,
        deadline: new Date('2026-11-11'),
        filesCount: 1,
      },
    ]);
    console.log('📋 Đã tạo Tasks');

    // --- 4. Tạo Chat (Conversation & Messages) ---
    // Tạo cuộc trò chuyện 1-1 giữa Khánh và Quỳnh
    const conv1 = await Conversation.create({
      type: 'private',
      members: [user1._id, user2._id],
    });

    // Tạo tin nhắn
    const msg1 = await Message.create({
      conversationId: conv1._id,
      senderId: user2._id,
      content: 'Chào Khánh, phần giao diện Chat làm tới đâu rồi?',
      type: 'text',
      readBy: [user2._id],
    });

    const msg2 = await Message.create({
      conversationId: conv1._id,
      senderId: user1._id,
      content: 'Mình đang dựng layout, tí nữa xong phần danh sách chat.',
      type: 'text',
      readBy: [user1._id, user2._id],
    });

    const msg3 = await Message.create({
      conversationId: conv1._id,
      senderId: user2._id,
      content: 'Ok, nhớ check kỹ phần responsive trên điện thoại nữa nha.',
      type: 'text',
      readBy: [user2._id],
    });

    // Cập nhật tin nhắn cuối cùng cho conversation
    conv1.lastMessage = msg3._id;
    await conv1.save();

    // Tạo nhóm chat dự án
    const conv2 = await Conversation.create({
      type: 'group',
      name: 'Dự án Chat Nội Bộ',
      members: [user1._id, user2._id, user3._id],
    });

    const msgGroup = await Message.create({
      conversationId: conv2._id,
      senderId: user1._id,
      content: 'Mọi người đã cài đặt xong môi trường chưa?',
      type: 'text',
      readBy: [user1._id],
    });
    
    conv2.lastMessage = msgGroup._id;
    await conv2.save();
    console.log('💬 Đã tạo Cuộc trò chuyện và Tin nhắn');

    // --- 5. Tạo Announcements (Thông báo) ---
    await Announcement.create([
      {
        title: 'Nâng cấp bảo mật danh tính Zero-Trust',
        summary: 'Hệ thống yêu cầu toàn bộ nhân viên cập nhật xác thực đa yếu tố MFA trước thời hạn quy định.',
        content: 'Kính gửi toàn thể nhân viên, nhằm nâng cao tính bảo mật cho hệ thống nội bộ, công ty sẽ triển khai nâng cấp hệ thống xác thực...',
        type: 'important',
        department: 'All Departments',
        author: user1._id,
        pinned: true,
        readBy: [],
      },
      {
        title: 'Workshop: UI/UX Design',
        summary: 'Mời các thành viên tham gia buổi workshop chia sẻ kiến thức và kinh nghiệm về thiết kế giao diện.',
        content: 'Chào các bạn, Phòng Design tổ chức workshop với chủ đề UI/UX Design...',
        type: 'event',
        department: 'Design',
        author: user2._id,
        pinned: false,
        readBy: [user1._id],
      }
    ]);
    console.log('📢 Đã tạo Announcements');

    console.log('🎉 ĐÃ NẠP TOÀN BỘ DỮ LIỆU MẪU THÀNH CÔNG!');
    process.exit(0);
  } catch (error) {
    console.error('❌ LỖI:', error.message);
    process.exit(1);
  }
}

// Chạy hàm
seedData();