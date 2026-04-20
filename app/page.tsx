"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  signInWithPopup,
  onAuthStateChanged,
  User,
  signOut,
} from "firebase/auth";
import {
  collection,
  doc,
  setDoc,
  onSnapshot,
  QuerySnapshot,
  DocumentData,
  query,
  orderBy,
} from "firebase/firestore";
import { auth, db, googleProvider } from "@/app/lib/firebase";
import { FlashCard, getCleanedVocab, initialCards } from "./data/initial_cards";

interface PlayerData {
  id: string;
  nickname: string;
  score: number;
  lastActive: string;
}

// --- 상수 데이터 ---
// window.__app_id 대신 명확한 상수를 사용합니다.
const APP_ID = "toeic-master-v1";
const shuffleArray = <T,>(array: T[]): T[] =>
  [...array].sort(() => Math.random() - 0.5);

export default function App() {
  // --- 상태 관리 ---

  // const { uniqueList, duplicates } = getCleanedVocab(initialCards);

  // if (duplicates.length > 0) {
  //   console.log(`중복 발견: ${duplicates.join(", ")}`);
  // }

  // console.log(uniqueList);

  const [isJoined, setIsJoined] = useState<boolean>(false);
  const [roomCode, setRoomCode] = useState<string>("toeic100");
  const [activeTab, setActiveTab] = useState<
    "flashcard" | "quiz" | "inputQuiz" | "leaderboard"
  >("flashcard");

  const [userInput, setUserInput] = useState<string>("");

  const handleInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizData || feedback !== null) return;

    const isCorrect =
      userInput.trim().toLowerCase() === quizData.target.word.toLowerCase();

    if (isCorrect) {
      setFeedback("correct");
      const newScore = studyScore + 3; // 주관식은 점수를 더 많이!
      setStudyScore(newScore);
      updateScoreInDB(newScore);

      setTimeout(() => {
        setUserInput("");
        generateQuiz();
      }, 1000);
    } else {
      setFeedback("wrong");
      setTimeout(() => setFeedback(null), 1000);
    }
  };

  const [user, setUser] = useState<User | null>(null);
  const [nickname, setNickname] = useState<string>("");
  const [studyScore, setStudyScore] = useState<number>(0);
  const [leaderboard, setLeaderboard] = useState<PlayerData[]>([]);

  const [cards, setCards] = useState<FlashCard[]>(initialCards);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [isShuffled, setIsShuffled] = useState<boolean>(false);

  const [quizData, setQuizData] = useState<{
    target: FlashCard;
    options: FlashCard[];
  } | null>(null);
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);

  // --- 1. 유저 인증 로직 (표준 observer 패턴) ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        setNickname(currentUser.displayName || "익명 사용자");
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
    const lbRef = collection(
      db,
      "artifacts",
      APP_ID,
      "public",
      "data",
      collectionName,
    );

    // 점수 내림차순 쿼리
    const q = query(lbRef, orderBy("score", "desc"));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(
        (doc) => ({ id: doc.id, ...doc.data() }) as PlayerData,
      );
      setLeaderboard(data);

      // 내 실시간 점수 업데이트
      const myData = data.find((d) => d.id === user.uid);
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
      const docRef = doc(
        db,
        "artifacts",
        APP_ID,
        "public",
        "data",
        collectionName,
        user.uid,
      );
      await setDoc(
        docRef,
        {
          nickname: nickname,
          score: newScore,
          lastActive: new Date().toISOString(),
        },
        { merge: true },
      );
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
  const handleNextCard = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % cards.length);
  };
  const handlePrevCard = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + cards.length) % cards.length);
  };

  const handleShuffleCards = () => {
    if (isShuffled) {
      setCards(initialCards);
      setIsShuffled(false);
    } else {
      setCards(shuffleArray(initialCards));
      setIsShuffled(true);
    }
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const generateQuiz = useCallback(() => {
    const target =
      initialCards[Math.floor(Math.random() * initialCards.length)];
    let options = [target];
    while (options.length < 4) {
      const random =
        initialCards[Math.floor(Math.random() * initialCards.length)];
      if (!options.find((opt) => opt.word === random.word))
        options.push(random);
    }
    setQuizData({ target, options: shuffleArray(options) });
    setFeedback(null);
  }, []);

  useEffect(() => {
    if (activeTab === "quiz" && !quizData) generateQuiz();
  }, [activeTab, quizData, generateQuiz]);

  const handleAnswerClick = (selectedWord: string) => {
    if (feedback !== null || !quizData) return;
    if (selectedWord === quizData.target.word) {
      setFeedback("correct");
      const newScore = studyScore + 1;
      setStudyScore(newScore);
      updateScoreInDB(newScore);
      setTimeout(() => generateQuiz(), 800);
    } else {
      setFeedback("wrong");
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
            <h1 className="text-2xl font-black text-slate-800">
              TOEIC LIVE RANKING
            </h1>
            <p className="text-sm text-slate-400 mt-2 font-medium">
              실시간으로 경쟁하며 단어를 외워보세요
            </p>
          </div>

          {!user ? (
            <button
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-3 bg-white border-2 border-slate-100 text-slate-700 font-bold py-4 rounded-2xl hover:bg-slate-50 hover:border-blue-200 transition-all shadow-sm"
            >
              <img
                src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                alt="G"
                className="w-5 h-5"
              />
              구글 계정으로 로그인
            </button>
          ) : (
            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex items-center gap-3">
                <img
                  src={user.photoURL || ""}
                  alt="p"
                  className="w-12 h-12 rounded-full shadow-sm"
                />
                <div>
                  <p className="text-xs text-blue-600 font-bold">
                    READY TO STUDY
                  </p>
                  <p className="text-base font-black text-slate-800">
                    {user.displayName}님
                  </p>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 ml-1">
                  ROOM CODE
                </label>
                <input
                  type="text"
                  required
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toLowerCase())}
                  className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-blue-500 focus:bg-white outline-none font-bold transition-all"
                  placeholder="방 이름을 입력 (예: room1)"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all"
              >
                학습 시작하기
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full text-xs text-slate-300 font-bold hover:text-slate-500 transition-all"
              >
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
          <span className="text-sm font-black text-slate-800 tracking-tight">
            ROOM: {roomCode.toUpperCase()}
          </span>
        </div>
        <button
          onClick={() => setIsJoined(false)}
          className="text-xs font-bold text-slate-400 hover:text-red-500"
        >
          EXIT
        </button>
      </div>

      {/* 실시간 점수 대시보드 */}
      <div className="w-full max-w-md bg-white rounded-3xl shadow-sm p-5 mb-6 flex justify-between items-center border border-slate-200 relative overflow-hidden">
        <div className="flex items-center gap-4 z-10">
          <img
            src={user?.photoURL || ""}
            className="w-12 h-12 rounded-2xl shadow-sm"
            alt="profile"
          />
          <div>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">
              Current Score
            </p>
            <p className="text-2xl font-black text-blue-600">
              {studyScore} <span className="text-sm text-slate-400">pts</span>
            </p>
          </div>
        </div>
        <div className="bg-blue-50 px-4 py-2 rounded-xl z-10">
          <span className="text-blue-600 font-black">
            Lv.{Math.floor(studyScore / 10) + 1}
          </span>
        </div>
        <div className="absolute right-[-10%] top-[-20%] text-slate-50 text-8xl font-black select-none -z-0">
          SCORE
        </div>
      </div>

      {/* 탭 내비게이션 */}
      <div className="w-full max-w-md bg-slate-200/50 rounded-2xl p-1.5 mb-6 flex gap-1 border border-slate-200">
        {(["flashcard", "quiz", "inputQuiz", "leaderboard"] as const).map(
          (tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-3 text-sm font-black rounded-xl transition-all ${
                activeTab === tab
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {tab === "flashcard"
                ? "CARD"
                : tab === "quiz"
                  ? "QUIZ"
                  : tab === "leaderboard"
                    ? "RANK"
                    : "INPUT QUIZ"}
            </button>
          ),
        )}
      </div>

      {/* 메인 컨텐츠 */}
      <div className="w-full max-w-md">
        {/* 컨텐츠 영역: Input Quiz 모드 */}
        {activeTab === "inputQuiz" && quizData && (
          <div className="animate-in fade-in zoom-in-95 duration-300">
            <div className="bg-white p-10 rounded-[40px] shadow-sm border border-slate-100 text-center mb-6">
              <p className="text-xs font-black text-purple-500 mb-2 uppercase tracking-widest">
                What is the English word for?
              </p>
              <h2 className="text-3xl font-black text-slate-800 break-keep">
                {quizData.target.meaning}
              </h2>
            </div>

            <form onSubmit={handleInputSubmit} className="space-y-4">
              <input
                type="text"
                autoFocus
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                disabled={feedback === "correct"}
                className={`w-full px-6 py-5 rounded-2xl border-4 outline-none font-black text-2xl text-center transition-all ${
                  feedback === "correct"
                    ? "border-green-500 bg-green-50 text-green-700"
                    : feedback === "wrong"
                      ? "border-red-500 bg-red-50 animate-bounce" // 간단한 애니메이션 효과
                      : "border-slate-100 bg-white focus:border-blue-500"
                }`}
                placeholder="단어를 입력하세요..."
              />
              <button
                type="submit"
                className="w-full bg-slate-800 text-white font-black py-5 rounded-2xl shadow-lg active:scale-95 transition-all"
              >
                정답 확인
              </button>
            </form>

            {feedback === "wrong" && (
              <p className="text-center mt-4 text-red-500 font-bold animate-pulse">
                다시 한번 생각해보세요!
              </p>
            )}
          </div>
        )}

        {activeTab === "flashcard" && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div
              className="group w-full h-[400px] bg-white rounded-[40px] shadow-xl flex flex-col items-center justify-center p-10 text-center border-2 border-transparent hover:border-blue-100 transition-all cursor-pointer relative"
              onClick={() => setIsFlipped(!isFlipped)}
            >
              <div className="absolute top-6 left-6 text-slate-200 font-black text-xl">
                #{currentIndex + 1}
              </div>
              {isFlipped ? (
                <h2 className="text-3xl font-bold text-slate-800 leading-tight break-keep">
                  {cards[currentIndex].meaning}
                </h2>
              ) : (
                <h2 className="text-5xl font-black text-blue-600 tracking-tighter">
                  {cards[currentIndex].word}
                </h2>
              )}
              <div className="absolute bottom-10 text-slate-300 text-[10px] font-black tracking-[0.3em] uppercase">
                Click to Flip
              </div>
            </div>
            <div className="flex gap-4 mt-8">
              <button
                onClick={handlePrevCard}
                className="flex-1 bg-white py-5 rounded-2xl border-2 border-slate-100 font-black text-slate-400 hover:bg-slate-50 active:scale-95 transition-all"
              >
                PREV
              </button>
              <button
                onClick={handleShuffleCards}
                className={`flex-1 py-5 rounded-2xl border-2 font-black transition-all active:scale-95 ${isShuffled ? "bg-purple-600 border-purple-600 text-white shadow-lg shadow-purple-100" : "bg-white border-slate-100 text-slate-400"}`}
              >
                {isShuffled ? "MIXED" : "SHUFFLE"}
              </button>
              <button
                onClick={handleNextCard}
                className="flex-1 bg-slate-800 text-white py-5 rounded-2xl font-black shadow-lg active:scale-95 transition-all"
              >
                NEXT
              </button>
            </div>
          </div>
        )}

        {activeTab === "quiz" && quizData && (
          <div className="animate-in fade-in zoom-in-95 duration-300">
            <div className="bg-white p-10 rounded-[40px] shadow-sm border border-slate-100 text-center mb-6">
              <p className="text-xs font-black text-blue-500 mb-2 uppercase tracking-widest">
                Question
              </p>
              <h2 className="text-4xl font-black text-slate-800 tracking-tighter">
                {quizData.target.word}
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {quizData.options.map((option, idx) => (
                <button
                  key={idx}
                  onClick={() => handleAnswerClick(option.word)}
                  disabled={feedback !== null}
                  className={`w-full py-5 px-6 rounded-2xl font-bold text-left border-2 transition-all active:scale-[0.98] ${
                    feedback === "correct" &&
                    option.word === quizData.target.word
                      ? "bg-green-500 border-green-500 text-white shadow-lg shadow-green-100"
                      : feedback === "wrong" &&
                          option.word !== quizData.target.word
                        ? "opacity-30 border-slate-100"
                        : "bg-white border-slate-200 hover:border-blue-500 hover:text-blue-600"
                  }`}
                >
                  <span className="inline-block w-6 text-slate-300">
                    {idx + 1}
                  </span>{" "}
                  {option.meaning}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === "leaderboard" && (
          <div className="bg-white rounded-[40px] shadow-sm border border-slate-200 p-8 min-h-[500px] animate-in fade-in duration-500">
            <div className="flex justify-between items-end mb-8">
              <h3 className="text-2xl font-black text-slate-800">RANKING</h3>
              <span className="text-xs font-bold text-slate-400">
                {leaderboard.length} PLAYERS
              </span>
            </div>
            <div className="space-y-4">
              {leaderboard.length === 0 ? (
                <div className="text-center py-24">
                  <div className="text-4xl mb-4">👻</div>
                  <p className="text-slate-400 font-bold">
                    도전자가 아직 없습니다
                  </p>
                </div>
              ) : (
                leaderboard.map((player, idx) => (
                  <div
                    key={player.id}
                    className={`flex justify-between items-center p-5 rounded-2xl transition-all ${
                      player.id === user?.uid
                        ? "bg-blue-600 text-white shadow-xl shadow-blue-100"
                        : "bg-slate-50 hover:bg-slate-100"
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <span
                        className={`text-lg font-black ${idx === 0 ? "text-yellow-500" : idx === 1 ? "text-slate-400" : "text-slate-300"}`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-bold">{player.nickname}</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="font-black">{player.score}</span>
                      <span className={`text-[8px] font-bold opacity-50`}>
                        POINTS
                      </span>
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
