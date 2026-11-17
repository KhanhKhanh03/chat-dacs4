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
const getFileInfo = (type) => {
  const config = {
    pdf: { icon: FileText, color: 'bg-red-50 text-red-500', label: 'PDF' },
    doc: { icon: FileText, color: 'bg-blue-50 text-blue-600', label: 'DOC' },
    img: { icon: FileImage, color: 'bg-purple-50 text-purple-600', label: 'IMAGE' },
    excel: { icon: FileSpreadsheet, color: 'bg-green-50 text-green-600', label: 'EXCEL' },
    other: { icon: File, color: 'bg-gray-100 text-gray-500', label: 'FILE' },
  };
  return config[type] || config.other;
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
  const openShareModal = async () => {
    setIsShareOpen(true);
    try {
      // Gọi API thật lấy danh sách nhân viên từ Backend
      const res = await axiosClient.get('/admin/users');
      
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
        content: `File "${currentFileName}" đã tồn tại trong thư mục "${targetFolder}". Bạn có muốn tạo phiên bản mới (Version mới) cho file này không? (Bản cũ vẫn được lưu lại).`,
        okText: 'Yes, create new version',
        cancelText: 'Cancel',
        okButtonProps: { className: 'bg-black text-[#90EE90]' },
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
    e.stopPropagation();
    if (window.confirm('Are you sure you want to permanently delete this file?')) {
      try {
        await documentApi.deletePermanent(id);
        messageApi.success('Deleted permanently');
        fetchFiles();
      } catch (error) {}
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
  const handleDownload = async (url, fileName) => {
    try {
      messageApi.open({ key: 'download', type: 'loading', content: 'Downloading...' });
      const response = await fetch(`http://localhost:5000${url}`);
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = fileName; // Ép tên file khi tải về
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
      
      messageApi.success({ content: 'Download started!', key: 'download' });
    } catch (error) {
      messageApi.error({ content: 'Download failed', key: 'download' });
    }
  };
  // Tính dung lượng Storage (Giả lập tính từ mảng files hiện tại)
  const totalStorageMB = files.reduce((acc, file) => acc + parseFloat(file.size), 0);
  const storageQuotaMB = 1000; // 1GB limit
  const storagePercent = Math.min((totalStorageMB / storageQuotaMB) * 100, 100);

  const SIDEBAR_ITEMS = [
    { key: 'my', label: 'My Documents', icon: LockKeyhole },
    { key: 'shared', label: 'Shared Documents', icon: Share2 },
    { key: 'department', label: 'Department', icon: Users },
    { key: 'starred', label: 'Starred', icon: Star },
    { key: 'trash', label: 'Trash', icon: Trash2 },
  ];

  return (
    <div className="h-full min-h-0 w-full overflow-hidden bg-[#F3F4F6] flex">
      {contextHolder}
      
      {/* ================= SIDEBAR ================= */}
      <div className="w-64 bg-white border-r border-gray-200 flex flex-col hidden md:flex shrink-0">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-xl font-black text-black flex items-center gap-2"><FolderOpen size={24} className="text-[#65C765]"/> Documents</h2>
        </div>
        
        <div className="p-4 space-y-1 flex-1">
          {SIDEBAR_ITEMS.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.key;
            return (
              <button 
                key={item.key} onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition ${isActive ? 'bg-[#90EE90]/20 text-black' : 'text-gray-500 hover:bg-gray-50 hover:text-black'}`}
              >
                <Icon size={18} className={isActive ? 'text-green-700' : ''}/> {item.label}
              </button>
            );
          })}
        </div>

        {/* Storage Quota */}
        <div className="p-6 border-t border-gray-100 bg-gray-50 m-4 rounded-2xl">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-bold text-gray-600">Storage</span>
            <span className="text-xs font-black text-black">{totalStorageMB.toFixed(1)} MB / 1 GB</span>
          </div>
          <Progress percent={storagePercent} showInfo={false} strokeColor="#65C765" trailColor="#e5e7eb" />
        </div>
      </div>

      {/* ================= MAIN CONTENT ================= */}
      <div className="flex-1 h-full overflow-y-auto custom-scrollbar p-6">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-black text-black capitalize">{activeTab === 'my' ? 'My Documents' : activeTab}</h1>
            <p className="text-gray-500 font-medium mt-1">Manage your files and folders securely.</p>
          </div>
          {activeTab !== 'trash' && (
            <Button onClick={() => setIsUploadOpen(true)} className="h-10 rounded-xl bg-black text-[#90EE90] font-bold border-none px-6 hover:bg-gray-800">
              <Upload size={16} className="mr-2"/> Upload File
            </Button>
          )}
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap gap-4 justify-between items-center mb-6 bg-white p-3 rounded-2xl border border-gray-200 shadow-sm">
          <Input 
            placeholder="Search files..." 
            prefix={<Search size={16} className="text-gray-400"/>}
            value={searchText} onChange={e => setSearchText(e.target.value)}
            className="w-full md:w-80 h-10 rounded-xl"
          />
          <div className="flex items-center gap-3">
            <Select value={sortBy} onChange={setSortBy} className="w-36 h-10" options={[
              {value: 'newest', label: 'Newest first'},
              {value: 'oldest', label: 'Oldest first'},
              {value: 'name_asc', label: 'Name (A-Z)'},
              {value: 'name_desc', label: 'Name (Z-A)'},
            ]}/>
            <div className="flex bg-gray-100 p-1 rounded-xl">
              <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded-lg ${viewMode === 'grid' ? 'bg-white shadow-sm text-black' : 'text-gray-500'}`}><Grid size={18}/></button>
              <button onClick={() => setViewMode('list')} className={`p-1.5 rounded-lg ${viewMode === 'list' ? 'bg-white shadow-sm text-black' : 'text-gray-500'}`}><List size={18}/></button>
            </div>
          </div>
        </div>
                {/* ================= FOLDERS SECTION ================= */}
        {files.length > 0 && (
          <div className="mb-8">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-sm font-black text-gray-500 uppercase tracking-wider flex items-center gap-2">
                <Folder size={16}/> Folders
              </h2>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {/* Box "All Files" */}
              <div 
                onClick={() => setSelectedFolder(null)}
                className={`cursor-pointer rounded-2xl p-4 flex items-center gap-3 transition-all border-2 ${selectedFolder === null ? 'border-black bg-gray-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}
              >
                <div className={`p-2 rounded-xl ${selectedFolder === null ? 'bg-black text-white' : 'bg-gray-100 text-gray-500'}`}>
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
                    className={`cursor-pointer rounded-2xl p-4 flex items-center gap-3 transition-all border-2 ${isSelected ? 'border-black bg-gray-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}
                  >
                    <div className={`p-2 rounded-xl ${isSelected ? 'bg-black text-white' : 'bg-gray-100 text-gray-500'}`}>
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
                  return (
                    <Card key={file._id} hoverable className="rounded-2xl border-gray-200 overflow-hidden group" bodyStyle={{ padding: 0 }} onClick={() => setSelectedFile(file)}>
                      <div className={`h-32 flex items-center justify-center ${fileInfo.color.replace('text-','bg-').replace('50','100/50')}`}>
                        <Icon size={40} className={fileInfo.color.split(' ')[1]} />
                      </div>
                      <div className="p-4 relative">
                        <h3 className="font-bold text-sm text-black truncate pr-6" title={file.name}>{file.name}</h3>
                        <p className="text-xs text-gray-500 mt-1">{file.size} • {dayjs(file.createdAt).format('MMM DD')}</p>
                        
                        {/* Action buttons hover */}
                        <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-1 bg-white/90 p-1 rounded-lg backdrop-blur">
                          <button onClick={(e) => handleToggleStar(e, file._id)} className={`p-1.5 rounded-md hover:bg-gray-100 ${isStarred ? 'text-yellow-500' : 'text-gray-400'}`}><Star size={14} fill={isStarred ? "currentColor" : "none"}/></button>
                          <button onClick={(e) => { e.stopPropagation(); setPreviewFile(file); }} className="p-1.5 rounded-md hover:bg-gray-100 text-gray-400"><Eye size={14}/></button>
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
              <div className="hidden md:grid grid-cols-12 gap-4 bg-gray-50 px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  <div className="col-span-5">Name</div>
                  <div className="col-span-2">Owner</div>
                  <div className="col-span-2">Date</div>
                  <div className="col-span-1">Size</div>
                  <div className="col-span-2 text-right">Actions</div>
              </div>
              <div className="divide-y divide-gray-100">
                  {displayedFiles.map(file => {
                    const fileInfo = getFileInfo(file.type);
                    const Icon = fileInfo.icon;
                    const isStarred = file.starredBy?.includes(user?._id);
                    return (
                      <div key={file._id} onClick={() => setSelectedFile(file)} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center px-6 py-4 hover:bg-gray-50 cursor-pointer transition">
                        <div className="col-span-5 flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${fileInfo.color}`}><Icon size={18}/></div>
                          <span className="font-bold text-sm text-black truncate">{file.name}</span>
                        </div>
                        <div className="col-span-2 text-sm text-gray-600 font-medium">{file.uploader?.fullName}</div>
                        <div className="col-span-2 text-sm text-gray-500">{dayjs(file.createdAt).format('MMM DD, YYYY')}</div>
                        <div className="col-span-1 text-sm text-gray-500">{file.size}</div>
                        <div className="col-span-2 flex justify-end gap-2" onClick={e => e.stopPropagation()}>
                          <button onClick={(e) => handleToggleStar(e, file._id)} className={`p-2 rounded-lg hover:bg-gray-200 ${isStarred ? 'text-yellow-500' : 'text-gray-400'}`}><Star size={16} fill={isStarred ? "currentColor" : "none"}/></button>
                          <button onClick={() => setPreviewFile(file)} className="p-2 rounded-lg hover:bg-gray-200 text-gray-500"><Eye size={16}/></button>
                          {activeTab === 'trash' ? (
                            <>
                              <button onClick={(e) => handleTrash(e, file._id)} className="p-2 rounded-lg hover:bg-green-100 text-green-600"><RotateCcw size={16}/></button>
                              <button onClick={(e) => handleDeletePermanent(e, file._id)} className="p-2 rounded-lg hover:bg-red-100 text-red-600"><Trash2 size={16}/></button>
                            </>
                          ) : (
                            <button onClick={(e) => handleTrash(e, file._id)} className="p-2 rounded-lg hover:bg-red-100 text-red-600"><Trash2 size={16}/></button>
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
      <Modal open={!!previewFile} onCancel={() => setPreviewFile(null)} footer={null} width="90%" style={{ top: 20 }} centered title={<span className="font-black text-black">{previewFile?.name}</span>}>
  {previewFile?.type === 'img' ? (
    <div className="flex justify-center bg-gray-900 rounded-xl overflow-hidden">
      <img src={`http://localhost:5000${previewFile.url}`} alt="preview" className="max-h-[80vh] object-contain" />
    </div>
  ) : previewFile?.type === 'pdf' ? (
    <iframe src={`http://localhost:5000${previewFile.url}`} className="w-full h-[80vh] rounded-xl border border-gray-200" title="pdf-preview" />
        ) : (
          <div className="py-20 text-center text-gray-500">
            <FileText size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="font-bold text-lg">Preview not available</p>
            <p className="text-sm mt-1">Please download the file to view it on your device.</p>
            <Button onClick={() => window.open(`http://localhost:5000${previewFile.url}`, '_blank')} className="mt-6 bg-black text-white rounded-xl">Download Now</Button>
          </div>
        )}
      </Modal>

      {/* ================= MODAL DETAILS FILE ================= */}
      <Modal open={!!selectedFile} onCancel={() => setSelectedFile(null)} footer={null} width={500} centered title={<span className="font-black text-black">File Details</span>}>
        {selectedFile && (
          <div className="pt-2">
             <div className="flex items-center gap-3 bg-gray-50 p-4 rounded-xl border border-gray-100 mb-6">
                <div className={`p-3 rounded-xl ${getFileInfo(selectedFile.type).color}`}><FileText size={24}/></div>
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
                        onClick={() => handleDownload(v.url, `v${v.version}_${selectedFile.name}`)}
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
                          <span>{dayjs(v.updatedAt).format('DD/MM/YYYY')}</span>
                          <Download size={14} className="text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity"/>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
             )}

                          <div className="flex gap-2 mt-8">
               <Button block onClick={() => handleDownload(selectedFile.url, selectedFile.name)} icon={<Download size={16}/>} className="h-10 rounded-xl font-bold border-gray-300">Download</Button>
               <Button block onClick={() => { setRenameValue(selectedFile.name); setIsRenameOpen(true); }} icon={<Edit size={16}/>} className="h-10 rounded-xl font-bold border-gray-300">Rename</Button>
               
               {/* THÊM NÚT SHARE Ở ĐÂY */}
               <Button block onClick={openShareModal} icon={<UserPlus size={16}/>} className="h-10 rounded-xl font-bold border-gray-300 bg-[#90EE90]/20 hover:bg-[#90EE90]/40 text-green-800">Share</Button>
             </div>
          </div>
        )}
      </Modal>
              {/* ================= MODAL SHARE VỚI USER ================= */}
      <Modal 
        open={isShareOpen} 
        onCancel={() => setIsShareOpen(false)} 
        onOk={handleShare}
        title={<span className="font-black text-black">Share Document</span>}
        okText="Share Now"
        okButtonProps={{ className: 'bg-black text-[#90EE90] font-bold border-none' }}
      >
        <div className="mt-4 space-y-4">
          <div className="bg-blue-50 text-blue-700 p-3 rounded-xl text-sm font-medium flex items-start gap-2">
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
      <Modal open={isRenameOpen} onCancel={() => setIsRenameOpen(false)} onOk={handleRename} title="Rename File" okText="Save" okButtonProps={{className:'bg-black text-[#90EE90]'}}>
        <Input value={renameValue} onChange={e => setRenameValue(e.target.value)} className="mt-4 h-10 rounded-xl"/>
      </Modal>

      {/* ================= MODAL UPLOAD ================= */}
      <Modal open={isUploadOpen} onCancel={() => setIsUploadOpen(false)} footer={null} title={<span className="font-black text-black">Upload New Document</span>}>
        <Form form={uploadForm} layout="vertical" onFinish={handleUpload} className="mt-4">
          <Form.Item label={<span className="font-bold">Select File</span>} required>
            <AntUpload.Dragger multiple={false} beforeUpload={() => false} fileList={fileList} onChange={({fileList}) => setFileList(fileList)} className="bg-gray-50 rounded-xl">
  <p className="ant-upload-drag-icon"><CloudUpload size={32} className="text-gray-400 mx-auto"/></p>
  <p className="font-semibold text-gray-600 mt-2">Click or drag file here</p>
</AntUpload.Dragger>
          </Form.Item>
          <Form.Item name="folder" label={<span className="font-bold">Folder Name (Optional)</span>} initialValue="General">
            <Input placeholder="e.g. Project Documents" className="h-10 rounded-xl" />
          </Form.Item>
          <div className="flex justify-end gap-3 mt-6">
            <Button onClick={() => setIsUploadOpen(false)} className="h-10 rounded-xl font-bold">Cancel</Button>
            <Button htmlType="submit" className="h-10 rounded-xl bg-black text-[#90EE90] font-bold border-none px-6">Upload</Button>
          </div>
        </Form>
      </Modal>

    </div>
  );
}