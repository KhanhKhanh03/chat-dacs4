import { useState, useEffect, useRef } from 'react';
import { Card, Button, Input, Tag, Modal, Empty, message, Progress, Select, Dropdown, Form , Upload as AntUpload} from 'antd';
import {
  Folder, FileText, FileImage, FileSpreadsheet, File, Upload, Search,
  MoreVertical, Download, Eye, Users, FolderOpen, Plus, Share2,
  LockKeyhole, X, CloudUpload, Trash2, Star, Edit, Grid, List, RotateCcw, History,UserPlus 
} from 'lucide-react';
import dayjs from 'dayjs';
import { documentApi } from '../api/documentApi';
import { useAuth } from '../contexts/AuthContext';
import axiosClient from '../api/axiosClient';
import { Popconfirm } from 'antd'; 
const getFileInfo = (type) => {
  const config = {
    pdf: { icon: FileText, color: 'text-red-500', bg: 'bg-red-50', label: 'PDF' },
    doc: { icon: FileText, color: 'text-blue-600', bg: 'bg-blue-50', label: 'DOC' },
    img: { icon: FileImage, color: 'text-purple-600', bg: 'bg-purple-50', label: 'IMAGE' },
    excel: { icon: FileSpreadsheet, color: 'text-green-600', bg: 'bg-green-50', label: 'EXCEL' },
    other: { icon: File, color: 'text-gray-500', bg: 'bg-gray-100', label: 'FILE' },
  };
  return config[type] || config.other;
};
const formatFileSize = (size) => {
  const bytes = Number(size);
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};
export default function DocumentPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('my'); // my, shared, department, starred, trash
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Bộ lọc & Sắp xếp & View
  const [searchText, setSearchText] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('grid'); // grid | list

  // Modals & States
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewFile, setPreviewFile] = useState(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [fileList, setFileList] = useState([]);
  const [uploadForm] = Form.useForm();
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState('');
    const [isShareOpen, setIsShareOpen] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const fileInputRef = useRef(null);
  const [messageApi, contextHolder] = message.useMessage();

  // Fetch dữ liệu
  const fetchFiles = async () => {
    try {
      setLoading(true);
      const res = await documentApi.getAll({
        scope: activeTab,
        search: searchText,
        sort: sortBy,
        trash: activeTab === 'trash'
      });
      setFiles(res.data);
    } catch (error) {
      messageApi.error('Failed to load documents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchFiles(); }, [activeTab, searchText, sortBy]);
    
  // Hàm mở Modal Share và lấy danh sách nhân viên thật
    // Hàm mở Modal Share và lấy danh sách nhân viên thật
  const openShareModal = async () => {
    setIsShareOpen(true);
    try {
      // Đổi thành API dành cho mọi nhân viên
      const res = await axiosClient.get('/users/basic-list'); // <-- Đã sửa
      
      // Lọc bỏ tài khoản đang đăng nhập ra khỏi danh sách (không tự share cho chính mình)
      const filteredUsers = res.data.filter(u => u._id !== user?._id);
      setUsersList(filteredUsers);
      
    } catch (error) {
      messageApi.error('Failed to load employees list');
    }
  };
  // Upload
    // Hàm kiểm tra trùng tên trước khi up
  const handleUpload = async (values) => {
    if (fileList.length === 0) return messageApi.warning('Please select a file to upload');
    
    const currentFileName = fileList[0].name;
    const targetFolder = values.folder || 'General';
    
    // Kiểm tra xem file này đã tồn tại trong state hiện tại chưa
    const isExisted = files.some(f => f.name === currentFileName && (f.folder || 'General') === targetFolder);

    if (isExisted) {
      // Nếu trùng, hiện Popup xác nhận
      Modal.confirm({
        title: 'File Already Exists',
        content: `File "${currentFileName}" already exists in the "${targetFolder}" folder. Would you like to upload a new version? The previous version will be kept.`,
        okText: 'Yes, create new version',
        cancelText: 'Cancel',
        okButtonProps: { className: 'bg-[#285C43] text-white' },
        onOk: async () => {
          await processUpload(values);
        }
      });
    } else {
      // Nếu không trùng, up luôn
      await processUpload(values);
    }
  };

  // Hàm thực hiện gọi API Upload (tách từ hàm cũ ra)
  const processUpload = async (values) => {
    const formData = new FormData();
    formData.append('file', fileList[0].originFileObj);
    formData.append('scope', activeTab === 'starred' || activeTab === 'trash' ? 'my' : activeTab);
    formData.append('folder', values.folder || 'General');

    try {
      await documentApi.upload(formData);
      messageApi.success('File uploaded successfully');
      setIsUploadOpen(false);
      setFileList([]);
      uploadForm.resetFields();
      fetchFiles();
    } catch (error) {
      messageApi.error('Upload failed');
    }
  };

  // Star / Trash / Delete
  const handleToggleStar = async (e, id) => {
    e.stopPropagation();
    try {
      const res = await documentApi.toggleStar(id);
      setFiles(prev => prev.map(f => f._id === id ? { ...f, starredBy: res.data.starredBy } : f));
    } catch (error) {}
  };

  const handleTrash = async (e, id) => {
    e.stopPropagation();
    try {
      await documentApi.toggleTrash(id);
      messageApi.success(activeTab === 'trash' ? 'File restored' : 'Moved to trash');
      fetchFiles();
    } catch (error) {}
  };

    const handleDeletePermanent = async (e, id) => {
    if (e) e.stopPropagation();
    try {
      await documentApi.deletePermanent(id);
      messageApi.success('Deleted permanently');
      fetchFiles();
    } catch (error) {
      messageApi.error('Delete failed');
    }
  };

  // Rename
  const handleRename = async () => {
    try {
      await documentApi.rename(selectedFile._id, renameValue);
      messageApi.success('File renamed');
      setIsRenameOpen(false);
      setSelectedFile(null);
      fetchFiles();
    } catch (error) {}
  };
    // Hàm xử lý khi bấm nút "Share Now" trên Modal
  const handleShare = async () => {
    if (selectedUsers.length === 0) {
      return messageApi.warning('Please select at least one person');
    }
    
    try {
      // Gọi API gửi danh sách ID người dùng được chọn lên Backend
      await documentApi.shareDocument(selectedFile._id, selectedUsers);
      
      messageApi.success('Document shared successfully!');
      setIsShareOpen(false); // Đóng modal
      setSelectedUsers([]);  // Reset lại danh sách đã chọn
    } catch (error) {
      messageApi.error('Share failed');
    }
  };
    // Hàm ép trình duyệt tải file xuống thay vì mở tab
    const handleDownload = async (file, fileName) => {
    try {
      messageApi.open({ key: 'download', type: 'loading', content: 'Downloading...' });
      let downloadUrl = '';

      // 1. Nếu file lưu dạng Base64
      if (file.data) {
        const arr = file.data.split(',');
        const mime = arr[0].match(/:(.*?);/)[1];
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const blob = new Blob([u8arr], { type: mime });
        downloadUrl = window.URL.createObjectURL(blob);
      } 
      // 2. Nếu file lưu dạng URL (tương thích file cũ)
      else if (file.url) {
        const response = await fetch(`http://localhost:5000${file.url}`);
        const blob = await response.blob();
        downloadUrl = window.URL.createObjectURL(blob);
      } else {
        throw new Error('No data');
      }

      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = fileName; 
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
      
      messageApi.success({ content: 'Download started!', key: 'download' });
    } catch (error) {
      messageApi.error({ content: 'Download failed', key: 'download' });
    }
  };
    // Tính dung lượng Storage (Đổi từ bytes sang MB)
  const totalStorageMB = files.reduce((acc, file) => acc + (Number(file.size) || 0), 0) / (1024 * 1024);
  const storageQuotaMB = 1000; // 1GB limit
  const storagePercent = Math.min((totalStorageMB / storageQuotaMB) * 100, 100);

  const SIDEBAR_ITEMS = [
    { key: 'my', label: 'My Documents', icon: LockKeyhole },
    { key: 'shared', label: 'Shared Documents', icon: Share2 },
    { key: 'department', label: 'Department', icon: Users },
    { key: 'starred', label: 'Starred', icon: Star },
    { key: 'trash', label: 'Trash', icon: Trash2 },
  ];
  const activeTabTitle = SIDEBAR_ITEMS.find(item => item.key === activeTab)?.label || 'Documents';

  return (
    <div className="h-full min-h-0 w-full overflow-hidden bg-[#F5F7F6] flex">
      {contextHolder}
      
      {/* ================= SIDEBAR ================= */}
      <div className="w-64 bg-white border-r border-[#E5EAE6] flex flex-col hidden md:flex shrink-0">
        <div className="px-6 py-5 border-b border-[#EDF1EE]">
          <h2 className="text-lg font-bold tracking-tight text-[#20352A] flex items-center gap-2"><FolderOpen size={24} className="text-[#397653]"/> Documents</h2>
        </div>
        
        <div className="p-3 space-y-1 flex-1">
          {SIDEBAR_ITEMS.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.key;
            return (
              <button 
                key={item.key} onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition ${isActive ? 'bg-[#EAF2EC] text-[#285C43]' : 'text-[#66736B] hover:bg-[#F5F8F6] hover:text-[#26372D]'}`}
              >
                <Icon size={18} className={isActive ? 'text-[#397653]' : ''}/> {item.label}
              </button>
            );
          })}
        </div>

        {/* Storage Quota */}
        <div className="p-5 border-t border-[#EDF1EE] bg-[#F7F9F7] m-4 rounded-xl">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-bold text-gray-600">Storage</span>
            <span className="text-xs font-bold text-[#20352A]">{totalStorageMB.toFixed(1)} MB / 1 GB</span>
          </div>
          <Progress percent={storagePercent} showInfo={false} strokeColor="#397653" trailColor="#e5e7eb" />
        </div>
      </div>

      {/* ================= MAIN CONTENT ================= */}
      <div className="flex-1 h-full overflow-y-auto custom-scrollbar px-5 py-6 lg:px-8 lg:py-7">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-[27px] leading-tight font-bold tracking-tight text-[#20352A]">{activeTabTitle}</h1>
            <p className="text-[#758078] text-sm mt-2">Manage your files and folders securely.</p>
          </div>
          {activeTab !== 'trash' && (
            <Button onClick={() => setIsUploadOpen(true)} className="h-10 rounded-lg bg-[#285C43] text-white font-semibold border-none px-5 shadow-none hover:!bg-[#214B37]">
              <Upload size={16} className="mr-2"/> Upload File
            </Button>
          )}
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap gap-4 justify-between items-center mb-6 bg-white p-4 rounded-xl border border-[#E5EAE6] shadow-[0_1px_2px_rgba(20,40,28,0.04)]">
          <Input 
            placeholder="Search files..." 
            prefix={<Search size={16} className="text-gray-400"/>}
            value={searchText} onChange={e => setSearchText(e.target.value)}
            className="w-full md:w-80 h-10 rounded-lg border-[#DDE5DF]"
          />
          <div className="flex items-center gap-3">
            <Select value={sortBy} onChange={setSortBy} className="w-36 h-10" options={[
              {value: 'newest', label: 'Newest first'},
              {value: 'oldest', label: 'Oldest first'},
              {value: 'name_asc', label: 'Name (A-Z)'},
              {value: 'name_desc', label: 'Name (Z-A)'},
            ]}/>
            <div className="flex bg-[#F1F4F2] p-1 rounded-lg">
              <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded-lg ${viewMode === 'grid' ? 'bg-white shadow-sm text-[#285C43]' : 'text-gray-500'}`}><Grid size={18}/></button>
              <button onClick={() => setViewMode('list')} className={`p-1.5 rounded-lg ${viewMode === 'list' ? 'bg-white shadow-sm text-[#285C43]' : 'text-gray-500'}`}><List size={18}/></button>
            </div>
          </div>
        </div>
                {/* ================= FOLDERS SECTION ================= */}
        {files.length > 0 && (
          <div className="mb-8">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xs font-bold text-[#657269] uppercase tracking-[0.12em] flex items-center gap-2">
                <Folder size={16}/> Folders
              </h2>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {/* Box "All Files" */}
              <div 
                onClick={() => setSelectedFolder(null)}
                className={`cursor-pointer rounded-2xl p-4 flex items-center gap-3 transition-all border ${selectedFolder === null ? 'border-[#8EAA98] bg-[#F3F7F4]' : 'border-[#E5EAE6] bg-white hover:border-[#B9C9BE] hover:bg-[#FBFCFB]'}`}
              >
                <div className={`p-2 rounded-xl ${selectedFolder === null ? 'bg-[#285C43] text-white' : 'bg-[#F0F4F1] text-[#718078]'}`}>
                  <FolderOpen size={20}/>
                </div>
                <div>
                  <h3 className="font-bold text-black text-sm">All Files</h3>
                  <p className="text-xs text-gray-500">{files.length} files</p>
                </div>
              </div>

              {/* Render các Folder động */}
              {Array.from(new Set(files.map(f => f.folder || 'General'))).map(folderName => {
                const folderFiles = files.filter(f => (f.folder || 'General') === folderName);
                const isSelected = selectedFolder === folderName;
                return (
                  <div 
                    key={folderName}
                    onClick={() => setSelectedFolder(folderName)}
                    className={`cursor-pointer rounded-2xl p-4 flex items-center gap-3 transition-all border ${isSelected ? 'border-[#8EAA98] bg-[#F3F7F4]' : 'border-[#E5EAE6] bg-white hover:border-[#B9C9BE] hover:bg-[#FBFCFB]'}`}
                  >
                    <div className={`p-2 rounded-xl ${isSelected ? 'bg-[#285C43] text-white' : 'bg-[#F0F4F1] text-[#718078]'}`}>
                      <Folder size={20}/>
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-black text-sm truncate">{folderName}</h3>
                      <p className="text-xs text-gray-500">{folderFiles.length} files</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
                {/* File Area */}
        {(() => {
          // Lọc file theo thư mục đang được chọn
          const displayedFiles = selectedFolder 
            ? files.filter(f => (f.folder || 'General') === selectedFolder) 
            : files;

          // Nếu không có file nào
          if (displayedFiles.length === 0 && !loading) {
            return (
              <div className="mt-20">
                <Empty description={selectedFolder ? `No documents in "${selectedFolder}" folder` : "No documents found"} />
              </div>
            );
          }

          // Chế độ xem dạng LƯỚI
          if (viewMode === 'grid') {
            return (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                                {displayedFiles.map(file => {
                  const fileInfo = getFileInfo(file.type);
                  const Icon = fileInfo.icon;
                  const isStarred = file.starredBy?.includes(user?._id);
                  // Điều kiện để được xóa: là chủ file, hoặc là admin, hoặc đang ở thùng rác
                  const canDelete = file.uploader?._id === user?._id || user?.role === 'admin' || activeTab === 'trash';

                  return (
                    <Card key={file._id} hoverable className="rounded-xl border-[#E5EAE6] overflow-hidden group shadow-[0_1px_3px_rgba(20,40,28,0.04)] hover:shadow-[0_8px_22px_rgba(20,40,28,0.08)] transition-shadow" bodyStyle={{ padding: 0 }} onClick={() => setSelectedFile(file)}>
                      
                      {/* NẾU LÀ ẢNH: Hiển thị thumbnail thay vì icon nền đỏ */}
                      {file.type === 'img' ? (
  <div className="h-32 w-full bg-gray-100 overflow-hidden relative">
    <img src={file.data || `http://localhost:5000${file.url}`} alt={file.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
  </div>
) : (
                        <div className={`h-32 flex items-center justify-center ${fileInfo.bg}`}>
                          <Icon size={40} className={fileInfo.color} />
                        </div>
                      )}

                      <div className="p-4 relative">
                        <h3 className="font-semibold text-sm text-[#29382F] truncate pr-6" title={file.name}>{file.name}</h3>
                        {/* Dùng hàm formatFileSize để hiện KB, MB thay vì số thô */}
                        <p className="text-xs text-[#7A857E] mt-1">{formatFileSize(file.size)} • {dayjs(file.createdAt).format('MMM DD')}</p>
                        
                        {/* Action buttons hover */}
                        <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-1 bg-white/90 p-1 rounded-lg backdrop-blur shadow-sm">
                          <button onClick={(e) => handleToggleStar(e, file._id)} className={`p-1.5 rounded-md hover:bg-gray-100 ${isStarred ? 'text-yellow-500' : 'text-gray-400'}`}><Star size={14} fill={isStarred ? "currentColor" : "none"}/></button>
                          <button onClick={(e) => { e.stopPropagation(); setPreviewFile(file); }} className="p-1.5 rounded-md hover:bg-gray-100 text-gray-500"><Eye size={14}/></button>
                          
                          {/* Nút Xóa có điều kiện */}
                          {canDelete && (
                            activeTab === 'trash' ? (
                              <>
                                <button onClick={(e) => handleTrash(e, file._id)} title="Restore file" className="p-1.5 rounded-md hover:bg-green-100 text-green-600"><RotateCcw size={14}/></button>
                                <Popconfirm 
  title="Delete permanently?" 
  description="This action cannot be undone."
  onConfirm={(e) => handleDeletePermanent(e, file._id)}
  okText="Delete"
  cancelText="Cancel"
  okButtonProps={{ danger: true }}
  onCancel={(e) => e.stopPropagation()}
>
  <button onClick={(e) => e.stopPropagation()} className="p-1.5 rounded-md hover:bg-red-100 text-red-600">
    <Trash2 size={14}/>
  </button>
</Popconfirm>
                              </>
                            ) : (
                              <button onClick={(e) => handleTrash(e, file._id)} className="p-1.5 rounded-md hover:bg-red-100 text-red-600"><Trash2 size={14}/></button>
                            )
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            );
          }

          // Chế độ xem dạng DANH SÁCH
          return (
            <Card bordered={false} className="rounded-2xl shadow-sm border border-gray-200" bodyStyle={{ padding: 0 }}>
              <div className="hidden md:grid grid-cols-12 gap-4 bg-[#F7F9F7] px-6 py-3 text-[11px] font-bold text-[#68756D] uppercase tracking-[0.1em]">
                  <div className="col-span-5">Name</div>
                  <div className="col-span-2">Owner</div>
                  <div className="col-span-2">Date</div>
                  <div className="col-span-1">Size</div>
                  <div className="col-span-2 text-right">Actions</div>
              </div>
              <div className="divide-y divide-[#EEF1EF]">
                                    {displayedFiles.map(file => {
                    const fileInfo = getFileInfo(file.type);
                    const Icon = fileInfo.icon;
                    const isStarred = file.starredBy?.includes(user?._id);
                    // Điều kiện để được xóa
                    const canDelete = file.uploader?._id === user?._id || user?.role === 'admin' || activeTab === 'trash';

                    return (
                      <div key={file._id} onClick={() => setSelectedFile(file)} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center px-6 py-4 hover:bg-[#F7FAF8] cursor-pointer transition-colors">
                                                <div className="col-span-5 flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${fileInfo.bg} ${fileInfo.color}`}>
                            <Icon size={18}/>
                          </div>
                          <span className="font-semibold text-sm text-[#29382F] truncate">{file.name}</span>
                        </div>
                        <div className="col-span-2 text-sm text-gray-600 font-medium">{file.uploader?.fullName}</div>
                        <div className="col-span-2 text-sm text-gray-500">{dayjs(file.createdAt).format('MMM DD, YYYY')}</div>
                        {/* Format lại Size */}
                        <div className="col-span-1 text-sm text-gray-500">{formatFileSize(file.size)}</div>
                        
                        <div className="col-span-2 flex justify-end gap-2" onClick={e => e.stopPropagation()}>
                          <button onClick={(e) => handleToggleStar(e, file._id)} className={`p-2 rounded-lg hover:bg-gray-200 ${isStarred ? 'text-yellow-500' : 'text-gray-400'}`}><Star size={16} fill={isStarred ? "currentColor" : "none"}/></button>
                          <button onClick={() => setPreviewFile(file)} className="p-2 rounded-lg hover:bg-gray-200 text-gray-500"><Eye size={16}/></button>
                          
                          {/* Ẩn/Hiện nút Xóa thông minh */}
                          {canDelete && (
                            activeTab === 'trash' ? (
                              <>
                                <button onClick={(e) => handleTrash(e, file._id)} title="Restore file" className="p-2 rounded-lg hover:bg-green-100 text-green-600"><RotateCcw size={16}/></button>
                                <Popconfirm 
  title="Delete permanently?" 
  description="This action cannot be undone."
  onConfirm={(e) => handleDeletePermanent(e, file._id)}
  okText="Delete"
  cancelText="Cancel"
  okButtonProps={{ danger: true }}
  onCancel={(e) => e.stopPropagation()}
>
  <button onClick={(e) => e.stopPropagation()} className="p-2 rounded-lg hover:bg-red-100 text-red-600">
    <Trash2 size={16}/>
  </button>
</Popconfirm>
                              </>
                            ) : (
                              <button onClick={(e) => handleTrash(e, file._id)} className="p-2 rounded-lg hover:bg-red-100 text-red-600"><Trash2 size={16}/></button>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </Card>
          );
        })()}
      </div>

      {/* ================= MODAL PREVIEW FILE ================= */}
      <Modal open={!!previewFile} onCancel={() => setPreviewFile(null)} footer={null} width="90%" style={{ top: 20 }} centered title={<span className="font-bold text-[#20352A]">{previewFile?.name}</span>}>
  {previewFile?.type === 'img' ? (
  <div className="flex justify-center bg-gray-900 rounded-xl overflow-hidden">
    <img src={previewFile.data || `http://localhost:5000${previewFile.url}`} alt="preview" className="max-h-[80vh] object-contain" />
  </div>
) : previewFile?.type === 'pdf' ? (
  <iframe src={previewFile.data || `http://localhost:5000${previewFile.url}`} className="w-full h-[80vh] rounded-xl border border-gray-200" title="pdf-preview" />
        ) : (
          <div className="py-20 text-center text-gray-500">
            <FileText size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="font-bold text-lg">Preview not available</p>
            <p className="text-sm mt-1">Please download the file to view it on your device.</p>
            <Button onClick={() => handleDownload(previewFile, previewFile.name)} className="mt-6 bg-[#285C43] text-white rounded-lg">Download Now</Button>
          </div>
        )}
      </Modal>

      {/* ================= MODAL DETAILS FILE ================= */}
      <Modal open={!!selectedFile} onCancel={() => setSelectedFile(null)} footer={null} width={500} centered title={<span className="font-bold text-[#20352A]">File Details</span>}>
        {selectedFile && (
          <div className="pt-2">
             <div className="flex items-center gap-3 bg-[#F6F8F6] p-4 rounded-xl border border-[#E8EDE9] mb-6">
                <div className={`p-3 rounded-xl ${getFileInfo(selectedFile.type).bg} ${getFileInfo(selectedFile.type).color}`}>
                  <FileText size={24}/>
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-black truncate">{selectedFile.name}</h3>
                  <p className="text-xs text-gray-500">{selectedFile.size} • v{selectedFile.versions?.length || 1}.0</p>
                </div>
             </div>
             
             <div className="space-y-3 text-sm">
                <div className="flex justify-between border-b border-gray-100 pb-2"><span className="text-gray-500 font-semibold">Uploaded by</span><span className="font-bold text-black">{selectedFile.uploader?.fullName || 'You'}</span></div>
                <div className="flex justify-between border-b border-gray-100 pb-2"><span className="text-gray-500 font-semibold">Date</span><span className="font-bold text-black">{dayjs(selectedFile.createdAt).format('DD/MM/YYYY HH:mm')}</span></div>
                <div className="flex justify-between border-b border-gray-100 pb-2"><span className="text-gray-500 font-semibold">Folder</span><span className="font-bold text-black">{selectedFile.folder}</span></div>
             </div>

             {/* Version History */}
             {selectedFile.versions?.length > 1 && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <p className="text-xs font-bold text-gray-500 uppercase mb-2 flex items-center gap-1"><History size={14}/> Version History</p>
                                    <div className="max-h-32 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                    {selectedFile.versions.map((v, i) => (
                      <div 
  key={i} 
  onClick={() => handleDownload(v, `v${v.version}_${selectedFile.name}`)} // <-- Sửa thành v (biến của version hiện tại)
  className="flex justify-between items-center text-xs bg-gray-50 p-2 rounded-lg hover:bg-gray-200 cursor-pointer transition group"
  title="Click to download this version"
>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-800">Version {v.version}.0</span>
                          {/* Đánh dấu bản mới nhất */}
                          {i === selectedFile.versions.length - 1 && (
                            <span className="bg-[#90EE90]/40 text-green-800 text-[9px] font-bold px-1.5 py-0.5 rounded">Latest</span>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-2 text-gray-500">
                          <span>{dayjs(v.updatedAt).format('MMM DD, YYYY')}</span>
                          <Download size={14} className="text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity"/>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
             )}

                          <div className="flex gap-2 mt-8">
               <Button block onClick={() => handleDownload(selectedFile, selectedFile.name)} icon={<Download size={16}/>} className="h-10 rounded-lg font-semibold border-[#D7E0D9]">Download</Button>
               <Button block onClick={() => { setRenameValue(selectedFile.name); setIsRenameOpen(true); }} icon={<Edit size={16}/>} className="h-10 rounded-lg font-semibold border-[#D7E0D9]">Rename</Button>
               
               {/* THÊM NÚT SHARE Ở ĐÂY */}
               <Button block onClick={openShareModal} icon={<UserPlus size={16}/>} className="h-10 rounded-lg font-semibold border-[#D7E0D9] bg-[#EAF2EC] hover:bg-[#DDEAE0] text-[#285C43]">Share</Button>
             </div>
          </div>
        )}
      </Modal>
              {/* ================= MODAL SHARE VỚI USER ================= */}
      <Modal 
        open={isShareOpen} 
        onCancel={() => setIsShareOpen(false)} 
        onOk={handleShare}
        title={<span className="font-bold text-[#20352A]">Share Document</span>}
        okText="Share Now"
        okButtonProps={{ className: 'bg-[#285C43] text-white font-bold border-none' }}
      >
        <div className="mt-4 space-y-4">
          <div className="bg-[#F0F5F1] text-[#42624D] p-3 rounded-lg text-sm font-medium flex items-start gap-2">
            <Users size={18} className="shrink-0 mt-0.5" />
            <p>Select colleagues to share this document with. They will see it in their "Shared Documents" tab.</p>
          </div>
          
          <div>
            <label className="text-xs font-bold text-gray-600 mb-2 block">Select Colleagues</label>
            <Select
              mode="multiple"
              placeholder="Search colleagues by name..."
              className="w-full"
              size="large"
              value={selectedUsers}
              onChange={setSelectedUsers}
              optionFilterProp="label"
              options={usersList.map(u => ({ value: u._id, label: `${u.fullName} (${u.department?.name || 'N/A'})` }))}
            />
          </div>
        </div>
      </Modal>
      {/* MODAL RENAME */}
      <Modal open={isRenameOpen} onCancel={() => setIsRenameOpen(false)} onOk={handleRename} title="Rename File" okText="Save" okButtonProps={{className:'bg-[#285C43] text-white'}}>
        <Input value={renameValue} onChange={e => setRenameValue(e.target.value)} className="mt-4 h-10 rounded-lg border-[#DDE5DF]"/>
      </Modal>

      {/* ================= MODAL UPLOAD ================= */}
      <Modal open={isUploadOpen} onCancel={() => setIsUploadOpen(false)} footer={null} title={<span className="font-bold text-[#20352A]">Upload New Document</span>}>
        <Form form={uploadForm} layout="vertical" onFinish={handleUpload} className="mt-4">
          <Form.Item label={<span className="font-bold">Select File</span>} required>
            <AntUpload.Dragger multiple={false} beforeUpload={() => false} fileList={fileList} onChange={({fileList}) => setFileList(fileList)} className="bg-[#F7F9F7] rounded-xl">
  <p className="ant-upload-drag-icon"><CloudUpload size={32} className="text-gray-400 mx-auto"/></p>
  <p className="font-semibold text-gray-600 mt-2">Click or drag file here</p>
</AntUpload.Dragger>
          </Form.Item>
          <Form.Item name="folder" label={<span className="font-bold">Folder Name (Optional)</span>} initialValue="General">
            <Input placeholder="e.g. Project Documents" className="h-10 rounded-xl" />
          </Form.Item>
          <div className="flex justify-end gap-3 mt-6">
            <Button onClick={() => setIsUploadOpen(false)} className="h-10 rounded-xl font-bold">Cancel</Button>
            <Button htmlType="submit" className="h-10 rounded-xl bg-[#285C43] text-white font-bold border-none px-6">Upload</Button>
          </div>
        </Form>
      </Modal>

    </div>
  );
}