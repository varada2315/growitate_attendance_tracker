import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { LogOut, Clock, Coffee, CheckCircle2, Calendar, PlusCircle, History } from 'lucide-react';
import { format } from 'date-fns';

const UserDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const [status, setStatus] = useState<string>('Absent');
  const [currentLog, setCurrentLog] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [timer, setTimer] = useState<number>(0);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveData, setLeaveData] = useState({ date: format(new Date(), 'yyyy-MM-dd'), type: 'Sick', reason: '' });

  const fetchStatus = useCallback(async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/attendance/today');
      setStatus(response.data.log.status);
      setCurrentLog(response.data.log);
      setTimer(response.data.activeDurationMins * 60);
    } catch (err) {
      setStatus('Absent');
      setCurrentLog(null);
      setTimer(0);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/attendance/history');
      setHistory(response.data);
    } catch (err) {
      console.error('Failed to fetch history');
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    fetchHistory();
  }, [fetchStatus, fetchHistory]);

  useEffect(() => {
    let interval: any;
    if (status === 'Active') {
      interval = setInterval(() => {
        setTimer((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [status]);

  const handlePunchIn = async () => {
    try {
      await axios.post('http://localhost:5000/api/attendance/login');
      fetchStatus();
    } catch (err) {
      alert('Failed to punch in');
    }
  };

  const handlePunchOut = async () => {
    if (!confirm('Are you sure you want to logout?')) return;
    try {
      await axios.post('http://localhost:5000/api/attendance/logout');
      fetchStatus();
      fetchHistory();
    } catch (err) {
      alert('Failed to punch out');
    }
  };

  const handleBreak = async (type: 'start' | 'end') => {
    try {
      await axios.post(`http://localhost:5000/api/attendance/break/${type}`);
      fetchStatus();
    } catch (err) {
      alert(`Failed to ${type} break`);
    }
  };

  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:5000/api/leaves/apply', leaveData);
      alert('Leave application submitted!');
      setShowLeaveModal(false);
    } catch (err) {
      alert('Failed to apply for leave');
    }
  };

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) return <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-white">Loading...</div>;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-4 md:p-8">
      <nav className="flex justify-between items-center mb-8 max-w-6xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-500 to-indigo-500 bg-clip-text text-transparent">
            Growitate
          </h1>
          <p className="text-gray-500 text-sm">Welcome back, {user?.name}</p>
        </div>
        <button onClick={logout} className="p-2 hover:bg-[#1a1a1a] rounded-full transition-colors text-gray-400 hover:text-white border border-[#222]">
          <LogOut size={20} />
        </button>
      </nav>

      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Control Card */}
        <div className="lg:col-span-2 bg-[#111] rounded-3xl border border-[#222] p-8 shadow-2xl relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex justify-between items-start mb-12">
              <div>
                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                  status === 'Active' ? 'bg-green-900/30 text-green-400 border border-green-500/30' :
                  status === 'On Break' ? 'bg-yellow-900/30 text-yellow-400 border border-yellow-500/30' :
                  'bg-red-900/30 text-red-400 border border-red-500/30'
                }`}>
                  {status}
                </span>
                <h2 className="text-5xl font-black mt-4 font-mono tracking-tighter">{formatTime(timer)}</h2>
                <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mt-2">Active Session Duration</p>
              </div>
              <div className="bg-[#1a1a1a] p-4 rounded-2xl border border-[#222]">
                <Clock className="text-blue-500" size={32} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {status === 'Absent' || status === 'Logged Out' ? (
                <button onClick={handlePunchIn} className="col-span-2 py-5 bg-blue-600 hover:bg-blue-700 rounded-2xl font-black text-xl transition-all transform hover:scale-[1.01] active:scale-[0.99] shadow-xl shadow-blue-600/20 uppercase tracking-widest">
                  Punch In
                </button>
              ) : (
                <>
                  {status === 'Active' ? (
                    <button onClick={() => handleBreak('start')} className="py-4 bg-[#1a1a1a] hover:bg-[#222] border border-[#333] rounded-2xl font-bold flex items-center justify-center gap-2 transition-all uppercase text-sm tracking-widest">
                      <Coffee size={18} /> Take Break
                    </button>
                  ) : (
                    <button onClick={() => handleBreak('end')} className="py-4 bg-yellow-600 hover:bg-yellow-700 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all uppercase text-sm tracking-widest">
                      <CheckCircle2 size={18} /> End Break
                    </button>
                  )}
                  <button onClick={handlePunchOut} className="py-4 bg-red-600/10 hover:bg-red-600/20 border border-red-600/30 text-red-500 rounded-2xl font-bold transition-all uppercase text-sm tracking-widest">
                    Punch Out
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600/5 blur-[100px] -mr-32 -mt-32 rounded-full"></div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="bg-[#111] rounded-3xl border border-[#222] p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-6">
              <Calendar className="text-indigo-400" size={20} />
              <h3 className="font-black uppercase text-sm tracking-widest">Today's Stats</h3>
            </div>
            <div className="space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-[#222]">
                <span className="text-gray-500 text-xs font-bold uppercase tracking-widest">Login</span>
                <span className="font-mono text-sm">{currentLog?.login_time ? format(new Date(currentLog.login_time), 'hh:mm a') : '--:--'}</span>
              </div>
              <div className="flex justify-between items-center pb-3 border-b border-[#222]">
                <span className="text-gray-500 text-xs font-bold uppercase tracking-widest">Active</span>
                <span className="font-mono text-sm">{(timer / 3600).toFixed(1)} hrs</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 text-xs font-bold uppercase tracking-widest">Status</span>
                <span className="text-xs font-black uppercase text-blue-400">{status}</span>
              </div>
            </div>
          </div>

          <div onClick={() => setShowLeaveModal(true)} className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl p-6 shadow-xl relative overflow-hidden group cursor-pointer active:scale-95 transition-transform">
            <div className="relative z-10">
              <h3 className="text-white font-black text-lg uppercase tracking-tight mb-1">Apply for Leave</h3>
              <p className="text-blue-100 text-xs font-medium mb-4 opacity-80">Submit and track your requests.</p>
              <div className="inline-flex items-center gap-2 bg-white text-blue-600 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest">
                <PlusCircle size={16} /> New Request
              </div>
            </div>
            <div className="absolute right-[-20px] bottom-[-20px] text-white/10 w-40 h-40 group-hover:rotate-12 transition-transform duration-500">
              <Calendar size={160} />
            </div>
          </div>
        </div>

        {/* History Table */}
        <div className="lg:col-span-3 bg-[#111] rounded-3xl border border-[#222] p-8 shadow-xl">
           <div className="flex items-center gap-3 mb-8">
              <History className="text-gray-500" size={24} />
              <h3 className="text-xl font-black uppercase tracking-tight">Recent Activity</h3>
           </div>
           <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-gray-500 text-[10px] font-black uppercase tracking-widest border-b border-[#222]">
                    <th className="px-4 py-4">Date</th>
                    <th className="px-4 py-4">Login</th>
                    <th className="px-4 py-4">Logout</th>
                    <th className="px-4 py-4">Total Time</th>
                    <th className="px-4 py-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1a1a1a]">
                  {history.map((log) => (
                    <tr key={log._id} className="text-sm border-b border-[#1a1a1a] hover:bg-[#161616] transition-colors">
                      <td className="px-4 py-4 font-bold text-gray-300">{log.date}</td>
                      <td className="px-4 py-4 font-mono text-gray-400">{format(new Date(log.login_time), 'hh:mm a')}</td>
                      <td className="px-4 py-4 font-mono text-gray-400">{log.logout_time ? format(new Date(log.logout_time), 'hh:mm a') : '-'}</td>
                      <td className="px-4 py-4 font-mono text-gray-400">{(log.total_active_mins / 60).toFixed(1)} hrs</td>
                      <td className="px-4 py-4 text-right">
                         <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                           log.status === 'Logged Out' ? 'text-gray-500 bg-gray-500/10' :
                           log.status === 'On Leave' ? 'text-indigo-400 bg-indigo-400/10' :
                           'text-green-400 bg-green-400/10'
                         }`}>
                           {log.status}
                         </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
           </div>
        </div>
      </div>

      {/* Leave Modal */}
      {showLeaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#111] w-full max-w-md p-8 rounded-3xl border border-[#222] shadow-2xl animate-in fade-in zoom-in duration-200">
            <h2 className="text-2xl font-black uppercase mb-6">Request Leave</h2>
            <form onSubmit={handleLeaveSubmit} className="space-y-4">
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1">Date</label>
                <input 
                  type="date" 
                  required 
                  className="w-full bg-[#1a1a1a] border border-[#333] rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
                  value={leaveData.date}
                  onChange={e => setLeaveData({...leaveData, date: e.target.value})}
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1">Type</label>
                <select 
                  className="w-full bg-[#1a1a1a] border border-[#333] rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
                  value={leaveData.type}
                  onChange={e => setLeaveData({...leaveData, type: e.target.value})}
                >
                  <option value="Sick">Sick Leave</option>
                  <option value="Casual">Casual Leave</option>
                  <option value="WFH">Work From Home</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1">Reason</label>
                <textarea 
                  required 
                  rows={3}
                  className="w-full bg-[#1a1a1a] border border-[#333] rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Explain briefly..."
                  value={leaveData.reason}
                  onChange={e => setLeaveData({...leaveData, reason: e.target.value})}
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setShowLeaveModal(false)} className="flex-1 py-3 border border-[#333] rounded-xl font-bold uppercase text-xs tracking-widest hover:bg-[#1a1a1a]">Cancel</button>
                <button type="submit" className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 rounded-xl font-bold uppercase text-xs tracking-widest shadow-lg shadow-blue-600/20">Submit</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserDashboard;
