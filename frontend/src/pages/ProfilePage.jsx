import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Form, Input, Button, Avatar, Card, message, Tag, DatePicker, Select, Spin } from 'antd';
import {
  Camera, Briefcase, Lock, Edit3, AlignLeft, ShieldCheck, Code2, Save, X,
  ArrowLeft, MessageSquare,
} from 'lucide-react';
import dayjs from 'dayjs';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import axiosClient from '../api/axiosClient';

const { Option } = Select;
const { TextArea } = Input;

export default function ProfilePage() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { user: currentUser, updateUser } = useAuth();
  const { isUserOnline } = useSocket();

  const isOwnProfile = !userId || userId === currentUser?._id;

  const [profileUser, setProfileUser] = useState(isOwnProfile ? currentUser : null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);

  const [pwdLoading, setPwdLoading] = useState(false);
  const [isOldPwdValid, setIsOldPwdValid] = useState(false);
  const [oldPwdError, setOldPwdError] = useState(null);

  const [form] = Form.useForm();
  const [pwdForm] = Form.useForm();

  const coverInputRef = useRef(null);
  const avatarInputRef = useRef(null);

  const [avatarFile, setAvatarFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [coverPreview, setCoverPreview] = useState(null);

  const newPassword = Form.useWatch('newPassword', pwdForm);
  const confirmPassword = Form.useWatch('confirmPassword', pwdForm);

  // Hàm lấy URL ảnh qua API giải mã
  const getImageUrl = (id, type) => {
    if (!id) return null;
    return `http://localhost:5000/api/users/${id}/image/${type}`;
  };

  useEffect(() => {
    if (isOwnProfile) {
      if (currentUser) {
        setProfileUser(currentUser);
        form.setFieldsValue({
          ...currentUser,
          dob: currentUser.dob ? dayjs(currentUser.dob) : null,
        });
        setAvatarPreview(currentUser.avatar);
        setCoverPreview(currentUser.coverImage);
      }
      return;
    }

    const fetchProfile = async () => {
      setLoadingProfile(true);
      try {
        const res = await axiosClient.get(`/users/${userId}/profile`);
        const data = res?.data?.user || res?.data;
        setProfileUser(data);
        setAvatarPreview(data.avatar);
        setCoverPreview(data.coverImage);
      } catch (err) {
        message.error('Không thể tải thông tin người dùng');
        navigate(-1);
      } finally {
        setLoadingProfile(false);
      }
    };
    fetchProfile();
  }, [userId, isOwnProfile, currentUser, navigate, form]);

  useEffect(() => {
    if (profileUser) {
      form.setFieldsValue({
        ...profileUser,
        dob: profileUser.dob ? dayjs(profileUser.dob) : null,
      });
    }
  }, [profileUser, form]);

  const checkOldPassword = async (value) => {
    if (!value) {
      setIsOldPwdValid(false);
      setOldPwdError(null);
      return;
    }
    try {
      await axiosClient.post('/auth/check-password', { password: value });
      setIsOldPwdValid(true);
      setOldPwdError(null);
    } catch (err) {
      setIsOldPwdValid(false);
      setOldPwdError('Mật khẩu hiện tại không đúng!');
    }
  };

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

      const res = await axiosClient.put('/auth/profile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      updateUser(res.data.user);
      setProfileUser(res.data.user);
      setAvatarPreview(res.data.user.avatar);
      setCoverPreview(res.data.user.coverImage);
      setAvatarFile(null);
      setCoverFile(null);

      message.success('Cập nhật thông tin thành công!');
      setIsEditing(false);
      window.location.reload(); 
    } catch (err) {
      message.error(err.response?.data?.message || 'Cập nhật thất bại');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (values) => {
    if (!isOldPwdValid || newPassword !== confirmPassword) return;
    try {
      setPwdLoading(true);
      await axiosClient.put('/auth/password', {
        oldPassword: values.oldPassword,
        newPassword: values.newPassword,
      });
      message.success('Đổi mật khẩu thành công!');
      pwdForm.resetFields();
      setIsOldPwdValid(false);
    } catch (err) {
      message.error(err.response?.data?.message || 'Đổi mật khẩu thất bại');
    } finally {
      setPwdLoading(false);
    }
  };

  if (!profileUser && loadingProfile) {
    return <div className="p-10 text-center"><Spin size="large" /></div>;
  }
  if (!profileUser) {
    return <div className="p-10 text-center text-gray-500">Không tìm thấy người dùng</div>;
  }

  const isPasswordFormValid =
    isOwnProfile &&
    isOldPwdValid &&
    newPassword &&
    newPassword.length >= 8 &&
    /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*#?&]{8,}$/.test(newPassword) &&
    newPassword === confirmPassword;

  const online = isUserOnline(profileUser._id);
  
  // Xác định URL ảnh hiển thị (Luôn ưu tiên API nếu không phải là Blob Preview)
  const isAvatarBlob = avatarPreview && avatarPreview.startsWith('blob:');
  const avatarUrl = isAvatarBlob 
    ? avatarPreview 
    : (profileUser._id ? getImageUrl(profileUser._id, 'avatar') : null);

  const isCoverBlob = coverPreview && coverPreview.startsWith('blob:');
  const coverUrl = isCoverBlob 
    ? coverPreview 
    : (profileUser._id ? getImageUrl(profileUser._id, 'cover') : null);

  return (
    <div className="h-full overflow-y-auto bg-brand-gray custom-scrollbar">
      <div className="max-w-6xl mx-auto p-6 pb-20">
        {!isOwnProfile && (
          <button
            onClick={() => navigate(-1)}
            className="mb-4 flex items-center gap-2 text-sm font-bold text-gray-600 hover:text-black transition"
          >
            <ArrowLeft className="w-4 h-4" /> Quay lại
          </button>
        )}

        {/* ================= HEADER COVER & AVATAR ================= */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden mb-6 relative">
          <div
            className={`h-56 relative group ${isEditing && isOwnProfile ? 'cursor-pointer' : ''}`}
            style={
              coverUrl
                ? {
                    backgroundImage: `url(${coverUrl})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }
                : { background: 'linear-gradient(to right, #111827, #1f2937, #000000)' }
            }
            onClick={() => {
              if (isEditing && isOwnProfile) coverInputRef.current.click();
            }}
          >
            <input
              type="file"
              ref={coverInputRef}
              style={{ display: 'none' }}
              accept="image/*"
              onChange={(e) => handleFileChange(e.target.files[0], 'cover')}
            />
            {isEditing && isOwnProfile && (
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
                <div
                  className={`relative rounded-full ${isEditing && isOwnProfile ? 'cursor-pointer' : ''}`}
                  onClick={() => {
                    if (isEditing && isOwnProfile) avatarInputRef.current.click();
                  }}
                >
                  {/* SỬ DỤNG CUSTOM AVATAR */}
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={profileUser.fullName}
                      onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                      className="rounded-full object-cover border-[6px] border-white shadow-xl bg-gray-200"
                      style={{ width: 160, height: 160 }}
                    />
                  ) : null}
                  
                  {/* Fallback Avatar */}
                  <div 
                    className={`rounded-full bg-brand-mint border-[6px] border-white shadow-xl flex items-center justify-center text-black font-bold ${avatarUrl ? 'hidden' : 'flex'}`}
                    style={{ width: 160, height: 160, fontSize: 60 }}
                  >
                    {profileUser.fullName?.charAt(0).toUpperCase()}
                  </div>

                  {!isOwnProfile && (
                    <span
                      className={`absolute bottom-3 right-3 w-6 h-6 rounded-full border-4 border-white ${
                        online ? 'bg-green-500' : 'bg-gray-400'
                      }`}
                    />
                  )}
                  {isEditing && isOwnProfile && (
                    <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Camera className="w-8 h-8 text-white" />
                    </div>
                  )}
                </div>
                <input
                  type="file"
                  ref={avatarInputRef}
                  style={{ display: 'none' }}
                  accept="image/*"
                  onChange={(e) => handleFileChange(e.target.files[0], 'avatar')}
                />
              </div>

              <div className="flex-1 mb-2">
                <div className="flex items-center gap-3">
                  <h1 className="text-3xl font-black text-black">
                    {profileUser.fullName}
                  </h1>
                  <Tag
                    color="green"
                    className="bg-brand-mint text-black border-none font-black uppercase px-3 py-1 rounded-full text-[10px] tracking-wider"
                  >
                    ● {profileUser.status === 'active' ? 'Active' : 'Locked'}
                  </Tag>
                </div>
                <p className="text-gray-600 font-bold text-lg mt-1 flex items-center gap-2">
                  <Briefcase className="w-5 h-5" /> {profileUser.level || 'Employee'} •{' '}
                  {profileUser.department?.name || 'N/A'}
                </p>
              </div>

              <div className="flex gap-3 mb-2">
                {isOwnProfile ? (
                  !isEditing ? (
                    <Button
                      onClick={() => setIsEditing(true)}
                      className="bg-black text-brand-mint font-bold border-none rounded-xl h-10 px-6 shadow-md flex items-center gap-2 hover:bg-gray-800"
                    >
                      <Edit3 className="w-4 h-4" /> Edit Profile
                    </Button>
                  ) : (
                    <>
                      <Button
                        onClick={() => {
                          setIsEditing(false);
                          setAvatarFile(null);
                          setCoverFile(null);
                          setAvatarPreview(profileUser.avatar);
                          setCoverPreview(profileUser.coverImage);
                        }}
                        className="h-10 rounded-xl font-bold px-5 border-2 border-gray-200 text-gray-600 hover:text-black hover:border-black flex items-center gap-2"
                      >
                        <X className="w-4 h-4" /> Cancel
                      </Button>
                      <Button
                        onClick={() => form.submit()} 
                        loading={loading}
                        className="bg-black text-brand-mint font-bold border-none rounded-xl h-10 px-6 shadow-md flex items-center gap-2 hover:bg-gray-800"
                      >
                        <Save className="w-4 h-4" /> Save Changes
                      </Button>
                    </>
                  )
                ) : (
                  <Button
                    onClick={() => navigate('/chat')}
                    className="bg-black text-brand-mint font-bold border-none rounded-xl h-10 px-6 shadow-md flex items-center gap-2 hover:bg-gray-800"
                  >
                    <MessageSquare className="w-4 h-4" /> Nhắn tin
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ================= BỐ CỤC 2 CỘT ================= */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-6">
            <Form form={form} layout="vertical" onFinish={handleUpdateProfile}>
              <Card
                className="rounded-2xl border-2 border-gray-100 shadow-sm mb-6"
                title={<span className="font-black text-black">Personal Information</span>}
              >
                <div className="space-y-4 text-sm font-medium">
                  <Form.Item label={<span className="font-bold flex items-center gap-1">Full Name <Lock className="w-3 h-3 text-gray-400" /></span>} className="mb-0" name="fullName">
                    <Input disabled className="bg-gray-50 text-gray-500 rounded-lg h-9 border-none font-medium" />
                  </Form.Item>
                  <Form.Item label={<span className="font-bold flex items-center gap-1">Employee ID <Lock className="w-3 h-3 text-gray-400" /></span>} className="mb-0">
                    <Input value={profileUser.employeeId} disabled className="bg-gray-50 text-gray-500 rounded-lg h-9 border-none font-medium" />
                  </Form.Item>
                  <Form.Item label={<span className="font-bold flex items-center gap-1">Department <Lock className="w-3 h-3 text-gray-400" /></span>} className="mb-0">
                    <Input value={profileUser.department?.name || 'N/A'} disabled className="bg-gray-50 text-gray-500 rounded-lg h-9 border-none font-medium" />
                  </Form.Item>
                  <Form.Item label={<span className="font-bold">Email</span>} className="mb-0" name="email">
                    <Input disabled={!isEditing || !isOwnProfile} className="rounded-lg h-9 font-medium" />
                  </Form.Item>
                  <Form.Item label={<span className="font-bold">Phone Number</span>} name="phone" className="mb-0">
                    <Input disabled={!isEditing || !isOwnProfile} className="rounded-lg h-9 font-medium" />
                  </Form.Item>
                  <Form.Item label={<span className="font-bold">Address</span>} name="address" className="mb-0">
                    <Input disabled={!isEditing || !isOwnProfile} className="rounded-lg h-9 font-medium" />
                  </Form.Item>
                  <div className="grid grid-cols-2 gap-2">
                    <Form.Item label={<span className="font-bold text-xs">Birthday</span>} name="dob" className="mb-0">
                      <DatePicker disabled={true} format="DD/MM/YYYY" className="w-full rounded-lg h-9 font-medium" />
                    </Form.Item>
                    <Form.Item label={<span className="font-bold text-xs">Gender</span>} name="gender" className="mb-0">
                      <Select disabled={true} className="w-full h-9">
                        <Option value="Male">Male</Option>
                        <Option value="Female">Female</Option>
                        <Option value="Other">Other</Option>
                      </Select>
                    </Form.Item>
                  </div>
                </div>
              </Card>

              <Card
                className="rounded-2xl border-2 border-gray-100 shadow-sm"
                title={<div className="flex items-center gap-2 font-black text-black"><Code2 className="w-5 h-5" /> Skills & Stack</div>}
              >
                <Form.Item name="skills" className="mb-0">
                  <Select
                    mode="tags"
                    disabled={!isEditing || !isOwnProfile}
                    placeholder="Type a skill and press Enter..."
                    className="w-full"
                    tagRender={(props) => {
                      const { label, closable, onClose } = props;
                      return (
                        <Tag
                          closable={closable && isEditing && isOwnProfile}
                          onClose={onClose}
                          className={`border-none font-bold px-3 py-1 rounded-md mr-2 mb-2 ${
                            isEditing && isOwnProfile ? 'bg-brand-mint text-black' : 'bg-brand-gray text-black'
                          }`}
                        >
                          {label}
                        </Tag>
                      );
                    }}
                    open={isEditing && isOwnProfile ? undefined : false}
                    suffix={isEditing && isOwnProfile ? undefined : null}
                  />
                </Form.Item>
              </Card>
            </Form>
          </div>

          <div className="lg:col-span-2 space-y-6">
             <Form form={form} layout="vertical" onFinish={handleUpdateProfile}>
                <Card
                  className="rounded-2xl border-2 border-gray-100 shadow-sm mb-6"
                  title={<div className="flex items-center gap-2 font-black text-black"><AlignLeft className="w-5 h-5" /> Professional Bio</div>}
                >
                  <Form.Item name="bio" className="mb-0">
                    <TextArea
                      rows={6}
                      disabled={!isEditing || !isOwnProfile}
                      className={`text-gray-600 text-[15px] leading-relaxed rounded-lg ${
                        !isEditing || !isOwnProfile ? 'bg-transparent border-none p-0 resize-none' : 'bg-white border-gray-300'
                      }`}
                      placeholder="Write something about yourself..."
                    />
                  </Form.Item>
                </Card>
             </Form>

            {isOwnProfile && (
              <Card
                className="rounded-2xl border-2 border-gray-100 shadow-sm"
                title={<div className="flex items-center gap-2 font-black text-black"><ShieldCheck className="w-5 h-5" /> Security & Password</div>}
              >
                <Form
                  form={pwdForm}
                  layout="vertical"
                  onFinish={handleChangePassword}
                  className="max-w-md"
                >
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

                  <Form.Item
                    label={<span className="font-bold">New Password</span>}
                    name="newPassword"
                    rules={[
                      { required: true, message: 'Please enter new password!' },
                      { min: 8, message: 'Password must be at least 8 characters!' },
                      { pattern: /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*#?&]{8,}$/, message: 'Must contain both letters and numbers!' },
                    ]}
                  >
                    <Input.Password placeholder="Enter new password..." className="rounded-lg h-10" />
                  </Form.Item>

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
                        },
                      }),
                    ]}
                  >
                    <Input.Password placeholder="Confirm new password..." className="rounded-lg h-10" />
                  </Form.Item>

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
            )}
          </div>
        </div>
      </div>
    </div>
  );
}