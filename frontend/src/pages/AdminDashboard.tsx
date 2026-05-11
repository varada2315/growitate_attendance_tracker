import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { LogOut, Users, FileSpreadsheet, Activity, CheckCircle, XCircle, BarChart3, Clock } from 'lucide-react';
import { format } from 'date-fns';

const AdminDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'feed' | 'analytics'>('feed');
  const [dashboardData, setDashboardData] = useState<any[]>([]);
  const [pendingLeaves, setPendingLeaves] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [dashRes, leaveRes, analyticsRes] = await Promise.all([
          axios.get('http://localhost:5000/api/admin/dashboard'),
          axios.get('http://localhost:5000/api/admin/leaves'),
          axios.get('http://localhost:5000/api/admin/analytics')
        ]);
        setDashboardData(dashRes.data);
        setPendingLeaves(leaveRes.data);
        setAnalytics(analyticsRes.data);
      } catch (err) {
        console.error('Failed to fetch admin data');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleLeaveAction = async (id: string, status: 'Approved' | 'Rejected') => {
    try {
      await axios.put(`http://localhost:5000/api/admin/leaves/${id}`, { status });
      setPendingLeaves(prev => prev.filter(l => l._id !== id));
      // Refresh analytics if needed
    } catch (err) {
      alert('Action failed');
    }
  };

  const handleExport = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/admin/export?range=previous_week', {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `attendance_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
      document.body.appendChild(link);
      link.click();
    } catch (err) {
      alert('Export failed');
    }
  };

  if (loading) return <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-white text-lg font-black uppercase tracking-widest">Initializing Admin Core...</div>;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-4 md:p-8 font-sans">
      <nav className="flex justify-between items-center mb-12 max-w-7xl mx-auto">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 bg-blue-600 rounded-2xl flex items-center justify-center shadow-xl shadow-blue-600/20">
            <Activity className="text-white" size={28} />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight uppercase leading-none">Growitate Admin</h1>
            <p className="text-gray-500 text-[10px] font-black uppercase tracking-[0.2em] mt-1">Management Console</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={handleExport} className="flex items-center gap-2 px-5 py-3 bg-[#111] hover:bg-[#1a1a1a] border border-[#222] rounded-2xl text-xs font-black uppercase tracking-widest transition-all">
            <FileSpreadsheet size={16} className="text-green-500" /> Export Excel
          </button>
          <button onClick={logout} className="p-3 hover:bg-[#1a1a1a] rounded-2xl border border-[#222] transition-colors text-gray-400 hover:text-white">
            <LogOut size={20} />
          </button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto space-y-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            { label: 'Employees', val: dashboardData.length, color: 'text-white' },
            { label: 'Present', val: dashboardData.filter(d => d.status === 'Active' || d.status === 'Logged Out').length, color: 'text-green-500' },
            { label: 'On Leave', val: dashboardData.filter(d => d.status === 'On Leave').length, color: 'text-indigo-400' },
            { label: 'Absent', val: dashboardData.filter(d => d.status === 'Absent').length, color: 'text-red-500' }
          ].map((s, i) => (
            <div key={i} className="bg-[#111] p-6 rounded-3xl border border-[#222] shadow-sm">
              <p className="text-gray-500 text-[10px] font-black uppercase tracking-widest mb-1">{s.label}</p>
              <h4 className={`text-3xl font-black ${s.color}`}>{s.val}</h4>
            </div>
          ))}
        </div>

        <div className="flex gap-2 p-1 bg-[#111] rounded-2xl border border-[#222] w-fit">
          <button 
            onClick={() => setActiveTab('feed')}
            className={`px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'feed' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-gray-500 hover:text-white'}`}
          >
            Live Feed
          </button>
          <button 
            onClick={() => setActiveTab('analytics')}
            className={`px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'analytics' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-gray-500 hover:text-white'}`}
          >
            Weekly Analytics
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            {activeTab === 'feed' ? (
              <div className="bg-[#111] rounded-[2rem] border border-[#222] overflow-hidden shadow-2xl">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-[#222] bg-[#161616]">
                      <th className="px-6 py-5 text-[10px] font-black uppercase tracking-widest text-gray-500">Employee</th>
                      <th className="px-6 py-5 text-[10px] font-black uppercase tracking-widest text-gray-500">In Time</th>
                      <th className="px-6 py-5 text-[10px] font-black uppercase tracking-widest text-gray-500">Duration</th>
                      <th className="px-6 py-5 text-[10px] font-black uppercase tracking-widest text-gray-500 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#222]">
                    {dashboardData.map((emp) => (
                      <tr key={emp.id} className="hover:bg-[#161616] transition-colors group">
                        <td className="px-6 py-4">
                          <div className="font-bold text-gray-200 group-hover:text-white">{emp.name}</div>
                          <div className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">{emp.employee_id}</div>
                        </td>
                        <td className="px-6 py-4 text-sm font-mono text-gray-400 italic">
                          {emp.login_time ? format(new Date(emp.login_time), 'hh:mm a') : '--:--'}
                        </td>
                        <td className="px-6 py-4">
                           <div className="flex items-center gap-2 text-sm font-mono text-gray-400">
                             <Clock size={14} className="text-gray-600" />
                             {(emp.activeDurationMins / 60).toFixed(1)} hrs
                           </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className={`px-2 py-1 rounded text-[10px] font-black uppercase ${
                            emp.status === 'Active' ? 'bg-green-900/30 text-green-400' :
                            emp.status === 'On Break' ? 'bg-yellow-900/30 text-yellow-400' :
                            emp.status === 'Logged Out' ? 'bg-gray-800 text-gray-400' :
                            emp.status === 'On Leave' ? 'bg-indigo-900/30 text-indigo-400' :
                            'bg-red-900/30 text-red-400'
                          }`}>
                            {emp.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {analytics.map((item) => (
                  <div key={item.id} className="bg-[#111] p-6 rounded-3xl border border-[#222] hover:border-blue-500/30 transition-colors">
                    <div className="flex justify-between items-start mb-6">
                       <div>
                         <h4 className="font-bold text-lg">{item.name}</h4>
                         <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Weekly Performance</p>
                       </div>
                       <BarChart3 className="text-blue-500" size={20} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                       <div className="bg-[#1a1a1a] p-3 rounded-2xl">
                          <p className="text-[9px] font-bold text-gray-500 uppercase mb-1">Present</p>
                          <p className="text-xl font-black">{item.totalDaysPresent} Days</p>
                       </div>
                       <div className="bg-[#1a1a1a] p-3 rounded-2xl">
                          <p className="text-[9px] font-bold text-gray-500 uppercase mb-1">Avg Hours</p>
                          <p className="text-xl font-black text-blue-400">{item.avgHoursPerDay}h</p>
                       </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Leave Requests Sidebar */}
          <div className="space-y-6">
            <h3 className="text-sm font-black uppercase tracking-[0.2em] flex items-center gap-3 text-gray-500">
              Pending Requests <span className="h-5 w-5 bg-blue-600 text-white rounded-full flex items-center justify-center text-[10px] leading-none">{pendingLeaves.length}</span>
            </h3>
            <div className="space-y-4">
              {pendingLeaves.length === 0 ? (
                <div className="p-12 text-center text-gray-600 bg-[#111] rounded-[2rem] border border-dashed border-[#222]">
                  <CheckCircle size={32} className="mx-auto mb-3 opacity-20" />
                  <p className="text-xs font-bold uppercase tracking-widest">System Clear</p>
                </div>
              ) : (
                pendingLeaves.map((leave) => (
                  <div key={leave._id} className="bg-[#111] border border-[#222] p-6 rounded-3xl space-y-5 shadow-lg">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-black text-lg leading-tight">{leave.user_id?.name}</div>
                        <div className="text-[10px] text-blue-500 font-black uppercase tracking-widest mt-1">{leave.type} LEAVE</div>
                      </div>
                      <div className="text-[10px] font-mono text-gray-500 bg-[#1a1a1a] px-2 py-1 rounded border border-[#222]">{leave.date}</div>
                    </div>
                    <p className="text-xs text-gray-400 leading-relaxed italic">"{leave.reason}"</p>
                    <div className="flex gap-3">
                      <button 
                        onClick={() => handleLeaveAction(leave._id, 'Approved')}
                        className="flex-1 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-green-600/10"
                      >
                        Approve
                      </button>
                      <button 
                        onClick={() => handleLeaveAction(leave._id, 'Rejected')}
                        className="flex-1 py-3 bg-[#1a1a1a] hover:bg-red-600/10 border border-[#222] hover:border-red-600/30 text-gray-500 hover:text-red-500 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
