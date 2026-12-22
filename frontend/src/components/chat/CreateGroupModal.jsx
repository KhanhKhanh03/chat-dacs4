import { useState, useEffect, useRef } from 'react';
import {
  Modal, Input, Button, Tag, message as antdMessage, Spin,
} from 'antd';
import { Search, Users, X, Check, Upload, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import chatApi from '../../api/chatApi';

const { TextArea } = Input;

// Base URL backend (khớp với axiosClient / SocketContext)
const API_BASE_URL = 'http://localhost:5000';

/**
 * Lấy URL ảnh đại diện của user qua API giải mã.
 * Avatar trong DB là base64 đã mã hóa (cryptoService.encryptFile)
 * → không dùng trực tiếp được, phải gọi API giải mã.
 */
const getUserImageUrl = (userId) => {
  if (!userId) return null;
  return `${API_BASE_URL}/api/users/${userId}/image/avatar`;
};

/**
 * Avatar user dùng trong modal tạo nhóm.
 * - Nếu user không có avatar ('none') → hiển thị chữ cái đầu (không gọi API).
 * - Nếu có avatar → gọi API giải mã; nếu ảnh lỗi → fallback chữ cái đầu.
 */
function UserAvatar({ user, size = 32 }) {
  const [imgError, setImgError] = useState(false);

  const hasAvatar = user?.avatar && user.avatar !== 'none';
  const imageUrl = hasAvatar ? getUserImageUrl(user._id) : null;

  if (imageUrl && !imgError) {
    return (
      <img
        src={imageUrl}
        alt={user?.fullName || 'avatar'}
        loading="lazy"
        onError={() => setImgError(true)}
        className="rounded-full object-cover border border-black bg-white flex-shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className="rounded-full bg-brand-mint flex items-center justify-center font-bold text-xs border border-black flex-shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {user?.fullName?.charAt(0)?.toUpperCase() || '?'}
    </div>
  );
}

/**
 * CreateGroupModal — Modal tạo nhóm dự án
 *
 * Props:
 * - open: boolean
 * - onClose: callback đóng modal
 * - onCreated: callback sau khi tạo thành công (nhận conversation mới)
 */
export default function CreateGroupModal({ open, onClose, onCreated }) {
  const { user: currentUser } = useAuth();

  // ==================== STATE ====================
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [selectedMembers, setSelectedMembers] = useState([]); // array user object
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const avatarInputRef = useRef(null);
  const searchTimeoutRef = useRef(null);

  // Reset khi đóng/mở
  useEffect(() => {
    if (!open) {
      setName('');
      setDescription('');
      setAvatarFile(null);
      setAvatarPreview(null);
      setSelectedMembers([]);
      setSearchKeyword('');
      setSearchResults([]);
      setErrors({});
    }
  }, [open]);

  // Cleanup preview URL
  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  // ==================== SEARCH USER ====================
  useEffect(() => {
    if (!searchKeyword.trim()) {
      setSearchResults([]);
      return;
    }
    clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await chatApi.searchUsers(searchKeyword.trim());
        const users = res?.data?.users || res?.data || [];
        // Loại bỏ chính mình và những người đã chọn
        const selectedIds = selectedMembers.map((u) => u._id);
        setSearchResults(
          users.filter(
            (u) => u._id !== currentUser?._id && !selectedIds.includes(u._id)
          )
        );
      } catch (err) {
        console.error('Lỗi tìm user:', err);
      } finally {
        setSearching(false);
      }
    }, 400);
    return () => clearTimeout(searchTimeoutRef.current);
  }, [searchKeyword, selectedMembers, currentUser]);

  // ==================== HANDLERS ====================
  const handleSelectMember = (user) => {
    setSelectedMembers((prev) => [...prev, user]);
    setSearchKeyword('');
    setSearchResults([]);
    setErrors((e) => ({ ...e, members: undefined }));
  };

  const handleRemoveMember = (userId) => {
    setSelectedMembers((prev) => prev.filter((u) => u._id !== userId));
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      antdMessage.error('Vui lòng chọn file ảnh');
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    e.target.value = '';
  };

  const validate = () => {
    const errs = {};
    if (!name.trim()) errs.name = 'Vui lòng nhập tên nhóm';
    else if (name.trim().length > 100) errs.name = 'Tên nhóm tối đa 100 ký tự';
    if (selectedMembers.length < 2) {
      errs.members = 'Cần ít nhất 2 thành viên khác (tổng cộng 3 người)';
    }
    if (description.length > 500) errs.description = 'Mô tả tối đa 500 ký tự';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSubmitting(true);
    try {
      // 1. Tạo group (không avatar)
      const payload = {
        name: name.trim(),
        description: description.trim(),
        memberIds: selectedMembers.map((u) => u._id),
      };
      const res = await chatApi.createGroup(payload);
      let conversation = res?.data?.conversation || res?.data;

      // 2. Nếu có avatar → upload sau khi tạo group
      if (avatarFile && conversation?._id) {
        try {
          const avatarRes = await chatApi.updateGroupAvatar(
            conversation._id,
            avatarFile
          );
          const newAvatar =
            avatarRes?.data?.avatar || avatarRes?.data?.conversation?.avatar;
          conversation = { ...conversation, avatar: newAvatar };
        } catch (avatarErr) {
          console.error('Lỗi upload avatar:', avatarErr);
          antdMessage.warning('Đã tạo nhóm nhưng upload avatar thất bại');
        }
      }

      antdMessage.success('Tạo nhóm thành công!');
      onCreated?.(conversation);
      onClose?.();
    } catch (err) {
      console.error('Lỗi tạo nhóm:', err);
      antdMessage.error(
        err?.response?.data?.message || 'Tạo nhóm thất bại, vui lòng thử lại'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ==================== RENDER ====================
  return (
    <Modal
      title={<span className="font-bold text-lg">Tạo nhóm dự án</span>}
      open={open}
      onCancel={onClose}
      footer={null}
      width={520}
      destroyOnClose
      closeIcon={<X className="w-5 h-5" />}
      styles={{ body: { paddingTop: 8 } }}
    >
      <div className="space-y-4">
        {/* Avatar + Tên nhóm */}
        <div className="flex items-center gap-4">
          <div className="relative flex-shrink-0">
            <div
              onClick={() => avatarInputRef.current?.click()}
              className="w-16 h-16 rounded-full bg-brand-mint text-black flex items-center justify-center font-bold text-xl border-2 border-black cursor-pointer overflow-hidden hover:opacity-80 transition"
            >
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="avatar"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Users className="w-7 h-7" />
              )}
            </div>
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 bg-black text-brand-mint p-1 rounded-full border-2 border-white"
              title="Chọn ảnh nhóm"
            >
              <Upload className="w-3 h-3" />
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              className="hidden"
            />
          </div>

          <div className="flex-1">
            <label className="text-xs font-bold text-gray-600 mb-1 block">
              Tên nhóm <span className="text-red-500">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors((er) => ({ ...er, name: undefined }));
              }}
              placeholder="VD: Dự án Website Nội bộ"
              maxLength={100}
              status={errors.name ? 'error' : ''}
            />
            {errors.name && (
              <p className="text-xs text-red-500 mt-1">{errors.name}</p>
            )}
          </div>
        </div>

        {/* Mô tả */}
        <div>
          <label className="text-xs font-bold text-gray-600 mb-1 block">
            Mô tả
          </label>
          <TextArea
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setErrors((er) => ({ ...er, description: undefined }));
            }}
            placeholder="Mô tả ngắn về nhóm (không bắt buộc)"
            rows={2}
            maxLength={500}
            showCount
            status={errors.description ? 'error' : ''}
          />
          {errors.description && (
            <p className="text-xs text-red-500 mt-1">{errors.description}</p>
          )}
        </div>

        {/* Thành viên */}
        <div>
          <label className="text-xs font-bold text-gray-600 mb-1 block">
            Thành viên <span className="text-red-500">*</span>{' '}
            <span className="text-gray-400 font-normal">
              (bạn sẽ là quản lý nhóm)
            </span>
          </label>

          {/* Selected members */}
          {selectedMembers.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2 p-2 bg-brand-gray rounded-lg border border-gray-200">
              {selectedMembers.map((u) => (
                <Tag
                  key={u._id}
                  closable
                  onClose={() => handleRemoveMember(u._id)}
                  className="flex items-center gap-1 bg-white border-gray-300 rounded-full px-2 py-1 m-0"
                >
                  <span className="text-xs font-bold">{u.fullName}</span>
                </Tag>
              ))}
            </div>
          )}

          {/* Search user */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-gray-400 w-4 h-4" />
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder="Tìm đồng nghiệp theo tên..."
              className={`w-full pl-9 pr-3 py-2 rounded-lg text-sm outline-none border-2 transition ${
                errors.members
                  ? 'border-red-400'
                  : 'border-gray-200 focus:border-black'
              }`}
            />
            {searching && (
              <Loader2 className="absolute right-3 top-2.5 w-4 h-4 animate-spin text-gray-400" />
            )}
          </div>
          {errors.members && (
            <p className="text-xs text-red-500 mt-1">{errors.members}</p>
          )}

          {/* Search results */}
          {searchKeyword.trim() && (
            <div className="mt-2 max-h-48 overflow-y-auto custom-scrollbar border border-gray-200 rounded-lg bg-white">
              {searching ? (
                <div className="flex justify-center py-4">
                  <Spin size="small" />
                </div>
              ) : searchResults.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-4">
                  Không tìm thấy user nào
                </p>
              ) : (
                searchResults.map((u) => (
                  <div
                    key={u._id}
                    onClick={() => handleSelectMember(u)}
                    className="flex items-center gap-3 p-2 hover:bg-brand-gray cursor-pointer transition"
                  >
                    <UserAvatar user={u} size={32} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-black truncate">
                        {u.fullName}
                      </p>
                      <p className="text-[10px] text-gray-500 truncate">
                        {u.department?.name || u.email || ''}
                      </p>
                    </div>
                    <Check className="w-4 h-4 text-gray-400" />
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
          <Button onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button
            type="primary"
            onClick={handleSubmit}
            loading={submitting}
            disabled={submitting}
            className="bg-black border-black"
          >
            Tạo nhóm
          </Button>
        </div>
      </div>
    </Modal>
  );
}