import { useState } from 'react';
import { Tabs } from 'antd';
import { 
  UserOutlined, 
  ApartmentOutlined, 
  TeamOutlined, 
  MessageOutlined, 
  HistoryOutlined 
} from '@ant-design/icons';

// Import 5 Component con đã tạo
import UserManagementTab from '../components/admin/UserManagementTab';
import DepartmentManagementTab from '../components/admin/DepartmentManagementTab';
import GroupChatManagementTab from '../components/admin/GroupChatManagementTab';
import MessageMonitorTab from '../components/admin/MessageMonitorTab';
import ActivityLogTab from '../components/admin/ActivityLogTab';

export default function AdminSettingsPage() {
  const [activeTab, setActiveTab] = useState('1');

  return (
    <div className="p-6 h-full overflow-y-auto bg-brand-gray custom-scrollbar">
      <div className="max-w-7xl mx-auto">
        
        {/* Header của trang */}
        <div className="mb-6">
          <h1 className="text-2xl font-black text-black">System Administration</h1>
          <p className="text-gray-500 mt-1 font-medium">
            Manage employees, departments, groups, and monitor system activity.
          </p>
        </div>

        {/* Khối Tabs */}
        <Tabs 
          activeKey={activeTab} 
          onChange={setActiveTab} 
          size="large" 
          className="admin-tabs"
        >
          <Tabs.TabPane 
            tab={<span className="font-bold flex items-center gap-2"><UserOutlined /> Users</span>} 
            key="1"
          >
            <UserManagementTab />
          </Tabs.TabPane>

          <Tabs.TabPane 
            tab={<span className="font-bold flex items-center gap-2"><ApartmentOutlined /> Departments</span>} 
            key="2"
          >
            <DepartmentManagementTab />
          </Tabs.TabPane>

          <Tabs.TabPane 
            tab={<span className="font-bold flex items-center gap-2"><TeamOutlined /> Group Chats</span>} 
            key="3"
          >
            <GroupChatManagementTab />
          </Tabs.TabPane>

          <Tabs.TabPane 
            tab={<span className="font-bold flex items-center gap-2"><MessageOutlined /> Messages</span>} 
            key="4"
          >
            <MessageMonitorTab />
          </Tabs.TabPane>

          <Tabs.TabPane 
            tab={<span className="font-bold flex items-center gap-2"><HistoryOutlined /> Logs</span>} 
            key="5"
          >
            <ActivityLogTab />
          </Tabs.TabPane>
        </Tabs>

      </div>
    </div>
  );
}