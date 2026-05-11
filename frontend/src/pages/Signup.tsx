import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import { UserPlus, Loader2 } from 'lucide-react';

const Signup: React.FC = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    employee_id: '',
    department: '',
    role: 'user'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await axios.post('http://localhost:5000/api/auth/register', formData);
      navigate('/login');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a] px-4 py-12">
      <div className="max-w-md w-full space-y-8 p-8 bg-[#111] rounded-2xl border border-[#222] shadow-2xl">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 bg-blue-600 rounded-xl flex items-center justify-center mb-4">
            <UserPlus className="text-white h-6 w-6" />
          </div>
          <h2 className="text-3xl font-extrabold text-white tracking-tight">Join Growitate</h2>
          <p className="mt-2 text-sm text-gray-400">Create your employee account</p>
        </div>
        
        <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-900/30 border border-red-500/50 text-red-400 p-3 rounded-lg text-sm text-center">
              {error}
            </div>
          )}
          
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-1">Full Name</label>
              <input name="name" type="text" required className="w-full px-4 py-2.5 bg-[#1a1a1a] border border-[#333] rounded-lg text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="John Doe" onChange={handleChange} />
            </div>
            <div className="col-span-2">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-1">Email</label>
              <input name="email" type="email" required className="w-full px-4 py-2.5 bg-[#1a1a1a] border border-[#333] rounded-lg text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="john@growitate.com" onChange={handleChange} />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-1">Employee ID</label>
              <input name="employee_id" type="text" required className="w-full px-4 py-2.5 bg-[#1a1a1a] border border-[#333] rounded-lg text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="GR-1234" onChange={handleChange} />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-1">Department</label>
              <input name="department" type="text" required className="w-full px-4 py-2.5 bg-[#1a1a1a] border border-[#333] rounded-lg text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Sales" onChange={handleChange} />
            </div>
            <div className="col-span-2">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-1">Password</label>
              <input name="password" type="password" required className="w-full px-4 py-2.5 bg-[#1a1a1a] border border-[#333] rounded-lg text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="••••••••" onChange={handleChange} />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none transition-all disabled:opacity-50 mt-6"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Create Account'}
          </button>
          
          <div className="text-center text-sm text-gray-500">
            Already have an account? <Link to="/login" className="text-blue-500 hover:text-blue-400 font-medium">Sign In</Link>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Signup;
