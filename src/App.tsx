import { Route, Routes } from 'react-router-dom'
import Background from './components/background/Background'
import { Sidebar } from './components/layout/Sidebar'
import { BottomNav } from './components/layout/BottomNav'
import { MobileTopBar } from './components/layout/MobileTopBar'
import TodayPage from './pages/TodayPage'
import WeekPage from './pages/WeekPage'
import ExamsPage from './pages/ExamsPage'
import UploadsPage from './pages/UploadsPage'
import TimetablePage from './pages/TimetablePage'
import ProgressPage from './pages/ProgressPage'
import SettingsPage from './pages/SettingsPage'
import SetupPage from './pages/SetupPage'
import { Toaster } from './components/ui/Toast'
import { ChatWidget } from './components/chat/ChatWidget'

export default function App() {
  return (
    <>
      <Background />
      <div className="flex min-h-dvh">
        <Sidebar />
        <div className="min-w-0 flex-1">
          <MobileTopBar />
          <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-28 sm:px-6 md:px-8 md:pt-8 md:pb-10">
            <Routes>
              <Route path="/" element={<TodayPage />} />
              <Route path="/week" element={<WeekPage />} />
              <Route path="/exams" element={<ExamsPage />} />
              <Route path="/uploads" element={<UploadsPage />} />
              <Route path="/timetable" element={<TimetablePage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/setup" element={<SetupPage />} />
              <Route path="*" element={<TodayPage />} />
            </Routes>
          </main>
        </div>
      </div>
      <BottomNav />
      <ChatWidget />
      <Toaster />
    </>
  )
}
