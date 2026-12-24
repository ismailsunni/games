import { useEffect, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useRoute } from './hooks/useRoute'
import GameList from './pages/GameList'
import TicTacToe from './pages/TicTacToe'
import TicTacToe3D from './pages/TicTacToe3D'
import TicTacTwo from './pages/TicTacTwo'
import GinRummy from './pages/GinRummy'
import MapGuesser from './pages/MapGuesser'
import ColorGuesser from './pages/ColorGuesser'
import RGBGuesser from './pages/RGBGuesser'
import ColorNameQuiz from './pages/ColorNameQuiz'
import ColorNameQuizInfinite from './pages/ColorNameQuizInfinite'
import ColorQuizMenu from './pages/ColorQuizMenu'
import ColorQuizMenuId from './pages/ColorQuizMenuId'
import ColorNameQuizId from './pages/ColorNameQuizId'
import ColorNameQuizIdInfinite from './pages/ColorNameQuizIdInfinite'
import TSPGame from './pages/TSPGame'
import Unavailable from './pages/Unavailable'
import { games } from './data/games'
import ArithmeticRush from './pages/ArithmeticRush'
import UCLGuesser from './pages/UCLGuesser'
import KataTigaDua from './pages/KataTigaDua'
import Semantika from './pages/Semantika'
import TapNusantara from './pages/TapNusantara'
import AcakKata from './pages/AcakKata'
import SilangKata from './pages/SilangKata'
import Make24 from './pages/Make24'
import MapFC from './pages/MapFC'
import LogoFC from './pages/LogoFC'

function UpdateToast({ route }) {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    // Check for a new deploy hourly and whenever the app comes back to the foreground.
    onRegisteredSW(_, r) {
      if (!r) return
      setInterval(() => r.update(), 60 * 60 * 1000)
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && r.update())
    },
  })
  // Apply a pending update on page change, so it never interrupts a game in progress.
  const prevRoute = useRef(route)
  useEffect(() => {
    if (prevRoute.current !== route && needRefresh) updateServiceWorker(true)
    prevRoute.current = route
  }, [route, needRefresh, updateServiceWorker])

  if (!needRefresh) return null
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-ink text-white px-4 py-2.5 rounded-xl shadow-lg text-sm">
      <span>🆕 Update available</span>
      <button onClick={() => updateServiceWorker(true)} className="bg-accent text-white px-3 py-1 rounded-lg font-semibold hover:opacity-90 transition-opacity">Update</button>
    </div>
  )
}

export default function App() {
  const { route } = useRoute()

  let page
  if (route === '/tictactoe') page = <TicTacToe />
  else if (route === '/tictactoe3d') page = <TicTacToe3D />
  else if (route === '/tictactwo') page = <TicTacTwo />
  else if (route === '/ginrummy') page = <GinRummy />
  else if (route === '/mapguesser') page = <MapGuesser />
  else if (route === '/colorguesser') page = <ColorGuesser />
  else if (route === '/colorguesser/rgb') page = <RGBGuesser />
  else if (route === '/colorguesser/namequiz')          page = <ColorQuizMenu type="name" />
  else if (route === '/colorguesser/namequiz/play')     page = <ColorNameQuiz />
  else if (route === '/colorguesser/namequiz/infinite') page = <ColorNameQuizInfinite />
  else if (route === '/colorguesser/swatchquiz')        page = <ColorQuizMenu type="swatch" />
  else if (route === '/colorguesser/swatchquiz/play')   page = <ColorNameQuiz reverse />
  else if (route === '/colorguesser/swatchquiz/infinite') page = <ColorNameQuizInfinite reverse />
  else if (route === '/colorguesser/idquiz')              page = <ColorQuizMenuId type="name" />
  else if (route === '/colorguesser/idquiz/play')         page = <ColorNameQuizId />
  else if (route === '/colorguesser/idquiz/infinite')     page = <ColorNameQuizIdInfinite />
  else if (route === '/colorguesser/idswatchquiz')        page = <ColorQuizMenuId type="swatch" />
  else if (route === '/colorguesser/idswatchquiz/play')   page = <ColorNameQuizId reverse />
  else if (route === '/colorguesser/idswatchquiz/infinite') page = <ColorNameQuizIdInfinite reverse />
  else if (route === '/tspgame') page = <TSPGame />
  else if (route === '/tspreal') page = <Unavailable game={games.find((g) => g.id === 'tspreal')} />
  else if (route === '/arithmetic') page = <ArithmeticRush />
  else if (route === '/uclguesser') page = <UCLGuesser />
  else if (route === '/katatigadua') page = <KataTigaDua />
  else if (route === '/tapnusantara') page = <TapNusantara />
  else if (route === '/semantika') page = <Semantika />
  else if (route === '/acakkata') page = <AcakKata />
  else if (route === '/silangkata') page = <SilangKata />
  else if (route === '/make24') page = <Make24 />
  else if (route === '/mapfc') page = <MapFC />
  else if (route === '/logofc') page = <LogoFC />
  else page = <GameList />

  return (
    <>
      <UpdateToast route={route} />
      {page}
    </>
  )
}
