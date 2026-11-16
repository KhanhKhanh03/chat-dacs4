import { useState, useEffect, useRef } from 'react';
import { Form, Input, Button, Avatar, Card, message, Tag, DatePicker, Select, Spin } from 'antd';
import { 
  Camera, Briefcase, Lock, 
  Edit3, AlignLeft, ShieldCheck, Code2, Save, X 
} from 'lucide-react'; 
import dayjs from 'dayjs';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';

const { Option } = Select;
const { TextArea } = Input;
const API_URL = 'http://localhost:5000/api';

export default function ProfilePage() {
  const { user, updateUser, token } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // States cho phần đổi mật khẩu
  const [pwdLoading, setPwdLoading] = useState(false);
  const [isOldPwdValid, setIsOldPwdValid] = useState(false);
  const [oldPwdError, setOldPwdError] = useState(null);

  const [form] = Form.useForm();
  const [pwdForm] = Form.useForm();

  // Refs để kích hoạt input file
  const coverInputRef = useRef(null);
  const avatarInputRef = useRef(null);

  // State lưu file ảnh tạm thời
  const [avatarFile, setAvatarFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [coverPreview, setCoverPreview] = useState(null);

  // Theo dõi giá trị form mật khẩu để bật/tắt nút
  const newPassword = Form.useWatch('newPassword', pwdForm);
  const confirmPassword = Form.useWatch('confirmPassword', pwdForm);

  // Load dữ liệu user vào form Profile
  useEffect(() => {
    if (user) {
      form.setFieldsValue({
        ...user,
        dob: user.dob ? dayjs(user.dob) : null,
      });
      setAvatarPreview(user.avatar);
      setCoverPreview(user.coverImage);
    }
  }, [user, form]);

  // Hàm kiểm tra mật khẩu cũ (gọi API real-time)
  const checkOldPassword = async (value) => {
    if (!value) {
      setIsOldPwdValid(false);
      setOldPwdError(null);
      return;
    }
    
    try {
      const config = { headers: { 'Authorization': `Bearer ${token}` } };
      await axios.post(`${API_URL}/auth/check-password`, { password: value }, config);
      setIsOldPwdValid(true);
      setOldPwdError(null);
    } catch (err) {
      setIsOldPwdValid(false);
      setOldPwdError('Current password is incorrect!');
    }
  };

  // Hàm xử lý chọn ảnh
  const handleFileChange = (file, type) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      if (type === 'avatar') setAvatarPreview(e.target.result);
      if (type === 'cover') setCoverPreview(e.target.result);
    };
    reader.readAsDataURL(file);
    if (type === 'avatar') setAvatarFile(file);
    if (type === 'cover') setCoverFile(file);
  };

  // Xử lý Lưu thông tin cá nhân
  const handleUpdateProfile = async (values) => {
    try {
      setLoading(true);
      const formData = new FormData();
      
      formData.append('fullName', values.fullName);
      formData.append('email', values.email);
      formData.append('phone', values.phone || '');
      formData.append('address', values.address || '');
      formData.append('bio', values.bio || '');
      formData.append('skills', JSON.stringify(values.skills || []));
      
      if (avatarFile) formData.append('avatar', avatarFile);
      if (coverFile) formData.append('coverImage', coverFile);

      const config = {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
      };

      const res = await axios.put(`${API_URL}/auth/profile`, formData, config);
      
      updateUser(res.data.user); 
      setAvatarPreview(res.data.user.avatar);
      setCoverPreview(res.data.user.coverImage);
      
      message.success('Profile updated successfully!');
      setIsEditing(false);
      setAvatarFile(null);
      setCoverFile(null);
    } catch (err) {
      message.error(err.response?.data?.message || 'Error updating profile');
    } finally {
      setLoading(false);
    }
  };

  // Xử lý Đổi mật khẩu
  const handleChangePassword = async (values) => {
    // Nếu chưa hợp lệ (đề phòng bấm Enter) thì không chạy
    if (!isOldPwdValid || newPassword !== confirmPassword) return;

    try {
      setPwdLoading(true);
      const config = { headers: { 'Authorization': `Bearer ${token}` } };
      
      await axios.put(`${API_URL}/auth/password`, {
        oldPassword: values.oldPassword,
        newPassword: values.newPassword
      }, config);

      message.success('Password changed successfully!');
      pwdForm.resetFields();
      setIsOldPwdValid(false);
    } catch (err) {
      message.error(err.response?.data?.message || 'Error changing password');
    } finally {
      setPwdLoading(false);
    }
  };

  if (!user) return <div className="p-10 text-center"><Spin size="large" /></div>;

  // Điều kiện để bật nút Update Password
  const isPasswordFormValid = 
    isOldPwdValid && 
    newPassword && 
    newPassword.length >= 8 &&
    /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*#?&]{8,}$/.test(newPassword) &&
    newPassword === confirmPassword;

  return (
    <Form 
      form={form} 
      layout="vertical" 
      onFinish={handleUpdateProfile} 
      className="h-full overflow-y-auto bg-brand-gray custom-scrollbar"
    >
      <div className="max-w-6xl mx-auto p-6 pb-20">
        
        {/* ================= HEADER COVER & AVATAR ================= */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden mb-6 relative">
          <div 
            className={`h-56 relative group ${isEditing ? 'cursor-pointer' : ''}`}
            style={coverPreview && coverPreview !== 'none' ? { backgroundImage: `url(${coverPreview})`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: 'linear-gradient(to right, #111827, #1f2937, #000000)' }}
            onClick={() => { if (isEditing) coverInputRef.current.click(); }}
          >
            <input type="file" ref={coverInputRef} style={{ display: 'none' }} accept="image/*" onChange={(e) => handleFileChange(e.target.files[0], 'cover')} />
            {isEditing && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="bg-white/20 backdrop-blur-md text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-sm shadow-lg">
                  <Camera className="w-5 h-5" /> Click to Change Cover
                </div>
              </div>
            )}
          </div>
          
          <div className="px-8 pb-8 relative">
            <div className="flex flex-col md:flex-row md:items-end gap-6 -mt-20">
              
              <div className="relative group w-fit shrink-0">
                <div className={`relative rounded-full ${isEditing ? 'cursor-pointer' : ''}`} onClick={() => { if (isEditing) avatarInputRef.current.click(); }}>
                  <Avatar size={160} src={avatarPreview !== 'none' ? avatarPreview : null} className="border-[6px] border-white shadow-xl bg-gray-200">{user.fullName?.charAt(0)}</Avatar>
                  {isEditing && (
                    <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Camera className="w-8 h-8 text-white" />
                    </div>
                  )}
                </div>
                <input type="file" ref={avatarInputRef} style={{ display: 'none' }} accept="image/*" onChange={(e) => handleFileChange(e.target.files[0], 'avatar')} />
              </div>
              
              <div className="flex-1 mb-2">
                <div className="flex items-center gap-3">
                  <h1 className="text-3xl font-black text-black">{user.fullName}</h1>
                  <Tag color="green" className="bg-brand-mint text-black border-none font-black uppercase px-3 py-1 rounded-full text-[10px] tracking-wider">● {user.status === 'active' ? 'Active' : 'Locked'}</Tag>
                </div>
                <p className="text-gray-600 font-bold text-lg mt-1 flex items-center gap-2"><Briefcase className="w-5 h-5" /> {user.level || 'Employee'} • {user.department?.name || 'N/A'}</p>
              </div>

              <div className="flex gap-3 mb-2">
                {!isEditing ? (
                  <Button onClick={() => setIsEditing(true)} className="bg-black text-brand-mint font-bold border-none rounded-xl h-10 px-6 shadow-md flex items-center gap-2 hover:bg-gray-800"><Edit3 className="w-4 h-4" /> Edit Profile</Button>
                ) : (
                  <>
                    <Button onClick={() => { setIsEditing(false); setAvatarFile(null); setCoverFile(null); setAvatarPreview(user.avatar); setCoverPreview(user.coverImage); }} className="h-10 rounded-xl font-bold px-5 border-2 border-gray-200 text-gray-600 hover:text-black hover:border-black flex items-center gap-2"><X className="w-4 h-4" /> Cancel</Button>
                    <Button htmlType="submit" loading={loading} className="bg-black text-brand-mint font-bold border-none rounded-xl h-10 px-6 shadow-md flex items-center gap-2 hover:bg-gray-800"><Save className="w-4 h-4" /> Save Changes</Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ================= BỐ CỤC 2 CỘT ================= */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* CỘT TRÁI */}
          <div className="lg:col-span-1 space-y-6">
            <Card className="rounded-2xl border-2 border-gray-100 shadow-sm" title={<span className="font-black text-black">Personal Information</span>}>
              <div className="space-y-4 text-sm font-medium">
                <Form.Item label={<span className="font-bold flex items-center gap-1">Full Name <Lock className="w-3 h-3 text-gray-400"/></span>} className="mb-0" name="fullName"><Input disabled className="bg-gray-50 text-gray-500 rounded-lg h-9 border-none font-medium" /></Form.Item>
                <Form.Item label={<span className="font-bold flex items-center gap-1">Employee ID <Lock className="w-3 h-3 text-gray-400"/></span>} className="mb-0"><Input value={user.employeeId} disabled className="bg-gray-50 text-gray-500 rounded-lg h-9 border-none font-medium" /></Form.Item>
                <Form.Item label={<span className="font-bold flex items-center gap-1">Department <Lock className="w-3 h-3 text-gray-400"/></span>} className="mb-0"><Input value={user.department?.name || 'N/A'} disabled className="bg-gray-50 text-gray-500 rounded-lg h-9 border-none font-medium" /></Form.Item>
                <Form.Item label={<span className="font-bold">Email</span>} className="mb-0" name="email"><Input disabled={!isEditing} className="rounded-lg h-9 font-medium" /></Form.Item>
                <Form.Item label={<span className="font-bold">Phone Number</span>} name="phone" className="mb-0"><Input disabled={!isEditing} className="rounded-lg h-9 font-medium" /></Form.Item>
                <Form.Item label={<span className="font-bold">Address</span>} name="address" className="mb-0"><Input disabled={!isEditing} className="rounded-lg h-9 font-medium" /></Form.Item>
                <div className="grid grid-cols-2 gap-2">
                  <Form.Item label={<span className="font-bold text-xs">Birthday</span>} name="dob" className="mb-0"><DatePicker disabled={true} format="DD/MM/YYYY" className="w-full rounded-lg h-9 font-medium" /></Form.Item>
                  <Form.Item label={<span className="font-bold text-xs">Gender</span>} name="gender" className="mb-0"><Select disabled={true} className="w-full h-9"><Option value="Male">Male</Option><Option value="Female">Female</Option><Option value="Other">Other</Option></Select></Form.Item>
                </div>
              </div>
            </Card>

            <Card className="rounded-2xl border-2 border-gray-100 shadow-sm" title={<div className="flex items-center gap-2 font-black text-black"><Code2 className="w-5 h-5"/> Skills & Stack</div>}>
              <Form.Item name="skills" className="mb-0">
                <Select mode="tags" disabled={!isEditing} placeholder="Type a skill and press Enter..." className="w-full" tagRender={(props) => { const { label, closable, onClose } = props; return (<Tag closable={closable && isEditing} onClose={onClose} className={`border-none font-bold px-3 py-1 rounded-md mr-2 mb-2 ${isEditing ? 'bg-brand-mint text-black' : 'bg-brand-gray text-black'}`}>{label}</Tag>); }} open={isEditing ? undefined : false} suffixIcon={isEditing ? undefined : null} />
              </Form.Item>
            </Card>
          </div>

          {/* CỘT PHẢI */}
          <div className="lg:col-span-2 space-y-6">
            
            <Card className="rounded-2xl border-2 border-gray-100 shadow-sm" title={<div className="flex items-center gap-2 font-black text-black"><AlignLeft className="w-5 h-5"/> Professional Bio</div>}>
              <Form.Item name="bio" className="mb-0"><TextArea rows={6} disabled={!isEditing} className={`text-gray-600 text-[15px] leading-relaxed rounded-lg ${!isEditing ? 'bg-transparent border-none p-0 resize-none' : 'bg-white border-gray-300'}`} placeholder="Write something about yourself..." /></Form.Item>
            </Card>

            {/* KHU VỰC ĐỔI MẬT KHẨU */}
            <Card className="rounded-2xl border-2 border-gray-100 shadow-sm" title={<div className="flex items-center gap-2 font-black text-black"><ShieldCheck className="w-5 h-5"/> Security & Password</div>}>
              
              <Form form={pwdForm} layout="vertical" onFinish={handleChangePassword} className="max-w-md">
                
                {/* Mật khẩu cũ - Tự động check khi gõ */}
                <Form.Item 
                  label={<span className="font-bold">Current Password</span>} 
                  name="oldPassword" 
                  validateStatus={oldPwdError ? 'error' : ''}
                  help={oldPwdError}
                  rules={[{ required: true, message: 'Please enter your current password!' }]}
                >
                  <Input.Password 
                    placeholder="Enter current password..." 
                    className="rounded-lg h-10" 
                    onChange={(e) => checkOldPassword(e.target.value)}
                  />
                </Form.Item>
                
                {/* Mật khẩu mới */}
                <Form.Item 
                  label={<span className="font-bold">New Password</span>} 
                  name="newPassword" 
                  rules={[
                    { required: true, message: 'Please enter new password!' },
                    { min: 8, message: 'Password must be at least 8 characters!' },
                    { pattern: /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*#?&]{8,}$/, message: 'Must contain both letters and numbers!' }
                  ]}
                >
                  <Input.Password placeholder="Enter new password..." className="rounded-lg h-10" />
                </Form.Item>
                
                {/* Xác nhận mật khẩu */}
                <Form.Item 
                  label={<span className="font-bold">Confirm New Password</span>} 
                  name="confirmPassword" 
                  dependencies={['newPassword']} 
                  rules={[
                    { required: true, message: 'Please confirm new password!' }, 
                    ({ getFieldValue }) => ({ 
                      validator(_, value) { 
                        if (!value || getFieldValue('newPassword') === value) return Promise.resolve(); 
                        return Promise.reject(new Error('Passwords do not match!')); 
                      } 
                    })
                  ]}
                >
                  <Input.Password placeholder="Confirm new password..." className="rounded-lg h-10" />
                </Form.Item>
                
                {/* Nút Update Password - Tự động Disable nếu chưa đủ điều kiện */}
                <Button 
                  htmlType="submit" 
                  loading={pwdLoading} 
                  disabled={!isPasswordFormValid}
                  className={`h-10 rounded-lg font-bold px-6 border-none transition-all ${
                    isPasswordFormValid 
                      ? 'bg-black text-brand-mint hover:bg-gray-800 cursor-pointer' 
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  }`}
                >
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