"use client"

import React, { useState, useEffect, useCallback } from 'react';
import { 
  signInWithPopup, 
  onAuthStateChanged, 
  User,
  signOut 
} from 'firebase/auth';
import { 
  collection, 
  doc, 
  setDoc, 
  onSnapshot, 
  QuerySnapshot, 
  DocumentData,
  query,
  orderBy
} from 'firebase/firestore';
import { auth, db, googleProvider } from '@/app/lib/firebase';

// --- 인터페이스 정의 ---
interface FlashCard {
  word: string;
  meaning: string;
}

interface PlayerData {
  id: string;
  nickname: string;
  score: number;
  lastActive: string;
}

// --- 상수 데이터 ---
// window.__app_id 대신 명확한 상수를 사용합니다.
const APP_ID = 'toeic-master-v1';

const initialCards: FlashCard[] = [
  { word: "advantage", meaning: "유리한 점, 이점" }, { word: "appointment", meaning: "약속, 임명" }, { word: "approval", meaning: "인정, 승인" }, { word: "assistance", meaning: "도움, 지원" }, { word: "authority", meaning: "권한; 당국" }, { word: "badge", meaning: "신분증, 배지" }, { word: "benefit", meaning: "혜택, 이익; 이익을 주다" }, { word: "budget", meaning: "예산" }, { word: "candidate", meaning: "지원자, 후보자" }, { word: "capacity", meaning: "용량, 수용력, 능력" }, { word: "character", meaning: "인물; 성격" }, { word: "choice", meaning: "선택(지), 선택권" }, { word: "compensation", meaning: "보상(금)" }, { word: "concern", meaning: "관심사, 걱정, 근심" }, { word: "consideration", meaning: "고려, 배려" }, { word: "contract", meaning: "계약(서); 계약하다" }, { word: "contribution", meaning: "기여, 공헌, 기부(금)" }, { word: "debate", meaning: "토론, 논의; 토론하다" }, { word: "defect", meaning: "결함, 결점" }, { word: "demand", meaning: "요구, 수요; 요구하다" },
  { word: "description", meaning: "묘사, 설명" }, { word: "development", meaning: "개발" }, { word: "directions", meaning: "길 안내; 사용법" }, { word: "distribution", meaning: "유통, 분배, 배부" }, { word: "district", meaning: "지역, 지구, 구역" }, { word: "enrollment", meaning: "등록" }, { word: "estimate", meaning: "견적(서); 견적을 내다" }, { word: "exhibit", meaning: "전시(품); 전시하다" }, { word: "expiration", meaning: "기한 등의 만료, 종료" }, { word: "forecast", meaning: "예상[예측], 예보; 예상[예보]하다" }, { word: "gain", meaning: "증가, 이득; 얻다" }, { word: "industry", meaning: "산업, 공업" }, { word: "inspection", meaning: "검사, 점검, 검열" }, { word: "instructions", meaning: "설명(서), 지시 (사항)" }, { word: "investment", meaning: "투자(물)" }, { word: "maintenance", meaning: "유지보수, 관리" }, { word: "malfunction", meaning: "오작동; 오작동하다" }, { word: "measure", meaning: "조치, 정책; 측정하다" }, { word: "negotiation", meaning: "협상, 협의" }, { word: "objection", meaning: "반대, 이의" },
  { word: "operation", meaning: "작동, 작업" }, { word: "option", meaning: "선택(권), 옵션" }, { word: "participation", meaning: "참여, 참가" }, { word: "preference", meaning: "선호, 우선권" }, { word: "presence", meaning: "존재(감)" }, { word: "priority", meaning: "우선 사항, 우선 순위" }, { word: "promotion", meaning: "승진, 홍보, 촉진" }, { word: "proposal", meaning: "제안, 기획안" }, { word: "purchase", meaning: "구입(품), 구매; 구입하다, 구매하다" }, { word: "questionnaire", meaning: "설문지, 질문지" }, { word: "regulation", meaning: "규정, 규칙" }, { word: "replacement", meaning: "교체(품), 후임자" }, { word: "reputation", meaning: "명성, 평판" }, { word: "requirement", meaning: "필요 조건" }, { word: "reservation", meaning: "예약" }, { word: "responsibility", meaning: "책임(감), 책무" }, { word: "solution", meaning: "해결책" }, { word: "strategy", meaning: "전략, 계획" }, { word: "submission", meaning: "제출, 제출물" }, { word: "warehouse", meaning: "창고" },
  { word: "accountable", meaning: "책임이 있는" }, { word: "additional", meaning: "추가적인" }, { word: "advanced", meaning: "고급의, 진보된" }, { word: "agreeable", meaning: "동의하는, (사람이) 성격이 좋은" }, { word: "alternative", meaning: "대안의; 대안" }, { word: "appropriate", meaning: "적절한" }, { word: "available", meaning: "이용 가능한" }, { word: "aware", meaning: "알고 있는" }, { word: "captivating", meaning: "매력적인" }, { word: "competitive", meaning: "경쟁적인, 경쟁력 있는" }, { word: "complimentary", meaning: "무료의, 칭찬의" }, { word: "confidential", meaning: "기밀의, 비밀의" }, { word: "considerable", meaning: "상당한, 많은" }, { word: "creative", meaning: "창의적인" }, { word: "critical", meaning: "비평의; 비판적인; 중대한" }, { word: "dedicated", meaning: "헌신적인, 전념하는" }, { word: "dependent", meaning: "의존하는" }, { word: "detailed", meaning: "세부적인, 자세한" }, { word: "eligible", meaning: "자격이 있는, 적임의" }, { word: "entire", meaning: "전체의" },
  { word: "exciting", meaning: "흥미진진한, 신나는" }, { word: "extensive", meaning: "광범위한" }, { word: "flexible", meaning: "유연한, 융통성 있는" }, { word: "genuine", meaning: "진실된, 진짜의" }, { word: "impressive", meaning: "인상적인, 뛰어난" }, { word: "innovative", meaning: "혁신적인" }, { word: "local", meaning: "그 지역의, 현지의; 현지인" }, { word: "permanent", meaning: "영구적인" }, { word: "personal", meaning: "개인의, 사적인" }, { word: "potential", meaning: "잠재적인; 잠재력" }, { word: "punctual", meaning: "시간을 지키는[엄수하는]" }, { word: "qualified", meaning: "자격이 있는, 능력이 있는" }, { word: "reliable", meaning: "믿을 만한, 신뢰할 수 있는" }, { word: "remaining", meaning: "남은" }, { word: "significant", meaning: "중요한, 상당한" }, { word: "stable", meaning: "안정된, 안정적인" }, { word: "substantial", meaning: "상당한, 실질적인" }, { word: "supplemental", meaning: "추가적인" }, { word: "thorough", meaning: "철저한" }, { word: "valid", meaning: "유효한" }
];

const shuffleArray = <T,>(array: T[]): T[] => [...array].sort(() => Math.random() - 0.5);

export default function App() {
  // --- 상태 관리 ---
  const [isJoined, setIsJoined] = useState<boolean>(false);
  const [roomCode, setRoomCode] = useState<string>('toeic100');
  const [activeTab, setActiveTab] = useState<'flashcard' | 'quiz' | 'leaderboard'>('flashcard');

  const [user, setUser] = useState<User | null>(null);
  const [nickname, setNickname] = useState<string>('');
  const [studyScore, setStudyScore] = useState<number>(0);
  const [leaderboard, setLeaderboard] = useState<PlayerData[]>([]);

  const [cards, setCards] = useState<FlashCard[]>(initialCards);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [isShuffled, setIsShuffled] = useState<boolean>(false);

  const [quizData, setQuizData] = useState<{ target: FlashCard; options: FlashCard[] } | null>(null);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);

  // --- 1. 유저 인증 로직 (표준 observer 패턴) ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        setNickname(currentUser.displayName || '익명 사용자');
      } else {
        setUser(null);
        setIsJoined(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleGoogleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error("로그인 오류:", err);
      alert("구글 로그인 중 문제가 발생했습니다.");
    }
  };

  const handleSignOut = async () => {
    if (confirm("로그아웃 하시겠습니까?")) {
      await signOut(auth);
    }
  };

  // --- 2. 실시간 데이터 동기화 (Firestore) ---
  useEffect(() => {
    if (!user || !isJoined) return;
    
    const collectionName = `room_${roomCode.trim().toLowerCase()}`;
    const lbRef = collection(db, 'artifacts', APP_ID, 'public', 'data', collectionName);
    
    // 점수 내림차순 쿼리
    const q = query(lbRef, orderBy("score", "desc"));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PlayerData));
      setLeaderboard(data);
      
      // 내 실시간 점수 업데이트
      const myData = data.find(d => d.id === user.uid);
      if (myData && myData.score > studyScore) {
        setStudyScore(myData.score);
      }
    });

    return () => unsubscribe();
  }, [user, isJoined, roomCode, studyScore]);

  // 점수 저장 함수
  const updateScoreInDB = async (newScore: number) => {
    if (!user || !isJoined) return;
    try {
      const collectionName = `room_${roomCode.trim().toLowerCase()}`;
      const docRef = doc(db, 'artifacts', APP_ID, 'public', 'data', collectionName, user.uid);
      await setDoc(docRef, {
        nickname: nickname,
        score: newScore,
        lastActive: new Date().toISOString()
      }, { merge: true });
    } catch (err) {
      console.error("데이터 저장 실패:", err);
    }
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsJoined(true);
    updateScoreInDB(studyScore);
  };

  // --- 3. 단어 학습 및 퀴즈 로직 ---
  const handleNextCard = () => { setIsFlipped(false); setCurrentIndex((prev) => (prev + 1) % cards.length); };
  const handlePrevCard = () => { setIsFlipped(false); setCurrentIndex((prev) => (prev - 1 + cards.length) % cards.length); };
  
  const handleShuffleCards = () => {
    if (isShuffled) { setCards(initialCards); setIsShuffled(false); }
    else { setCards(shuffleArray(initialCards)); setIsShuffled(true); }
    setCurrentIndex(0); setIsFlipped(false);
  };

  const generateQuiz = useCallback(() => {
    const target = initialCards[Math.floor(Math.random() * initialCards.length)];
    let options = [target];
    while (options.length < 4) {
      const random = initialCards[Math.floor(Math.random() * initialCards.length)];
      if (!options.find(opt => opt.word === random.word)) options.push(random);
    }
    setQuizData({ target, options: shuffleArray(options) });
    setFeedback(null);
  }, []);

  useEffect(() => {
    if (activeTab === 'quiz' && !quizData) generateQuiz();
  }, [activeTab, quizData, generateQuiz]);

  const handleAnswerClick = (selectedWord: string) => {
    if (feedback !== null || !quizData) return; 
    if (selectedWord === quizData.target.word) {
      setFeedback('correct');
      const newScore = studyScore + 1;
      setStudyScore(newScore);
      updateScoreInDB(newScore);
      setTimeout(() => generateQuiz(), 800);
    } else {
      setFeedback('wrong');
      setTimeout(() => setFeedback(null), 800);
    }
  };

  // --- 4. UI 렌더링 ---

  // 로비 화면
  if (!isJoined) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white p-8 rounded-3xl shadow-xl border border-slate-200">
          <div className="text-center mb-8">
            <span className="text-5xl block mb-4">🏆</span>
            <h1 className="text-2xl font-black text-slate-800">TOEIC LIVE RANKING</h1>
            <p className="text-sm text-slate-400 mt-2 font-medium">실시간으로 경쟁하며 단어를 외워보세요</p>
          </div>
          
          {!user ? (
            <button 
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-3 bg-white border-2 border-slate-100 text-slate-700 font-bold py-4 rounded-2xl hover:bg-slate-50 hover:border-blue-200 transition-all shadow-sm"
            >
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="G" className="w-5 h-5" />
              구글 계정으로 로그인
            </button>
          ) : (
            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex items-center gap-3">
                <img src={user.photoURL || ''} alt="p" className="w-12 h-12 rounded-full shadow-sm" />
                <div>
                  <p className="text-xs text-blue-600 font-bold">READY TO STUDY</p>
                  <p className="text-base font-black text-slate-800">{user.displayName}님</p>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 ml-1">ROOM CODE</label>
                <input 
                  type="text" required value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toLowerCase())}
                  className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-blue-500 focus:bg-white outline-none font-bold transition-all"
                  placeholder="방 이름을 입력 (예: room1)"
                />
              </div>
              <button type="submit" className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all">
                학습 시작하기
              </button>
              <button type="button" onClick={handleSignOut} className="w-full text-xs text-slate-300 font-bold hover:text-slate-500 transition-all">
                계정 로그아웃
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // 메인 학습 화면
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center py-6 px-4 text-slate-800">
      {/* 상단 헤더 */}
      <div className="w-full max-w-md flex justify-between items-center mb-6 px-1">
        <div className="flex items-center gap-2">
          <div className="bg-blue-600 w-2 h-2 rounded-full animate-pulse" />
          <span className="text-sm font-black text-slate-800 tracking-tight">ROOM: {roomCode.toUpperCase()}</span>
        </div>
        <button onClick={() => setIsJoined(false)} className="text-xs font-bold text-slate-400 hover:text-red-500">EXIT</button>
      </div>

      {/* 실시간 점수 대시보드 */}
      <div className="w-full max-w-md bg-white rounded-3xl shadow-sm p-5 mb-6 flex justify-between items-center border border-slate-200 relative overflow-hidden">
        <div className="flex items-center gap-4 z-10">
          <img src={user?.photoURL || ''} className="w-12 h-12 rounded-2xl shadow-sm" alt="profile" />
          <div>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Current Score</p>
            <p className="text-2xl font-black text-blue-600">{studyScore} <span className="text-sm text-slate-400">pts</span></p>
          </div>
        </div>
        <div className="bg-blue-50 px-4 py-2 rounded-xl z-10">
           <span className="text-blue-600 font-black">Lv.{Math.floor(studyScore/10) + 1}</span>
        </div>
        <div className="absolute right-[-10%] top-[-20%] text-slate-50 text-8xl font-black select-none -z-0">SCORE</div>
      </div>

      {/* 탭 내비게이션 */}
      <div className="w-full max-w-md bg-slate-200/50 rounded-2xl p-1.5 mb-6 flex gap-1 border border-slate-200">
        {(['flashcard', 'quiz', 'leaderboard'] as const).map((tab) => (
          <button 
            key={tab} onClick={() => setActiveTab(tab)}
            className={`flex-1 py-3 text-sm font-black rounded-xl transition-all ${
              activeTab === tab ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab === 'flashcard' ? 'CARD' : tab === 'quiz' ? 'QUIZ' : 'RANK'}
          </button>
        ))}
      </div>

      {/* 메인 컨텐츠 */}
      <div className="w-full max-w-md">
        {activeTab === 'flashcard' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div 
              className="group w-full h-[400px] bg-white rounded-[40px] shadow-xl flex flex-col items-center justify-center p-10 text-center border-2 border-transparent hover:border-blue-100 transition-all cursor-pointer relative"
              onClick={() => setIsFlipped(!isFlipped)}
            >
              <div className="absolute top-6 left-6 text-slate-200 font-black text-xl">#{currentIndex + 1}</div>
              {isFlipped ? (
                <h2 className="text-3xl font-bold text-slate-800 leading-tight break-keep">{cards[currentIndex].meaning}</h2>
              ) : (
                <h2 className="text-5xl font-black text-blue-600 tracking-tighter">{cards[currentIndex].word}</h2>
              )}
              <div className="absolute bottom-10 text-slate-300 text-[10px] font-black tracking-[0.3em] uppercase">Click to Flip</div>
            </div>
            <div className="flex gap-4 mt-8">
              <button onClick={handlePrevCard} className="flex-1 bg-white py-5 rounded-2xl border-2 border-slate-100 font-black text-slate-400 hover:bg-slate-50 active:scale-95 transition-all">PREV</button>
              <button onClick={handleShuffleCards} className={`flex-1 py-5 rounded-2xl border-2 font-black transition-all active:scale-95 ${isShuffled ? 'bg-purple-600 border-purple-600 text-white shadow-lg shadow-purple-100' : 'bg-white border-slate-100 text-slate-400'}`}>
                {isShuffled ? 'MIXED' : 'SHUFFLE'}
              </button>
              <button onClick={handleNextCard} className="flex-1 bg-slate-800 text-white py-5 rounded-2xl font-black shadow-lg active:scale-95 transition-all">NEXT</button>
            </div>
          </div>
        )}

        {activeTab === 'quiz' && quizData && (
          <div className="animate-in fade-in zoom-in-95 duration-300">
            <div className="bg-white p-10 rounded-[40px] shadow-sm border border-slate-100 text-center mb-6">
              <p className="text-xs font-black text-blue-500 mb-2 uppercase tracking-widest">Question</p>
              <h2 className="text-4xl font-black text-slate-800 tracking-tighter">{quizData.target.word}</h2>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {quizData.options.map((option, idx) => (
                <button 
                  key={idx} onClick={() => handleAnswerClick(option.word)}
                  disabled={feedback !== null}
                  className={`w-full py-5 px-6 rounded-2xl font-bold text-left border-2 transition-all active:scale-[0.98] ${
                    feedback === 'correct' && option.word === quizData.target.word ? 'bg-green-500 border-green-500 text-white shadow-lg shadow-green-100' : 
                    feedback === 'wrong' && option.word !== quizData.target.word ? 'opacity-30 border-slate-100' : 
                    'bg-white border-slate-200 hover:border-blue-500 hover:text-blue-600'
                  }`}
                >
                  <span className="inline-block w-6 text-slate-300">{idx + 1}</span> {option.meaning}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'leaderboard' && (
          <div className="bg-white rounded-[40px] shadow-sm border border-slate-200 p-8 min-h-[500px] animate-in fade-in duration-500">
            <div className="flex justify-between items-end mb-8">
               <h3 className="text-2xl font-black text-slate-800">RANKING</h3>
               <span className="text-xs font-bold text-slate-400">{leaderboard.length} PLAYERS</span>
            </div>
            <div className="space-y-4">
              {leaderboard.length === 0 ? (
                <div className="text-center py-24">
                  <div className="text-4xl mb-4">👻</div>
                  <p className="text-slate-400 font-bold">도전자가 아직 없습니다</p>
                </div>
              ) : (
                leaderboard.map((player, idx) => (
                  <div 
                    key={player.id} 
                    className={`flex justify-between items-center p-5 rounded-2xl transition-all ${
                      player.id === user?.uid ? 'bg-blue-600 text-white shadow-xl shadow-blue-100' : 'bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <span className={`text-lg font-black ${idx === 0 ? 'text-yellow-500' : idx === 1 ? 'text-slate-400' : 'text-slate-300'}`}>
                        {idx + 1}
                      </span>
                      <span className="font-bold">{player.nickname}</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="font-black">{player.score}</span>
                      <span className={`text-[8px] font-bold opacity-50`}>POINTS</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}