import { useMemo, useRef, useState } from 'react';
import { Card, Button, Input, Tag, Modal, Empty, message } from 'antd';
import {
  Folder, FileText, FileImage, FileSpreadsheet, File, Upload, Search,
  MoreVertical, Download, Eye, Users, FolderOpen, Plus, Share2,
  LockKeyhole, X, CloudUpload, ArrowUpRight
} from 'lucide-react';

const INITIAL_FOLDERS = [
  { id: 1, name: 'KoQo Chat Project', files: 12, color: 'bg-blue-50 text-blue-600', scope: 'department' },
  { id: 2, name: 'Design System', files: 8, color: 'bg-[#90EE90]/30 text-green-800', scope: 'shared' },
  { id: 3, name: 'HR Documents', files: 5, color: 'bg-orange-50 text-orange-600', scope: 'department' },
  { id: 4, name: 'Marketing Plan', files: 20, color: 'bg-purple-50 text-purple-600', scope: 'shared' },
];

const INITIAL_FILES = [
  { id: 1, name: 'System_Architecture.pdf', type: 'pdf', size: '2.4 MB', date: '2026-11-08', uploader: 'Khanh', scope: 'shared', folder: 'KoQo Chat Project' },
  { id: 2, name: 'Weekly_Report_1.docx', type: 'doc', size: '1.1 MB', date: '2026-11-08', uploader: 'Quynh', scope: 'my', folder: 'Personal Documents' },
  { id: 3, name: 'UI_Demo.png', type: 'img', size: '4.5 MB', date: '2026-11-07', uploader: 'Khanh', scope: 'department', folder: 'Design System' },
  { id: 4, name: 'Marketing_Plan.xlsx', type: 'excel', size: '850 KB', date: '2026-11-06', uploader: 'Minh', scope: 'shared', folder: 'Marketing Plan' },
  { id: 5, name: 'Meeting_Notes.docx', type: 'doc', size: '720 KB', date: '2026-11-05', uploader: 'Quynh', scope: 'my', folder: 'Personal Documents' },
];

const CATEGORIES = [
  { key: 'my', label: 'My Documents', icon: LockKeyhole },
  { key: 'shared', label: 'Shared Documents', icon: Share2 },
  { key: 'department', label: 'Department Documents', icon: Users },
];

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

const getFileType = (fileName) => {
  const ext = fileName.split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return 'pdf';
  if (['doc', 'docx'].includes(ext)) return 'doc';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) return 'img';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'excel';
  return 'other';
};

const formatFileSize = (bytes) => {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function DocumentPage() {
  const [activeCategory, setActiveCategory] = useState('my');
  const [searchText, setSearchText] = useState('');
  const [files, setFiles] = useState(INITIAL_FILES);
  const [folders] = useState(INITIAL_FOLDERS);
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedFolder, setSelectedFolder] = useState(null);

  const fileInputRef = useRef(null);
  const [messageApi, contextHolder] = message.useMessage();

  const filteredFiles = useMemo(() => {
    return files.filter((file) => {
      const matchesCategory = file.scope === activeCategory;
      const matchesSearch =
        file.name.toLowerCase().includes(searchText.toLowerCase()) ||
        file.uploader.toLowerCase().includes(searchText.toLowerCase()) ||
        file.folder.toLowerCase().includes(searchText.toLowerCase());
      const matchesFolder = !selectedFolder || file.folder === selectedFolder;
      return matchesCategory && matchesSearch && matchesFolder;
    });
  }, [files, activeCategory, searchText, selectedFolder]);

  const categoryFiles = files.filter((file) => file.scope === activeCategory);
  const categoryInfo = CATEGORIES.find((item) => item.key === activeCategory);

  const categoryCounts = {
    my: files.filter((f) => f.scope === 'my').length,
    shared: files.filter((f) => f.scope === 'shared').length,
    department: files.filter((f) => f.scope === 'department').length,
  };

  const handleCategoryChange = (category) => {
    setActiveCategory(category);
    setSelectedFolder(null);
    setSearchText('');
  };

  const handleFolderClick = (folder) => {
    if (folder.scope !== activeCategory) setActiveCategory(folder.scope);
    setSelectedFolder(folder.name);
  };

  const handleUpload = (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    if (!selectedFiles.length) return;

    const newFiles = selectedFiles.map((file) => ({
      id: Date.now() + Math.random(),
      name: file.name,
      type: getFileType(file.name),
      size: formatFileSize(file.size),
      date: new Date().toISOString().slice(0, 10),
      uploader: 'You',
      scope: activeCategory,
      folder: selectedFolder || 'New Documents',
      originalFile: file,
    }));

    setFiles((prev) => [...newFiles, ...prev]);
    setSelectedFolder(null);
    messageApi.success(`Added ${newFiles.length} documents to the list!`);
    event.target.value = '';
  };

  const handleDownload = (file) => {
    if (!file.originalFile) {
      messageApi.info('This is sample data. The original file is not stored in the system.');
      return;
    }
    const url = URL.createObjectURL(file.originalFile);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full min-h-0 w-full overflow-hidden bg-[#F3F4F6]">
      {contextHolder}

      <div className="h-full overflow-y-auto custom-scrollbar">
        <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 sm:p-5 lg:p-6">

          {/* Page Heading */}
          <section className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#65C765]">
                <FolderOpen size={14} /> Workspace / Storage
              </div>
              <h1 className="text-2xl font-black tracking-tight text-black sm:text-3xl">Document Management</h1>
              <p className="mt-1 text-sm text-gray-500">Manage, store, and share internal documents.</p>
            </div>

            <Button
              onClick={() => fileInputRef.current?.click()}
              className="flex h-10 items-center gap-2 rounded-xl border-none bg-black px-5 font-bold text-[#90EE90] shadow-sm hover:!bg-gray-800 hover:!text-[#90EE90]"
            >
              <Upload size={16} /> Upload Document
            </Button>

            <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleUpload} />
          </section>

          {/* Document Categories */}
          <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {CATEGORIES.map((category) => {
              const Icon = category.icon;
              const isActive = activeCategory === category.key;

              return (
                <button
                  key={category.key}
                  onClick={() => handleCategoryChange(category.key)}
                  className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all duration-200 ${
                    isActive ? 'border-[#90EE90] bg-[#90EE90]/15 shadow-sm' : 'border-gray-200 bg-white hover:border-[#90EE90] hover:shadow-sm'
                  }`}
                >
                  <div className={`rounded-xl p-3 ${isActive ? 'bg-black text-[#90EE90]' : 'bg-gray-100 text-gray-600'}`}>
                    <Icon size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-bold text-black">{category.label}</h3>
                  </div>
                  <div className="text-right flex items-center gap-2">
                    <span className="text-lg font-black text-black">{categoryCounts[category.key]}</span>
                    <ArrowUpRight size={16} className={isActive ? 'text-green-700' : 'text-gray-300'} />
                  </div>
                </button>
              );
            })}
          </section>

          {/* Folders */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-black text-black">Folders</h2>
              <span className="text-xs font-semibold text-gray-500">
                {folders.filter((folder) => folder.scope === activeCategory).length} folders
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {folders.filter((folder) => folder.scope === activeCategory).map((folder) => (
                <button
                  key={folder.id}
                  onClick={() => handleFolderClick(folder)}
                  className={`rounded-2xl border bg-white p-4 text-left transition-all hover:-translate-y-1 hover:shadow-md ${
                    selectedFolder === folder.name ? 'border-[#65C765] bg-[#F8FFF8]' : 'border-gray-200'
                  }`}
                >
                  <div className="mb-4 flex items-start justify-between">
                    <div className={`rounded-xl p-3 ${folder.color}`}><Folder size={24} /></div>
                    <MoreVertical size={18} className="text-gray-300" />
                  </div>
                  <h3 className="truncate text-sm font-bold text-black">{folder.name}</h3>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-xs text-gray-500">{folder.files} documents</span>
                    <ArrowUpRight size={15} className="text-gray-300" />
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* File List */}
          <section>
            <Card bordered={false} className="rounded-2xl shadow-sm border border-gray-200" styles={{ body: { padding: 0 } }}>
              
              {/* File List Header */}
              <div className="flex flex-col justify-between gap-4 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-black text-black">{categoryInfo?.label}</h2>
                    <Tag className="m-0 rounded-full border-none bg-[#90EE90]/30 px-2.5 font-bold text-green-800">
                      {filteredFiles.length} files
                    </Tag>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    {selectedFolder ? `Viewing folder: ${selectedFolder}` : 'Document list in the selected area'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={searchText}
                    onChange={(event) => setSearchText(event.target.value)}
                    placeholder="Search documents..."
                    prefix={<Search size={16} className="text-gray-400" />}
                    allowClear
                    className="h-10 w-full rounded-xl sm:w-72"
                  />
                  {/* Đã xóa nút Upload ở đây */}
                </div>
              </div>

              {/* Active Folder Filter */}
              {selectedFolder && (
                <div className="flex items-center justify-between border-b border-gray-100 bg-[#F8FFF8] px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-gray-600">
                    <Folder size={15} className="text-green-700" /> {selectedFolder}
                  </div>
                  <button onClick={() => setSelectedFolder(null)} className="flex items-center gap-1 text-xs font-bold text-gray-500 hover:text-black">
                    <X size={13} /> Clear filter
                  </button>
                </div>
              )}

              {/* Table Header */}
              <div className="hidden grid-cols-12 gap-3 bg-gray-50 px-5 py-3 text-[10px] font-black uppercase tracking-wider text-gray-400 lg:grid">
                <div className="col-span-5">File Name</div>
                <div className="col-span-2">Owner</div>
                <div className="col-span-2">Folder</div>
                <div className="col-span-1">Size</div>
                <div className="col-span-2 text-right">Last Modified</div>
              </div>

              {/* File Rows */}
              <div className="divide-y divide-gray-100">
                {filteredFiles.length > 0 ? (
                  filteredFiles.map((file) => {
                    const fileInfo = getFileInfo(file.type);
                    const Icon = fileInfo.icon;

                    return (
                      <div key={file.id} className="group flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-gray-50/50 sm:px-5 lg:grid lg:grid-cols-12 lg:items-center lg:gap-3">
                        
                        <div className="flex min-w-0 items-center gap-3 lg:col-span-5">
                          <div className={`shrink-0 rounded-xl p-3 ${fileInfo.color}`}><Icon size={20} /></div>
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-bold text-gray-800">{file.name}</h3>
                            <div className="mt-1 flex items-center gap-2">
                              <span className="text-[10px] font-bold text-gray-400">{fileInfo.label}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:block">
                          <span className="text-[10px] font-bold uppercase text-gray-400 lg:hidden">Owner</span>
                          <span className="text-xs font-semibold text-gray-600">{file.uploader}</span>
                        </div>

                        <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:block">
                          <span className="text-[10px] font-bold uppercase text-gray-400 lg:hidden">Folder</span>
                          <span className="truncate text-xs text-gray-500">{file.folder}</span>
                        </div>

                        <div className="flex items-center justify-between gap-2 lg:col-span-1 lg:block">
                          <span className="text-[10px] font-bold uppercase text-gray-400 lg:hidden">Size</span>
                          <span className="text-xs text-gray-500">{file.size}</span>
                        </div>

                        <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:justify-end">
                          <span className="text-[10px] font-bold uppercase text-gray-400 lg:hidden">Last Modified</span>
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-medium text-gray-500">{file.date}</span>
                            <button onClick={() => setSelectedFile(file)} title="View details" className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-200 hover:text-black">
                              <MoreVertical size={17} />
                            </button>
                          </div>
                        </div>

                        <div className="flex gap-2 lg:hidden">
                          <Button size="small" onClick={() => setSelectedFile(file)} icon={<Eye size={14} />} className="rounded-lg">Details</Button>
                          <Button size="small" onClick={() => handleDownload(file)} icon={<Download size={14} />} className="rounded-lg">Download</Button>
                        </div>

                      </div>
                    );
                  })
                ) : (
                  <div className="px-5 py-14">
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={<span className="text-sm text-gray-500">No matching documents found.</span>} />
                  </div>
                )}
              </div>

              {/* Table Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 bg-gray-50 px-4 py-3 sm:px-5">
                <span className="text-xs text-gray-500">Showing {filteredFiles.length} of {categoryFiles.length} documents</span>
                
              </div>
            </Card>
          </section>

          {/* Upload Dropzone */}
          <section className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-gray-300 bg-white px-5 py-8 text-center transition hover:border-[#90EE90] hover:bg-[#F8FFF8] cursor-pointer" onClick={() => fileInputRef.current?.click()}>
            <div className="rounded-2xl bg-[#90EE90]/30 p-3 text-black"><CloudUpload size={26} /></div>
            <div>
              <h3 className="text-sm font-bold text-black">Need to upload more documents?</h3>
              <p className="mt-1 text-xs text-gray-500">Click here or drag and drop files to add them to the list.</p>
            </div>
          </section>

        

        </div>
      </div>

      {/* File Details Modal */}
      <Modal
        open={!!selectedFile}
        onCancel={() => setSelectedFile(null)}
        footer={null}
        centered
        width={450}
        closeIcon={<X size={17} />}
        title={<span className="font-black text-black">Document Details</span>}
      >
        {selectedFile && (
          <div className="pt-3">
            {(() => {
              const fileInfo = getFileInfo(selectedFile.type);
              const Icon = fileInfo.icon;
              return (
                <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-4 border border-gray-100">
                  <div className={`rounded-xl p-3 ${fileInfo.color}`}><Icon size={27} /></div>
                  <div className="min-w-0">
                    <h3 className="break-all text-sm font-bold text-black">{selectedFile.name}</h3>
                    <p className="mt-1 text-xs text-gray-500">{fileInfo.label} · {selectedFile.size}</p>
                  </div>
                </div>
              );
            })()}

            <div className="mt-5 space-y-4">
              {[
                ['Uploaded by', selectedFile.uploader],
                ['Folder', selectedFile.folder],
                ['Last modified', selectedFile.date],
                ['Category', CATEGORIES.find((c) => c.key === selectedFile.scope)?.label],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3">
                  <span className="text-xs font-semibold text-gray-500">{label}</span>
                  <span className="text-right text-xs font-bold text-gray-800">{value}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex gap-2">
              <Button block onClick={() => handleDownload(selectedFile)} icon={<Download size={15} />} className="h-10 rounded-xl border-gray-200 font-bold">
                Download
              </Button>
              <Button block onClick={() => setSelectedFile(null)} className="h-10 rounded-xl border-none bg-black font-bold text-[#90EE90] hover:!bg-gray-800 hover:!text-[#90EE90]">
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}