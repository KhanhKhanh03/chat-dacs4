import { useState, useRef, useEffect, useMemo } from 'react';
import { 
  Search, Info, Paperclip, Send, 
  MoreVertical, AlertCircle, MessageSquare, Users, BellOff, LogOut, Smile, 
  MapPin, Calendar, User, Mail, Briefcase, Award, X, Phone
} from 'lucide-react';
import { Modal, Avatar, Tag, Input } from 'antd';
import MessageBubble from '../components/chat/MessageBubble';
import { mockConversations, mockMessages, mockCurrentUser } from '../mocks/data';

export default function ChatPage() {
  const [activeConv, setActiveConv] = useState(null); 
  const [filterType, setFilterType] = useState('all'); 
  const messagesEndRef = useRef(null);

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchMessageText, setSearchMessageText] = useState('');
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv]);

  const currentMessages = useMemo(() => {
    if (!activeConv) return [];
    let msgs = mockMessages.filter(m => m.conversationId === activeConv._id);
    
    if (isSearchOpen && searchMessageText.trim() !== '') {
      msgs = msgs.filter(m => 
        m.content.toLowerCase().includes(searchMessageText.toLowerCase())
      );
    }
    return msgs;
  }, [activeConv, isSearchOpen, searchMessageText]);

  const getChatPartner = (conv) => {
    if (!conv) return null;
    if (conv.type === 'group') {
      return { 
        name: conv.name, 
        avatar: null, 
        isGroup: true, 
        typeLabel: conv.department ? 'Department' : 'Project' 
      };
    }
    const partner = conv.members.find(m => m._id !== mockCurrentUser._id);
    return { 
      name: partner?.fullName || 'Unknown', 
      avatar: partner?.avatar, 
      isGroup: false,
      ...partner 
    };
  };

  const chatPartner = getChatPartner(activeConv);

  const handleOpenProfile = (user) => {
    if (user.isGroup) return;
    setSelectedUser(user);
    setIsProfileModalOpen(true);
  };

  const filteredConversations = mockConversations.filter(conv => {
    if (filterType === 'unread') return conv.unreadCount > 0;
    if (filterType === 'online') return conv.type === 'private'; 
    return true;
  });

  return (
    <div className="flex h-full bg-white overflow-hidden">
      
      {/* ================= CỘT TRÁI: DANH SÁCH CHAT ================= */}
      <div className="w-80 border-r border-gray-200 flex flex-col flex-shrink-0 bg-white">
        
        <div className="p-3 border-b border-gray-100">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-2.5 text-gray-400 w-4 h-4" />
            <input type="text" placeholder="Search conversations..." className="w-full bg-brand-gray pl-9 pr-3 py-2 rounded-xl text-sm outline-none border-2 border-transparent focus:border-black transition-colors" />
          </div>
          
          <div className="flex gap-2 text-xs font-bold">
            <button onClick={() => setFilterType('all')} className={`px-3 py-1.5 rounded-lg transition-colors border-2 ${filterType === 'all' ? 'bg-black text-brand-mint border-black' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}>All</button>
            <button onClick={() => setFilterType('unread')} className={`px-3 py-1.5 rounded-lg transition-colors border-2 ${filterType === 'unread' ? 'bg-black text-brand-mint border-black' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}>Unread</button>
            <button onClick={() => setFilterType('online')} className={`px-3 py-1.5 rounded-lg transition-colors border-2 ${filterType === 'online' ? 'bg-black text-brand-mint border-black' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}>Online</button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {filteredConversations.map(conv => {
            const partner = getChatPartner(conv);
            const isActive = activeConv?._id === conv._id;
            
            return (
              <div 
                key={conv._id} 
                onClick={() => {
                  setActiveConv(conv);
                  setIsSearchOpen(false);
                  setSearchMessageText('');
                }}
                className={`flex items-center gap-3 p-3 cursor-pointer transition-colors border-l-4 ${isActive ? 'bg-brand-gray border-black' : 'hover:bg-brand-gray border-transparent'}`}
              >
                <div>
                  {partner.avatar ? (
                    <img src={partner.avatar} className="w-12 h-12 rounded-full object-cover border-2 border-black flex-shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-brand-mint text-black flex items-center justify-center font-bold text-lg flex-shrink-0 border-2 border-black">
                      {partner.isGroup ? <Users className="w-6 h-6" /> : partner.name.charAt(0)}
                    </div>
                  )}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center mb-1">
                    <span 
                      className="font-bold text-sm text-black truncate leading-relaxed"
                      style={{ fontFamily: 'Arial, sans-serif' }}
                    >
                      {partner.name}
                    </span>
                    <span className="text-[10px] text-gray-400 font-semibold whitespace-nowrap ml-2">10:30 AM</span>
                  </div>
                  <p className={`text-xs truncate ${conv.unreadCount > 0 ? 'text-black font-bold' : 'text-gray-500'}`}>
                    {conv.lastMessage?.content}
                  </p>
                </div>
                
                {conv.unreadCount > 0 && (
                  <div className="flex-shrink-0 w-5 h-5 rounded-full bg-black text-brand-mint text-[10px] flex items-center justify-center font-bold">
                    {conv.unreadCount}
                  </div>
                )}
              </div>
            );
          })}
          
          <div className="p-4 mt-2">
            <button className="w-full flex items-center justify-center gap-2 text-sm text-black bg-white hover:bg-brand-gray py-2.5 rounded-xl font-bold transition border-2 border-gray-200 hover:border-black">
              <AlertCircle className="w-4 h-4" /> Report to Admin
            </button>
          </div>
        </div>
      </div>

      {/* ================= CỘT GIỮA: VÙNG CHAT ================= */}
      <div className="flex-1 flex flex-col min-w-0 bg-brand-gray relative">
        
        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400 p-6 text-center">
            <div className="w-24 h-24 bg-gray-200 rounded-3xl flex items-center justify-center mb-6 shadow-inner transform -rotate-6">
              <MessageSquare className="w-12 h-12 text-black" />
            </div>
            <h2 className="text-2xl font-bold text-black mb-2">Select a conversation</h2>
            <p className="text-sm text-gray-500 max-w-xs font-medium">Start collaborating by choosing a chat on the left or find a colleague.</p>
          </div>
        ) : (
          <>
            <div className="h-16 bg-white border-b border-gray-200 flex flex-col flex-shrink-0 shadow-sm z-10">
              <div className="h-full flex items-center justify-between px-6">
                <div className="flex items-center gap-3">
                  <div>
                    {chatPartner.avatar ? (
                      <img src={chatPartner.avatar} className="w-10 h-10 rounded-full object-cover border-2 border-black" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-brand-mint text-black flex items-center justify-center font-bold border-2 border-black">
                        {chatPartner.isGroup ? <Users className="w-5 h-5" /> : chatPartner.name.charAt(0)}
                      </div>
                    )}
                  </div>
                  
                  <div>
                    <h3 
                      className="font-bold text-black text-base flex items-center gap-2 leading-relaxed"
                      style={{ fontFamily: 'Arial, sans-serif' }}
                    >
                      {chatPartner.name}
                      {chatPartner.isGroup && (
                        <span className="text-[10px] bg-brand-gray border border-gray-300 px-2 py-0.5 rounded-md font-semibold text-gray-600">{chatPartner.typeLabel}</span>
                      )}
                    </h3>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">
                      {activeConv.type === 'group' 
                        ? `${activeConv.members.length} members` 
                        : (chatPartner.status === 'active' ? 'Online' : 'Offline')}
                    </p>
                  </div>
                </div>
                
                <div className="flex gap-2 text-gray-500">
                  <button 
                    onClick={() => {
                      setIsSearchOpen(!isSearchOpen);
                      setSearchMessageText('');
                    }} 
                    className={`p-2 rounded-full transition ${isSearchOpen ? 'bg-black text-brand-mint' : 'hover:bg-brand-gray hover:text-black'}`}
                  >
                    <Search className="w-5 h-5" />
                  </button>
                  
                  <button 
                    onClick={() => setIsRightPanelOpen(!isRightPanelOpen)} 
                    className={`p-2 rounded-full transition-colors ${
                      isRightPanelOpen 
                        ? 'text-brand-mint bg-transparent' 
                        : 'text-gray-500 hover:bg-brand-gray hover:text-black'
                    }`}
                  >
                    <Info className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {isSearchOpen && (
                <div className="px-6 py-2 bg-gray-50 border-t border-gray-200 animate-slide-down">
                  <Input 
                    autoFocus
                    placeholder="Type keyword to search in this chat..." 
                    value={searchMessageText}
                    onChange={(e) => setSearchMessageText(e.target.value)}
                    prefix={<Search className="w-4 h-4 text-gray-400" />}
                    allowClear
                    className="w-full rounded-lg border-gray-300"
                  />
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-2 custom-scrollbar">
              <div className="text-center my-4">
                <span className="text-[11px] bg-gray-200 text-gray-600 font-bold px-3 py-1 rounded-full">Today</span>
              </div>
              
              {currentMessages.length > 0 ? (
                currentMessages.map(msg => (
                  <MessageBubble key={msg._id} message={msg} isMine={msg.sender._id === mockCurrentUser._id} />
                ))
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-gray-400">
                  <Search className="w-10 h-10 mb-2 opacity-50" />
                  <p>No messages found matching "{searchMessageText}"</p>
                </div>
              )}
              
              {/* CHỈ HIỂN THỊ TYPING INDICATOR KHI ONLINE */}
              {chatPartner.status === 'active' && !chatPartner.isGroup && (
                <div className="flex items-center gap-2 mt-4 ml-2">
                  <div className="flex gap-1 bg-white border border-gray-200 px-3 py-2.5 rounded-2xl rounded-bl-none shadow-sm w-fit">
                    <div className="w-1.5 h-1.5 bg-black rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-1.5 h-1.5 bg-black rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-1.5 h-1.5 bg-black rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            <div className="p-4 bg-white border-t border-gray-200 flex-shrink-0">
              <div className="flex items-center gap-2 bg-brand-gray border-2 border-gray-200 rounded-2xl px-3 py-2 focus-within:border-black transition-all shadow-sm">
                <button className="text-gray-500 hover:text-black transition"><Paperclip className="w-5 h-5" /></button>
                <input type="text" placeholder="Type a message..." className="flex-1 bg-transparent outline-none text-sm text-black placeholder-gray-500 font-medium" />
                <button className="text-gray-500 hover:text-black transition"><Smile className="w-5 h-5" /></button>
                <button className="bg-brand-mint text-white p-2.5 rounded-xl hover:bg-green-400 transition shadow-md">
                  <Send className="w-4 h-4 ml-0.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {activeConv && isRightPanelOpen && (
        <div className="w-72 border-l border-gray-200 bg-white flex flex-col flex-shrink-0 animate-slide-left">
          <div className="flex justify-between items-center p-4 border-b border-gray-200">
            <h3 className="font-bold text-black">Details</h3>
            <button 
              onClick={() => setIsRightPanelOpen(false)}
              className="text-gray-400 hover:text-black transition"
            >
              <MoreVertical className="w-5 h-5" />
            </button>
          </div>
          
          <div className="flex flex-col items-center mt-8 px-4 text-center">
            <div 
              onClick={() => handleOpenProfile(chatPartner)} 
              className="cursor-pointer hover:scale-105 transition-transform"
              title="Click to view profile"
            >
              {chatPartner.avatar ? (
                <img src={chatPartner.avatar} className="w-24 h-24 rounded-full object-cover mb-4 border-4 border-black shadow-lg" />
              ) : (
                <div className="w-24 h-24 rounded-full bg-brand-mint text-black flex items-center justify-center font-bold text-3xl mb-4 border-4 border-black shadow-lg">
                  {chatPartner.isGroup ? <Users className="w-10 h-10" /> : chatPartner.name.charAt(0)}
                </div>
              )}
            </div>
            
            <h3 
              className="font-bold text-xl text-black leading-normal tracking-normal text-center px-2"
              style={{ fontFamily: 'Arial, sans-serif' }}
            >
              {chatPartner.name}
            </h3>
            
            {!chatPartner.isGroup && (
              <div className="flex flex-col items-center mt-1">
                <p className="text-sm text-gray-500 font-semibold">
                  {chatPartner.department?.name || 'Employee'}
                </p>
                <p className={`text-xs font-bold mt-1 ${chatPartner.status === 'active' ? 'text-green-600' : 'text-gray-400'}`}>
                  {chatPartner.status === 'active' ? '● Online' : '● Offline'}
                </p>
              </div>
            )}

            {chatPartner.isGroup && (
              <span className="text-[11px] bg-brand-mint text-black border border-black px-3 py-1 rounded-full mt-2 font-bold uppercase tracking-wider">
                Group {chatPartner.typeLabel}
              </span>
            )}
          </div>

          {chatPartner.isGroup && (
            <div className="mt-8 px-6 flex flex-col gap-3">
              <button className="flex items-center justify-center gap-2 w-full py-2 bg-brand-gray hover:bg-gray-200 border border-gray-200 rounded-lg text-sm font-bold transition"><Users className="w-4 h-4" /> View Members</button>
              <button className="flex items-center justify-center gap-2 w-full py-2 bg-brand-gray hover:bg-gray-200 border border-gray-200 rounded-lg text-sm font-bold transition text-orange-600"><BellOff className="w-4 h-4" /> Mute Notifications</button>
              <button className="flex items-center justify-center gap-2 w-full py-2 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg text-sm font-bold transition text-red-600 mt-4"><LogOut className="w-4 h-4" /> Leave Group</button>
            </div>
          )}

          <div className="mt-auto p-6 border-t border-gray-100">
             <h4 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-4">Shared Files</h4>
             <p className="text-sm text-gray-400 text-center font-medium bg-brand-gray py-4 rounded-xl border border-dashed border-gray-300">No files shared yet.</p>
          </div>
        </div>
      )}

      {/* ================= MODAL XEM PROFILE ================= */}
      <Modal
        title={null}
        open={isProfileModalOpen}
        onCancel={() => setIsProfileModalOpen(false)}
        footer={null}
        width={480}
        centered
        closeIcon={
          <div className="bg-white hover:bg-gray-50 transition-colors w-9 h-9 flex items-center justify-center rounded-lg shadow-sm border border-gray-300">
            <X className="w-5 h-5 text-black" strokeWidth={2.5} />
          </div>
        }
        styles={{ 
          body: { padding: 0 }, 
          header: { padding: 0, background: 'transparent', position: 'absolute', top: 12, right: 12, zIndex: 50, width: 'auto' } 
        }}
        className="overflow-hidden rounded-3xl"
      >
        {selectedUser && (
          <div className="bg-white">
            <div className="h-32 bg-gradient-to-r from-gray-900 via-gray-800 to-black relative">
              <div className="absolute bottom-0 left-0 w-full h-16 bg-gradient-to-t from-white to-transparent"></div>
            </div>
            
            <div className="px-6 relative pb-4">
              <div className="flex justify-between items-end -mt-12 mb-4">
                <div className="relative">
                  {selectedUser.avatar ? (
                    <Avatar size={100} src={selectedUser.avatar} className="border-4 border-white shadow-lg" />
                  ) : (
                    <Avatar size={100} className="bg-brand-mint text-black font-bold border-4 border-white shadow-lg text-4xl">
                      {selectedUser.fullName.charAt(0)}
                    </Avatar>
                  )}
                  {/* CHẤM TRẠNG THÁI: XANH NẾU ONLINE, XÁM NẾU OFFLINE */}
                  <div 
                    className={`absolute bottom-2 right-2 w-4 h-4 border-2 border-white rounded-full ${
                      selectedUser.status === 'active' ? 'bg-green-500' : 'bg-gray-400'
                    }`}
                  ></div>
                </div>
                <Tag color={selectedUser.status === 'active' ? 'green' : 'default'} className={`${selectedUser.status === 'active' ? 'bg-brand-mint text-black' : 'bg-gray-200 text-gray-600'} border-none font-bold uppercase px-3 py-1 mb-2 rounded-full`}>
                  {selectedUser.status === 'active' ? 'Online' : 'Offline'}
                </Tag>
              </div>
              
              <div>
                <h2 
                  className="text-2xl font-bold text-black" 
                  style={{ fontFamily: 'Arial, sans-serif', lineHeight: '1.4' }}
                >
                  {selectedUser.fullName}
                </h2>
                <p className="text-gray-500 font-bold mt-1">{selectedUser.level || 'Employee'}</p>
              </div>
            </div>

            <div className="px-6 pb-6 space-y-4">
              <div className="bg-brand-gray p-4 rounded-xl space-y-3 text-sm">
                <div className="flex justify-between border-b border-gray-200 pb-2">
                   <span className="text-gray-500 font-bold flex items-center gap-2"><MapPin className="w-4 h-4"/> Department</span>
                   <span className="font-bold text-black">{selectedUser.department?.name || 'N/A'}</span>
                </div>
                <div className="flex justify-between border-b border-gray-200 pb-2">
                   <span className="text-gray-500 font-bold flex items-center gap-2"><Mail className="w-4 h-4"/> Email</span>
                   <span className="font-bold text-black">{selectedUser.email || 'N/A'}</span>
                </div>
                <div className="flex justify-between border-b border-gray-200 pb-2">
                   <span className="text-gray-500 font-bold flex items-center gap-2"><Phone className="w-4 h-4"/> Phone</span>
                   <span className="font-bold text-black">{selectedUser.phone || 'N/A'}</span>
                </div>
                <div className="flex justify-between border-b border-gray-200 pb-2">
                   <span className="text-gray-500 font-bold flex items-center gap-2"><Calendar className="w-4 h-4"/> Birthday</span>
                   <span className="font-bold text-black">{selectedUser.dob || 'N/A'}</span>
                </div>
                <div className="flex justify-between border-b border-gray-200 pb-2">
                   <span className="text-gray-500 font-bold flex items-center gap-2"><User className="w-4 h-4"/> Gender</span>
                   <span className="font-bold text-black">{selectedUser.gender || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                   <span className="text-gray-500 font-bold flex items-center gap-2"><Award className="w-4 h-4"/> Tenure</span>
                   <span className="font-bold text-black">{selectedUser.tenure || 'N/A'}</span>
                </div>
              </div>
              
              <div>
                <h4 className="font-bold text-black mb-2 text-sm uppercase">Professional Bio</h4>
                <p className="text-gray-600 text-sm leading-relaxed bg-white border border-gray-100 p-3 rounded-lg mb-4">
                  {selectedUser.bio || 'No bio provided.'}
                </p>

                <h4 className="font-bold text-black mb-2 text-sm uppercase">Skills & Stack</h4>
                <div className="flex flex-wrap gap-2">
                  {selectedUser.skills && selectedUser.skills.length > 0 ? (
                    selectedUser.skills.map((skill, index) => (
                      <Tag 
                        key={index} 
                        className="bg-brand-gray border-none font-bold text-black px-3 py-1 rounded-md m-0"
                      >
                        {skill}
                      </Tag>
                    ))
                  ) : (
                    <span className="text-gray-400 text-sm">No skills listed.</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

    </div>
  );
}