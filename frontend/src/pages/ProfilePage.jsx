import { useState } from 'react';
import { Form, Input, Button, Avatar, Card, message, Tooltip, Tag, DatePicker, Select } from 'antd';
import { 
  Camera, Briefcase, Lock, Award, CheckCircle, 
  Edit3, AlignLeft, ShieldCheck, Code2, Save, X
} from 'lucide-react';
import dayjs from 'dayjs';
import { mockCurrentUser } from '../mocks/data';

const { Option } = Select;
const { TextArea } = Input;

const INITIAL_SKILLS = ['ReactJS', 'Node.js', 'MongoDB', 'Tailwind'];

export default function ProfilePage() {
  const [isEditing, setIsEditing] = useState(false);
  const [form] = Form.useForm();
  const [pwdForm] = Form.useForm();

  // Xử lý cập nhật thông tin
  const handleUpdateProfile = (values) => {
    const formattedValues = {
      ...values,
      dob: values.dob ? values.dob.format('DD/MM/YYYY') : null,
    };
    console.log('Dữ liệu cập nhật:', formattedValues);
    message.success('Profile updated successfully!');
    setIsEditing(false);
  };

  // Hủy chỉnh sửa (Reset form về dữ liệu cũ)
  const handleCancelEdit = () => {
    form.resetFields();
    setIsEditing(false);
  };

  // Xử lý đổi mật khẩu
  const handleChangePassword = (values) => {
    console.log('Đổi mật khẩu:', values);
    message.success('Password changed successfully! Other devices have been logged out.');
    pwdForm.resetFields();
  };

  return (
    // Bọc Form ra ngoài cùng để nút Save ở Header có thể submit form
    <Form 
      form={form} 
      layout="vertical" 
      initialValues={{
        ...mockCurrentUser,
        phone: '0123456789',
        dob: dayjs('2002-08-15'),
        gender: 'Male',
        address: '123 Nguyen Van Linh, Da Nang',
        bio: 'Passionate Fullstack Developer with 3 years of experience building scalable web applications. Specialized in ReactJS and Node.js. I thrive in collaborative environments and always eager to learn new technologies to improve team productivity and product quality.',
        skills: INITIAL_SKILLS,
      }} 
      onFinish={handleUpdateProfile} 
      className="h-full overflow-y-auto bg-brand-gray custom-scrollbar"
    >
      <div className="max-w-6xl mx-auto p-6 pb-20">
        
        {/* ================= HEADER COVER & AVATAR ================= */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden mb-6 relative">
          
          <div className="h-48 bg-gradient-to-r from-gray-900 via-gray-800 to-black relative group cursor-pointer">
            <button className="absolute bottom-4 right-4 bg-white/20 backdrop-blur-md text-white p-2.5 rounded-xl opacity-0 group-hover:opacity-100 transition-all hover:bg-white hover:text-black flex items-center gap-2 font-bold text-sm">
              <Camera className="w-5 h-5" /> Change Cover
            </button>
          </div>
          
          <div className="px-8 pb-8 relative">
            <div className="flex flex-col md:flex-row md:items-center gap-6 -mt-16 md:-mt-20">
              
              <div className="relative group w-fit shrink-0">
                <Avatar 
                  size={150} 
                  src={mockCurrentUser.avatar} 
                  className="border-[6px] border-white shadow-xl bg-gray-200" 
                />
                <button className="absolute bottom-2 right-2 bg-black text-brand-mint p-3 rounded-full shadow-lg border-2 border-white opacity-0 group-hover:opacity-100 transition-all hover:scale-110">
                  <Camera className="w-5 h-5" />
                </button>
              </div>
              
              <div className="flex-1 mt-4 md:mt-16 md:pt-4">
                <div className="flex items-center gap-3">
                  <h1 className="text-3xl font-black text-black">{mockCurrentUser.fullName}</h1>
                  <Tag color="green" className="bg-brand-mint text-black border-none font-black uppercase px-3 py-1 rounded-full text-[10px] tracking-wider">
                    ● Active
                  </Tag>
                </div>
                <p className="text-gray-600 font-bold text-lg mt-1 flex items-center gap-2">
                  <Briefcase className="w-5 h-5" /> Senior Developer • {mockCurrentUser.department.name}
                </p>
              </div>

              {/* NÚT HÀNH ĐỘNG (Đã được đưa về đúng vị trí Header) */}
              <div className="mt-2 md:mt-16 md:pt-4 flex gap-3">
                {!isEditing ? (
                  <Button 
                    onClick={() => setIsEditing(true)}
                    className="bg-black text-brand-mint font-bold border-none rounded-xl h-10 px-6 shadow-md flex items-center gap-2 hover:bg-gray-800"
                  >
                    <Edit3 className="w-4 h-4" /> Edit Profile
                  </Button>
                ) : (
                  <>
                    <Button 
                      onClick={handleCancelEdit} 
                      className="h-10 rounded-xl font-bold px-5 border-2 border-gray-200 text-gray-600 hover:text-black hover:border-black flex items-center gap-2"
                    >
                      <X className="w-4 h-4" /> Cancel
                    </Button>
                    <Button 
                      htmlType="submit" 
                      className="bg-black text-brand-mint font-bold border-none rounded-xl h-10 px-6 shadow-md flex items-center gap-2 hover:bg-gray-800 animate-pulse"
                    >
                      <Save className="w-4 h-4" /> Save Changes
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ================= THÔNG TIN CHI TIẾT ================= */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* CỘT TRÁI: FORM THÔNG TIN */}
          <div className="lg:col-span-1 space-y-6">
            <Card className="rounded-2xl border-2 border-gray-100 shadow-sm" title={<span className="font-black text-black">Personal Info</span>}>
              <div className="space-y-4 text-sm font-medium">
                
                <Form.Item label={<span className="font-bold flex items-center gap-1">Full Name <Lock className="w-3 h-3 text-gray-400"/></span>} className="mb-0" name="fullName">
                  <Input disabled className="bg-gray-50 text-gray-500 rounded-lg h-9 border-none font-medium" />
                </Form.Item>

                <Form.Item label={<span className="font-bold flex items-center gap-1">Employee ID <Lock className="w-3 h-3 text-gray-400"/></span>} className="mb-0" name="employeeId">
                  <Input disabled className="bg-gray-50 text-gray-500 rounded-lg h-9 border-none font-medium" />
                </Form.Item>

                <Tooltip title="Contact administrator to change department">
                  <Form.Item label={<span className="font-bold flex items-center gap-1">Department <Lock className="w-3 h-3 text-gray-400"/></span>} className="mb-0">
                    <Input value={mockCurrentUser.department.name} disabled className="bg-gray-50 text-gray-500 rounded-lg h-9 border-none font-medium cursor-not-allowed" />
                  </Form.Item>
                </Tooltip>

                <Form.Item label={<span className="font-bold flex items-center gap-1">Email <Lock className="w-3 h-3 text-gray-400"/></span>} className="mb-0" name="email">
                  <Input disabled className="bg-gray-50 text-gray-500 rounded-lg h-9 border-none font-medium" />
                </Form.Item>

                <Form.Item 
                  label={<span className="font-bold">Phone Number</span>} 
                  name="phone" 
                  className="mb-0"
                  rules={[{ pattern: /^[0-9+ ]*$/, message: 'Invalid phone format!' }]}
                >
                  <Input disabled={!isEditing} className="rounded-lg h-9 font-medium" />
                </Form.Item>

                <Form.Item label={<span className="font-bold">Address</span>} name="address" className="mb-0">
                  <Input disabled={!isEditing} className="rounded-lg h-9 font-medium" />
                </Form.Item>

                <div className="grid grid-cols-2 gap-2">
                  <Form.Item label={<span className="font-bold text-xs">Birthday</span>} name="dob" className="mb-0">
                    <DatePicker disabled={!isEditing} format="DD/MM/YYYY" className="w-full rounded-lg h-9 font-medium" />
                  </Form.Item>
                  <Form.Item label={<span className="font-bold text-xs">Gender</span>} name="gender" className="mb-0">
                    <Select disabled={!isEditing} className="w-full h-9">
                      <Option value="Male">Male</Option>
                      <Option value="Female">Female</Option>
                      <Option value="Other">Other</Option>
                    </Select>
                  </Form.Item>
                </div>
              </div>
            </Card>

            {/* SKILLS & STACK */}
            <Card className="rounded-2xl border-2 border-gray-100 shadow-sm" title={
              <div className="flex items-center gap-2 font-black text-black">
                <Code2 className="w-5 h-5"/> Skills & Stack
              </div>
            }>
              <Form.Item name="skills" className="mb-0">
                <Select 
                  mode="tags"
                  disabled={!isEditing}
                  placeholder="Type a skill and press Enter..."
                  className="w-full"
                  tagRender={(props) => {
                    const { label, closable, onClose } = props;
                    return (
                      <Tag
                        closable={closable && isEditing}
                        onClose={onClose}
                        className={`border-none font-bold px-3 py-1 rounded-md mr-2 mb-2 ${
                          isEditing ? 'bg-brand-mint text-black' : 'bg-brand-gray text-black'
                        }`}
                      >
                        {label}
                      </Tag>
                    );
                  }}
                  open={isEditing ? undefined : false} 
                  suffixIcon={isEditing ? undefined : null}
                />
              </Form.Item>
            </Card>
          </div>

          {/* CỘT PHẢI: STATS, BIO & ĐỔI MẬT KHẨU */}
          <div className="lg:col-span-2 space-y-6">
            
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white border-2 border-gray-100 p-6 rounded-2xl shadow-sm text-center flex flex-col items-center justify-center">
                <CheckCircle className="w-8 h-8 mb-3 text-black"/>
                <div className="text-4xl font-black text-black">12</div>
                <div className="text-xs text-gray-500 font-bold uppercase tracking-wider mt-1">Projects Done</div>
              </div>
              <div className="bg-white border-2 border-gray-100 p-6 rounded-2xl shadow-sm text-center flex flex-col items-center justify-center">
                <Award className="w-8 h-8 mb-3 text-black"/>
                <div className="text-4xl font-black text-black">3 Years</div>
                <div className="text-xs text-gray-500 font-bold uppercase tracking-wider mt-1">Tenure at KoQo</div>
              </div>
            </div>

            <Card className="rounded-2xl border-2 border-gray-100 shadow-sm" title={
              <div className="flex items-center gap-2 font-black text-black">
                <AlignLeft className="w-5 h-5"/> Professional Bio
              </div>
            }>
              <Form.Item name="bio" className="mb-0">
                <TextArea 
                  rows={5} 
                  disabled={!isEditing} 
                  className={`text-gray-600 text-[15px] leading-relaxed rounded-lg ${!isEditing ? 'bg-transparent border-none p-0 resize-none' : 'bg-white border-gray-300'}`}
                  placeholder="Write something about yourself..."
                />
              </Form.Item>
            </Card>

            <Card className="rounded-2xl border-2 border-gray-100 shadow-sm" title={
              <div className="flex items-center gap-2 font-black text-black">
                <ShieldCheck className="w-5 h-5"/> Security & Password
              </div>
            }>
              <Form form={pwdForm} layout="vertical" onFinish={handleChangePassword} className="max-w-md">
                <Form.Item label={<span className="font-bold">Current Password</span>} name="oldPassword" rules={[{ required: true }]}>
                  <Input.Password placeholder="Enter current password..." className="rounded-lg h-10" />
                </Form.Item>
                <Form.Item label={<span className="font-bold">New Password</span>} name="newPassword" rules={[{ required: true }, { min: 8, message: 'Min 8 characters' }]}>
                  <Input.Password placeholder="Enter new password..." className="rounded-lg h-10" />
                </Form.Item>
                <Form.Item label={<span className="font-bold">Confirm New Password</span>} name="confirmPassword" dependencies={['newPassword']} rules={[
                    { required: true }, ({ getFieldValue }) => ({ validator(_, value) { if (!value || getFieldValue('newPassword') === value) return Promise.resolve(); return Promise.reject(new Error('Passwords do not match!')); } })
                  ]}>
                  <Input.Password placeholder="Confirm new password..." className="rounded-lg h-10" />
                </Form.Item>
                <Button htmlType="submit" className="h-10 rounded-lg font-bold bg-black text-brand-mint border-none hover:bg-gray-800 px-6">
                  Update Password
                </Button>
              </Form>
            </Card>
          </div>
        </div>
      </div>
    </Form>
  );
}