import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { PackageOpen } from 'lucide-react';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login, user } = useAuth();
  const navigate = useNavigate();

  if (user) { navigate('/'); return null; }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (login(username, password)) navigate('/');
    else setError('Неверные логин или пароль');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-purple-900 to-indigo-900 flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-500/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-indigo-500/20 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl" />
      </div>
      <div className="relative w-full max-w-md animate-fadeIn">
        <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-8 shadow-2xl border border-white/10">
          <div className="text-center mb-8">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/30 mb-4">
              <PackageOpen className="text-white" size={32} />
            </div>
            <h1 className="text-3xl font-bold text-white mb-1">YourBox</h1>
            <p className="text-indigo-300 text-sm">Система управления пунктом выдачи</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-indigo-200 mb-1.5">Логин</label>
              <input type="text" value={username} onChange={e => { setUsername(e.target.value); setError(''); }}
                className="w-full px-4 py-3 bg-white/10 border border-white/10 rounded-xl text-white placeholder-indigo-400 focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-transparent transition-all"
                placeholder="Введите логин" />
            </div>
            <div>
              <label className="block text-sm font-medium text-indigo-200 mb-1.5">Пароль</label>
              <input type="password" value={password} onChange={e => { setPassword(e.target.value); setError(''); }}
                className="w-full px-4 py-3 bg-white/10 border border-white/10 rounded-xl text-white placeholder-indigo-400 focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-transparent transition-all"
                placeholder="Введите пароль" />
            </div>
            {error && <div className="text-rose-400 text-sm text-center bg-rose-500/10 py-2 rounded-lg">{error}</div>}
            <button type="submit" className="w-full py-3 bg-gradient-to-r from-amber-400 to-orange-500 text-white font-semibold rounded-xl hover:from-amber-500 hover:to-orange-600 transition-all shadow-lg shadow-orange-500/30 hover:shadow-orange-500/50">
              Войти в систему
            </button>
          </form>
          <p className="text-center text-xs text-indigo-400 mt-6">По умолчанию: admin / admin</p>
        </div>
      </div>
    </div>
  );
}
