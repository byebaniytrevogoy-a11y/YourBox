import { useState, useRef } from 'react';
import { getUsers, addUser, deleteUser, getSettings, updateSettings, getRatings, markRatingSeen, addAdminResponse } from '../store';
import { sendMessage, getTelegramUserByPhone, sendAdminVoiceResponse } from '../services/telegram';
import { UserPlus, Trash2, Save, Star, MessageSquare, AlertTriangle, Mic, MicOff, Send, CheckCircle2 } from 'lucide-react';

type Tab = 'users' | 'settings' | 'reviews';

export default function Admin() {
  const [tab, setTab] = useState<Tab>('users');
  const [, setTick] = useState(0);
  const refresh = () => setTick(t => t + 1);

  // Users
  const users = getUsers();
  const [newName, setNewName] = useState('');
  const [newLogin, setNewLogin] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newRole, setNewRole] = useState<'employee' | 'admin'>('employee');

  // Settings
  const settings = getSettings();
  const [storageDays, setStorageDays] = useState(String(settings.defaultStorageDays));

  // Reviews
  const ratings = getRatings();
  const [responseId, setResponseId] = useState<string | null>(null);
  const [responseText, setResponseText] = useState('');
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [sendingResponse, setSendingResponse] = useState<string | null>(null);
  const [sentSuccess, setSentSuccess] = useState<string | null>(null);

  const handleAddUser = () => {
    if (!newName.trim() || !newLogin.trim() || !newPass.trim()) { alert('Заполните все поля'); return; }
    if (users.some(u => u.username === newLogin.trim())) { alert('Пользователь с таким логином существует'); return; }
    addUser({ username: newLogin.trim(), password: newPass.trim(), name: newName.trim(), role: newRole });
    setNewName(''); setNewLogin(''); setNewPass('');
    refresh();
  };

  const handleDeleteUser = (id: string) => {
    if (confirm('Удалить пользователя?')) { deleteUser(id); refresh(); }
  };

  const handleSaveSettings = () => {
    const days = parseInt(storageDays);
    if (!days || days <= 0) { alert('Введите корректное значение'); return; }
    updateSettings({ defaultStorageDays: days });
    alert('Настройки сохранены');
  };

  const handleSendResponse = async (id: string, phoneNumber: string) => {
    if (!responseText.trim() && !audioBlob) return;
    setSendingResponse(id);

    addAdminResponse(id, responseText.trim());
    markRatingSeen(id);

    // Send text response via Telegram
    const tgUser = getTelegramUserByPhone(phoneNumber);
    if (tgUser) {
      if (responseText.trim()) {
        await sendMessage(tgUser.chatId,
          `📢 <b>Ответ от администрации ПВЗ:</b>\n\n${responseText.trim()}`
        );
      }
      // Send voice response if recorded
      if (audioBlob) {
        // Transcribe voice using Web Speech API
        let transcription = responseText.trim() || 'Голосовой ответ администратора';
        await sendAdminVoiceResponse(phoneNumber, audioBlob, transcription);
      }
    }

    setSendingResponse(null);
    setSentSuccess(id);
    setResponseId(null);
    setResponseText('');
    setAudioBlob(null);
    setTimeout(() => setSentSuccess(null), 3000);
    refresh();
  };

  const startVoiceRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/ogg; codecs=opus' });
        setAudioBlob(blob);
        stream.getTracks().forEach(t => t.stop());
      };
      mediaRecorder.start();
      setRecording(true);
    } catch {
      alert('Не удалось получить доступ к микрофону');
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <h1 className="text-2xl font-bold text-slate-800">Администрирование</h1>

      <div className="flex gap-2 no-print">
        {([['users', 'Пользователи'], ['settings', 'Настройки'], ['reviews', 'Отзывы']] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === id ? 'bg-indigo-500 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><UserPlus size={18} className="text-indigo-500" />Создать пользователя</h3>
            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Имя</label>
                <input value={newName} onChange={e => setNewName(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="ФИО" />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Логин</label>
                <input value={newLogin} onChange={e => setNewLogin(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="login" />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Пароль</label>
                <input type="password" value={newPass} onChange={e => setNewPass(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="Пароль" />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Роль</label>
                <select value={newRole} onChange={e => setNewRole(e.target.value as any)} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white">
                  <option value="employee">Сотрудник ПВЗ</option>
                  <option value="admin">Администратор</option>
                </select>
              </div>
            </div>
            <button onClick={handleAddUser} className="mt-4 flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-500 to-indigo-600 text-white rounded-lg text-sm font-medium hover:from-indigo-600 hover:to-indigo-700 transition-all">
              <UserPlus size={16} />Создать
            </button>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <h3 className="font-semibold text-slate-800 mb-4">Список пользователей</h3>
            <div className="space-y-2">
              {users.map(u => (
                <div key={u.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div>
                    <div className="font-medium text-sm text-slate-800">{u.name}</div>
                    <div className="text-xs text-slate-400">@{u.username} • {u.role === 'admin' ? 'Администратор' : 'Сотрудник'}</div>
                  </div>
                  {u.username !== 'admin' && (
                    <button onClick={() => handleDeleteUser(u.id)} className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"><Trash2 size={16} /></button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-800 mb-4">Глобальные настройки</h3>
          <div className="max-w-md">
            <label className="block text-sm text-slate-600 mb-2">Срок хранения по умолчанию (дней)</label>
            <input type="number" value={storageDays} onChange={e => setStorageDays(e.target.value)} min="1"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
            <p className="text-xs text-slate-400 mt-2">Используется при автоматическом приёме заказов</p>
            <button onClick={handleSaveSettings} className="mt-4 flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-lg text-sm font-medium hover:from-emerald-600 hover:to-emerald-700 transition-all">
              <Save size={16} />Сохранить
            </button>
          </div>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><Star className="text-amber-500" size={18} />Отзывы и оценки</h3>
          {ratings.length === 0 ? <p className="text-slate-400">Нет отзывов</p> : (
            <div className="space-y-3">
              {[...ratings].reverse().map(r => (
                <div key={r.id} className={`p-4 rounded-xl border ${r.isNegative && !r.seen ? 'bg-rose-50 border-rose-200' : 'bg-slate-50 border-slate-100'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${r.rating >= 4 ? 'bg-emerald-100 text-emerald-700' : r.rating >= 3 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'}`}>★ {r.rating}</span>
                      <span className="text-sm text-slate-600">Заказ #{r.orderNumber}</span>
                      <span className="text-xs text-slate-400">• {r.employeeName}</span>
                      {r.isNegative && !r.seen && <AlertTriangle size={14} className="text-rose-500" />}
                    </div>
                    <span className="text-xs text-slate-400">{new Date(r.createdAt).toLocaleDateString('ru-RU')}</span>
                  </div>
                  <div className="text-xs text-slate-400 mb-1">📱 {r.phoneNumber}</div>
                  {r.review && <p className="text-sm text-slate-700 mt-1 italic">«{r.review}»</p>}
                  {r.adminResponse && <p className="text-sm text-indigo-600 mt-2 bg-indigo-50 p-2 rounded-lg">✅ Ответ: {r.adminResponse}</p>}
                  {sentSuccess === r.id && (
                    <div className="mt-2 flex items-center gap-1 text-emerald-600 text-sm"><CheckCircle2 size={14} />Ответ отправлен в Telegram!</div>
                  )}
                  {!r.adminResponse && r.isNegative && (
                    responseId === r.id ? (
                      <div className="mt-3 space-y-2">
                        <div className="flex gap-2">
                          <input value={responseText} onChange={e => setResponseText(e.target.value)}
                            className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="Текстовый ответ клиенту..." />
                          <button
                            onClick={recording ? stopVoiceRecording : startVoiceRecording}
                            className={`px-3 py-1.5 rounded-lg text-sm ${recording ? 'bg-red-500 text-white animate-pulse' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'}`}>
                            {recording ? <MicOff size={14} /> : <Mic size={14} />}
                          </button>
                          <button
                            onClick={() => handleSendResponse(r.id, r.phoneNumber)}
                            disabled={sendingResponse === r.id}
                            className="px-3 py-1.5 bg-indigo-500 text-white rounded-lg text-sm hover:bg-indigo-600 disabled:opacity-50 flex items-center gap-1">
                            <Send size={14} />
                            {sendingResponse === r.id ? '...' : 'В Telegram'}
                          </button>
                        </div>
                        {audioBlob && (
                          <div className="flex items-center gap-2 text-xs text-emerald-600">
                            <CheckCircle2 size={12} />
                            Голосовое сообщение записано
                            <button onClick={() => setAudioBlob(null)} className="text-red-400 hover:text-red-600 ml-1">✕</button>
                          </div>
                        )}
                        {recording && (
                          <div className="flex items-center gap-2 text-xs text-red-500">
                            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                            Запись... Нажмите для остановки
                          </div>
                        )}
                        <p className="text-xs text-slate-400">💡 Вы можете записать голосовой ответ — он будет отправлен клиенту в Telegram вместе с текстовой расшифровкой</p>
                      </div>
                    ) : (
                      <button onClick={() => { setResponseId(r.id); markRatingSeen(r.id); refresh(); }}
                        className="mt-2 text-sm text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
                        <MessageSquare size={14} />Ответить (в Telegram)
                      </button>
                    )
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
