import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../context/authStore';
import toast from 'react-hot-toast';

const RegisterPage: React.FC = () => {
  const { register, isLoading } = useAuthStore();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ firstName: '', lastName: '', username: '', email: '', password: '', role: 'student' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) { toast.error('Password must be at least 8 characters'); return; }
    try {
      await register(form);
      toast.success('Account created! Welcome to I-STEP 🎉');
      navigate('/dashboard');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Registration failed');
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left — dark green */}
      <div className="w-2/5 bg-plmun-green flex flex-col items-center justify-center p-12 text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <svg width="100%" height="100%"><defs><pattern id="rg" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 20 H40 M20 0 V40" stroke="#c9a84c" strokeWidth="0.5" fill="none"/></pattern></defs><rect width="100%" height="100%" fill="url(#rg)"/></svg>
        </div>

        <button onClick={() => navigate('/')}
          className="absolute top-6 left-6 flex items-center gap-2 text-white/60 hover:text-white transition-colors group">
          <svg className="w-5 h-5 group-hover:-translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          <span className="text-sm font-semibold tracking-wide">Home</span>
        </button>

        <div className="relative flex flex-col items-center">
          <img src={process.env.PUBLIC_URL + '/plmun-seal.png'} alt="PLMUN Seal"
            className="w-28 h-28 object-contain mb-6 drop-shadow-2xl" />
          <h1 className="font-black text-5xl tracking-widest text-white mb-2">I-STEP</h1>
          <div className="w-12 h-0.5 bg-plmun-gold mb-4" />
          <p className="text-center text-white/60 text-sm leading-relaxed">
            Interactive Student-Teacher<br />Engagement Platform
          </p>
          <p className="text-center text-white/30 text-xs mt-4 tracking-wider uppercase">
            Pamantasan ng Lungsod ng Muntinlupa
          </p>
        </div>
      </div>

      {/* Right — light */}
      <div className="flex-1 bg-plmun-green-pale flex flex-col items-center justify-center p-12 overflow-y-auto">
        <div className="w-full max-w-md">
          <h2 className="font-black text-4xl text-plmun-green tracking-widest mb-2">CREATE ACCOUNT</h2>
          <p className="text-plmun-green/40 text-sm mb-6">Register with your university credentials.</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Name */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'First Name', key: 'firstName', placeholder: 'Juan' },
                { label: 'Last Name', key: 'lastName', placeholder: 'Dela Cruz' },
              ].map(f => (
                <div key={f.key}>
                  <label className="block font-bold text-plmun-green text-sm mb-2">{f.label}</label>
                  <input type="text" required value={(form as any)[f.key]}
                    onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                    placeholder={f.placeholder}
                    className="w-full px-5 py-3 rounded-2xl bg-white border-2 border-plmun-green/10 focus:border-plmun-gold outline-none text-plmun-green placeholder-plmun-green/30 text-sm transition-colors"
                  />
                </div>
              ))}
            </div>

            {/* School ID */}
            <div>
              <label className="block font-bold text-plmun-green text-sm mb-2">School ID</label>
              <input type="text" required value={form.username}
                onChange={e => setForm({ ...form, username: e.target.value.trim() })}
                placeholder={form.role === 'student' ? 'e.g. 2021-00123' : 'e.g. EMP-00456'}
                className="w-full px-5 py-3 rounded-2xl bg-white border-2 border-plmun-green/10 focus:border-plmun-gold outline-none text-plmun-green placeholder-plmun-green/30 text-sm transition-colors"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block font-bold text-plmun-green text-sm mb-2">Institutional Email</label>
              <input type="email" required value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="student_id@plmun.edu.ph"
                className="w-full px-5 py-3 rounded-2xl bg-white border-2 border-plmun-green/10 focus:border-plmun-gold outline-none text-plmun-green placeholder-plmun-green/30 text-sm transition-colors"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block font-bold text-plmun-green text-sm mb-2">Password</label>
              <div className="relative">
                <input type={showPassword ? 'text' : 'password'} required value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  placeholder="Min. 8 characters"
                  className="w-full px-5 py-3 pr-12 rounded-2xl bg-white border-2 border-plmun-green/10 focus:border-plmun-gold outline-none text-plmun-green placeholder-plmun-green/30 text-sm transition-colors"
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-plmun-green/40 hover:text-plmun-green transition-colors">
                  {showPassword
                    ? <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                    : <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                  }
                </button>
              </div>
            </div>

            {/* Role */}
            <div>
              <label className="block font-bold text-plmun-green text-sm mb-2">I am a...</label>
              <div className="grid grid-cols-2 gap-3">
                {(['student', 'teacher'] as const).map(r => (
                  <button key={r} type="button" onClick={() => setForm({ ...form, role: r })}
                    className={`py-4 rounded-2xl border-2 font-black text-sm tracking-wider transition-all ${
                      form.role === r
                        ? 'bg-plmun-green text-white border-plmun-green shadow-lg'
                        : 'bg-white text-plmun-green border-plmun-green/30 hover:border-plmun-green hover:bg-plmun-green hover:text-white'
                    }`}>
                    {r === 'student' ? '🎓 STUDENT' : '👩‍🏫 PROFESSOR'}
                  </button>
                ))}
              </div>
            </div>

            {/* Submit */}
            <div className="flex flex-col items-center gap-4 pt-2">
              <button type="submit" disabled={isLoading}
                className="w-full bg-plmun-green hover:bg-plmun-green-light text-white font-black text-base py-3.5 rounded-2xl transition-all disabled:opacity-60 tracking-widest shadow-lg">
                {isLoading ? 'CREATING...' : 'REGISTER'}
              </button>
            </div>
          </form>

          <p className="text-center text-sm text-plmun-green/50 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-plmun-green font-semibold underline underline-offset-2 hover:text-plmun-gold transition-colors">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
