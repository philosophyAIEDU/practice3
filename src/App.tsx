/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Edit2, Save, Sparkles, Settings, Plus, Trash2, 
  ChevronDown, ChevronUp, Copy, X, Check,
  Brain, History,
  Briefcase, GraduationCap, Trophy, Users
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { 
  collection, addDoc, updateDoc, deleteDoc, doc, 
  onSnapshot, query, orderBy, Timestamp, getDocFromServer
} from 'firebase/firestore';
import { signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import { db, auth } from './firebase';
import { cn } from './lib/utils';

// --- Types ---
interface Profile {
  name: string;
  title: string;
  bio: string;
  imageUrl: string;
}

interface CareerEntry {
  id: string;
  period: string;
  category: 'work' | 'education' | 'activity' | 'award';
  organization: string;
  role: string;
  description: string;
  createdAt: any;
}

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

// --- Constants ---
const DEFAULT_PROFILE: Profile = {
  name: "Human Algorithm",
  title: "Senior Design Technologist",
  bio: "Merging deep technical logic with emotional storytelling to create digital experiences that feel as real as the people they serve.",
  imageUrl: "https://picsum.photos/seed/profile/512/512"
};

const CATEGORIES = [
  { id: 'all', label: '전체', icon: Users, color: 'bg-stone-200' },
  { id: 'work', label: '업무', icon: Briefcase, color: 'bg-blue-100 text-blue-700' },
  { id: 'education', label: '교육', icon: GraduationCap, color: 'bg-green-100 text-green-700' },
  { id: 'activity', label: '활동', icon: Users, color: 'bg-purple-100 text-purple-700' },
  { id: 'award', label: '수상', icon: Trophy, color: 'bg-amber-100 text-amber-700' },
] as const;

export default function App() {
  // --- State ---
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [careers, setCareers] = useState<CareerEntry[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCareer, setEditingCareer] = useState<CareerEntry | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [isGeneratingBio, setIsGeneratingBio] = useState(false);
  const [generatedBio, setGeneratedBio] = useState("");
  const [selectedStyle, setSelectedStyle] = useState("illustration");

  const [nanoBananaKey, setNanoBananaKey] = useState("");
  const [geminiKey, setGeminiKey] = useState("");

  const settingsRef = useRef<HTMLDivElement>(null);

  // --- Effects ---
  useEffect(() => {
    const savedProfile = localStorage.getItem('brandingProfile');
    if (savedProfile) setProfile(JSON.parse(savedProfile));

    setNanoBananaKey(localStorage.getItem('nanoBananaKey') || "");
    setGeminiKey(localStorage.getItem('geminiKey') || "");

    const unsubscribeAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });

    const q = query(collection(db, 'careers'), orderBy('createdAt', 'desc'));
    const unsubscribeFirestore = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as CareerEntry[];
      setCareers(data);
    }, (error) => {
      console.error("Firestore error:", error);
      const savedCareers = localStorage.getItem('brandingCareers');
      if (savedCareers) setCareers(JSON.parse(savedCareers));
    });

    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error: any) {
        if (error.message?.includes('offline')) {
          showToast("⚠️ Firebase 연결 확인이 필요합니다.", "error");
        }
      }
    };
    testConnection();

    return () => {
      unsubscribeAuth();
      unsubscribeFirestore();
    };
  }, []);

  // --- Handlers ---
  const showToast = (message: string, type: Toast['type'] = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 2000);
  };

  const handleSaveProfile = () => {
    localStorage.setItem('brandingProfile', JSON.stringify(profile));
    setIsEditingProfile(false);
    showToast("✅ 프로필이 저장되었습니다!");
  };

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      showToast("👋 안녕하세요!");
    } catch (error) {
      showToast("❌ 로그인 실패", "error");
    }
  };

  const handleGenerateImage = async () => {
    if (!nanoBananaKey) {
      showToast("⚙️ 먼저 NanoBanana API 키를 설정해주세요", "info");
      setIsSettingsOpen(true);
      settingsRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    setIsGeneratingImage(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      const mockUrl = `https://picsum.photos/seed/${Date.now()}/512/512`;
      setGeneratedImageUrl(mockUrl);
      showToast("🎨 이미지가 생성되었습니다!");
    } catch (error) {
      showToast("❌ 이미지 생성 실패", "error");
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleSetProfileImage = () => {
    if (generatedImageUrl) {
      const newProfile = { ...profile, imageUrl: generatedImageUrl };
      setProfile(newProfile);
      localStorage.setItem('brandingProfile', JSON.stringify(newProfile));
      showToast("✅ 프로필 이미지가 변경되었습니다!");
      setGeneratedImageUrl(null);
    }
  };

  const handleGenerateBio = async () => {
    const apiKey = geminiKey || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      showToast("⚙️ 먼저 Gemini API 키를 설정해주세요", "info");
      setIsSettingsOpen(true);
      settingsRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    setIsGeneratingBio(true);
    try {
      const ai = new GoogleGenAI({ apiKey });
      const systemPrompt = `당신은 개인 브랜딩 전문가입니다. 사용자 이름: ${profile.name}, 직함: ${profile.title}. 
      아래 스토리를 바탕으로 진심이 느껴지는 자기소개문을 작성해주세요.
      조건: 3~5문장, 1인칭, 따뜻하고 인간적인 어조, 기술 나열보다 가치관 중심으로.`;
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `${systemPrompt}\n\n사용자 스토리: ${profile.bio}`,
      });

      setGeneratedBio(response.text || "");
      showToast("📝 자기소개문이 생성되었습니다!");
    } catch (error) {
      console.error(error);
      showToast("❌ 자기소개문 생성 실패", "error");
    } finally {
      setIsGeneratingBio(false);
    }
  };

  const handleCopyBio = () => {
    navigator.clipboard.writeText(generatedBio);
    showToast("✅ 복사됨!");
  };

  const handleSaveCareer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = {
      period: formData.get('period') as string,
      category: formData.get('category') as string,
      organization: formData.get('organization') as string,
      role: formData.get('role') as string,
      description: formData.get('description') as string,
      createdAt: Timestamp.now()
    };

    try {
      if (editingCareer) {
        await updateDoc(doc(db, 'careers', editingCareer.id), data);
        showToast("✅ 경력이 수정되었습니다!");
      } else {
        await addDoc(collection(db, 'careers'), data);
        showToast("✅ 경력이 추가되었습니다!");
      }
      setIsModalOpen(false);
      setEditingCareer(null);
    } catch (error) {
      const newCareers = editingCareer 
        ? careers.map(c => c.id === editingCareer.id ? { ...c, ...data, id: c.id } : c)
        : [...careers, { ...data, id: Date.now().toString() }];
      setCareers(newCareers as CareerEntry[]);
      localStorage.setItem('brandingCareers', JSON.stringify(newCareers));
      setIsModalOpen(false);
      setEditingCareer(null);
      showToast("💾 로컬에 저장되었습니다");
    }
  };

  const handleDeleteCareer = async (id: string) => {
    if (confirm("이 경력을 삭제하시겠습니까?")) {
      try {
        await deleteDoc(doc(db, 'careers', id));
        showToast("🗑️ 삭제되었습니다.");
      } catch (error) {
        const newCareers = careers.filter(c => c.id !== id);
        setCareers(newCareers);
        localStorage.setItem('brandingCareers', JSON.stringify(newCareers));
        showToast("🗑️ 로컬에서 삭제되었습니다.");
      }
    }
  };

  const filteredCareers = careers.filter(c => filter === 'all' || c.category === filter);

  return (
    <div className="min-h-screen flex flex-col font-body bg-surface text-on-surface">
      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-white/70 backdrop-blur-xl border-b border-stone-100">
        <nav className="flex justify-between items-center py-4 px-6 md:px-12 max-w-7xl mx-auto w-full">
          <div className="text-2xl font-bold font-headline italic text-primary">Human Algorithm</div>
          <div className="hidden md:flex gap-8 items-center text-sm font-medium">
            <a className="text-primary border-b-2 border-primary pb-1" href="#">Home</a>
            <a className="text-stone-500 hover:text-stone-900 transition-colors" href="#about">About</a>
            <a className="text-stone-500 hover:text-stone-900 transition-colors" href="#career">Career</a>
            <a className="text-stone-500 hover:text-stone-900 transition-colors" href="#settings">Settings</a>
          </div>
          {user ? (
            <div className="flex items-center gap-3">
              <img src={user.photoURL || ""} className="w-8 h-8 rounded-full border border-stone-200" alt="User" referrerPolicy="no-referrer" />
              <button onClick={() => auth.signOut()} className="text-xs font-bold text-stone-400 hover:text-stone-900 uppercase tracking-tighter">Logout</button>
            </div>
          ) : (
            <button 
              onClick={handleLogin}
              className="bg-primary text-on-primary px-6 py-2 rounded-full font-bold text-sm hover:shadow-lg hover:shadow-primary/20 transition-all"
            >
              Sign In
            </button>
          )}
        </nav>
      </header>

      <main className="pt-24 flex-grow">
        {/* Hero Section */}
        <section id="about" className="px-6 md:px-12 max-w-7xl mx-auto py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-12 items-center">
            <div className="md:col-span-5">
              <div className="relative group">
                <div className="aspect-[4/5] bg-surface-container rounded-3xl overflow-hidden shadow-2xl border-8 border-white">
                  <img 
                    src={profile.imageUrl} 
                    className="w-full h-full object-cover" 
                    alt="Profile"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <button 
                  onClick={() => setIsEditingProfile(true)}
                  className="absolute -bottom-4 -right-4 bg-primary text-white p-4 rounded-2xl shadow-xl hover:scale-110 transition-transform"
                >
                  <Edit2 className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="md:col-span-7 space-y-8">
              <div className="inline-block px-4 py-1.5 bg-primary/10 text-primary rounded-full text-xs font-bold uppercase tracking-widest">
                Personal Branding Portfolio
              </div>
              
              {isEditingProfile ? (
                <div className="space-y-6 bg-white p-8 rounded-3xl shadow-2xl border border-stone-100">
                  <div className="space-y-4">
                    <input 
                      className="w-full text-4xl font-bold font-headline border-b-2 border-stone-100 focus:border-primary outline-none py-2 transition-colors"
                      value={profile.name}
                      onChange={(e) => setProfile({...profile, name: e.target.value})}
                      placeholder="이름"
                    />
                    <input 
                      className="w-full text-xl text-primary font-medium border-b-2 border-stone-100 focus:border-primary outline-none py-2 transition-colors"
                      value={profile.title}
                      onChange={(e) => setProfile({...profile, title: e.target.value})}
                      placeholder="직함"
                    />
                    <textarea 
                      className="w-full text-lg text-stone-500 border-b-2 border-stone-100 focus:border-primary outline-none py-2 h-32 resize-none transition-colors"
                      value={profile.bio}
                      onChange={(e) => setProfile({...profile, bio: e.target.value})}
                      placeholder="한 줄 소개"
                    />
                  </div>
                  <div className="flex gap-3 pt-4">
                    <button 
                      onClick={handleSaveProfile}
                      className="flex items-center gap-2 bg-primary text-on-primary px-8 py-3 rounded-2xl font-bold shadow-lg shadow-primary/20"
                    >
                      <Save className="w-5 h-5" /> 저장하기
                    </button>
                    <button 
                      onClick={() => setIsEditingProfile(false)}
                      className="px-8 py-3 rounded-2xl font-bold text-stone-400 hover:text-stone-900 transition-colors"
                    >
                      취소
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <h1 className="text-6xl md:text-8xl font-headline leading-tight">
                    <span className="italic font-light">The</span> <br/>
                    <span className="font-bold">{profile.name}</span>
                  </h1>
                  <p className="text-2xl text-primary font-medium serif-font italic">{profile.title}</p>
                  <p className="text-xl text-on-surface-variant leading-relaxed max-w-2xl font-light">
                    {profile.bio}
                  </p>
                  <div className="flex flex-wrap gap-4 pt-4">
                    <button 
                      onClick={() => setIsEditingProfile(true)}
                      className="flex items-center gap-3 bg-primary text-on-primary px-10 py-5 rounded-2xl font-bold shadow-2xl shadow-primary/30 hover:translate-y-[-4px] transition-all"
                    >
                      <Edit2 className="w-5 h-5" /> ✏️ 내 정보 편집
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* AI Tools Section */}
        <section className="bg-stone-950 py-32 px-6 md:px-12 text-white overflow-hidden relative">
          <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary rounded-full blur-[120px]"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-600 rounded-full blur-[120px]"></div>
          </div>

          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-20 relative z-10">
            {/* Image Generation */}
            <div className="space-y-10">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-primary/20 rounded-lg text-primary text-xs font-bold uppercase tracking-widest">
                  <Sparkles className="w-3 h-3" /> Visual Identity
                </div>
                <h2 className="text-4xl font-bold font-headline italic">AI Profile Generator</h2>
                <p className="text-stone-400 max-w-md">나만의 브랜딩 무드에 맞는 프로필 이미지를 AI로 생성하고 즉시 적용해보세요.</p>
              </div>
              
              <div className="bg-stone-900/50 backdrop-blur-xl p-8 rounded-[2rem] border border-stone-800 shadow-2xl">
                <div className="flex gap-2 mb-8 overflow-x-auto pb-2 scrollbar-hide">
                  {['illustration', 'photo', 'watercolor', 'pixel'].map(style => (
                    <button 
                      key={style}
                      onClick={() => setSelectedStyle(style)}
                      className={cn(
                        "px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap border",
                        selectedStyle === style 
                          ? "bg-primary border-primary text-white shadow-lg shadow-primary/20" 
                          : "bg-stone-800 border-stone-700 text-stone-500 hover:text-stone-300"
                      )}
                    >
                      {style === 'illustration' ? '🎨 일러스트' : style === 'photo' ? '📸 사진풍' : style === 'watercolor' ? '🖌️ 수채화' : '👾 픽셀아트'}
                    </button>
                  ))}
                </div>

                <div className="aspect-square bg-stone-950 rounded-2xl mb-8 flex items-center justify-center overflow-hidden border border-stone-800 relative group">
                  {isGeneratingImage ? (
                    <div className="text-center space-y-4">
                      <motion.div 
                        animate={{ rotate: 360 }}
                        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                        className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full mx-auto"
                      ></motion.div>
                      <p className="text-stone-400 font-medium animate-pulse">🎨 AI가 이미지를 그리는 중입니다...</p>
                    </div>
                  ) : generatedImageUrl ? (
                    <img src={generatedImageUrl} className="w-full h-full object-cover" alt="Generated" />
                  ) : (
                    <div className="text-center space-y-4 opacity-30">
                      <Sparkles className="w-16 h-16 mx-auto" />
                      <p className="font-medium">새로운 프로필 이미지를 생성해보세요</p>
                    </div>
                  )}
                </div>

                <div className="flex gap-4">
                  <button 
                    onClick={handleGenerateImage}
                    disabled={isGeneratingImage}
                    className="flex-grow bg-primary text-white py-5 rounded-2xl font-bold hover:shadow-xl hover:shadow-primary/20 disabled:opacity-50 transition-all active:scale-95"
                  >
                    ✨ 이미지 생성하기
                  </button>
                  {generatedImageUrl && (
                    <button 
                      onClick={handleSetProfileImage}
                      className="bg-white text-stone-900 px-8 py-5 rounded-2xl font-bold hover:bg-stone-100 transition-all"
                    >
                      적용
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Bio Generation */}
            <div className="space-y-10">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-500/20 rounded-lg text-blue-400 text-xs font-bold uppercase tracking-widest">
                  <Brain className="w-3 h-3" /> Narrative Design
                </div>
                <h2 className="text-4xl font-bold font-headline italic">Gemini Bio Writer</h2>
                <p className="text-stone-400 max-w-md">당신의 가치관과 경험을 입력하면 브랜딩 전문가의 시선으로 자기소개문을 다듬어줍니다.</p>
              </div>

              <div className="bg-stone-900/50 backdrop-blur-xl p-8 rounded-[2rem] border border-stone-800 shadow-2xl h-full flex flex-col">
                <div className="flex-grow space-y-8">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-stone-600 uppercase tracking-[0.3em]">Input Story</label>
                    <textarea 
                      className="w-full bg-stone-950/50 border border-stone-800 rounded-2xl p-5 text-stone-300 focus:border-primary outline-none h-40 resize-none transition-all"
                      placeholder="자신의 가치관이나 경험을 자유롭게 적어주세요..."
                      value={profile.bio}
                      onChange={(e) => setProfile({...profile, bio: e.target.value})}
                    />
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-stone-600 uppercase tracking-[0.3em]">AI Crafted Bio</label>
                    <div className="w-full bg-stone-950/50 border border-stone-800 rounded-2xl p-5 min-h-[160px] text-stone-300 relative group">
                      {isGeneratingBio ? (
                        <div className="flex items-center gap-3 text-stone-500 italic">
                          <motion.div 
                            animate={{ opacity: [0.3, 1, 0.3] }}
                            transition={{ duration: 1.5, repeat: Infinity }}
                            className="w-2 h-2 bg-primary rounded-full"
                          ></motion.div>
                          <p>📝 자기소개문 작성 중...</p>
                        </div>
                      ) : generatedBio ? (
                        <p className="leading-relaxed font-light">{generatedBio}</p>
                      ) : (
                        <p className="text-stone-700 italic">생성된 자기소개문이 여기에 표시됩니다.</p>
                      )}
                      {generatedBio && (
                        <button 
                          onClick={handleCopyBio}
                          className="absolute top-4 right-4 p-2 bg-stone-800 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hover:bg-stone-700"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-8">
                  <button 
                    onClick={handleGenerateBio}
                    disabled={isGeneratingBio}
                    className="w-full bg-stone-100 text-stone-900 py-5 rounded-2xl font-bold hover:bg-white disabled:opacity-50 transition-all active:scale-95"
                  >
                    자기소개문 생성
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Career Timeline */}
        <section id="career" className="py-32 px-6 md:px-12 max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-end mb-20 gap-10">
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center">
                  <History className="w-6 h-6 text-primary" />
                </div>
                <h2 className="text-5xl font-bold font-headline italic">The Evolution Log</h2>
              </div>
              <div className="flex gap-2 flex-wrap">
                {CATEGORIES.map(cat => (
                  <button 
                    key={cat.id}
                    onClick={() => setFilter(cat.id)}
                    className={cn(
                      "px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 border",
                      filter === cat.id 
                        ? "bg-primary border-primary text-white shadow-lg shadow-primary/20" 
                        : "bg-white border-stone-100 text-stone-400 hover:border-stone-200 hover:text-stone-600"
                    )}
                  >
                    <cat.icon className="w-4 h-4" /> {cat.label}
                  </button>
                ))}
              </div>
            </div>
            <button 
              onClick={() => { setEditingCareer(null); setIsModalOpen(true); }}
              className="bg-stone-900 text-white px-10 py-5 rounded-2xl font-bold flex items-center gap-3 hover:bg-black transition-all shadow-2xl active:scale-95"
            >
              <Plus className="w-6 h-6" /> 경력 추가하기
            </button>
          </div>

          <div className="relative border-l-2 border-stone-100 ml-6 md:ml-12 space-y-16 pb-20">
            <AnimatePresence mode="popLayout">
              {filteredCareers.length > 0 ? (
                filteredCareers.map((career, idx) => (
                  <motion.div 
                    key={career.id}
                    initial={{ opacity: 0, x: -30 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ delay: idx * 0.05 }}
                    className="relative pl-16 group"
                  >
                    <div className="absolute left-0 top-0 -translate-x-1/2 w-5 h-5 bg-white rounded-full border-4 border-primary shadow-xl z-10 group-hover:scale-125 transition-transform"></div>
                    <div className="bg-white p-10 rounded-[2.5rem] shadow-sm border border-stone-50 hover:shadow-2xl hover:border-white transition-all duration-500 relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-stone-50 rounded-full translate-x-16 -translate-y-16 group-hover:bg-primary/5 transition-colors"></div>
                      
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 relative z-10">
                        <div className="space-y-2">
                          <div className="flex items-center gap-3">
                            <span className={cn(
                              "px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest",
                              CATEGORIES.find(cat => cat.id === career.category)?.color
                            )}>
                              {CATEGORIES.find(cat => cat.id === career.category)?.label}
                            </span>
                            <span className="text-xs font-bold text-stone-300 tracking-widest uppercase">
                              {career.period}
                            </span>
                          </div>
                          <h3 className="text-3xl font-bold font-headline">{career.organization}</h3>
                        </div>
                        <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all translate-x-4 group-hover:translate-x-0">
                          <button 
                            onClick={() => { setEditingCareer(career); setIsModalOpen(true); }}
                            className="p-3 bg-stone-50 hover:bg-primary hover:text-white rounded-2xl text-stone-400 transition-all"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDeleteCareer(career.id)}
                            className="p-3 bg-stone-50 hover:bg-red-500 hover:text-white rounded-2xl text-stone-400 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      
                      <div className="relative z-10">
                        <p className="text-primary font-bold text-lg mb-4 italic serif-font">{career.role}</p>
                        <p className="text-stone-500 leading-relaxed whitespace-pre-wrap font-light text-lg">{career.description}</p>
                      </div>
                    </div>
                  </motion.div>
                ))
              ) : (
                <div className="pl-16">
                  <div className="bg-stone-50 border-4 border-dashed border-stone-100 p-20 rounded-[3rem] text-center">
                    <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm">
                      <History className="w-10 h-10 text-stone-200" />
                    </div>
                    <p className="text-stone-400 font-bold text-xl">📭 아직 경력이 없어요. 첫 경력을 추가해보세요!</p>
                  </div>
                </div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* Settings Section */}
        <section id="settings" ref={settingsRef} className="bg-surface-container py-32 px-6 md:px-12">
          <div className="max-w-4xl mx-auto space-y-10">
            <div className="text-center space-y-4 mb-12">
              <h2 className="text-4xl font-bold font-headline italic">System Configuration</h2>
              <p className="text-stone-500">API 연동을 통해 AI 기능을 활성화하세요.</p>
            </div>

            <div className="bg-white rounded-[2.5rem] shadow-2xl overflow-hidden border border-stone-100">
              <button 
                onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                className="w-full flex items-center justify-between p-10 hover:bg-stone-50 transition-all"
              >
                <div className="flex items-center gap-6">
                  <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center">
                    <Settings className="w-7 h-7 text-primary" />
                  </div>
                  <div className="text-left">
                    <span className="block text-2xl font-bold">API 설정</span>
                    <span className="text-sm text-stone-400">NanoBanana & Gemini API Keys</span>
                  </div>
                </div>
                <div className={cn("transition-transform duration-500", isSettingsOpen && "rotate-180")}>
                  <ChevronDown className="w-8 h-8 text-stone-300" />
                </div>
              </button>

              <AnimatePresence>
                {isSettingsOpen && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-10 pt-0 space-y-10">
                      <div className="h-px bg-stone-100"></div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                        <div className="space-y-4">
                          <label className="text-[10px] font-black text-stone-400 uppercase tracking-[0.3em]">NanoBanana API Key</label>
                          <div className="space-y-3">
                            <input 
                              type="password"
                              className="w-full bg-stone-50 border border-stone-100 rounded-2xl px-6 py-4 outline-none focus:border-primary focus:bg-white transition-all"
                              value={nanoBananaKey}
                              onChange={(e) => setNanoBananaKey(e.target.value)}
                              placeholder="sk-nb-..."
                            />
                            <button 
                              onClick={() => { localStorage.setItem('nanoBananaKey', nanoBananaKey); showToast("✅ NanoBanana 키 저장됨!"); }}
                              className="w-full bg-stone-900 text-white py-4 rounded-2xl font-bold hover:bg-black transition-all"
                            >
                              키 저장하기
                            </button>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <label className="text-[10px] font-black text-stone-400 uppercase tracking-[0.3em]">Gemini API Key</label>
                          <div className="space-y-3">
                            <input 
                              type="password"
                              className="w-full bg-stone-50 border border-stone-100 rounded-2xl px-6 py-4 outline-none focus:border-primary focus:bg-white transition-all"
                              value={geminiKey}
                              onChange={(e) => setGeminiKey(e.target.value)}
                              placeholder="AIza..."
                            />
                            <button 
                              onClick={() => { localStorage.setItem('geminiKey', geminiKey); showToast("✅ Gemini 키 저장됨!"); }}
                              className="w-full bg-stone-900 text-white py-4 rounded-2xl font-bold hover:bg-black transition-all"
                            >
                              키 저장하기
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-stone-950 text-stone-500 py-24 px-6 md:px-12">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-12">
          <div className="space-y-4 text-center md:text-left">
            <div className="text-3xl font-bold font-headline italic text-white">Human Algorithm</div>
            <p className="text-sm max-w-xs">Merging deep technical logic with emotional storytelling.</p>
          </div>
          <div className="flex gap-12 text-[10px] font-black uppercase tracking-[0.3em]">
            <a href="#" className="hover:text-white transition-colors">Archives</a>
            <a href="#" className="hover:text-white transition-colors">Process</a>
            <a href="#" className="hover:text-white transition-colors">Privacy</a>
            <a href="#" className="hover:text-white transition-colors">Connect</a>
          </div>
          <div className="text-center md:text-right space-y-2">
            <p className="text-xs">© 2026 The Human Algorithm.</p>
            <p className="text-[10px] uppercase tracking-widest text-stone-700">Crafted with Firebase & Gemini</p>
          </div>
        </div>
      </footer>

      {/* Career Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div 
            className="fixed inset-0 z-[100] flex items-center justify-center p-6"
            onClick={(e) => e.target === e.currentTarget && setIsModalOpen(false)}
          >
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 30 }}
              className="bg-white w-full max-w-xl rounded-[3rem] shadow-2xl overflow-hidden relative z-10"
            >
              <div className="p-10 md:p-14 space-y-10">
                <div className="flex justify-between items-center">
                  <h2 className="text-4xl font-bold font-headline italic">
                    {editingCareer ? "경력 수정하기" : "새 경력 추가하기"}
                  </h2>
                  <button onClick={() => setIsModalOpen(false)} className="p-3 hover:bg-stone-50 rounded-2xl transition-colors">
                    <X className="w-8 h-8 text-stone-300" />
                  </button>
                </div>

                <form onSubmit={handleSaveCareer} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest">기간</label>
                      <input name="period" defaultValue={editingCareer?.period} required className="w-full bg-stone-50 border border-stone-100 rounded-2xl px-6 py-4 outline-none focus:border-primary focus:bg-white transition-all" placeholder="2021-2023" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest">카테고리</label>
                      <select name="category" defaultValue={editingCareer?.category || 'work'} className="w-full bg-stone-50 border border-stone-100 rounded-2xl px-6 py-4 outline-none focus:border-primary focus:bg-white transition-all appearance-none">
                        <option value="work">업무</option>
                        <option value="education">교육</option>
                        <option value="activity">활동</option>
                        <option value="award">수상</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest">기관명</label>
                    <input name="organization" defaultValue={editingCareer?.organization} required className="w-full bg-stone-50 border border-stone-100 rounded-2xl px-6 py-4 outline-none focus:border-primary focus:bg-white transition-all" placeholder="회사 또는 학교 이름" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest">역할</label>
                    <input name="role" defaultValue={editingCareer?.role} required className="w-full bg-stone-50 border border-stone-100 rounded-2xl px-6 py-4 outline-none focus:border-primary focus:bg-white transition-all" placeholder="직함 또는 전공" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest">설명</label>
                    <textarea name="description" defaultValue={editingCareer?.description} required className="w-full bg-stone-50 border border-stone-100 rounded-2xl px-6 py-4 outline-none focus:border-primary focus:bg-white transition-all h-32 resize-none" placeholder="주요 성과 및 활동 내용..." />
                  </div>
                  <button type="submit" className="w-full bg-primary text-white py-5 rounded-2xl font-bold hover:shadow-2xl hover:shadow-primary/30 transition-all active:scale-95">
                    {editingCareer ? "수정 완료" : "경력 추가"}
                  </button>
                </form>
              </div>
            </motion.div>
            <div className="absolute inset-0 bg-stone-950/60 backdrop-blur-md"></div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast Notifications */}
      <div className="fixed bottom-10 right-10 z-[200] space-y-4">
        <AnimatePresence>
          {toasts.map(toast => (
            <motion.div 
              key={toast.id}
              initial={{ opacity: 0, x: 50, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
              className={cn(
                "px-8 py-5 rounded-[1.5rem] shadow-2xl flex items-center gap-4 font-bold border",
                toast.type === 'error' 
                  ? "bg-red-500 border-red-400 text-white" 
                  : "bg-white border-stone-100 text-stone-900"
              )}
            >
              {toast.type === 'success' && <Check className="w-5 h-5 text-green-500" />}
              {toast.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
